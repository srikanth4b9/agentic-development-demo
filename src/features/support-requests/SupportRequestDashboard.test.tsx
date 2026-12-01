import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithClient } from '../../test/renderWithClient';
import { SupportRequestDashboard } from './SupportRequestDashboard';
import type { SupportRequest, SupportRequestListResponse } from './types';

const fetchMock = vi.fn<typeof fetch>();

const vpn: SupportRequest = {
  id: 'REQ-1001',
  title: 'VPN is down',
  description: 'Cannot connect.',
  priority: 'high',
  status: 'open',
  requester: 'Ana Silva',
  createdAt: '2026-11-28T09:00:00.000Z',
};
const printer: SupportRequest = {
  ...vpn,
  id: 'REQ-1002',
  title: 'Printer jam',
  status: 'resolved',
};
const full: SupportRequestListResponse = {
  items: [vpn, printer],
  stats: { total: 2, open: 1, resolved: 1 },
};

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

/** Answers GET /api/requests with `list(params)`; the last GET URL is in `lastListUrl()`. */
function serve(list: (params: URLSearchParams) => Response) {
  fetchMock.mockImplementation((input, init) => {
    const url = new URL(String(input), 'http://localhost');
    if ((init?.method ?? 'GET') === 'GET') return Promise.resolve(list(url.searchParams));
    return Promise.resolve(json(201, { ...vpn, id: 'REQ-1025', title: 'New laptop' }));
  });
}

