import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, getJson, postJson } from './http';

const fetchMock = vi.fn<typeof fetch>();

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('getJson', () => {
  it('builds the query string and returns the parsed body', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { ok: true }));

    const result = await getJson<{ ok: boolean }>('/api/requests', {
      search: 'vpn',
      status: 'open',
    });

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/requests?search=vpn&status=open',
      expect.objectContaining({ headers: expect.any(Object) as unknown }),
    );
    expect(result).toEqual({ ok: true });
  });

  it('calls the bare path when there are no params', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, {}));
    await getJson('/api/health');
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/health');
  });
});

describe('postJson', () => {
  it('sends a JSON body with a JSON content type', async () => {
    fetchMock.mockResolvedValue(jsonResponse(201, { id: 'REQ-1' }));

    const result = await postJson<{ id: string }>('/api/requests', { title: 'Hello' });

    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe('/api/requests');
    expect(init?.method).toBe('POST');
    expect(new Headers(init?.headers).get('Content-Type')).toBe('application/json');
    expect(init?.body).toBe(JSON.stringify({ title: 'Hello' }));
    expect(result).toEqual({ id: 'REQ-1' });
  });
});

describe('errors', () => {
  it('maps an ApiErrorBody to ApiError with field errors', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(400, {
        error: {
          code: 'validation_error',
          message: 'Please fix the highlighted fields.',
          fieldErrors: { title: 'x' },
        },
      }),
    );

    const error = await postJson('/api/requests', {}).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    const apiError = error as ApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe('validation_error');
    expect(apiError.message).toBe('Please fix the highlighted fields.');
    expect(apiError.fieldErrors).toEqual({ title: 'x' });
  });

  it('handles a non-JSON error body', async () => {
    fetchMock.mockResolvedValue(new Response('<html>Bad gateway</html>', { status: 502 }));

    const error = (await getJson('/api/requests').catch((e: unknown) => e)) as ApiError;

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(502);
    expect(error.code).toBe('http_error');
    expect(error.message).toBe('Request failed (502).');
    expect(error.fieldErrors).toBeUndefined();
  });

  it('handles a network failure', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

    const error = (await getJson('/api/requests').catch((e: unknown) => e)) as ApiError;

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(0);
    expect(error.code).toBe('network_error');
    expect(error.message).toBe('Could not reach the support service.');
  });
});
