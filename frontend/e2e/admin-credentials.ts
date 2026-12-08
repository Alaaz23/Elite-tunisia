// Identifiants du super administrateur utilisés par les scénarios E2E.
// Profil H2 (`test`) : E2E_ADMIN_PASSWORD doit correspondre à TEST_ADMIN_PASSWORD du backend.
// PostgreSQL : défini par scripts/e2e-postgres.ps1 pour la base jetable.
export const ADMIN_EMAIL = process.env['E2E_ADMIN_EMAIL'] ?? 'superadmin@example.test';
export function adminPassword(): string {
  const password = process.env['E2E_ADMIN_PASSWORD'];
  if (!password?.trim()) {
    throw new Error('E2E_ADMIN_PASSWORD absent : fournir le secret de test hors depot, correspondant au compte administrateur du backend.');
  }
  return password;
}
