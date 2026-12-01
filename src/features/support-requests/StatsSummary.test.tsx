import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { StatsSummary } from './StatsSummary';

describe('StatsSummary', () => {
  it('shows total, open and resolved counts', () => {
    render(<StatsSummary stats={{ total: 24, open: 15, resolved: 9 }} />);

    const summary = screen.getByRole('region', { name: 'Request summary' });
    expect(within(summary).getByText('Total').nextSibling).toHaveTextContent('24');
    expect(within(summary).getByText('Open').nextSibling).toHaveTextContent('15');
    expect(within(summary).getByText('Resolved').nextSibling).toHaveTextContent('9');
  });

  it('shows a placeholder, never 0, while stats are unknown', () => {
    render(<StatsSummary />);

    const summary = screen.getByRole('region', { name: 'Request summary' });
    expect(within(summary).queryByText('0')).not.toBeInTheDocument();
    expect(within(summary).getAllByText('—')).toHaveLength(3);
  });
});
