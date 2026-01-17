import * as crypto from 'crypto';
import bcrypt from 'bcryptjs';

// Encryption configuration
const ALGORITHM = 'aes-256-gcm';
const KEY_LENGTH = 32;
const IV_LENGTH = 16;
const TAG_LENGTH = 16;
const SALT_ROUNDS = 12;

// Get encryption key from environment or generate one
function getEncryptionKey(): Buffer {
  const key = process.env.ENCRYPTION_KEY;
  if (key) {
    return Buffer.from(key, 'hex');
  }
  
  // In development, generate a key (not recommended for production)
  if (process.env.NODE_ENV === 'development') {
    console.warn('⚠️  Using generated encryption key. Set ENCRYPTION_KEY in production!');
    return crypto.randomBytes(KEY_LENGTH);
  }
  
  throw new Error('ENCRYPTION_KEY environment variable is required in production');
}

const ENCRYPTION_KEY = getEncryptionKey();

/**
 * Encrypt sensitive data at rest (using modern Node.js crypto API)
 */
export function encryptData(text: string): string {
  try {
    const iv = crypto.randomBytes(IV_LENGTH);
    const cipher = crypto.createCipheriv('aes-256-cbc', ENCRYPTION_KEY, iv);
    
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    // Combine iv + encrypted data
    return iv.toString('hex') + ':' + encrypted;
  } catch (error) {
    console.error('Encryption failed:', error);
    throw new Error('Failed to encrypt data');
  }
}

/**
 * Decrypt sensitive data (using modern Node.js crypto API)
 */
export function decryptData(encryptedData: string): string {
  try {
    const parts = encryptedData.split(':');
    if (parts.length !== 2) {
      throw new Error('Invalid encrypted data format');
    }
    
    const iv = Buffer.from(parts[0], 'hex');
    const encrypted = parts[1];
    
    const decipher = crypto.createDecipheriv('aes-256-cbc', ENCRYPTION_KEY, iv);
    
    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    return decrypted;
  } catch (error) {
    console.error('Decryption failed:', error);
    throw new Error('Failed to decrypt data');
  }
}

/**
 * Hash passwords securely
 */
export async function hashPassword(password: string): Promise<string> {
  try {
    return await bcrypt.hash(password, SALT_ROUNDS);
  } catch (error) {
    console.error('Password hashing failed:', error);
    throw new Error('Failed to hash password');
  }
}

/**
 * Verify password against hash
 */
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  try {
    return await bcrypt.compare(password, hash);
  } catch (error) {
    console.error('Password verification failed:', error);
    return false;
  }
}

/**
 * Generate secure random token
 */
export function generateSecureToken(length: number = 32): string {
  return crypto.randomBytes(length).toString('hex');
}

/**
 * Hash sensitive data for indexing (one-way)
 */
export function hashForIndex(data: string): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

/**
 * Create HMAC for data integrity verification
 */
export function createHMAC(data: string, secret?: string): string {
  const hmacSecret = secret || process.env.HMAC_SECRET || 'default-hmac-secret';
  return crypto.createHmac('sha256', hmacSecret).update(data).digest('hex');
}

/**
 * Verify HMAC for data integrity
 */
export function verifyHMAC(data: string, hmac: string, secret?: string): boolean {
  const expectedHmac = createHMAC(data, secret);
  return crypto.timingSafeEqual(Buffer.from(hmac), Buffer.from(expectedHmac));
}

/**
 * Encrypt JSON data
 */
export function encryptJSON(data: any): string {
  return encryptData(JSON.stringify(data));
}

/**
 * Decrypt JSON data
 */
export function decryptJSON<T = any>(encryptedData: string): T {
  const decrypted = decryptData(encryptedData);
  return JSON.parse(decrypted);
}

/**
 * Secure data sanitization for logging
 */
export function sanitizeForLogging(data: any): any {
  if (typeof data !== 'object' || data === null) {
    return '[REDACTED]';
  }
  
  const sensitiveFields = [
    'password', 'token', 'secret', 'key', 'auth', 'credential',
    'email', 'phone', 'ssn', 'credit_card', 'oauth_token'
  ];
  
  const sanitized = { ...data };
  
  for (const key in sanitized) {
    if (sensitiveFields.some(field => key.toLowerCase().includes(field))) {
      sanitized[key] = '[REDACTED]';
    } else if (typeof sanitized[key] === 'object') {
      sanitized[key] = sanitizeForLogging(sanitized[key]);
    }
  }
  
  return sanitized;
}