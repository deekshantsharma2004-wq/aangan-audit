// Operator-run admin creation. Password comes ONLY from env (ADMIN_SETUP_PASSWORD),
// never from chat, never written to a file. Usage:
//   ADMIN_SETUP_EMAIL=owner@example ADMIN_SETUP_NAME="Owner" ADMIN_SETUP_PASSWORD=... node scripts/create-admin.js
const bcrypt = require('bcryptjs');
const { query, getPool } = require('../lib/db');
(async () => {
  const email = process.env.ADMIN_SETUP_EMAIL, name = process.env.ADMIN_SETUP_NAME || 'Owner';
  const pw = process.env.ADMIN_SETUP_PASSWORD, role = process.env.ADMIN_SETUP_ROLE || 'owner';
  if (!email || !pw) { console.error('Set ADMIN_SETUP_EMAIL and ADMIN_SETUP_PASSWORD in env.'); process.exit(1); }
  if (pw.length < 10) { console.error('Password must be at least 10 characters.'); process.exit(1); }
  const hash = bcrypt.hashSync(pw, 12);
  await query(`INSERT INTO admin_users (name, email, password_hash, role) VALUES ($1,$2,$3,$4)
               ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash, status = 'active'`,
    [name, email.toLowerCase(), hash, role]);
  console.log('admin user ready:', email, '(' + role + ')');
  await getPool().end();
})().catch(e => { console.error(e); process.exit(1); });
