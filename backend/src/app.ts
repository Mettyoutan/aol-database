import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { verifyDbConnection } from './config/db.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

import authRouter from './routes/auth.js';
import searchRouter from './routes/search.js';
import shipmentsRouter from './routes/shipments.js';
import routesRouter from './routes/routes.js';
import carriersRouter from './routes/carriers.js';
import warehousesRouter from './routes/warehouses.js';
import locationsRouter from './routes/locations.js';
import referencesRouter from './routes/references.js';
import mapRouter from './routes/map.js';
import analyticsRouter from './routes/analytics.js';

export function createApp() {
  const app = express();

  const allowedOrigins = env.CORS_ORIGIN.split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.use(helmet());
  app.use(
    cors({
      origin: allowedOrigins.length === 1 ? allowedOrigins[0] : allowedOrigins,
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  app.get('/api/health', async (_req, res) => {
    await verifyDbConnection();
    res.json({
      status: 'ok',
      database: env.DB_NAME,
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/search', searchRouter);
  app.use('/api/shipments', shipmentsRouter);
  app.use('/api/routes', routesRouter);
  app.use('/api/carriers', carriersRouter);
  app.use('/api/warehouses', warehousesRouter);
  app.use('/api/locations', locationsRouter);
  app.use('/api/references', referencesRouter);
  app.use('/api/map', mapRouter);
  app.use('/api/analytics', analyticsRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

