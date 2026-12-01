import { Card } from '../../components/ui';
import type { SupportRequestStats } from './types';

const ITEMS: ReadonlyArray<{ key: keyof SupportRequestStats; label: string }> = [
  { key: 'total', label: 'Total' },
  { key: 'open', label: 'Open' },
  { key: 'resolved', label: 'Resolved' },
];

/** Counts for the whole dataset. Shows "—" until stats are known, never a misleading 0. */
export function StatsSummary({ stats }: { stats?: SupportRequestStats }) {
  return (
    <section aria-label="Request summary" className="grid-3">
      {ITEMS.map(({ key, label }) => (
        <Card key={key}>
          <dl className="stack stack--sm">
            <dt className="text-muted text-sm">{label}</dt>
            <dd className="page-title">{stats ? stats[key] : '—'}</dd>
          </dl>
        </Card>
      ))}
    </section>
  );
}
