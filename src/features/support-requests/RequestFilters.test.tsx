import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RequestFilters } from './RequestFilters';

function setup() {
  const onSearchChange = vi.fn();
  const onStatusChange = vi.fn();
  render(
    <RequestFilters
      search=""
      onSearchChange={onSearchChange}
      status="all"
      onStatusChange={onStatusChange}
    />,
  );
  return { onSearchChange, onStatusChange };
}

describe('RequestFilters', () => {
  it('has a labelled search field that reports changes', () => {
    const { onSearchChange } = setup();

    const search = screen.getByRole('searchbox', { name: 'Search requests' });
    fireEvent.change(search, { target: { value: 'vpn' } });

    expect(onSearchChange).toHaveBeenCalledWith('vpn');
  });

  it('offers status options in order and reports the typed value', async () => {
    const { onStatusChange } = setup();

    const status = screen.getByRole('combobox', { name: 'Status' });
    const labels = Array.from((status as HTMLSelectElement).options).map((o) => o.textContent);
    expect(labels).toEqual(['All', 'Open', 'In progress', 'Resolved']);

    await userEvent.selectOptions(status, 'In progress');

    expect(onStatusChange).toHaveBeenCalledWith('in_progress');
  });
});
