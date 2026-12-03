import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { validateEnv } from '../validators/env.validator.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Resolve server/.env explicitly so startup works from either repo root or server/.
dotenv.config({
  path: path.resolve(__dirname, '../../.env'),
  quiet: true,
});

export const env = validateEnv(process.env);
