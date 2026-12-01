import { test, expect, type Page, type APIRequestContext } from '@playwright/test';

// Seed (server/seed.mjs): 24 requests — 6 open, 2 in progress, 16 resolved; IDs REQ-1001..REQ-1024.

async function setMode(request: APIRequestContext, mode: 'normal' | 'slow' | 'error' | 'empty') {
  const res = await request.post('/api/__mock', { data: { mode } });
  expect(res.ok()).toBeTruthy();
}

function requestList(page: Page) {
  return page.getByRole('list', { name: 'Support requests' });
}

function stat(page: Page, label: 'Total' | 'Open' | 'Resolved') {
  return page
    .getByRole('region', { name: 'Request summary' })
    .locator('dt', { hasText: label })
    .locator('xpath=following-sibling::dd');
}

test.beforeEach(async ({ request }) => {
  const res = await request.post('/api/__reset');
  expect(res.ok()).toBeTruthy();
});

test.afterAll(async ({ request }) => {
  await request.post('/api/__reset');
});

test('lists all 24 requests with stats', async ({ page }) => {
  await page.goto('/');

  await expect(requestList(page).getByRole('listitem')).toHaveCount(24);
  await expect(stat(page, 'Total')).toHaveText('24');
  await expect(stat(page, 'Open')).toHaveText('8');
  await expect(stat(page, 'Resolved')).toHaveText('16');
  await expect(requestList(page).getByRole('listitem').first()).toContainText('REQ-1024');
});

test('searches by title and by ID', async ({ page }) => {
  await page.goto('/');
  const search = page.getByRole('searchbox', { name: 'Search requests' });

  await search.fill('export');
  await expect(requestList(page).getByRole('listitem')).toHaveCount(3);

  await search.fill('req-1004');
  await expect(requestList(page).getByRole('listitem')).toHaveCount(1);
  await expect(requestList(page)).toContainText('Login loop on Safari 17');
});

test('filters by status without changing the stats', async ({ page }) => {
  await page.goto('/');

  await page.getByRole('combobox', { name: 'Status' }).selectOption('in_progress');

  const items = requestList(page).getByRole('listitem');
  await expect(items).toHaveCount(2);
  for (const item of await items.all()) await expect(item).toContainText('In progress');
  await expect(stat(page, 'Total')).toHaveText('24');
});

test('shows "No requests match" and clears filters', async ({ page }) => {
  await page.goto('/');

  await page.getByRole('searchbox', { name: 'Search requests' }).fill('zzz-no-match');
  await expect(page.getByText('No requests match')).toBeVisible();

  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(requestList(page).getByRole('listitem')).toHaveCount(24);
});

test('creates a request', async ({ page }) => {
  await page.goto('/');
  await expect(requestList(page).getByRole('listitem')).toHaveCount(24);

  await page.getByRole('button', { name: 'New request' }).click();
  const dialog = page.getByRole('dialog', { name: 'New request' });
  await dialog.getByLabel('Title').fill('Laptop for new hire');
  await dialog.getByLabel('Description').fill('Needs a laptop by Monday for onboarding.');
  await dialog.getByLabel('Priority').selectOption('high');
  await dialog.getByRole('button', { name: 'Create request' }).click();

  await expect(dialog).toBeHidden();
  await expect(requestList(page).getByRole('listitem')).toHaveCount(25);
  await expect(requestList(page).getByRole('listitem').first()).toContainText(
    'Laptop for new hire',
  );
  await expect(stat(page, 'Total')).toHaveText('25');
  await expect(page.getByRole('status').filter({ hasText: 'created' })).toContainText(
    'Request REQ-1025 created',
  );
});

test('blocks an invalid request with field errors', async ({ page }) => {
  await page.goto('/');

  await page.getByRole('button', { name: 'New request' }).click();
  const dialog = page.getByRole('dialog', { name: 'New request' });
  await dialog.getByRole('button', { name: 'Create request' }).click();

  await expect(dialog.getByText('Title must be between 5 and 120 characters.')).toBeVisible();
  await expect(
    dialog.getByText('Description must be between 10 and 2000 characters.'),
  ).toBeVisible();
  await expect(dialog.getByLabel('Title')).toBeFocused();
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(stat(page, 'Total')).toHaveText('24');
});

test('shows the empty state when there are no requests', async ({ page, request }) => {
  await setMode(request, 'empty');
  await page.goto('/');

  await expect(page.getByText('No support requests yet')).toBeVisible();
  await expect(page.getByRole('button', { name: 'New request' })).toHaveCount(2);
});

test('shows the error state and recovers with Try again', async ({ page, request }) => {
  await setMode(request, 'error');
  await page.goto('/');

  const alert = page.getByRole('alert');
  await expect(alert).toContainText('The support service is unavailable.');

  await setMode(request, 'normal');
  await alert.getByRole('button', { name: 'Try again' }).click();
  await expect(requestList(page).getByRole('listitem')).toHaveCount(24);
});

test('keyboard only: create a request, Escape closes, focus stays in the dialog', async ({
  page,
}) => {
  await page.goto('/');
  await expect(requestList(page).getByRole('listitem')).toHaveCount(24);
  const newRequest = page.getByRole('button', { name: 'New request' });

  // Reach "New request" with Tab only.
  for (
    let i = 0;
    i < 10 && !(await newRequest.evaluate((el) => el === document.activeElement));
    i++
  ) {
    await page.keyboard.press('Tab');
  }
  await expect(newRequest).toBeFocused();

  // Escape closes and returns focus.
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'New request' });
  await expect(dialog.getByLabel('Title')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(newRequest).toBeFocused();

  // Tab never leaves the open dialog.
  await page.keyboard.press('Enter');
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press('Tab');
    const inside = await page.evaluate(
      () =>
        document.activeElement?.closest('dialog') !== null ||
        document.activeElement === document.body,
    );
    expect(inside).toBe(true);
  }

  // Fill and submit with the keyboard.
  await dialog.getByLabel('Title').focus();
  await page.keyboard.type('Keyboard created request');
  await page.keyboard.press('Tab');
  await page.keyboard.type('Created without touching the mouse.');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(dialog.getByRole('button', { name: 'Create request' })).toBeFocused();
  await page.keyboard.press('Enter');

  await expect(dialog).toBeHidden();
  await expect(requestList(page)).toContainText('Keyboard created request');
  await expect(newRequest).toBeFocused();
});
