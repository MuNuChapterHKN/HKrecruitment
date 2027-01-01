import { db } from '@/db';
import { sql } from 'drizzle-orm';
import { runHealthCheck } from './runner';

export async function checkDatabase() {
  return runHealthCheck('database', 'passive', async () => {
    try {
      await db.transaction(async (tx) => {
        await tx.execute(sql`SET TRANSACTION READ ONLY`);
        await tx.execute(sql`SET LOCAL statement_timeout = '5000ms'`);
        await tx.execute(sql`SELECT 1`);
      });

      return {
        status: 'healthy',
        code: 'database_connected',
      };
    } catch {
      return {
        status: 'unhealthy',
        code: 'database_connection_failed',
      };
    }
  });
}
