import crypto from 'crypto';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const NODE_ENV = process.env.NODE_ENV || 'development';
const isProduction = NODE_ENV === 'production';

// Production must supply real secrets. Elsewhere we generate throwaway ones, so sessions
// simply end when the server restarts unless they are set in .env.
const readSecret = (name) => {
  const value = process.env[name];
  if (isProduction && (!value || value.length < 32)) {
    throw new Error(`${name} must be set to at least 32 characters in production.`);
  }
  if (!value) {
    if (NODE_ENV === 'development') {
      console.warn(`[Config] ${name} is not set; using a temporary one. Sign-ins will reset on restart.`);
    }
    return crypto.randomBytes(48).toString('hex');
  }
  return value;
};

// Without a key nothing would protect the audit trail, so production has to opt out on purpose.
const readSealKey = () => {
  const key = process.env.AUDIT_SEAL_KEY || '';
  const isOptedOut = process.env.FEATURE_AUDIT_SEALS?.trim().toLowerCase() === 'false';
  if (isProduction && !key && !isOptedOut) {
    throw new Error('AUDIT_SEAL_KEY must be set in production, or set FEATURE_AUDIT_SEALS=false.');
  }
  return key;
};

export const ENV = Object.freeze({
  NODE_ENV,
  isProduction,
  PORT: parseInt(process.env.PORT || '5001', 10),
  MONGO_URI: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/medassist',

  JWT_SECRET: readSecret('JWT_SECRET'),
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '1d',
  REFRESH_TOKEN_SECRET: readSecret('REFRESH_TOKEN_SECRET'),
  REFRESH_TOKEN_DAYS: parseInt(process.env.REFRESH_TOKEN_EXPIRES_IN || '7', 10),

  CORS_ORIGINS: (process.env.CORS_ORIGIN || 'http://localhost:3000')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean),
  COOKIE_SAME_SITE: process.env.COOKIE_SAME_SITE || 'lax',
  TRUST_PROXY: parseInt(process.env.TRUST_PROXY || (isProduction ? '1' : '0'), 10),
  AUTH_RATE_LIMIT: parseInt(process.env.AUTH_RATE_LIMIT || '20', 10),
  API_RATE_LIMIT: parseInt(process.env.API_RATE_LIMIT || '3000', 10),

  CLINIC_TIMEZONE:
    process.env.CLINIC_TIMEZONE || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',

  AUDIT_SEAL_KEY: readSealKey(),
  CRITICAL_REMINDER_MINUTES: parseInt(process.env.CRITICAL_REMINDER_MINUTES || '30', 10),
  CRITICAL_ESCALATION_MINUTES: parseInt(process.env.CRITICAL_ESCALATION_MINUTES || '60', 10),

  GEMINI_API_KEY: process.env.GEMINI_API_KEY || '',
  GEMINI_MODEL: process.env.GEMINI_MODEL || 'gemini-flash-latest',
});
