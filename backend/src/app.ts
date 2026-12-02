import cookieParser from 'cookie-parser';
import cors from 'cors';
import type { CorsOptions } from 'cors';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { env } from './config/env.js';
import { errorHandler } from './middleware/error-handler.js';
import { notFoundHandler } from './middleware/not-found.js';
import { apiRouter } from './routes/index.js';
import { ApiError } from './utils/ApiError.js';
import { sendSuccess } from './utils/response.js';
import { uploadDirectory } from './utils/uploads.js';

const app = express();

app.disable('x-powered-by');

if (env.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}

const normalizeOrigin = (origin: string) => origin.trim().replace(/\/+$/, '');

const allowedOrigins = new Set(
  env.FRONTEND_URL.split(',')
    .map(normalizeOrigin)
    .filter(Boolean),
);

if (env.NODE_ENV !== 'production') {
  allowedOrigins.add('http://localhost:3000');
  allowedOrigins.add('http://127.0.0.1:3000');
}

const corsOptions: CorsOptions = {
  origin(origin, callback) {
    if (!origin || allowedOrigins.has(origin)) {
      callback(null, true);
      return;
    }

    callback(new ApiError(403, 'Origin is not allowed by CORS'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  exposedHeaders: ['Content-Disposition'],
};

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors(corsOptions));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(cookieParser());

const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: () => env.NODE_ENV === 'test',
  message: {
    success: false,
    message: 'Too many requests, please try again later',
    errors: [],
  },
});

app.use(globalLimiter);

if (env.NODE_ENV === 'development') {
  app.use((req, res, next) => {
    const startedAt = Date.now();

    res.on('finish', () => {
      const duration = Date.now() - startedAt;
      console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${duration}ms`);
    });

    next();
  });
}

app.get('/', (_req, res) => {
  return sendSuccess(
    res,
    { name: 'CampusPulse API', version: 'v1' },
    'CampusPulse API',
  );
});

app.get('/health', (_req, res) => {
  return sendSuccess(
    res,
    {
      status: 'ok',
      timestamp: new Date().toISOString(),
      uptime: Math.round(process.uptime()),
      environment: env.NODE_ENV,
    },
    'CampusPulse API is healthy',
  );
});

app.use('/api/v1', apiRouter);

app.use('/uploads', express.static(uploadDirectory, { maxAge: '1d' }));

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