function listCalls() {
  return fetchMock.mock.calls
    .filter(([, init]) => (init?.method ?? 'GET') === 'GET')
    .map(([input]) => new URL(String(input), 'http://localhost').searchParams);
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('SupportRequestDashboard', () => {
  it('shows loading, then the list and the stats', async () => {
    serve(() => json(200, full));
    renderWithClient(<SupportRequestDashboard />);

    expect(screen.getByRole('heading', { level: 1, name: 'Support Requests' })).toBeVisible();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText('Loading requests…', { selector: 'p' })).toBeInTheDocument();

    const list = await screen.findByRole('list', { name: 'Support requests' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(2);
    const summary = screen.getByRole('region', { name: 'Request summary' });
    expect(within(summary).getByText('Total').nextSibling).toHaveTextContent('2');
    expect(screen.getByRole('status', { name: '' })).toHaveTextContent('2 requests');
  });

  it('searches after the user stops typing', async () => {
    serve(() => json(200, full));
    const user = userEvent.setup();
    renderWithClient(<SupportRequestDashboard />);
    await screen.findByRole('list', { name: 'Support requests' });

    await user.type(screen.getByRole('searchbox', { name: 'Search requests' }), 'vpn');

    await waitFor(() => expect(listCalls().at(-1)?.get('search')).toBe('vpn'));
    expect(listCalls().some((p) => p.get('search') === 'v')).toBe(false);
  });

  it('filters by status', async () => {
    serve(() => json(200, full));
    const user = userEvent.setup();
    renderWithClient(<SupportRequestDashboard />);
    await screen.findByRole('list', { name: 'Support requests' });

    await user.selectOptions(screen.getByRole('combobox', { name: 'Status' }), 'Resolved');

    await waitFor(() => expect(listCalls().at(-1)?.get('status')).toBe('resolved'));
  });

  it('ends on the full list after typing and then clearing the search', async () => {
    serve((p) => json(200, p.get('search') ? { ...full, items: [vpn] } : full));
    const user = userEvent.setup();
    renderWithClient(<SupportRequestDashboard />);
    await screen.findByRole('list', { name: 'Support requests' });
    const search = screen.getByRole('searchbox', { name: 'Search requests' });

    await user.type(search, 'vpn');
    await waitFor(() => expect(listCalls().at(-1)?.get('search')).toBe('vpn'));
    await user.clear(search);

    await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(2));
    expect(listCalls().at(-1)?.get('search')).toBe('');
  });

  it('offers Clear filters when nothing matches', async () => {
    serve((p) => json(200, p.get('search') ? { ...full, items: [] } : full));
    const user = userEvent.setup();
    renderWithClient(<SupportRequestDashboard />);
    await screen.findByRole('list', { name: 'Support requests' });
    await user.selectOptions(screen.getByRole('combobox', { name: 'Status' }), 'Open');
    await user.type(screen.getByRole('searchbox', { name: 'Search requests' }), 'zzz');

    expect(await screen.findByText('No requests match')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Clear filters' }));

    expect(screen.getByRole('searchbox', { name: 'Search requests' })).toHaveValue('');
    expect(screen.getByRole('combobox', { name: 'Status' })).toHaveValue('all');
    await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(2));
  });

  it('shows the empty state with a New request action when there is no data', async () => {
    serve(() => json(200, { items: [], stats: { total: 0, open: 0, resolved: 0 } }));
    const user = userEvent.setup();
    renderWithClient(<SupportRequestDashboard />);

    expect(await screen.findByText('No support requests yet')).toBeInTheDocument();
    const buttons = screen.getAllByRole('button', { name: 'New request' });
    expect(buttons).toHaveLength(2);
    await user.click(buttons[1]!);

    expect(screen.getByRole('dialog', { name: 'New request' })).toBeInTheDocument();
  });

  it('returns focus to the header New request after creating from the empty state', async () => {
    let created = false;
    fetchMock.mockImplementation((_input, init) => {
      if (init?.method === 'POST') {
        created = true;
        return Promise.resolve(json(201, { ...vpn, id: 'REQ-1025' }));
      }
      return Promise.resolve(
        json(200, created ? full : { items: [], stats: { total: 0, open: 0, resolved: 0 } }),
      );
    });
    const user = userEvent.setup();
    renderWithClient(<SupportRequestDashboard />);
    await screen.findByText('No support requests yet');
    const [headerButton, emptyStateButton] = screen.getAllByRole('button', {
      name: 'New request',
    });

    await user.click(emptyStateButton!);
    await user.type(screen.getByRole('textbox', { name: 'Title' }), 'New laptop');
    await user.type(screen.getByRole('textbox', { name: 'Description' }), 'For the new hire.');
    await user.click(screen.getByRole('button', { name: 'Create request' }));

    await screen.findByRole('list', { name: 'Support requests' });
    expect(emptyStateButton).not.toBeInTheDocument();
    expect(headerButton).toHaveFocus();
  });

  it('announces loading while a new filter is fetched', async () => {
    serve(
      (p) => (p.get('status') === 'resolved' ? new Promise(() => {}) : json(200, full)) as Response,
    );
    const user = userEvent.setup();
    renderWithClient(<SupportRequestDashboard />);
    await screen.findByRole('list', { name: 'Support requests' });

    await user.selectOptions(screen.getByRole('combobox', { name: 'Status' }), 'Resolved');

    await waitFor(() =>
      expect(screen.getByRole('status', { name: '' })).toHaveTextContent('Loading requests…'),
    );
  });

  it('shows the error and retries on Try again', async () => {
    fetchMock.mockResolvedValueOnce(
      json(500, {
        error: { code: 'internal_error', message: 'The support service is unavailable.' },
      }),
    );
    const user = userEvent.setup();
    renderWithClient(<SupportRequestDashboard />);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('The support service is unavailable.');

    serve(() => json(200, full));
    await user.click(within(alert).getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('list', { name: 'Support requests' })).toBeInTheDocument();
  });

  it('announces a created request and returns focus to New request', async () => {
    serve(() => json(200, full));
    const user = userEvent.setup();
    renderWithClient(<SupportRequestDashboard />);
    await screen.findByRole('list', { name: 'Support requests' });
    const newRequest = screen.getByRole('button', { name: 'New request' });

    await user.click(newRequest);
    await user.type(screen.getByRole('textbox', { name: 'Title' }), 'New laptop');
    await user.type(screen.getByRole('textbox', { name: 'Description' }), 'For the new hire.');
    await user.click(screen.getByRole('button', { name: 'Create request' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByRole('status', { name: '' })).toHaveTextContent('Request REQ-1025 created');
    expect(newRequest).toHaveFocus();
    await waitFor(() => expect(listCalls().length).toBeGreaterThan(1));
  });
});
