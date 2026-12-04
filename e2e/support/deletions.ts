import { Pool } from 'pg';

export async function failNewDeletionsBeforeWorker() {
  const connectionString = process.env.E2E_DATABASE_URL;
  if (!connectionString) throw new Error('Falta E2E_DATABASE_URL');
  const pool = new Pool({ connectionString });
  try {
    await pool.query(`
      CREATE OR REPLACE FUNCTION e2e_fail_new_deletion() RETURNS trigger AS $$
      BEGIN
        UPDATE "Deletion" SET status = 'FAILED', "errorCode" = 'CLEANUP_FAILED',
          "updatedAt" = now() WHERE id = NEW.id;
        RETURN NULL;
      END;
      $$ LANGUAGE plpgsql
    `);
    await pool.query(`
      CREATE TRIGGER e2e_fail_new_deletion AFTER INSERT ON "Deletion"
      FOR EACH ROW EXECUTE FUNCTION e2e_fail_new_deletion()
    `);
  } catch (error) {
    try {
      await pool.query('DROP TRIGGER IF EXISTS e2e_fail_new_deletion ON "Deletion"');
      await pool.query('DROP FUNCTION IF EXISTS e2e_fail_new_deletion()');
    } finally {
      await pool.end();
    }
    throw error;
  }

  return async () => {
    try {
      await pool.query('DROP TRIGGER IF EXISTS e2e_fail_new_deletion ON "Deletion"');
      await pool.query('DROP FUNCTION IF EXISTS e2e_fail_new_deletion()');
    } finally {
      await pool.end();
    }
  };
}
