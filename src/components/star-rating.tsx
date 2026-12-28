import { Star } from 'lucide-react';

/** Five stars; touching the current rating again takes it away. */
export function StarRating({ rating, label, testId, onRate }: {
  rating: number; label: string; testId: string; onRate: (rating: number) => void;
}) {
  return (
    <span className="star-rating" role="group" aria-label={label}>
      {[1, 2, 3, 4, 5].map((star) => (
        <button key={star} type="button" className={star <= rating ? 'active' : ''} aria-pressed={star === rating}
          aria-label={`${star} ${star === 1 ? 'stella' : 'stelle'}`} data-testid={`${testId}-${star}`}
          onClick={() => onRate(star === rating ? 0 : star)}>
          <Star size={24} strokeWidth={1.8} aria-hidden="true" />
        </button>
      ))}
    </span>
  );
}
