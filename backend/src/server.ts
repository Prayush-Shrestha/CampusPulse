import { createServer } from 'node:http';
import app from './app.js';
import { env } from './config/env.js';

const server = createServer(app);

server.listen(env.PORT, () => {
  console.log(
    `CampusPulse API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`,
  );
});

server.on('error', (error) => {
  console.error('HTTP server error:', error);
  process.exit(1);
});

const shutdown = (signal: string) => {
  console.log(`\n${signal} received. Shutting down gracefully...`);

  server.close((error) => {
    if (error) {
      console.error('Error while closing the HTTP server:', error);
      process.exit(1);
    }

    process.exit(0);
  });

  setTimeout(() => {
    console.error('Forced shutdown after timeout');
    process.exit(1);
  }, 10_000).unref();
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled promise rejection:', reason);
});

process.on('uncaughtException', (error) => {
  console.error('Uncaught exception:', error);
  shutdown('SIGTERM');
});
