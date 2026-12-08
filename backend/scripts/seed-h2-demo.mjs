// Seed de démonstration pour le profil H2 "test" uniquement.
// Usage (backend lancé avec le profil test) :
//   set SEED_ADMIN_EMAIL=... & set SEED_ADMIN_PASSWORD=...
//   node backend/scripts/seed-h2-demo.mjs            # crée les données DEMO (idempotent)
//   node backend/scripts/seed-h2-demo.mjs --cleanup  # supprime les données DEMO
// Toutes les données créées portent le préfixe "DEMO" pour rester identifiables et réversibles.

const BASE_URL = process.env.SEED_BASE_URL ?? 'http://localhost:8080';
const PREFIX = 'DEMO ';
const cleanup = process.argv.includes('--cleanup');

if (!/^https?:\/\/(localhost|127\.0\.0\.1):8080$/.test(BASE_URL)) {
  throw new Error(`Cible refusée : ${BASE_URL}. Ce seed n'est autorisé que sur le backend de test local (port 8080).`);
}
const email = process.env.SEED_ADMIN_EMAIL;
const password = process.env.SEED_ADMIN_PASSWORD;
if (!email || !password) {
  throw new Error('Définir SEED_ADMIN_EMAIL et SEED_ADMIN_PASSWORD (compte administrateur du profil test).');
}

// Refuse les textes à l'encodage corrompu (UTF-8 relu en latin-1 ou caractère de remplacement).
const MOJIBAKE = /Ã[\u0080-\u00BF]|Â[\u0080-\u00BF]|\uFFFD/;
export function assertNoMojibake(text) {
  if (MOJIBAKE.test(text)) {
    throw new Error(`Texte corrompu détecté (encodage) : ${text}`);
  }
  return text;
}

const brands = [
  { name: `${PREFIX}Atlas Motors`, description: assertNoMojibake('Marque de démonstration (données fictives).') },
  { name: `${PREFIX}Carthage Auto`, description: assertNoMojibake('Marque de démonstration (données fictives).') },
];
const categories = [
  { name: `${PREFIX}Citadine`, description: assertNoMojibake('Véhicules compacts pour la ville (données fictives).') },
  { name: `${PREFIX}Berline`, description: assertNoMojibake('Berlines confortables pour longs trajets (données fictives).') },
  { name: `${PREFIX}SUV`, description: assertNoMojibake('Véhicules tout-terrain spacieux (données fictives).') },
];
const vehicles = [
  { brand: brands[0].name, category: categories[0].name, model: 'Atlas City 1.2', year: 2023, pricePerDay: 90, pricePerWeek: 560, passengers: 4, doors: 5, transmission: 'MANUAL', fuel: 'PETROL', withDriverAvailable: false, features: ['Climatisation', 'Bluetooth'] },
  { brand: brands[0].name, category: categories[1].name, model: 'Atlas Prestige 2.0', year: 2024, pricePerDay: 180, pricePerWeek: 1150, priceWithDriver: 260, passengers: 5, doors: 4, transmission: 'AUTOMATIC', fuel: 'HYBRID', withDriverAvailable: true, features: ['GPS', 'Caméra de recul', 'Sièges cuir'] },
  { brand: brands[1].name, category: categories[2].name, model: 'Carthage Trail 2.2', year: 2024, pricePerDay: 220, pricePerWeek: 1400, passengers: 7, doors: 5, transmission: 'AUTOMATIC', fuel: 'DIESEL', withDriverAvailable: false, features: ['4x4', 'Toit ouvrant'] },
  { brand: brands[1].name, category: categories[0].name, model: 'Carthage Electra', year: 2025, pricePerDay: 120, pricePerWeek: 760, passengers: 4, doors: 5, transmission: 'AUTOMATIC', fuel: 'ELECTRIC', withDriverAvailable: false, features: ['Recharge rapide', 'Régulateur adaptatif'] },
];

let csrfCookie = '';
let csrfToken = '';

