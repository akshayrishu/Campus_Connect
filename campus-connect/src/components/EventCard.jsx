import { Link } from 'react-router-dom';

const badgeVariant = {
  Tech: 'badge badge-tech',
  Cultural: 'badge badge-cultural',
  Sports: 'badge badge-sports',
};

export default function EventCard({ event, isRegistered, onToggle }) {
  const seatsLeft = event.seats - event.registered;
  const occupancy = event.seats > 0
    ? Math.min(100, Math.round((event.registered / event.seats) * 100))
    : 0;

  return (
    <article className='card'>
      <div>
        <div className='card-meta'>
          <span className={badgeVariant[event.category] || 'badge'}>{event.category}</span>
          <span className='card-date'>{event.date}</span>
        </div>
        <h3><Link to={`/events/${event.id}`}>{event.title}</Link></h3>
        <p className='muted'>{event.club}</p>
        <div className='seat-meter' aria-label={`${occupancy}% seats filled`}>
          <div className='seat-meter-track'>
            <div className='seat-meter-fill' style={{ width: `${occupancy}%` }} />
          </div>
        </div>
      </div>
      <div className='card-footer'>
        <span className='seats'>{seatsLeft > 0 ? `${seatsLeft} seats left` : 'Sold out'}</span>
        {onToggle ? (
          <button
            onClick={() => onToggle(event.id)}
            disabled={seatsLeft <= 0 && !isRegistered}
            className={isRegistered ? 'btn-secondary' : ''}
          >
            {isRegistered ? 'Cancel RSVP' : 'RSVP'}
          </button>
        ) : (
          <Link to='/login' className='card-link'>Login to RSVP</Link>
        )}
      </div>
    </article>
  );
}
