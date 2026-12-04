import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

interface EnvConfig {
  PORT: number;
  NODE_ENV: string;
  DB_HOST: string;
  DB_PORT: number;
  DB_USER: string;
  DB_PASSWORD: string;
  DB_NAME: string;
  JWT_SECRET: string;
  JWT_EXPIRES_IN: string;
  FRONTEND_URL: string;
  FACE_API_MODE: string;
  FACE_API_BASE_URL: string;
  FACE_API_TIMEOUT_MS: number;
  APP_TIMEZONE: string;
  ADMIN_NAME: string;
  ADMIN_EMAIL: string;
  ADMIN_PASSWORD: string;
}

function getEnv(key: string, defaultValue?: string): string {
  const value = process.env[key];
  if (value !== undefined && value !== '') {
    return value;
  }
  if (defaultValue !== undefined) {
    return defaultValue;
  }
  throw new Error(`Missing required environment variable: ${key}`);
}

export function loadEnv(options?: { allowMissingSecretsForTest?: boolean }): EnvConfig {
  const isTest = options?.allowMissingSecretsForTest || process.env.NODE_ENV === 'test';
  const jwtSecret = isTest
    ? process.env.JWT_SECRET || 'test-only-jwt-secret-key-at-least-32-chars'
    : getEnv('JWT_SECRET');

  if (!isTest && jwtSecret.length < 16) {
    throw new Error('JWT_SECRET must be at least 16 characters long');
  }

  return {
    PORT: Number(getEnv('PORT', '5000')),
    NODE_ENV: getEnv('NODE_ENV', 'development'),
    DB_HOST: getEnv('DB_HOST', 'localhost'),
    DB_PORT: Number(getEnv('DB_PORT', '3306')),
    DB_USER: getEnv('DB_USER', 'root'),
    DB_PASSWORD: process.env.DB_PASSWORD ?? '',
    DB_NAME: getEnv('DB_NAME', 'attendance_db'),
    JWT_SECRET: jwtSecret,
    JWT_EXPIRES_IN: getEnv('JWT_EXPIRES_IN', '8h'),
    FRONTEND_URL: getEnv('FRONTEND_URL', 'http://localhost:5173'),
    FACE_API_MODE: getEnv('FACE_API_MODE', 'local'),
    FACE_API_BASE_URL: getEnv('FACE_API_BASE_URL', 'http://127.0.0.1:8000/api/faces').replace(/\/+$/, ''),
    FACE_API_TIMEOUT_MS: Number(getEnv('FACE_API_TIMEOUT_MS', '30000')),
    APP_TIMEZONE: getEnv('APP_TIMEZONE', 'Asia/Kolkata'),
    ADMIN_NAME: getEnv('ADMIN_NAME', 'Administrator'),
    ADMIN_EMAIL: process.env.ADMIN_EMAIL ?? '',
    ADMIN_PASSWORD: process.env.ADMIN_PASSWORD ?? '',
  };
}

export const env = loadEnv();
