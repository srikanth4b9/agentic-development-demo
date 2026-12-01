import { Select, TextField, type SelectOption } from '../../components/ui';
import { STATUS_LABELS, type StatusFilter } from './types';

const STATUS_OPTIONS: ReadonlyArray<SelectOption<StatusFilter>> = [
  { value: 'all', label: 'All' },
  { value: 'open', label: STATUS_LABELS.open },
  { value: 'in_progress', label: STATUS_LABELS.in_progress },
  { value: 'resolved', label: STATUS_LABELS.resolved },
];

export interface RequestFiltersProps {
  search: string;
  onSearchChange: (value: string) => void;
  status: StatusFilter;
  onStatusChange: (value: StatusFilter) => void;
}

export function RequestFilters({
  search,
  onSearchChange,
  status,
  onStatusChange,
}: RequestFiltersProps) {
  return (
    <div role="search" className="grid-3">
      <TextField
        label="Search requests"
        type="search"
        placeholder="Title or ID, e.g. REQ-1001"
        value={search}
        onChange={(e) => onSearchChange(e.target.value)}
      />
      <Select label="Status" options={STATUS_OPTIONS} value={status} onChange={onStatusChange} />
    </div>
  );
}
