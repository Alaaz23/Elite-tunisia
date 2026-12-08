import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { ADMIN_EMAIL, adminPassword } from './admin-credentials';

const CLIENT_PASSWORD = 'Client-Strong-123!';

async function registerClient(page: Page): Promise<string> {
  const email = `client-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.test`;
  await page.goto('/auth/register');
  await page.getByLabel('Prénom').fill('Amira');
  await page.getByLabel('Nom', { exact: true }).fill('Test');
  await page.getByLabel('Adresse e-mail').fill(email);
  await page.getByLabel('Téléphone').fill('+216 20 123 456');
  await page.getByLabel('Mot de passe', { exact: true }).fill(CLIENT_PASSWORD);
  await page.getByLabel('Confirmer le mot de passe').fill(CLIENT_PASSWORD);
  await page.getByRole('button', { name: /Créer mon compte/ }).click();
  await expect(page).toHaveURL(/\/customer\/dashboard$/);
  return email;
}

function jsonError(status: number, code: string, message: string) {
  return { status, contentType: 'application/json', body: JSON.stringify({ code, message }) };
}

test('client registers, reaches profile, is refused admin and logs out', async ({ page }) => {
  const email = `client-${Date.now()}@example.test`;

  await page.goto('/auth/register');
  await page.getByLabel('Prénom').fill('Amira');
  await page.getByLabel('Nom', { exact: true }).fill('Test');
  await page.getByLabel('Adresse e-mail').fill(email);
  await page.getByLabel('Téléphone').fill('+216 20 123 456');
  await page.getByLabel('Mot de passe', { exact: true }).fill('Client-Strong-123!');
  await page.getByLabel('Confirmer le mot de passe').fill('Client-Strong-123!');
  const profileRequest = page.waitForRequest((request) => request.url().endsWith('/api/auth/me') && !!request.headers()['authorization']);
  await page.getByRole('button', { name: /Créer mon compte/ }).click();
  const authorization = (await profileRequest).headers()['authorization'];

  await expect(page).toHaveURL(/\/customer\/dashboard$/);
  await expect(page.getByRole('heading', { name: /Bonjour, Amira/ })).toBeVisible();
  await page.getByRole('link', { name: /Mon profil/ }).click();
  await expect(page.getByLabel('Adresse e-mail')).toHaveValue(email);
  await expect(page.getByLabel('Prénom')).toHaveValue('Amira');
  const denied = await page.request.get('/api/admin/vehicles', { headers: { Authorization: authorization } });
  expect(denied.status()).toBe(403);
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/forbidden$/);
  await expect(page.getByRole('heading', { name: /pas pour vous/ })).toBeVisible();

  await page.getByRole('button', { name: 'Déconnexion' }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto('/customer/profile');
  await expect(page).toHaveURL(/\/auth\/login\?/);
});

test('super admin creates, changes role, disables and blocks an agent login', async ({ page }) => {
  const email = `agent-${Date.now()}@example.test`;
  const password = 'Agent-Strong-123!';

  await page.goto('/auth/admin-login');
  await page.getByLabel('Adresse e-mail').fill(ADMIN_EMAIL);
  await page.getByLabel('Mot de passe').fill(adminPassword());
  await page.getByRole('button', { name: /Se connecter/ }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await page.getByRole('link', { name: 'Utilisateurs' }).click();
  await expect(page.getByRole('heading', { name: /Utilisateurs internes/ })).toBeVisible();

  await page.getByLabel('Prénom').fill('Agent');
  await page.getByLabel('Nom', { exact: true }).fill('E2E');
  await page.getByLabel('Adresse e-mail').fill(email);
  await page.getByLabel('Téléphone').fill('+216 20 222 333');
  await page.getByLabel('Rôle').selectOption('AGENT');
  await page.getByLabel('Intitulé du poste').fill('Agent');
  await page.getByLabel('Mot de passe provisoire').fill(password);
  await page.getByRole('button', { name: 'Créer le compte' }).click();

  const agentRow = page.getByRole('row', { name: new RegExp(email) });
  await expect(agentRow).toBeVisible();
  await agentRow.getByRole('button', { name: 'Modifier' }).click();
  await page.getByLabel('Rôle').selectOption('ACCOUNTANT');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByRole('row', { name: new RegExp(`${email}.*ACCOUNTANT`) })).toBeVisible();

  const updatedRow = page.getByRole('row', { name: new RegExp(email) });
  await updatedRow.getByRole('button', { name: 'Désactiver' }).click();
  await expect(updatedRow.getByText('Désactivé')).toBeVisible();

  await page.getByRole('button', { name: 'Déconnexion' }).click();
  await page.goto('/auth/login');
  await page.getByLabel('Adresse e-mail').fill(email);
  await page.getByLabel('Mot de passe').fill(password);
  await page.getByRole('button', { name: /Se connecter/ }).click();
  await expect(page.getByRole('alert')).toContainText('désactivé');
});

