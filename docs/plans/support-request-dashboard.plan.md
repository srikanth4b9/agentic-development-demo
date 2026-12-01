# Support Request Dashboard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the placeholder in `App.tsx` with a Support Request Dashboard: list, stats,
search, status filter and a create-request dialog, with every loading, empty and error state.

**Architecture:** Feature code lives in the existing `src/features/support-requests/`. Components
call hooks (`hooks.ts`, TanStack Query), hooks call `api.ts`, `api.ts` calls a new shared HTTP
client in `src/services/http.ts`. The shared `Dialog` moves to the native `<dialog>` element so
Escape, focus containment and an inert background come from the browser.

**Tech Stack:** React 18, TypeScript (strict), Vite, TanStack Query v5, Vitest + Testing Library,
Playwright, Express mock API.

**Spec:** `docs/requirements/support-request-dashboard.acceptance.md` (criteria AC1–AC29,
decisions D1–D6) and the business request `docs/requirements/support-request-dashboard.md`. No
Figma map (the frame could not be read).

## Global Constraints

- No change to `src/features/support-requests/types.ts` or `server/index.mjs` (D6). Use
  `LIMITS`, `STATUS_LABELS`, `PRIORITY_LABELS` from `types.ts`; never redefine them.
- Components never call `fetch`; only `src/services/http.ts` does.
- Reuse `src/components/ui` (Button, Badge, Card, TextField, TextArea, Select, Dialog,
  LoadingState, EmptyState, ErrorState). No new generic UI components; no duplicates.
- No new CSS unless a token/primitive from `tokens.css` / `base.css` cannot express it; any new
  rule uses tokens only.
- Validation messages, verbatim (must match the server):
  `Title must be between 5 and 120 characters.`,
  `Description must be between 10 and 2000 characters.`, `Choose a valid priority.`
- Search debounce: 300 ms. Priority default in the form: `medium`. Status filter default: `all`.
- Dates: `new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' })` on `createdAt`.
- Out of scope (D2): edit, delete, status change, detail page, sorting, pagination, assignment,
  URL-synced filters.
- Before done: `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:e2e` all pass.

## Review Focus

1. **Whitespace-only input** — a title of `"     "` or `"  ab  "` must fail validation on the
   trimmed length, not pass because the raw length is ≥ 5. Test in Task 3.
2. **Non-JSON or network failure** — a proxy 502 HTML page or `fetch` rejecting must still
   produce an `ApiError` with a readable message, not a JSON parse crash. Test in Task 1.
3. **Rapid typing then clearing search** — the list must end on the unfiltered results, and a
   stale slower response must not overwrite a newer one (query key per filter handles this).
   Test in Task 4.
4. **Create fails with 5xx, then user retries** — the typed values survive and the second submit
   works; the dialog must not reset on error. Test in Task 6.
5. **Untrusted text** — a title like `<img src=x onerror=alert(1)>` renders as literal text
   (AC26). Test in Task 5.

---

## File Structure

| File                                                                 | Responsibility                                                        | Tag |
| -------------------------------------------------------------------- | --------------------------------------------------------------------- | --- |
| `src/services/http.ts` (create)                                      | `getJson` / `postJson`, `ApiError`                                    | API |
| `src/features/support-requests/api.ts` (create)                      | `listRequests`, `createRequest`                                       | API |
| `src/features/support-requests/hooks.ts` (create)                    | `useSupportRequests`, `useCreateSupportRequest`, `supportRequestKeys` | API |
| `src/features/support-requests/validation.ts` (create)               | `validateCreateInput`                                                 | API |
| `src/components/ui/Dialog.tsx` (modify)                              | native `<dialog>` modal                                               | UI  |
| `src/test/setup.ts` (modify)                                         | jsdom `showModal` / `close` stubs                                     | UI  |
| `src/features/support-requests/useDebouncedValue.ts` (create)        | debounce hook                                                         | UI  |
| `src/features/support-requests/presentation.ts` (create)             | badge tones, date format                                              | UI  |
| `src/features/support-requests/StatsSummary.tsx` (create)            | 3 stat cards                                                          | UI  |
| `src/features/support-requests/RequestFilters.tsx` (create)          | search + status select                                                | UI  |
| `src/features/support-requests/RequestList.tsx` (create)             | `<ul>` of request cards                                               | UI  |
| `src/features/support-requests/CreateRequestDialog.tsx` (create)     | create form                                                           | UI  |
| `src/features/support-requests/SupportRequestDashboard.tsx` (create) | page composition, states, live region                                 | UI  |
| `src/App.tsx` (modify)                                               | render the dashboard                                                  | UI  |
| `tests/e2e/support-requests.spec.ts` (create)                        | browser tests                                                         | UI  |

