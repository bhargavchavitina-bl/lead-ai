import crypto from 'node:crypto';
import { env } from '../config/env.js';

/**
 * Derive a 32-byte AES-256 encryption key from TOKEN_ENCRYPTION_KEY (or JWT_SECRET fallback in non-production).
 */
function resolveAesKey() {
  const raw = env.tokenEncryptionKey || env.jwtSecret;
  return crypto.createHash('sha256').update(String(raw), 'utf8').digest();
}

export function encryptSecret(plaintext) {
  if (!plaintext) {
    return { ciphertext: null, iv: null, tag: null };
  }
  const key = resolveAesKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(String(plaintext), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    ciphertext: encrypted.toString('base64'),
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
  };
}

export function decryptSecret(ciphertext, ivB64, tagB64) {
  if (!ciphertext || !ivB64 || !tagB64) return null;
  const key = resolveAesKey();
  const iv = Buffer.from(ivB64, 'base64');
  const tag = Buffer.from(tagB64, 'base64');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(ciphertext, 'base64')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

export function encryptTokenString(plaintext) {
  if (!plaintext) return null;
  const { ciphertext, iv, tag } = encryptSecret(plaintext);
  return `${iv}.${tag}.${ciphertext}`;
}

export function decryptTokenString(packed) {
  if (!packed || typeof packed !== 'string') return null;
  const parts = packed.split('.');
  if (parts.length !== 3) return null;
  return decryptSecret(parts[2], parts[0], parts[1]);
}
