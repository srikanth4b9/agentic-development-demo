# Acceptance criteria: Support Request Dashboard

Source: `docs/requirements/support-request-dashboard.md`
Contracts: `src/features/support-requests/types.ts` (approved, unchanged)
Mock API: `server/index.mjs`

## Acceptance criteria

### List

1. **Given** the API returns requests, **when** a support agent opens the dashboard, **then** every
   request is listed newest first, each showing its title, a priority badge, a status badge, its
   ID (for example `REQ-1001`), the requester and a short created date (for example
   "Nov 28, 2026").
2. **Given** a request is listed, **then** its description is not shown in the list.
3. **Given** a priority or status badge, **then** its text uses `PRIORITY_LABELS` /
   `STATUS_LABELS` (for example "In progress"), so the meaning never depends on color alone.

### Stats

4. **Given** the list has loaded, **then** the dashboard shows the total, open and resolved counts
   from `stats`, where "open" counts `open` + `in_progress`.
5. **Given** a search or status filter is active, **then** the counts still describe the full
   dataset, not the filtered list.
6. **Given** the list is still loading, **then** the counts show a placeholder, not `0`.

### Search and filter

7. **Given** the agent types in the search field, **then** the list shows only requests whose title
   or ID contains the text, ignoring case and surrounding spaces.
8. **Given** the agent picks a status in the status filter (All, Open, In progress, Resolved),
   **then** the list shows only requests with that status. "All" is the default.
9. **Given** search and a status filter are both set, **then** both apply together.
10. **Given** a new search or filter is loading, **then** the previous results stay on screen until
    the new results arrive, with no flash of the loading panel.
11. **Given** the search field, **then** typing does not send a request on every keystroke; the
    query waits for a short pause (about 300 ms).

### States

12. **Given** the first load is in progress (including the 2.5 s slow mode), **then** a
    `LoadingState` panel is shown.
13. **Given** the API returns an error, **then** an `ErrorState` panel shows the error message and a
    "Try again" button that reloads the list.
14. **Given** the API returns no requests and no search or filter is active, **then** an
    `EmptyState` says there are no requests yet and offers a "New request" button.
15. **Given** a search or filter matches nothing, **then** an `EmptyState` says no requests match
    and offers a "Clear filters" button that resets search to empty and status to All.

### Create a request

16. **Given** the dashboard, **when** the agent activates "New request", **then** a `Dialog` opens
    with Title, Description and Priority fields, focus moves to Title, and Priority defaults to
    Medium.
17. **Given** the form, **when** the agent submits with a trimmed title outside 5–120 characters,
    a trimmed description outside 10–2000 characters, or no valid priority, **then** no request is
    sent, each invalid field shows its message (same wording as the server) and focus moves to the
    first invalid field.
18. **Given** the server answers `400 validation_error` with `fieldErrors`, **then** each message is
    shown under its field.
19. **Given** the server answers with a 5xx error, **then** an error message is shown inside the
    dialog and everything the agent typed is kept.
20. **Given** the form is submitting, **then** the submit button is disabled and reads "Creating…",
    so a second click cannot create a duplicate.
21. **Given** the request is created, **then** the dialog closes, the list and counts refresh, a
    short "Request REQ-xxxx created" message is announced, and focus returns to "New request".
22. **Given** the dialog is open, **when** the agent presses Escape or Cancel, **then** it closes
    without creating anything and focus returns to "New request".

### Accessibility and keyboard

23. **Given** a keyboard-only agent, **then** every control (search, status filter, New request,
    dialog fields and buttons, Try again, Clear filters) can be reached and used with Tab,
    Shift+Tab, Enter, Space and Escape, in a logical order, with a visible focus ring.
24. **Given** the dialog is open, **then** focus stays inside it until it closes.
25. **Given** a screen reader, **then** the page has one `h1`, the list is a semantic list, every
    control has a label, field errors are linked to their fields, and loading, result-count and
    success changes are announced through a live region.

### Security

26. **Given** a title or description containing HTML or script, **then** it is shown as plain text
    and never run.

### Testing

27. Unit tests (Vitest + Testing Library) cover: list rendering, counts, search and filter wiring,
    every state in criteria 12–15, client validation, server field errors, the 5xx case in the
    dialog, and the success flow.
28. Playwright tests in `tests/e2e/support-requests.spec.ts` cover: list loads, search, status
    filter, create success, create validation, empty state (`mock:empty`), error state
    (`mock:error`) and a keyboard-only create.
29. `npm run typecheck`, `npm run lint`, `npm test` and `npm run test:e2e` all pass.

## Decisions

1. One role: support agents. No login, no permissions; everyone sees all requests.
2. Scope is the list, search, the status filter, creating a request and the counts. Out of
   scope: edit, delete, changing status, a detail page, sorting options, pagination, assignment.
   (The API has no endpoints for these.)
3. Each row shows title, priority badge, status badge, ID, requester and a short created date. No
   description in the list.
4. States: `LoadingState` on first load, `ErrorState` with Try again, `EmptyState` with
   New request when there is no data, `EmptyState` with Clear filters when nothing matches; keep
   the previous list while a new query loads.
5. Create runs in a `Dialog`: client validation that mirrors the server and `LIMITS`, server
   `fieldErrors` shown under fields, 5xx shown in the dialog with input kept, submit disabled
   while pending, and on success close, refresh, announce, and return focus.
6. Contracts in `types.ts` stay as they are.

## Open questions

These were not confirmed with the requester. The criteria above use the defaults shown.

1. Search debounce of about 300 ms (criterion 11): fine, or search on Enter only?
2. Should search text and status filter be kept in the URL so a filtered view can be shared or
   reloaded? Default: no.
3. Date format and time zone: default is the browser's locale and time zone, date only.
4. Figma design: the frame could not be read (Figma MCP access and plan limits), so there is no
   design mapping yet. Layout and responsive behavior follow the shared UI and tokens until the
   design is mapped.