Tests sit next to each file as `*.test.ts(x)`.

## Dependencies and parallel work

```
Task 1 (http) → Task 2 (api + hooks) ──┐
Task 3 (validation) ───────────────────┼→ Task 6 (create dialog) ─┐
Task 4 (Dialog + debounce + setup) ────┘                          ├→ Task 7 (dashboard + App) → Task 8 (e2e)
Task 5 (presentational components) ───────────────────────────────┘
```

- **Parallel:** API track (Tasks 1 → 2, then 3) and UI track (Tasks 4, 5) are independent.
- **Join:** Tasks 6, 7, 8 need both tracks; run them in order after merging.

---

### Task 1: Shared HTTP client — **API**

**AC:** supports 13, 18, 19. **Depends on:** none.

**Files:** Create `src/services/http.ts`, `src/services/http.test.ts`.

**Interfaces — Produces:**

```ts
export class ApiError extends Error {
  constructor(
    public readonly status: number, // 0 for network failure
    public readonly code: string, // body.error.code, or 'network_error' / 'http_error'
    message: string,
    public readonly fieldErrors?: FieldErrors,
  );
}
export function getJson<T>(path: string, params?: Record<string, string>): Promise<T>;
export function postJson<T>(path: string, body: unknown): Promise<T>;
```

- [ ] **Step 1: Write failing tests** (`vi.stubGlobal('fetch', vi.fn())`):
  - `getJson builds the query string`: `getJson('/api/requests', { search: 'vpn', status: 'open' })`
    calls fetch with `'/api/requests?search=vpn&status=open'`.
  - `postJson sends JSON`: method `POST`, header `Content-Type: application/json`, body
    `JSON.stringify(body)`.
  - `maps an ApiErrorBody`: a 400 response with
    `{ error: { code: 'validation_error', message: 'Please fix the highlighted fields.', fieldErrors: { title: 'x' } } }`
    rejects with `ApiError` where `status === 400`, `code === 'validation_error'`,
    `fieldErrors.title === 'x'`.
  - `handles a non-JSON error body` (Review Focus 2): a 502 with text body `<html>` rejects with
    `ApiError { status: 502, code: 'http_error', message: 'Request failed (502).' }`.
  - `handles network failure`: fetch rejects → `ApiError { status: 0, code: 'network_error',
message: 'Could not reach the support service.' }`.
- [ ] **Step 2:** `npx vitest run src/services/http.test.ts` → FAIL (module not found).
- [ ] **Step 3:** Implement. Omit `params` entries whose value is `''` only if the test above
      still passes; simplest is to always send both params. Use `URLSearchParams`.
- [ ] **Step 4:** Same command → PASS.
- [ ] **Step 5:** Commit `feat(services): add shared HTTP client with ApiError`.

**Done when:** tests pass; `npm run typecheck` clean.

---

### Task 2: API functions and query hooks — **API**

**AC:** 1, 4, 5, 7, 8, 9, 10, 21. **Depends on:** Task 1.

**Files:** Create `src/features/support-requests/api.ts`, `api.test.ts`, `hooks.ts`,
`hooks.test.tsx`.

