import type { BadgeTone } from '../../components/ui';
import type { RequestPriority, RequestStatus } from './types';

/** The one place that maps domain values to badge tones. */
export const PRIORITY_TONES: Record<RequestPriority, BadgeTone> = {
  low: 'neutral',
  medium: 'info',
  high: 'warning',
  urgent: 'danger',
};

export const STATUS_TONES: Record<RequestStatus, BadgeTone> = {
  open: 'accent',
  in_progress: 'info',
  resolved: 'success',
};

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });

/** Short, locale-aware date, e.g. "Nov 28, 2026". */
export function formatCreatedAt(iso: string): string {
  return dateFormat.format(new Date(iso));
}
