import { createApp } from './app.js';
import { env } from './config/env.js';
import { pool, verifyDbConnection } from './config/db.js';

async function bootstrap(): Promise<void> {
  await verifyDbConnection();
  const app = createApp();

  const server = app.listen(env.PORT, () => {
    console.log(
      `Logistics API server listening on http://localhost:${env.PORT} (${env.NODE_ENV})`,
    );
  });

  const shutdown = async (signal: string) => {
    console.log(`Received ${signal}, shutting down gracefully...`);
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