**Interfaces:**

- Consumes: `getJson`, `postJson`, `ApiError` (Task 1).
- Produces:

```ts
// api.ts
export function listRequests(filters: SupportRequestFilters): Promise<SupportRequestListResponse>; // GET /api/requests?search=&status=
export function createRequest(input: CreateSupportRequestInput): Promise<SupportRequest>; // POST /api/requests

// hooks.ts
export const supportRequestKeys: {
  all: readonly ['support-requests'];
  list: (
    filters: SupportRequestFilters,
  ) => readonly ['support-requests', 'list', SupportRequestFilters];
};
export function useSupportRequests(
  filters: SupportRequestFilters,
): UseQueryResult<SupportRequestListResponse, ApiError>;
export function useCreateSupportRequest(): UseMutationResult<
  SupportRequest,
  ApiError,
  CreateSupportRequestInput
>;
```

- [ ] **Step 1: Write failing tests.**
  - `api.test.ts`: `listRequests({ search: 'vpn', status: 'all' })` calls `getJson('/api/requests',
{ search: 'vpn', status: 'all' })` (mock `src/services/http`); `createRequest(input)` calls
    `postJson('/api/requests', input)`.
  - `hooks.test.tsx` (use `renderHook` with a wrapper from a fresh `QueryClient`, mock `./api`):
    - `useSupportRequests returns data` for given filters.
    - `keeps previous data while the next filter loads` (AC10): rerender with new filters while
      the second `listRequests` promise is pending → `result.current.data` is still the first
      response and `isPlaceholderData === true`.
    - `useCreateSupportRequest invalidates the list` (AC21): after `mutateAsync`, `listRequests`
      is called again.
- [ ] **Step 2:** `npx vitest run src/features/support-requests/api.test.ts src/features/support-requests/hooks.test.tsx` → FAIL.
- [ ] **Step 3:** Implement. `useSupportRequests` uses `placeholderData: keepPreviousData`.
      `useCreateSupportRequest` calls `queryClient.invalidateQueries({ queryKey: supportRequestKeys.all })`
      in `onSuccess`.
- [ ] **Step 4:** Same command → PASS.
- [ ] **Step 5:** Commit `feat(support-requests): add api functions and query hooks`.

**Done when:** tests pass; typecheck clean.

---

### Task 3: Client validation — **API**

**AC:** 17. **Depends on:** none (parallel with Tasks 1–2).

**Files:** Create `src/features/support-requests/validation.ts`, `validation.test.ts`.

**Interfaces — Produces:**

```ts
export function validateCreateInput(input: CreateSupportRequestInput): FieldErrors; // {} when valid
```

- [ ] **Step 1: Write failing tests** (exact messages from Global Constraints):
  - valid input `{ title: 'VPN is down', description: 'Cannot connect since 9am.', priority: 'high' }` → `{}`.
  - title `'abcd'` → `title` error; title `'a'.repeat(121)` → `title` error; `'a'.repeat(120)` → no error.
  - whitespace (Review Focus 1): title `'     '` and `'  ab  '` → `title` error;
    `'  abcde  '` → no title error.
  - description `'a'.repeat(9)` → error; `'a'.repeat(2001)` → error; `'a'.repeat(10)` → none.
  - priority `'' as RequestPriority` → `priority: 'Choose a valid priority.'`.
- [ ] **Step 2:** `npx vitest run src/features/support-requests/validation.test.ts` → FAIL.
- [ ] **Step 3:** Implement using `LIMITS` on `.trim().length`.
- [ ] **Step 4:** Same command → PASS.
- [ ] **Step 5:** Commit `feat(support-requests): add create-request validation`.

---

### Task 4: Native Dialog, debounce hook, jsdom setup — **UI**

**AC:** 11, 16, 22, 23, 24. **Depends on:** none (parallel with API track).

