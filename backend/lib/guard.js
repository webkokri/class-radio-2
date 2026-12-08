// Wraps admin routes: sign-in required, CSRF header on writes, optional administrator-only.
import { currentAdmin } from './auth.js';
import { fail } from './http.js';

export function adminGuard(r) {
  const guard = (h, role) => async (c) => {
    const admin = await currentAdmin(c.req);
    if (!admin) return fail(c.res, 401, 'Please sign in.');
    if (c.req.method !== 'GET' && c.req.headers['x-requested-with'] !== 'c1220') return fail(c.res, 403, 'Bad request origin.');
    if (role === 'admin' && admin.role !== 'admin') return fail(c.res, 403, 'Only administrators can do this.');
    c.admin = admin;
    return h(c);
  };
  return Object.fromEntries(['get', 'post', 'put', 'del'].map((m) => [m, (path, h, role) => r[m](path, guard(h, role))]));
}