test('logout revokes the refresh session so a reload requires login again', async ({ page }) => {
  await registerClient(page);
  await page.getByRole('button', { name: 'Déconnexion' }).click();
  await expect(page).toHaveURL(/\/$/);

  await page.goto('/customer/dashboard');
  await expect(page).toHaveURL(/\/auth\/login\?/);
});

test('refresh token restores the session on reload and replays a request rejected with 401', async ({ page }) => {
  await registerClient(page);
  await page.reload();
  await expect(page).toHaveURL(/\/customer\/dashboard$/);
  await expect(page.getByRole('heading', { name: /Bonjour, Amira/ })).toBeVisible();

  let profileCalls = 0;
  await page.route('**/api/customer/profile', (route) => {
    profileCalls += 1;
    if (profileCalls === 1) {
      return route.fulfill(jsonError(401, 'UNAUTHORIZED', 'Access token expired'));
    }
    return route.fallback();
  });
  const refreshed = page.waitForResponse((response) => response.url().endsWith('/api/auth/refresh') && response.status() === 200);
  await page.getByRole('link', { name: /Mon profil/ }).click();
  await refreshed;

  await expect(page.getByLabel('Prénom')).toHaveValue('Amira');
  expect(profileCalls).toBe(2);
});

test('an unrecoverable 401 clears the session and redirects to login with returnUrl', async ({ page }) => {
  await registerClient(page);
  await page.route('**/api/customer/profile', (route) => route.fulfill(jsonError(401, 'UNAUTHORIZED', 'Access token expired')));
  await page.route('**/api/auth/refresh', (route) => route.fulfill(jsonError(401, 'UNAUTHORIZED', 'Refresh token revoked')));

  await page.getByRole('link', { name: /Mon profil/ }).click();
  await expect(page).toHaveURL(/\/auth\/login\?returnUrl=/);
  await expect(page).toHaveURL(/customer(%2F|\/)profile/);
});

test('an HTTP 403 from a protected API shows an access message without leaving the page', async ({ page }) => {
  await registerClient(page);
  await page.route('**/api/customer/profile', (route) => route.fulfill(jsonError(403, 'FORBIDDEN', 'Forbidden')));

  await page.getByRole('link', { name: /Mon profil/ }).click();
  await expect(page.getByRole('alert')).toContainText('droits nécessaires');
  await expect(page).toHaveURL(/\/customer\/profile$/);
});

test('an HTTP 500 shows a generic message and never exposes server details', async ({ page }) => {
  await registerClient(page);
  await page.route('**/api/customer/profile', (route) =>
    route.fulfill(jsonError(500, 'INTERNAL_ERROR', 'SQLSTATE 23505: duplicate key value violates unique constraint')));

  await page.getByRole('link', { name: /Mon profil/ }).click();
  const alert = page.getByRole('alert');
  await expect(alert).toHaveText('Une erreur est survenue. Veuillez réessayer.');
  await expect(alert).not.toContainText('SQL');
});

test('external returnUrl values never redirect outside the application', async ({ page }) => {
  const email = await registerClient(page);
  await page.getByRole('button', { name: 'Déconnexion' }).click();
  await expect(page).toHaveURL(/\/$/);
  const appHost = new URL(page.url()).host;

  for (const returnUrl of ['https://evil.example/phish', '//evil.example/phish']) {
    await page.goto(`/auth/login?returnUrl=${encodeURIComponent(returnUrl)}`);
    await page.getByLabel('Adresse e-mail').fill(email);
    await page.getByLabel('Mot de passe').fill(CLIENT_PASSWORD);
    await page.getByRole('button', { name: /Se connecter/ }).click();
    await expect(page).toHaveURL(/\/customer\/dashboard$/);
    expect(new URL(page.url()).host).toBe(appHost);
    await page.getByRole('button', { name: 'Déconnexion' }).click();
    await expect(page).toHaveURL(/\/$/);
  }
});