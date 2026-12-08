import { APIRequestContext, Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { readFileSync } from 'node:fs';
import { Temporal } from '@js-temporal/polyfill';
import { ADMIN_EMAIL, adminPassword } from './admin-credentials';
import { grantFleetGuarantee } from './fleet-setup';
import { acceptAndPayQuote } from './quote-setup';

test.describe.serial('Booking engine with real API', () => {
  const suffix = Date.now().toString();
  const password = 'Booking-Strong-123!';
  const customerEmail = `booking-owner-${suffix}@example.test`;
  const otherEmail = `booking-other-${suffix}@example.test`;
  const agentEmail = `booking-agent-${suffix}@example.test`;
  const model = `Booking Touring ${suffix}`;
  const start = Temporal.Now.zonedDateTimeISO('Africa/Tunis').add({ days: 45 }).with({ hour: 10, minute: 0, second: 0, millisecond: 0, microsecond: 0, nanosecond: 0 });
  const end = start.add({ days: 2 });
  const validUntil = Temporal.Now.zonedDateTimeISO('Africa/Tunis').add({ days: 10 }).with({ millisecond: 0, microsecond: 0, nanosecond: 0 }).toInstant().toString();
  let vehicleId = ''; let bookingId = ''; let reference = '';

  test.beforeAll(async ({ request }) => {
    const admin = await apiLogin(request, ADMIN_EMAIL, adminPassword());
    const brand = await mutate(request, admin, 'POST', '/api/admin/brands', { name: `Booking Brand ${suffix}`, description: 'E2E booking brand', active: true });
    const category = await mutate(request, admin, 'POST', '/api/admin/categories', { name: `Booking Category ${suffix}`, description: 'E2E booking category', active: true });
    const vehicle = await mutate(request, admin, 'POST', '/api/admin/vehicles', {
      brandId: brand.id, categoryId: category.id, model, year: 2025, description: 'Real booking E2E vehicle',
      pricePerDay: 125.123, pricePerWeek: 750, currency: 'TND', passengers: 5, doors: 4,
      transmission: 'AUTOMATIC', fuel: 'PETROL', withDriverAvailable: false, status: 'AVAILABLE', features: [], images: [],
    });
    vehicleId = vehicle.id as string;
    await grantFleetGuarantee(request, admin, vehicleId, suffix,
      Temporal.Now.zonedDateTimeISO('Africa/Tunis').add({ days: 1 }).toInstant().toString(),
      Temporal.Now.zonedDateTimeISO('Africa/Tunis').add({ days: 89 }).toInstant().toString());
    await mutate(request, admin, 'POST', '/api/admin/users', { firstName: 'Booking', lastName: 'Agent', email: agentEmail,
      phone: '+216 20 123 456', password, role: 'AGENT', jobTitle: 'Agent' });
    for (const email of [customerEmail, otherEmail]) {
      const csrf = await csrfToken(request);
      const registration = await request.post('/api/auth/register', { headers: { 'X-XSRF-TOKEN': csrf }, data: {
        firstName: 'Booking', lastName: 'Client', email, phone: '+216 20 123 456', password, confirmPassword: password,
      } });
      expect(registration.status()).toBe(201);
    }
  });

  test('client logs in, checks a vehicle, previews and creates a PENDING request', async ({ page }) => {
    await login(page, customerEmail, password);
    await page.goto('/vehicles');
    await page.getByLabel('Recherche', { exact: true }).fill(model);
    await page.getByRole('button', { name: 'Afficher', exact: true }).click();
    await expect(page.getByRole('heading', { name: model, exact: true })).toBeVisible();
    await page.getByRole('link', { name: 'Découvrir', exact: true }).click();
    await page.getByLabel('Début de location').fill(start.toPlainDateTime().toString({ smallestUnit: 'minute' }));
    await page.getByLabel('Fin de location').fill(end.toPlainDateTime().toString({ smallestUnit: 'minute' }));
    await page.getByLabel('Lieu de prise en charge').fill('Aéroport Tunis-Carthage');
    await page.getByLabel('Lieu de retour').fill('Tunis centre');
    await page.getByRole('button', { name: 'Vérifier disponibilité' }).click();
    await expect(page.getByRole('region', { name: 'Récapitulatif' })).toBeVisible();
    await expect(page.getByText('Disponible pour cette période.', { exact: true })).toBeVisible();
    const bookingResponse = page.waitForResponse((response) =>
      response.request().method() === 'POST' && new URL(response.url()).pathname === '/api/bookings');
    await page.getByRole('button', { name: 'Envoyer ma demande' }).click();
    const created = await bookingResponse;
    expect(created.status(), await created.text()).toBe(201);
    await expect(page).toHaveURL(/\/customer\/bookings\/[a-f0-9-]+$/);
    bookingId = page.url().split('/').at(-1)!;
    reference = await page.getByRole('heading', { level: 1 }).innerText();
    expect(reference).toMatch(/^ET-\d{4}-\d{6,}$/);
    await expect(page.getByText(`Réservation ${reference} créée.`, { exact: true })).toBeVisible();
    await expect(page.locator('header .badge')).toHaveText('En attente');
    await page.getByRole('link', { name: 'Retour aux réservations' }).click();
    await expect(page.getByRole('link', { name: reference, exact: true })).toBeVisible();
  });

  test('authorized agent finds and confirms the request; overlap is refused', async ({ page, request }) => {
    const adminToken = await apiLogin(request, ADMIN_EMAIL, adminPassword());
    const customerToken = await apiLogin(request, customerEmail, password);
    await acceptAndPayQuote(request, adminToken, customerToken, bookingId, validUntil);
    await login(page, agentEmail, password, true);
    await page.getByRole('link', { name: 'Réservations', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Réservations', exact: true })).toBeVisible();
    await page.getByLabel('Référence', { exact: true }).fill(reference);
    await page.getByRole('button', { name: 'Rechercher', exact: true }).click();
    await page.getByRole('link', { name: reference, exact: true }).click();
    await page.getByRole('button', { name: 'Confirmer', exact: true }).click();
    await expect(page.locator('header .badge')).toHaveText('Confirmée');
    const token = await apiLogin(request, otherEmail, password);
    const csrf = await csrfToken(request);
    const conflict = await request.post('/api/bookings', { headers: { Authorization: `Bearer ${token}`, 'X-XSRF-TOKEN': csrf }, data: {
      vehicleId, startDateTime: start.toInstant().toString(), endDateTime: end.toInstant().toString(), pickupLocation: 'Tunis', dropoffLocation: 'Tunis',
    } });
    expect(conflict.status()).toBe(409); expect((await conflict.json()).code).toBe('VEHICLE_NOT_AVAILABLE');
    const availability = await request.get(`/api/vehicles/${vehicleId}/availability`, { params: { startDateTime: start.toInstant().toString(), endDateTime: end.toInstant().toString() } });
    expect((await availability.json()).available).toBe(false);
    await page.goto('/vehicles');
    await page.getByLabel('Recherche', { exact: true }).fill(model);
    await page.getByLabel('Début de période').fill(start.toPlainDateTime().toString({ smallestUnit: 'minute' }));
    await page.getByLabel('Fin de période').fill(end.toPlainDateTime().toString({ smallestUnit: 'minute' }));
    await page.getByRole('button', { name: 'Afficher', exact: true }).click();
    await expect(page.getByText('Aucun véhicule ne correspond', { exact: true })).toBeVisible();
  });

  test('another customer cannot read or cancel the owned booking', async ({ page, request }) => {
    const token = await apiLogin(request, otherEmail, password);
    const denied = await request.get(`/api/bookings/${bookingId}`, { headers: { Authorization: `Bearer ${token}` } });
    expect(denied.status()).toBe(404);
    const csrf = await csrfToken(request);
    const cancel = await request.post(`/api/bookings/${bookingId}/cancel`, { headers: { Authorization: `Bearer ${token}`, 'X-XSRF-TOKEN': csrf }, data: {} });
    expect(cancel.status()).toBe(404);
    await login(page, otherEmail, password);
    await page.goto(`/customer/bookings/${bookingId}`);
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page.getByRole('heading', { name: reference, exact: true })).toHaveCount(0);
  });

  test('owner cancels and the confirmed period becomes available again', async ({ page, request }) => {
    await login(page, customerEmail, password);
    await page.goto(`/customer/bookings/${bookingId}`);
    page.once('dialog', (dialog) => dialog.accept());
    await page.getByRole('button', { name: 'Annuler la réservation' }).click();
    await expect(page.locator('header .badge')).toHaveText('Annulée');
    const response = await request.get(`/api/vehicles/${vehicleId}/availability`, { params: { startDateTime: start.toInstant().toString(), endDateTime: end.toInstant().toString() } });
    expect((await response.json()).available).toBe(true);
  });

  test('staff records pickup and return; return charges appear on a customer invoice', async ({ page, request }) => {
    const ownerToken = await apiLogin(request, customerEmail, password);
    const booking = await mutate(request, ownerToken, 'POST', '/api/bookings', {
      vehicleId, startDateTime: start.toInstant().toString(), endDateTime: end.toInstant().toString(),
      pickupLocation: 'Tunis', dropoffLocation: 'Tunis',
    });
    const adminToken = await apiLogin(request, ADMIN_EMAIL, adminPassword());
    await acceptAndPayQuote(request, adminToken, ownerToken, booking.id as string, validUntil);
    await mutate(request, adminToken, 'PATCH', `/api/admin/bookings/${booking.id}/confirm`, {});

    await login(page, agentEmail, password, true);
    const driverName = `Chauffeur ${suffix}`;
    const licenseNumber = `LIC-${suffix}`;
    await page.goto('/admin/drivers');
    await page.locator('input[formcontrolname="firstName"]').fill(driverName);
    await page.locator('input[formcontrolname="lastName"]').fill('Test');
    await page.locator('input[formcontrolname="phone"]').fill('+216 20 123 456');
    await page.locator('input[formcontrolname="licenseNumber"]').fill(licenseNumber);
    await page.locator('input[formcontrolname="certified"]').check();
    await page.getByRole('button', { name: 'Enregistrer le chauffeur' }).click();
    await expect(page.getByRole('heading', { name: `${driverName} Test` })).toBeVisible();

    await page.goto(`/admin/bookings/${booking.id}`);
    await page.locator('select[formcontrolname="driverId"]').selectOption({ label: `${driverName} Test · ${licenseNumber}` });
    await page.locator('input[formcontrolname="requireCertified"]').check();
    await page.getByRole('button', { name: 'Affecter le chauffeur' }).click();
    await expect(page.getByText(`Chauffeur affecté : ${driverName} Test.`)).toBeVisible();
    await page.locator('input[formcontrolname="odometerStart"]').fill('12500');
    await page.locator('input[formcontrolname="fuelStart"]').fill('80');
    await page.getByRole('button', { name: 'Enregistrer la prise en charge' }).click();
    await expect(page.locator('header .badge')).toHaveText('En cours');

    await page.locator('input[formcontrolname="odometerEnd"]').fill('12640');
    await page.locator('input[formcontrolname="fuelEnd"]').fill('65');
    await page.locator('textarea[formcontrolname="damages"]').fill('Éraflure du pare-chocs');
    await page.locator('input[formcontrolname="extraCharges"]').fill('35.5');
    await page.getByRole('button', { name: 'Enregistrer la restitution' }).click();
    await expect(page.locator('header .badge')).toHaveText('Terminée');
    await expect(page.getByText('Dommages : Éraflure du pare-chocs', { exact: true })).toBeVisible();
    await expect(page.getByText(/^Frais supplémentaires :/)).toBeVisible();

    const invoices = await request.get('/api/invoices', { headers: { Authorization: `Bearer ${ownerToken}` } });
    expect(invoices.status()).toBe(200);
    const issued = await invoices.json() as Array<{ totalAmount: number; reference: string }>;
    expect(issued.some((invoice) => invoice.totalAmount === 35.5 && invoice.reference.startsWith('INV-'))).toBe(true);
  });

  test('the return-charge invoice can be opened and downloaded as a PDF by the customer and by the back-office', async ({ page, request }) => {
    const ownerToken = await apiLogin(request, customerEmail, password);
    const invoices = await request.get('/api/invoices', { headers: { Authorization: `Bearer ${ownerToken}` } });
    const issued = await invoices.json() as Array<{ id: string; totalAmount: number; reference: string }>;
    const charge = issued.find((invoice) => invoice.totalAmount === 35.5);
    expect(charge, 'la facture des frais de restitution doit exister').toBeDefined();

    await login(page, customerEmail, password);
    await page.goto('/customer/invoices');
    const customerRow = page.locator('li', { hasText: charge!.reference });
    await expect(customerRow).toBeVisible();
    await expectPdfDownload(page, customerRow.getByRole('button', { name: 'Télécharger' }));

    await page.getByRole('button', { name: 'Déconnexion' }).click();
    await login(page, ADMIN_EMAIL, adminPassword(), true);
    await page.goto('/admin/invoices');
    const adminRow = page.locator('tr', { hasText: charge!.reference });
    await expect(adminRow).toBeVisible();
    await expect(adminRow).toContainText('35.5');
    await expectPdfDownload(page, adminRow.getByRole('button', { name: 'PDF' }));
  });
});

async function expectPdfDownload(page: Page, trigger: import('@playwright/test').Locator) {
  const [download] = await Promise.all([page.waitForEvent('download'), trigger.click()]);
  expect(download.suggestedFilename().toLowerCase()).toMatch(/\.pdf$/);
  const file = await download.path();
  expect(readFileSync(file!).subarray(0, 4).toString()).toBe('%PDF');
}

async function login(page: Page, email: string, password: string, admin = false) {
  await page.goto(admin ? '/auth/admin-login' : '/auth/login');
  await page.getByLabel('Adresse e-mail').fill(email); await page.getByLabel('Mot de passe').fill(password);
  await page.getByRole('button', { name: /Se connecter/ }).click();
  await expect(page).toHaveURL(admin ? /\/admin(\/bookings)?$/ : /\/customer\/dashboard$/);
}
async function csrfToken(request: APIRequestContext): Promise<string> { return (await (await request.get('/api/auth/csrf')).json()).token as string; }
async function apiLogin(request: APIRequestContext, email: string, password: string): Promise<string> {
  const csrf = await csrfToken(request);
  const response = await request.post('/api/auth/login', { headers: { 'X-XSRF-TOKEN': csrf }, data: { email, password } });
  expect(response.status()).toBe(200); return (await response.json()).accessToken as string;
}
async function mutate(request: APIRequestContext, token: string, method: string, url: string, data: unknown): Promise<Record<string, unknown>> {
  const csrf = await csrfToken(request);
  const response = await request.fetch(url, { method, headers: { Authorization: `Bearer ${token}`, 'X-XSRF-TOKEN': csrf }, data });
  expect(response.ok(), `Mutation ${method} ${url}: ${response.status()}`).toBe(true);
  return await response.json() as Record<string, unknown>;
}