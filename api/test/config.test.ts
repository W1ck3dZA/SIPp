import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config/index.js';

describe('loadConfig', () => {
  it('uses defaults', () => {
    expect(loadConfig({}).port).toBe(3000);
  });

  it('reports every problem together', () => {
    expect(() => loadConfig({ SIPP_API_PORT: 'abc', NODE_ENV: 'nope' })).toThrow(
      /NODE_ENV[\s\S]*PORT must be a whole number/,
    );
  });
});
