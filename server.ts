import 'dotenv/config';
import { createApp } from './server/app.ts';
import { logger } from './server/logger.ts';

const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  const { app, db, router, authConfig } = await createApp();

  if (authConfig.misconfigured) {
    logger.warn(
      'Production mode started without DESK_ACCESS_PASSWORD or DESK_USERS. Protected routes will fail closed with 503 until configured.',
    );
  }

  const aiStatus = router.getStatus();
  logger.info('AI provider router initialized', {
    mode: aiStatus.mode,
    availableProviders: aiStatus.availableProviders,
  });

  const server = app.listen(PORT, '0.0.0.0', () => {
    logger.info(`Taraba Progress Desk listening on http://0.0.0.0:${PORT}`, { port: PORT });
  });

  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info(`Received ${signal}; shutting down gracefully.`);
    server.close(() => {
      try {
        db.close();
      } catch (err) {
        logger.error('Error closing SQLite database', {
          error: err instanceof Error ? err.message : String(err),
        });
      }
      process.exit(0);
    });
    setTimeout(() => {
      logger.error('Forced shutdown after timeout.');
      process.exit(1);
    }, 10_000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

startServer().catch((err) => {
  logger.error('Failed to start server', {
    error: err instanceof Error ? err.message : String(err),
  });
  process.exit(1);
});
