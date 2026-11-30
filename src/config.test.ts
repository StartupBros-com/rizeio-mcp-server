import { afterEach, beforeEach, describe, expect, it } from '@jest/globals';
import { loadConfig } from './config.js';

describe('Rize configuration', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { RIZE_API_KEY: 'synthetic-only' };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it('uses the schema defaults when environment overrides are absent', () => {
    expect(loadConfig()).toEqual({
      apiKey: 'synthetic-only',
      logLevel: 'info',
      cacheConfig: { maxSize: 1000, ttl: 300000 },
      rateLimiting: { enabled: true, maxRequests: 100, windowMs: 60000 }
    });
  });

  it('treats blank overrides like absent values', () => {
    const expected = loadConfig();
    Object.assign(process.env, {
      LOG_LEVEL: '',
      CACHE_MAX_SIZE: '',
      CACHE_TTL: '',
      RATE_LIMITING: '',
      RATE_LIMIT_MAX: '',
      RATE_LIMIT_WINDOW: ''
    });
    expect(loadConfig()).toEqual(expected);
  });

  it('preserves explicit zero, integer-prefix parsing, and the false switch', () => {
    Object.assign(process.env, {
      LOG_LEVEL: 'debug',
      CACHE_MAX_SIZE: '0',
      CACHE_TTL: '120ms',
      RATE_LIMITING: 'false',
      RATE_LIMIT_MAX: '12',
      RATE_LIMIT_WINDOW: '9000'
    });
    expect(loadConfig()).toEqual({
      apiKey: 'synthetic-only',
      logLevel: 'debug',
      cacheConfig: { maxSize: 0, ttl: 120 },
      rateLimiting: { enabled: false, maxRequests: 12, windowMs: 9000 }
    });
    process.env.RATE_LIMITING = 'False';
    expect(loadConfig().rateLimiting.enabled).toBe(true);
  });

  it('rejects a supplied nonnumeric override rather than using a default', () => {
    process.env.CACHE_TTL = 'not-a-number';
    expect(() => loadConfig()).toThrow();
  });
});
