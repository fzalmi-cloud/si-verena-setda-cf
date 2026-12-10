import { Hono } from 'hono';
import type { Bindings } from '../index';
import { getAccessProfile, getJwtPayload, hasPermission, invalidateAccessCache } from '../middleware/rbac';

export const accessRoutes = new Hono<{ Bindings: Bindings }>();

// Profil akses pengguna login — dipakai frontend untuk menu/tombol dinamis.
accessRoutes.get('/me', async (c) => {
  const payload = getJwtPayload(c);
  return c.json({
    role: payload?.role || '',
    ...getAccessProfile(payload),
  });
});

// Seluruh konfigurasi untuk editor RBAC (khusus Administrator pemilik access.manage).
accessRoutes.get('/config', async (c) => {
  if (!hasPermission(c, 'access.manage')) return c.json({ error: 'Akses ditolak' }, 403);

  const [permissionRows, roleRows, settingRows, accessRows, biroRows] = await Promise.all([
    c.env.DB.prepare('SELECT * FROM app_permissions ORDER BY group_name, sort_order, label').all(),
    c.env.DB.prepare(`
      SELECT role FROM role_access_settings
      UNION SELECT DISTINCT role FROM users
      UNION SELECT DISTINCT role FROM role_permissions
      ORDER BY role
    `).all(),
    c.env.DB.prepare('SELECT role, all_biro FROM role_access_settings').all(),
    c.env.DB.prepare('SELECT role, permission_key FROM role_permissions WHERE allowed = 1 ORDER BY permission_key').all(),
    c.env.DB.prepare("SELECT nama_biro FROM biro WHERE status = 'aktif' ORDER BY nama_biro").all(),
  ]);

  const settings = new Map((settingRows.results as any[]).map(r => [r.role, Number(r.all_biro) === 1]));
  const permissionsByRole = new Map<string, string[]>();
  for (const row of accessRows.results as any[]) {
    if (!permissionsByRole.has(row.role)) permissionsByRole.set(row.role, []);
    permissionsByRole.get(row.role)!.push(row.permission_key);
  }
  const { results: biroAccessRows } = await c.env.DB.prepare(
    'SELECT role, nama_biro FROM role_biro_access ORDER BY role, nama_biro'
  ).all();
  const birosByRole = new Map<string, string[]>();
  for (const row of biroAccessRows as any[]) {
    if (!birosByRole.has(row.role)) birosByRole.set(row.role, []);
    birosByRole.get(row.role)!.push(row.nama_biro);
  }

  const roles = (roleRows.results as any[]).map(r => ({
    role: r.role,
    permissions: permissionsByRole.get(r.role) || [],
    all_biro: settings.get(r.role) || false,
    allowed_biros: birosByRole.get(r.role) || [],
  }));

  return c.json({
    permissions: permissionRows.results,
    roles,
    biros: (biroRows.results as any[]).map(r => r.nama_biro),
  });
});

accessRoutes.put('/roles/:role', async (c) => {
  if (!hasPermission(c, 'access.manage')) return c.json({ error: 'Akses ditolak' }, 403);

  const role = decodeURIComponent(c.req.param('role') || '').trim();
  const body = await c.req.json();
  if (!role) return c.json({ error: 'Role wajib diisi' }, 400);

  const validPermissionRows = await c.env.DB.prepare('SELECT permission_key FROM app_permissions').all();
  const validPermissions = new Set((validPermissionRows.results as any[]).map(r => r.permission_key));
  const requestedPermissions = Array.isArray(body.permissions)
    ? [...new Set(body.permissions.map(String).filter((p: string) => validPermissions.has(p)))]
    : [];

  // Administrator tidak boleh kehilangan kunci pengelolaan akses/pengguna (anti-lockout).
  if (role === 'admin') {
    for (const required of ['access.manage', 'users.manage']) {
      if (!requestedPermissions.includes(required)) requestedPermissions.push(required);
    }
  }

  const activeBiroRows = await c.env.DB.prepare("SELECT nama_biro FROM biro WHERE status = 'aktif'").all();
  const validBiros = new Set((activeBiroRows.results as any[]).map(r => r.nama_biro));
  const requestedBiros = Array.isArray(body.allowed_biros)
    ? [...new Set(body.allowed_biros.map(String).filter((b: string) => validBiros.has(b)))]
    : [];
  const allBiro = body.all_biro === true;

  const statements: D1PreparedStatement[] = [
    c.env.DB.prepare('DELETE FROM role_permissions WHERE role = ?').bind(role),
    c.env.DB.prepare('DELETE FROM role_biro_access WHERE role = ?').bind(role),
    c.env.DB.prepare(`
      INSERT INTO role_access_settings (role, all_biro, updated_at) VALUES (?, ?, datetime('now'))
      ON CONFLICT(role) DO UPDATE SET all_biro = excluded.all_biro, updated_at = datetime('now')
    `).bind(role, allBiro ? 1 : 0),
  ];
  for (const permission of requestedPermissions) {
    statements.push(c.env.DB.prepare(
      'INSERT INTO role_permissions (role, permission_key, allowed, updated_at) VALUES (?, ?, 1, datetime(\'now\'))'
    ).bind(role, permission));
  }
  if (!allBiro) {
    for (const namaBiro of requestedBiros) {
      statements.push(c.env.DB.prepare('INSERT INTO role_biro_access (role, nama_biro) VALUES (?, ?)').bind(role, namaBiro));
    }
  }
  await c.env.DB.batch(statements);
  invalidateAccessCache(role);

  const payload = getJwtPayload(c);
  try {
    await c.env.DB.prepare(
      `INSERT INTO audit_log (id, user_id, user_name, user_role, action, object_type, object_id, notes)
       VALUES (?, ?, ?, ?, 'update_access', 'role', ?, ?)`
    ).bind(
      crypto.randomUUID(), payload?.sub || '', payload?.email || '', payload?.role || '', role,
      `${requestedPermissions.length} izin; ${allBiro ? 'semua biro' : requestedBiros.length + ' biro'}`
    ).run();
  } catch { /* audit tidak memblokir */ }

  return c.json({
    message: `Hak akses role ${role} diperbarui`,
    role,
    permissions: requestedPermissions,
    all_biro: allBiro,
    allowed_biros: allBiro ? [] : requestedBiros,
  });
});
