import { describe, it, expect } from 'vitest';
import { getDashboardPathForRole } from './auth';

describe('auth utils', () => {
  it('maps known roles to their dashboard paths', () => {
    expect(getDashboardPathForRole('SUPER_ADMIN')).toContain('super-admin');
    expect(getDashboardPathForRole('DEVELOPER')).toContain('developer');
  });
});
