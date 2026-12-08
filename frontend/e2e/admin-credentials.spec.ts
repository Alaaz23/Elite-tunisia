import { expect, test } from '@playwright/test';
import { adminPassword } from './admin-credentials';

for (const value of [undefined, '', '   ']) {
  test(`missing admin credential is explicit (${JSON.stringify(value)})`, () => {
    const previous = process.env['E2E_ADMIN_PASSWORD'];
    try {
      if (value === undefined) {
        delete process.env['E2E_ADMIN_PASSWORD'];
      } else {
        process.env['E2E_ADMIN_PASSWORD'] = value;
      }
      expect(() => adminPassword()).toThrow('E2E_ADMIN_PASSWORD absent');
    } finally {
      if (previous === undefined) {
        delete process.env['E2E_ADMIN_PASSWORD'];
      } else {
        process.env['E2E_ADMIN_PASSWORD'] = previous;
      }
    }
  });
}
