import { events as initialEvents } from './data/events';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';
const TOKEN_KEY = 'campus_token';
const DEMO_EVENTS_KEY = 'campus_demo_events';
const DEMO_RSVPS_KEY = 'campus_demo_rsvps';
const DEMO_USER_KEY = 'campus_demo_user';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function saveToken(token) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

function readDemoEvents() {
  try {
    const raw = localStorage.getItem(DEMO_EVENTS_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore storage parse error
  }
  localStorage.setItem(DEMO_EVENTS_KEY, JSON.stringify(initialEvents));
  return [...initialEvents];
}

function writeDemoEvents(list) {
  localStorage.setItem(DEMO_EVENTS_KEY, JSON.stringify(list));
}

function readDemoRsvps() {
  try {
    return JSON.parse(localStorage.getItem(DEMO_RSVPS_KEY) || '[]');
  } catch {
    return [];
  }
}

function writeDemoRsvps(ids) {
  localStorage.setItem(DEMO_RSVPS_KEY, JSON.stringify(ids));
}

function readDemoUser() {
  try {
    return JSON.parse(localStorage.getItem(DEMO_USER_KEY) || 'null');
  } catch {
    return null;
  }
}

function handleDemoFallback(path, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const body = options.body ? JSON.parse(options.body) : {};
  const list = readDemoEvents();

  if (path === '/events' && method === 'GET') {
    return list;
  }

  if (path === '/events' && method === 'POST') {
    const nextId = list.reduce((max, e) => Math.max(max, Number(e.id) || 0), 0) + 1;
    const created = { id: nextId, registered: 0, ...body };
    writeDemoEvents([created, ...list]);
    return created;
  }

  const eventMatch = path.match(/^\/events\/([^/]+)$/);
  if (eventMatch) {
    const id = Number(eventMatch[1]);
    if (method === 'GET') {
      const found = list.find((e) => Number(e.id) === id);
      if (!found) throw new Error('Event not found');
      return found;
    }
    if (method === 'DELETE') {
      writeDemoEvents(list.filter((e) => Number(e.id) !== id));
      writeDemoRsvps(readDemoRsvps().filter((r) => Number(r) !== id));
      return { deleted: true };
    }
  }

  const rsvpMatch = path.match(/^\/events\/([^/]+)\/rsvp$/);
  if (rsvpMatch) {
    const id = Number(rsvpMatch[1]);
    const rsvps = readDemoRsvps();
    if (method === 'POST') {
      if (!rsvps.includes(id)) {
        writeDemoRsvps([...rsvps, id]);
        writeDemoEvents(
          list.map((e) =>
            Number(e.id) === id ? { ...e, registered: Math.min(e.seats, e.registered + 1) } : e
          )
        );
      }
      return { ok: true };
    }
    if (method === 'DELETE') {
      if (rsvps.includes(id)) {
        writeDemoRsvps(rsvps.filter((r) => Number(r) !== id));
        writeDemoEvents(
          list.map((e) =>
            Number(e.id) === id ? { ...e, registered: Math.max(0, e.registered - 1) } : e
          )
        );
      }
      return { ok: true };
    }
  }

  if (path === '/users/me/rsvps' && method === 'GET') {
    const rsvps = readDemoRsvps();
    return list.filter((e) => rsvps.includes(Number(e.id)));
  }

  if (path === '/auth/login' && method === 'POST') {
    if (!body.email || !body.password) throw new Error('Email and password are required');
    const role = body.email.toLowerCase().includes('admin') ? 'admin' : 'student';
    const user = {
      id: 1,
      name: body.email.split('@')[0] || 'Campus User',
      email: body.email,
      role,
    };
    localStorage.setItem(DEMO_USER_KEY, JSON.stringify(user));
    return { token: 'demo-token', user };
  }

  if (path === '/auth/register' && method === 'POST') {
    if (!body.name || !body.email || (body.password || '').length < 8) {
      throw new Error('Provide name, valid email, and password (8+ chars)');
    }
    const user = { id: 1, name: body.name, email: body.email, role: 'student' };
    localStorage.setItem(DEMO_USER_KEY, JSON.stringify(user));
    return { token: 'demo-token', user };
  }

  if (path === '/auth/me' && method === 'GET') {
    const user = readDemoUser();
    if (!user) throw new Error('Not authenticated');
    return user;
  }

  throw new Error('Service unavailable');
}

async function request(path, options = {}) {
  const token = getToken();
  const headers = { ...(options.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(`${API_URL}${path}`, { ...options, headers });
  } catch {
    // Backend unreachable (e.g., static Vercel deployment without VITE_API_URL): use local demo store
    return handleDemoFallback(path, options);
  }

  if (!res.ok) {
    let message = `Request failed with status ${res.status}`;
    try {
      const body = await res.json();
      if (body.error) message = body.error;
    } catch {
      // the body was not JSON, keep the default message
    }
    throw new Error(message);
  }
  return res.json();
}

function sendJson(method, body) {
  return {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  };
}

// events
export const getEvents = () => request('/events');
export const getEvent = (id) => request(`/events/${id}`);
export const createEvent = (event) => request('/events', sendJson('POST', event));
export const deleteEvent = (id) => request(`/events/${id}`, { method: 'DELETE' });

// rsvps
export const rsvpEvent = (id) => request(`/events/${id}/rsvp`, { method: 'POST' });
export const cancelRsvp = (id) => request(`/events/${id}/rsvp`, { method: 'DELETE' });
export const getMyRsvps = () => request('/users/me/rsvps');

// auth
export const registerUser = (data) => request('/auth/register', sendJson('POST', data));
export const loginUser = (data) => request('/auth/login', sendJson('POST', data));
export const getMe = () => request('/auth/me');
