import { pavilionShortName } from '@/lib/stand-list';
import type { Producer } from '@/lib/catalog-model';

/** The lime sign with pavilion, aisle and stand; grey once visited. */
export function StandSign({ producer, done = false, testId }: { producer: Producer; done?: boolean; testId?: string }) {
  return (
    <span className={`stand-sign ${done ? 'is-done' : ''}`} data-testid={testId}>
      <span>{pavilionShortName(producer.pavilion)}</span>{' '}
      <span>Corsia {producer.aisle}</span>{' '}
      <strong><span className="sr-only">Stand </span>{producer.stand}</strong>
    </span>
  );
}