**Files:** Modify `src/components/ui/Dialog.tsx`, `src/test/setup.ts`. Create
`src/components/ui/Dialog.test.tsx`, `src/features/support-requests/useDebouncedValue.ts`,
`useDebouncedValue.test.ts`.

**Interfaces — Produces:**

- `Dialog` keeps `DialogProps { open; title; onClose; children }` — no breaking change.
- `export function useDebouncedValue<T>(value: T, delayMs = 300): T;`

- [ ] **Step 1: Write failing tests.**
  - `Dialog.test.tsx`:
    - `renders a modal dialog with an accessible name`: `getByRole('dialog', { name: 'New request' })`.
    - `calls onClose on Escape` (AC22): fire `cancel` event on the `<dialog>` → `onClose` called once.
    - `returns focus to the opener when closed` (AC22): render a button, focus it, open, then set
      `open=false` → `document.activeElement` is the button.
    - `calls onClose on backdrop click` (click target is the `<dialog>` element itself).
  - `useDebouncedValue.test.ts` (fake timers): value change is not returned before 299 ms, is
    returned at 300 ms.
- [ ] **Step 2:** `npx vitest run src/components/ui/Dialog.test.tsx src/features/support-requests/useDebouncedValue.test.ts` → FAIL.
- [ ] **Step 3:** In `setup.ts`, if `HTMLDialogElement.prototype.showModal` is missing, stub
      `showModal` (sets `open = true`) and `close` (sets `open = false`, dispatches `close`).
- [ ] **Step 4:** Rewrite `Dialog` to always render `<dialog ref aria-labelledby className="dialog">`.
      A `useEffect` on `open` calls `showModal()` / `close()`; save `document.activeElement` before
      opening and refocus it after closing. Handle `onCancel` with `e.preventDefault(); onClose()` so
      React state stays the source of truth. Restyle `.dialog-backdrop` as `.dialog::backdrop` in
      `ui.css` using `--color-overlay`.
- [ ] **Step 5:** Implement `useDebouncedValue` with `setTimeout` in `useEffect`.
- [ ] **Step 6:** Run Step 2's command and `npx vitest run src/components/ui` → PASS.
- [ ] **Step 7:** Commit `feat(ui): use native dialog for Dialog; add useDebouncedValue`.

**Done when:** tests pass; Tab inside the open dialog cannot reach the page behind (checked in
Task 8).

---

### Task 5: Presentational components — **UI**

**AC:** 1, 2, 3, 4, 6, 26. **Depends on:** none (uses only `types.ts` and shared UI).

**Files:** Create in `src/features/support-requests/`: `presentation.ts`, `StatsSummary.tsx`,
`RequestFilters.tsx`, `RequestList.tsx` and a test file for each `.tsx`
(`StatsSummary.test.tsx`, `RequestFilters.test.tsx`, `RequestList.test.tsx`).

**Interfaces — Produces:**

```ts
// presentation.ts
export const PRIORITY_TONES: Record<RequestPriority, BadgeTone>; // low neutral, medium info, high warning, urgent danger
export const STATUS_TONES: Record<RequestStatus, BadgeTone>; // open accent, in_progress info, resolved success
export function formatCreatedAt(iso: string): string; // Intl dateStyle 'medium'

export function StatsSummary(props: { stats?: SupportRequestStats }): JSX.Element;
export function RequestFilters(props: {
  search: string;
  onSearchChange: (v: string) => void;
  status: StatusFilter;
  onStatusChange: (v: StatusFilter) => void;
}): JSX.Element;
export function RequestList(props: { items: SupportRequest[] }): JSX.Element;
```

