import { describe, it, expect } from 'vitest';
import { ROUTE_PATHS, ROLE_DASHBOARD_PATHS, USER_ROLES } from './routes';

describe('routes config', () => {
  it('defines login and dashboard paths for all roles', () => {
    expect(ROUTE_PATHS.LOGIN).toBe('/login');
    expect(ROLE_DASHBOARD_PATHS[USER_ROLES.SUPER_ADMIN]).toBeDefined();
    expect(ROLE_DASHBOARD_PATHS[USER_ROLES.ADMIN]).toBeDefined();
    expect(ROLE_DASHBOARD_PATHS[USER_ROLES.DEVELOPER]).toBeDefined();
  });
});
