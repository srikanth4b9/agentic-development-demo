import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { RequestList } from './RequestList';
import { formatCreatedAt } from './presentation';
import type { SupportRequest } from './types';

const request: SupportRequest = {
  id: 'REQ-1001',
  title: 'VPN is down',
  description: 'Cannot connect since 9am.',
  priority: 'urgent',
  status: 'in_progress',
  requester: 'Ana Silva',
  createdAt: '2026-11-28T09:00:00.000Z',
};

describe('RequestList', () => {
  it('renders one list item per request', () => {
    render(<RequestList items={[request, { ...request, id: 'REQ-1002', title: 'Printer' }]} />);

    const list = screen.getByRole('list');
    expect(within(list).getAllByRole('listitem')).toHaveLength(2);
  });

  it('shows title, ID, requester, date and labelled badges, but not the description', () => {
    render(<RequestList items={[request]} />);

    const item = screen.getByRole('listitem');
    expect(within(item).getByRole('heading', { level: 3, name: 'VPN is down' })).toBeVisible();
    expect(within(item).getByText('REQ-1001')).toBeVisible();
    expect(within(item).getByText('Ana Silva')).toBeVisible();
    expect(within(item).getByText(formatCreatedAt(request.createdAt))).toBeVisible();
    expect(within(item).getByText('Urgent')).toHaveClass('badge--danger');
    expect(within(item).getByText('In progress')).toHaveClass('badge--info');
    expect(within(item).queryByText('Cannot connect since 9am.')).not.toBeInTheDocument();
  });

  it('renders untrusted text as plain text', () => {
    const { container } = render(
      <RequestList items={[{ ...request, title: '<img src=x onerror=alert(1)>' }]} />,
    );

    expect(screen.getByText('<img src=x onerror=alert(1)>')).toBeInTheDocument();
    expect(container.querySelector('img')).toBeNull();
  });
});

describe('formatCreatedAt', () => {
  it('formats an ISO timestamp as a medium date', () => {
    const expected = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(
      new Date(request.createdAt),
    );
    expect(formatCreatedAt(request.createdAt)).toBe(expected);
  });
});
