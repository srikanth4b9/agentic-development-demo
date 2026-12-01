import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getJson, postJson } from '../../services/http';
import { createRequest, listRequests } from './api';

vi.mock('../../services/http', () => ({
  getJson: vi.fn(),
  postJson: vi.fn(),
}));

beforeEach(() => {
  vi.mocked(getJson).mockReset();
  vi.mocked(postJson).mockReset();
});

describe('support request api', () => {
  it('listRequests sends search and status as query params', async () => {
    const response = { items: [], stats: { total: 0, open: 0, resolved: 0 } };
    vi.mocked(getJson).mockResolvedValue(response);

    const result = await listRequests({ search: 'vpn', status: 'all' });

    expect(getJson).toHaveBeenCalledWith('/api/requests', { search: 'vpn', status: 'all' });
    expect(result).toBe(response);
  });

  it('createRequest posts the input', async () => {
    const input = { title: 'VPN is down', description: 'Since 9am.', priority: 'high' } as const;
    vi.mocked(postJson).mockResolvedValue({ id: 'REQ-1025' });

    await createRequest(input);

    expect(postJson).toHaveBeenCalledWith('/api/requests', input);
  });
});
