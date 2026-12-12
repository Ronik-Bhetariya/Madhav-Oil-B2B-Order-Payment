import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { validateProductionEnv } from '../config/env.js';

const validProductionEnv = {
  NODE_ENV: 'production',
  JWT_ACCESS_SECRET: 'access-secret-that-is-long-and-unique-0001',
  JWT_REFRESH_SECRET: 'refresh-secret-that-is-long-and-unique-0002',
  WHATSAPP_WEBHOOK_VERIFY_TOKEN: 'production-webhook-token-unique',
  SMTP_HOST: 'smtp.example.com',
  SMTP_FROM: 'no-reply@example.com',
};

describe('production environment validation', () => {
  it('accepts strong unique secrets and configured reset email delivery', () => {
    assert.doesNotThrow(() => validateProductionEnv(validProductionEnv));
  });

  it('rejects missing production secrets and SMTP configuration', () => {
    assert.throws(() => validateProductionEnv({ NODE_ENV: 'production' }), /JWT_ACCESS_SECRET/);
    assert.throws(() => validateProductionEnv({ NODE_ENV: 'production' }), /SMTP_HOST/);
  });

  it('rejects the known development secret defaults', () => {
    assert.throws(
      () => validateProductionEnv({
        ...validProductionEnv,
        JWT_ACCESS_SECRET: 'madhav_oil_dev_access_secret_key_2026_do_not_use_in_prod_998877',
      }),
      /JWT_ACCESS_SECRET/
    );
  });

  it('rejects identical access and refresh secrets', () => {
    assert.throws(
      () => validateProductionEnv({
        ...validProductionEnv,
        JWT_REFRESH_SECRET: validProductionEnv.JWT_ACCESS_SECRET,
      }),
      /must not be identical/
    );
  });
});
