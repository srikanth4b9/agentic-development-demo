import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithClient } from '../../test/renderWithClient';
import { CreateRequestDialog } from './CreateRequestDialog';
import type { SupportRequest } from './types';

const fetchMock = vi.fn<typeof fetch>();

const created: SupportRequest = {
  id: 'REQ-1025',
  title: 'VPN is down',
  description: 'Cannot connect since 9am.',
  priority: 'high',
  status: 'open',
  requester: 'Demo User',
  createdAt: '2026-12-01T10:00:00.000Z',
};

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function setup() {
  const onClose = vi.fn();
  const onCreated = vi.fn();
  renderWithClient(<CreateRequestDialog open onClose={onClose} onCreated={onCreated} />);
  return { onClose, onCreated, user: userEvent.setup() };
}

async function fillValid(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByRole('textbox', { name: 'Title' }), created.title);
  await user.type(screen.getByRole('textbox', { name: 'Description' }), created.description);
  await user.selectOptions(screen.getByRole('combobox', { name: 'Priority' }), 'High');
}

const submitButton = () => screen.getByRole('button', { name: /create request|creating/i });

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('CreateRequestDialog', () => {
  it('opens with focus on Title and Medium priority', () => {
    setup();

    expect(screen.getByRole('dialog', { name: 'New request' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Title' })).toHaveFocus();
    expect(screen.getByRole('combobox', { name: 'Priority' })).toHaveValue('medium');
  });

  it('blocks an invalid submit, shows every error and focuses the first invalid field', async () => {
    const { user } = setup();
    await user.type(screen.getByRole('textbox', { name: 'Description' }), 'too short');

    await user.click(submitButton());

    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.getByText('Title must be between 5 and 120 characters.')).toBeInTheDocument();
    expect(
      screen.getByText('Description must be between 10 and 2000 characters.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Title' })).toHaveFocus();
  });

  it('shows server field errors under their fields', async () => {
    fetchMock.mockResolvedValue(
      json(400, {
        error: {
          code: 'validation_error',
          message: 'Please fix the highlighted fields.',
          fieldErrors: { title: 'Title is already taken.' },
        },
      }),
    );
    const { user } = setup();
    await fillValid(user);

    await user.click(submitButton());

    const title = screen.getByRole('textbox', { name: 'Title' });
    await waitFor(() => expect(title).toHaveAccessibleDescription('Title is already taken.'));
    expect(title).toHaveAttribute('aria-invalid', 'true');
  });

  it('keeps the input after a server error and lets the user retry', async () => {
    fetchMock.mockResolvedValueOnce(
      json(500, {
        error: { code: 'internal_error', message: 'The support service is unavailable.' },
      }),
    );
    fetchMock.mockResolvedValueOnce(json(201, created));
    const { user, onCreated } = setup();
    await fillValid(user);

    await user.click(submitButton());

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('The support service is unavailable.');
    expect(screen.getByRole('textbox', { name: 'Title' })).toHaveValue(created.title);
    expect(screen.getByRole('textbox', { name: 'Description' })).toHaveValue(created.description);

    await user.click(submitButton());

    await waitFor(() => expect(onCreated).toHaveBeenCalledWith(created));
  });

  it('disables submit and shows "Creating…" while saving', async () => {
    fetchMock.mockReturnValue(new Promise(() => {}));
    const { user } = setup();
    await fillValid(user);

    await user.click(submitButton());

    const button = await screen.findByRole('button', { name: 'Creating…' });
    expect(button).toBeDisabled();
  });

  it('cannot be closed while saving, so the result is never lost', async () => {
    let respond: (r: Response) => void = () => {};
    fetchMock.mockReturnValue(new Promise<Response>((resolve) => (respond = resolve)));
    const { user, onClose, onCreated } = setup();
    await fillValid(user);
    await user.click(submitButton());
    await screen.findByRole('button', { name: 'Creating…' });

    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }));
    fireEvent.click(screen.getByRole('dialog'));
    expect(onClose).not.toHaveBeenCalled();

    respond(json(201, created));
    await waitFor(() => expect(onCreated).toHaveBeenCalledWith(created));
  });

  it('sends trimmed values and reports the created request', async () => {
    fetchMock.mockResolvedValue(json(201, created));
    const { user, onCreated } = setup();
    await user.type(screen.getByRole('textbox', { name: 'Title' }), `  ${created.title}  `);
    await user.type(screen.getByRole('textbox', { name: 'Description' }), created.description);
    await user.selectOptions(screen.getByRole('combobox', { name: 'Priority' }), 'High');

    await user.click(submitButton());

    await waitFor(() => expect(onCreated).toHaveBeenCalledWith(created));
    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body)) as unknown;
    expect(body).toEqual({
      title: created.title,
      description: created.description,
      priority: 'high',
    });
  });

  it('Cancel closes without sending anything', async () => {
    const { user, onClose } = setup();

    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
