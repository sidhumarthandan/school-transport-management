import bcrypt from 'bcryptjs';
import { ResultSetHeader, RowDataPacket } from 'mysql2';
import { pool } from './pool';
import { initializeDatabase } from './init';

const SUPER_ADMIN_EMAIL = (process.env.SEED_ADMIN_EMAIL || 'master@gmail.com')
  .trim()
  .toLowerCase();
const SUPER_ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD || 'Yenmin@123';
const SUPER_ADMIN_PHONE = process.env.SEED_ADMIN_PHONE || '9999999999';

const LEGACY_DEMO_EMAILS = [
  'admin@gmail.com',
  'admin@schoolbus.edu',
  'driver@schoolbus.edu',
  'attendant@schoolbus.edu',
  'parent@schoolbus.edu',
];

async function ensureSuperAdmin(schoolId: number): Promise<void> {
  const passwordHash = await bcrypt.hash(SUPER_ADMIN_PASSWORD, 10);

  const [existingRows] = await pool.query<RowDataPacket[]>(
    'SELECT id FROM users WHERE LOWER(email) = ? LIMIT 1',
    [SUPER_ADMIN_EMAIL]
  );

  if (existingRows.length > 0) {
    const superAdminId = Number(existingRows[0].id);
    await pool.query(
      `UPDATE users
       SET full_name = ?,
           role = 'admin',
           password_hash = ?,
           must_change_password = 0,
           is_super_admin = 1,
           is_active = 1
       WHERE id = ?`,
      ['Super Admin', passwordHash, superAdminId]
    );
    return;
  }

  await pool.query<ResultSetHeader>(
    `INSERT INTO users
       (school_id, full_name, email, phone, role, password_hash, must_change_password, is_super_admin, is_active)
     VALUES (?, ?, ?, ?, 'admin', ?, 0, 1, 1)`,
    [schoolId, 'Super Admin', SUPER_ADMIN_EMAIL, SUPER_ADMIN_PHONE, passwordHash]
  );
}

async function removeLegacyDemoSeeds(): Promise<void> {
  const emailsToRemove = LEGACY_DEMO_EMAILS.filter((e) => e !== SUPER_ADMIN_EMAIL);
  if (emailsToRemove.length === 0) return;

  const placeholders = emailsToRemove.map(() => '?').join(', ');
  await pool.query(
    `DELETE FROM users WHERE LOWER(email) IN (${placeholders}) AND is_super_admin = 0`,
    emailsToRemove
  );
}

export async function seedDatabase(): Promise<void> {
  await initializeDatabase();

  const [existingSchools] = await pool.query<RowDataPacket[]>(
    'SELECT id FROM schools ORDER BY id ASC LIMIT 1'
  );

  let schoolId: number;
  if (existingSchools.length > 0) {
    schoolId = Number(existingSchools[0].id);
  } else {
    const [schoolResult] = await pool.query<ResultSetHeader>(
      'INSERT INTO schools (name, campus_name, emergency_phone) VALUES (?, ?, ?)',
      ['Greenfield Public School', 'Main Campus - Anna Nagar', '+91-44-2621-4400']
    );
    schoolId = schoolResult.insertId;
  }

  await removeLegacyDemoSeeds();
  await ensureSuperAdmin(schoolId);

  console.log(
    `Seed completed! Single Super Admin ready: ${SUPER_ADMIN_EMAIL} (password unchanged).`
  );
}

if (require.main === module) {
  seedDatabase()
    .then(() => process.exit(0))
    .catch((error) => {
      console.error('Database seed failed:', error);
      process.exit(1);
    });
}
