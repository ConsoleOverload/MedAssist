import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { ENV } from './config/env.js';
import { errorHandler } from './middleware/errorHandler.js';
import { requestLogger } from './middleware/requestLogger.js';
import apiRouter from './routes/apiRouter.js';
import { sendError } from './utils/response.js';

const CLIENT_DIST = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');
const LOCAL_ORIGIN = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

const isAllowedOrigin = (origin) =>
  !origin || ENV.CORS_ORIGINS.includes(origin) || (!ENV.isProduction && LOCAL_ORIGIN.test(origin));

export const createApp = () => {
  const app = express();
  app.set('trust proxy', ENV.TRUST_PROXY); // needed for correct client IPs in the audit trail
  app.set('query parser', 'simple'); // plain strings only, so ?field[$ne]=x cannot reach MongoDB

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: {
        directives: {
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com'],
          imgSrc: ["'self'", 'data:', 'https:'],
          upgradeInsecureRequests: null,
        },
      },
    })
  );
  app.use(
    cors({
      origin: (origin, callback) => callback(null, isAllowedOrigin(origin)),
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );
  app.use(
    compression({
      // Sign-in responses carry tokens, which should not share a compressed body with user input.
      // Live updates must leave at once instead of waiting in a compression buffer.
      // `originalUrl`, because routers shorten `req.path` before this runs.
      filter: (req, res) =>
        !/^\/api(\/v1)?\/(auth|events)\b/.test(req.originalUrl) && compression.filter(req, res),
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  app.use(requestLogger);

  // Responses contain health records and must not be kept by browsers or proxies.
  app.use('/api', (req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  app.use('/api/v1', apiRouter);
  app.use('/api', apiRouter);
  app.use('/api', (req, res) => sendError(res, 'This API address does not exist.', 404));

  // In a single-server deployment, everything outside /api belongs to the React app.
  if (ENV.isProduction && fs.existsSync(CLIENT_DIST)) {
    // Files in /assets have a content hash in their name, so they can be cached for good.
    app.use('/assets', express.static(path.join(CLIENT_DIST, 'assets'), { immutable: true, maxAge: '1y' }));
    app.use('/assets', (req, res) => sendError(res, 'Not found', 404));
    app.use(express.static(CLIENT_DIST));
    app.get('*', (req, res) => res.sendFile(path.join(CLIENT_DIST, 'index.html')));
  } else {
    app.get('/', (req, res) => res.json({ name: 'MedAssist API', health: '/api/v1/health' }));
  }

  app.use((req, res) => sendError(res, 'Not found', 404));
  app.use(errorHandler);
  return app;
};