async function fetchCsrf() {
  const res = await fetch(`${BASE_URL}/api/auth/csrf`);
  const setCookie = res.headers.get('set-cookie') ?? '';
  const match = setCookie.match(/XSRF-TOKEN=([^;]+)/);
  if (!res.ok || !match) throw new Error(`CSRF indisponible (HTTP ${res.status})`);
  csrfCookie = `XSRF-TOKEN=${match[1]}`;
  csrfToken = decodeURIComponent(match[1]);
}

async function call(method, path, { body, token } = {}) {
  const headers = { Cookie: csrfCookie, 'X-XSRF-TOKEN': csrfToken };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE_URL}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text();
  let json;
  try { json = text ? JSON.parse(text) : undefined; } catch { json = text; }
  if (!res.ok) throw new Error(`${method} ${path} -> HTTP ${res.status}: ${text}`);
  return json;
}

async function listAll(path, token) {
  const items = [];
  for (let page = 0; ; page++) {
    const sep = path.includes('?') ? '&' : '?';
    const data = await call('GET', `${path}${sep}page=${page}&size=100`, { token });
    items.push(...data.content);
    if (data.last) return items;
  }
}

async function login() {
  const data = await call('POST', '/api/auth/login', { body: { email, password } });
  return data.accessToken;
}

async function ensureBrand(token, brand, existing) {
  const found = existing.find((b) => b.name === brand.name);
  if (found) return found;
  return call('POST', '/api/admin/brands', { token, body: { ...brand, active: true } });
}

async function ensureCategory(token, category, existing) {
  const found = existing.find((c) => c.name === category.name);
  if (found) return found;
  return call('POST', '/api/admin/categories', { token, body: { ...category, active: true } });
}

async function runCleanup(token) {
  const vehicleList = await listAll('/api/admin/vehicles', token);
  for (const v of vehicleList.filter((x) => vehicles.some((d) => d.model === x.model))) {
    await call('DELETE', `/api/admin/vehicles/${v.id}`, { token });
    console.log(`supprimé véhicule ${v.model}`);
  }
  for (const c of (await listAll('/api/admin/categories', token)).filter((x) => x.name.startsWith(PREFIX))) {
    await call('DELETE', `/api/admin/categories/${c.id}`, { token });
    console.log(`supprimée catégorie ${c.name}`);
  }
  for (const b of (await listAll('/api/admin/brands', token)).filter((x) => x.name.startsWith(PREFIX))) {
    await call('DELETE', `/api/admin/brands/${b.id}`, { token });
    console.log(`supprimée marque ${b.name}`);
  }
}

await fetchCsrf();
const token = await login();

if (cleanup) {
  await runCleanup(token);
  console.log('Nettoyage DEMO terminé.');
} else {
  const brandIds = {};
  const existingBrands = await listAll('/api/admin/brands', token);
  for (const brand of brands) brandIds[brand.name] = (await ensureBrand(token, brand, existingBrands)).id;

  const categoryIds = {};
  const existingCategories = await listAll('/api/admin/categories', token);
  for (const category of categories) categoryIds[category.name] = (await ensureCategory(token, category, existingCategories)).id;

  const existingVehicles = await listAll('/api/admin/vehicles', token);
  for (const v of vehicles) {
    if (existingVehicles.some((x) => x.model === v.model)) {
      console.log(`déjà présent : ${v.model}`);
      continue;
    }
    const body = {
      brandId: brandIds[v.brand],
      categoryId: categoryIds[v.category],
      model: v.model,
      year: v.year,
      description: assertNoMojibake(`${v.model} : véhicule de démonstration (données fictives) pour les tests fonctionnels.`),
      pricePerDay: v.pricePerDay,
      pricePerWeek: v.pricePerWeek,
      priceWithDriver: v.priceWithDriver ?? null,
      currency: 'TND',
      passengers: v.passengers,
      doors: v.doors,
      transmission: v.transmission,
      fuel: v.fuel,
      withDriverAvailable: v.withDriverAvailable,
      status: 'AVAILABLE',
      features: v.features,
      images: [],
    };
    await call('POST', '/api/admin/vehicles', { token, body });
    console.log(`créé : ${v.model}`);
  }
  console.log('Seed DEMO terminé.');
}
