import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createRequest, listRequests } from './api';
import { useCreateSupportRequest, useSupportRequests } from './hooks';
import type { SupportRequestFilters, SupportRequestListResponse } from './types';

vi.mock('./api', () => ({
  listRequests: vi.fn(),
  createRequest: vi.fn(),
}));

function wrapper() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}

const first: SupportRequestListResponse = {
  items: [
    {
      id: 'REQ-1001',
      title: 'VPN is down',
      description: 'Cannot connect.',
      priority: 'high',
      status: 'open',
      requester: 'Ana',
      createdAt: '2026-11-28T09:00:00.000Z',
    },
  ],
  stats: { total: 1, open: 1, resolved: 0 },
};

beforeEach(() => {
  vi.mocked(listRequests).mockReset();
  vi.mocked(createRequest).mockReset();
});

describe('useSupportRequests', () => {
  it('returns the list for the given filters', async () => {
    vi.mocked(listRequests).mockResolvedValue(first);

    const { result } = renderHook(() => useSupportRequests({ search: '', status: 'all' }), {
      wrapper: wrapper(),
    });

    await waitFor(() => expect(result.current.data).toEqual(first));
    expect(listRequests).toHaveBeenCalledWith({ search: '', status: 'all' });
  });

  it('keeps previous data while the next filter loads', async () => {
    vi.mocked(listRequests).mockResolvedValueOnce(first);
    vi.mocked(listRequests).mockReturnValueOnce(new Promise(() => {}));

    const { result, rerender } = renderHook(
      (filters: SupportRequestFilters) => useSupportRequests(filters),
      { wrapper: wrapper(), initialProps: { search: '', status: 'all' } },
    );
    await waitFor(() => expect(result.current.data).toEqual(first));

    rerender({ search: 'printer', status: 'all' });

    await waitFor(() => expect(listRequests).toHaveBeenCalledTimes(2));
    expect(result.current.data).toEqual(first);
    expect(result.current.isPlaceholderData).toBe(true);
  });
});

describe('useCreateSupportRequest', () => {
  it('refetches the list after a successful create', async () => {
    vi.mocked(listRequests).mockResolvedValue(first);
    vi.mocked(createRequest).mockResolvedValue({ ...first.items[0]!, id: 'REQ-1025' });

    const Wrapper = wrapper();
    const { result } = renderHook(
      () => ({
        list: useSupportRequests({ search: '', status: 'all' }),
        create: useCreateSupportRequest(),
      }),
      { wrapper: Wrapper },
    );
    await waitFor(() => expect(result.current.list.isSuccess).toBe(true));
    expect(listRequests).toHaveBeenCalledTimes(1);

    await act(() =>
      result.current.create.mutateAsync({
        title: 'Printer jam',
        description: 'Floor 2 printer.',
        priority: 'low',
      }),
    );

    await waitFor(() => expect(listRequests).toHaveBeenCalledTimes(2));
  });
});
