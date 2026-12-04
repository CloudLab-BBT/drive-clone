import { Pool } from 'pg';

export async function markDeletionFailed(id: string) {
  const connectionString = process.env.E2E_DATABASE_URL;
  if (!connectionString) throw new Error('Falta E2E_DATABASE_URL');
  const pool = new Pool({ connectionString });
  try {
    const result = await pool.query(
      `UPDATE "Deletion" SET status = 'FAILED', "errorCode" = 'CLEANUP_FAILED',
        "attemptId" = NULL, "leaseUntil" = NULL, "updatedAt" = now() WHERE id = $1`,
      [id],
    );
    if (result.rowCount !== 1) throw new Error(`No se encontró la eliminación ${id}`);
  } finally {
    await pool.end();
  }
}