- [ ] **Step 1: Write failing tests.**
  - `StatsSummary`: with `{ total: 24, open: 15, resolved: 9 }` shows "Total 24", "Open 15",
    "Resolved 9" (as a `<section aria-label="Request summary">` with three `Card`s); with
    `stats` undefined shows `—` in each, never `0` (AC6).
  - `RequestFilters`: search is a `TextField` labelled "Search requests" (`type="search"`);
    status is a `Select` labelled "Status" with options All, Open, In progress, Resolved in that
    order; changing each calls its handler with the typed value.
  - `RequestList`: renders `role="list"` with one `listitem` per request; each shows title (as
    `h3`), ID, requester, `formatCreatedAt(createdAt)`, priority badge text from
    `PRIORITY_LABELS`, status badge text from `STATUS_LABELS`; description text is absent (AC2);
    a title `<img src=x onerror=alert(1)>` appears as literal text and no `img` is in the DOM
    (AC26).
- [ ] **Step 2:** `npx vitest run src/features/support-requests/StatsSummary.test.tsx src/features/support-requests/RequestFilters.test.tsx src/features/support-requests/RequestList.test.tsx` → FAIL.
- [ ] **Step 3:** Implement with `Card` (`as="li"` for list items), `Badge`, `TextField`,
      `Select`, `grid-3`, `row`, `stack` primitives.
- [ ] **Step 4:** Same command → PASS.
- [ ] **Step 5:** Commit `feat(support-requests): add stats, filters and request list`.

---

### Task 6: Create Request dialog — **UI** (join)

**AC:** 16, 17, 18, 19, 20, 21, 22. **Depends on:** Tasks 2, 3, 4.

**Files:** Create `src/features/support-requests/CreateRequestDialog.tsx`,
`CreateRequestDialog.test.tsx`.

**Interfaces:**

- Consumes: `useCreateSupportRequest` (Task 2), `validateCreateInput` (Task 3), `Dialog` (Task 4).
- Produces:

```ts
export function CreateRequestDialog(props: {
  open: boolean;
  onClose: () => void;
  onCreated: (request: SupportRequest) => void;
}): JSX.Element;
```

- [ ] **Step 1: Write failing tests** (`renderWithClient`, mock `fetch` / `./api`):
  - opens with focus on "Title", Priority select value `medium` (AC16).
  - submit empty → no API call; three field errors with exact messages; focus on Title (AC17).
  - server 400 with `fieldErrors.title` → that message under Title (AC18).
  - server 500 → `role="alert"` with "The support service is unavailable." inside the dialog;
    typed title/description still present; second submit succeeds (AC19, Review Focus 4).
  - while pending, submit button is disabled with text "Creating…" (AC20).
  - success → `onCreated` called with the created request; form resets (AC21).
  - "Cancel" calls `onClose`, no API call (AC22).
- [ ] **Step 2:** `npx vitest run src/features/support-requests/CreateRequestDialog.test.tsx` → FAIL.
- [ ] **Step 3:** Implement. `<form noValidate>`; fields `TextField` "Title", `TextArea`
      "Description", `Select` "Priority" with `PRIORITY_LABELS`. On submit: `validateCreateInput`;
      if errors, set them and focus the first invalid field (order title → description → priority);
      else `mutate`. Field errors shown = client errors, else `error.fieldErrors`. Non-field server
      error (`!error.fieldErrors`) shows in an `ErrorState`-style `role="alert"` above the buttons.
      Buttons: `Cancel` (`variant="secondary"`, `type="button"`), `Create request` / `Creating…`.
- [ ] **Step 4:** Same command → PASS.
- [ ] **Step 5:** Commit `feat(support-requests): add create request dialog`.

---

### Task 7: Dashboard page and App wiring — **UI** (join)

**AC:** 4, 5, 6, 7, 8, 9, 10, 12, 13, 14, 15, 21, 23, 25. **Depends on:** Tasks 2, 4, 5, 6.

**Files:** Create `src/features/support-requests/SupportRequestDashboard.tsx`,
`SupportRequestDashboard.test.tsx`. Modify `src/App.tsx`.

**Interfaces — Produces:** `export function SupportRequestDashboard(): JSX.Element;`

