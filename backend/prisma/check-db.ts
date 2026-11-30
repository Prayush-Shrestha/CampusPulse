import {
  checkDatabaseConnection,
  disconnectDatabase,
} from '../src/config/prisma.js';
import { env } from '../src/config/env.js';

const databaseUrl = new URL(env.DATABASE_URL);
const databaseLabel = `${databaseUrl.hostname}:${databaseUrl.port || '5432'}${databaseUrl.pathname}`;

const main = async (): Promise<void> => {
  const startedAt = Date.now();
  await checkDatabaseConnection();
  console.log(`Database connection OK: ${databaseLabel} (${Date.now() - startedAt}ms)`);
};

main()
  .catch((error: unknown) => {
    console.error('Database connection failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDatabase();
  });