- [ ] **Step 1: Write failing tests** (`renderWithClient`, stub `fetch` per scenario):
  - first load shows `LoadingState` (AC12), then the list and stats.
  - typing "vpn" sends `search=vpn` after the debounce (fake timers) (AC7, AC11).
  - choosing "Resolved" sends `status=resolved` (AC8).
  - search "zzz" with empty response → "No requests match" with "Clear filters"; clicking it
    clears search and resets status to All (AC15).
  - empty dataset, no filters → "No support requests yet" with a "New request" button (AC14).
  - 500 → `ErrorState` with the server message and "Try again"; clicking it refetches (AC13).
  - type "vpn" then clear back to "" → final request has `search=` and list shows full data
    (Review Focus 3).
  - after a successful create, a `role="status"` live region reads
    "Request REQ-1025 created" and focus is on "New request" (AC21, AC25).
  - exactly one `h1` "Support Requests" (AC25).
- [ ] **Step 2:** `npx vitest run src/features/support-requests/SupportRequestDashboard.test.tsx` → FAIL.
- [ ] **Step 3:** Implement. State: `search`, `status`, `dialogOpen`, `announcement`.
      `useSupportRequests({ search: debouncedSearch.trim(), status })`. Layout: header row (`h1` +
      "New request" `Button`), `StatsSummary` (stats from data; undefined while first loading),
      `RequestFilters`, then exactly one of: `LoadingState` (`isPending`), `ErrorState`
      (`isError`, `action` = "Try again" → `refetch`), empty-no-filter `EmptyState`,
      empty-with-filter `EmptyState`, or `RequestList`. A visually-hidden `role="status"` region
      holds `announcement` and the result count ("24 requests"). Move the `h1` from `App.tsx` into
      the dashboard; `App` renders `<main className="app-shell stack"><SupportRequestDashboard /></main>`.
- [ ] **Step 4:** `npm run check` → typecheck, lint and all unit tests PASS.
- [ ] **Step 5:** Commit `feat(support-requests): add dashboard page`.

---

### Task 8: Browser tests — **UI** (join)

**AC:** 28, 29, and keyboard checks for 23, 24. **Depends on:** Task 7.

**Files:** Create `tests/e2e/support-requests.spec.ts`.

- [ ] **Step 1: Write tests.** `beforeEach`: `request.post('/api/__reset')`. Mode switches via
      `request.post('/api/__mock', { data: { mode } })`.
  - `lists 24 requests with stats` — 24 `listitem`s; Total 24.
  - `search by title and by ID` — "vpn" narrows the list; `REQ-1001` finds one item.
  - `status filter` — Resolved shows only Resolved badges; stats unchanged (AC5).
  - `create success` — fill form, submit, dialog closes, new title is first in list, Total 25.
  - `create validation` — submit empty shows three errors; no new item.
  - `empty state` — mode `empty` → "No support requests yet".
  - `error state` — mode `error` → alert with "The support service is unavailable." and "Try again".
  - `keyboard-only create` — use only `page.keyboard`: Tab to "New request", Enter, type
    fields, Tab to submit, Enter; Escape on a reopened dialog closes it and focus returns to
    "New request"; while open, Tab never focuses an element outside the dialog (AC23, AC24).
- [ ] **Step 2:** `npm run test:e2e` → all PASS (including `smoke.spec.ts`).
- [ ] **Step 3:** Commit `test(e2e): cover support request dashboard`.

**Done when (feature):** `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:e2e` all
pass (AC29).

---

## Coverage check

| AC    | Task(s)    |
| ----- | ---------- |
| 1–3   | 5, 8       |
| 4–6   | 5, 7, 8    |
| 7–11  | 2, 4, 7, 8 |
| 12–15 | 7, 8       |
| 16–22 | 3, 4, 6, 8 |
| 23–25 | 4, 7, 8    |
| 26    | 5          |
| 27    | 1–7        |
| 28–29 | 8          |
