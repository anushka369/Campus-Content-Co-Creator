import validator from 'validator';
import sanitizeHtml from 'sanitize-html';

/**
 * Data validation and sanitization utilities
 */

// Common validation patterns
const PATTERNS = {
  UUID: /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
  SLUG: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
  USERNAME: /^[a-zA-Z0-9_-]{3,30}$/,
  PHONE: /^\+?[1-9]\d{1,14}$/,
  HEX_COLOR: /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/,
  SAFE_FILENAME: /^[a-zA-Z0-9._-]+$/
};

/**
 * Validation error class
 */
export class ValidationError extends Error {
  public field: string;
  public code: string;
  
  constructor(message: string, field: string, code: string = 'VALIDATION_ERROR') {
    super(message);
    this.name = 'ValidationError';
    this.field = field;
    this.code = code;
  }
}

/**
 * Validate email address
 */
export function validateEmail(email: string): boolean {
  return validator.isEmail(email) && email.length <= 254;
}

/**
 * Validate and sanitize email
 */
export function sanitizeEmail(email: string): string {
  const sanitized = validator.normalizeEmail(email.trim().toLowerCase());
  if (!sanitized || !validateEmail(sanitized)) {
    throw new ValidationError('Invalid email format', 'email', 'INVALID_EMAIL');
  }
  return sanitized;
}

/**
 * Validate UUID
 */
export function validateUUID(uuid: string): boolean {
  return PATTERNS.UUID.test(uuid);
}

/**
 * Validate and sanitize URL
 */
export function sanitizeURL(url: string): string {
  const trimmed = url.trim();
  if (!validator.isURL(trimmed, { 
    protocols: ['http', 'https'],
    require_protocol: true,
    require_valid_protocol: true
  })) {
    throw new ValidationError('Invalid URL format', 'url', 'INVALID_URL');
  }
  return trimmed;
}

/**
 * Validate password strength
 */
export function validatePassword(password: string): { isValid: boolean; errors: string[] } {
  const errors: string[] = [];
  
  if (password.length < 8) {
    errors.push('Password must be at least 8 characters long');
  }
  
  if (password.length > 128) {
    errors.push('Password must be less than 128 characters');
  }
  
  if (!/[a-z]/.test(password)) {
    errors.push('Password must contain at least one lowercase letter');
  }
  
  if (!/[A-Z]/.test(password)) {
    errors.push('Password must contain at least one uppercase letter');
  }
  
  if (!/\d/.test(password)) {
    errors.push('Password must contain at least one number');
  }
  
  if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
    errors.push('Password must contain at least one special character');
  }
  
  return {
    isValid: errors.length === 0,
    errors
  };
}

/**
 * Sanitize HTML content
 */
export function sanitizeHTML(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: ['b', 'i', 'em', 'strong', 'a', 'p', 'br', 'ul', 'ol', 'li'],
    allowedAttributes: {
      'a': ['href', 'title']
    },
    allowedSchemes: ['http', 'https', 'mailto']
  });
}

/**
 * Sanitize text input (remove dangerous characters)
 */
export function sanitizeText(text: string, maxLength: number = 1000): string {
  if (typeof text !== 'string') {
    throw new ValidationError('Input must be a string', 'text', 'INVALID_TYPE');
  }
  
  // Remove null bytes and control characters except newlines and tabs
  const sanitized = text.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
  
  if (sanitized.length > maxLength) {
    throw new ValidationError(`Text exceeds maximum length of ${maxLength}`, 'text', 'TEXT_TOO_LONG');
  }
  
  return sanitized.trim();
}

/**
 * Validate and sanitize filename
 */
export function sanitizeFilename(filename: string): string {
  const sanitized = filename.replace(/[^a-zA-Z0-9._-]/g, '_');
  
  if (!PATTERNS.SAFE_FILENAME.test(sanitized)) {
    throw new ValidationError('Invalid filename format', 'filename', 'INVALID_FILENAME');
  }
  
  if (sanitized.length > 255) {
    throw new ValidationError('Filename too long', 'filename', 'FILENAME_TOO_LONG');
  }
  
  return sanitized;
}

/**
 * Validate hex color
 */
export function validateHexColor(color: string): boolean {
  return PATTERNS.HEX_COLOR.test(color);
}

/**
 * Validate phone number
 */
export function validatePhoneNumber(phone: string): boolean {
  return PATTERNS.PHONE.test(phone);
}

/**
 * Sanitize and validate JSON input
 */
export function sanitizeJSON(jsonString: string, maxSize: number = 10000): any {
  if (jsonString.length > maxSize) {
    throw new ValidationError(`JSON exceeds maximum size of ${maxSize} bytes`, 'json', 'JSON_TOO_LARGE');
  }
  
  try {
    const parsed = JSON.parse(jsonString);
    
    // Prevent prototype pollution
    if (parsed && typeof parsed === 'object') {
      delete parsed.__proto__;
      delete parsed.constructor;
      delete parsed.prototype;
    }
    
    return parsed;
  } catch (error) {
    throw new ValidationError('Invalid JSON format', 'json', 'INVALID_JSON');
  }
}

/**
 * Validate file upload
 */
export interface FileValidationOptions {
  maxSize: number;
  allowedTypes: string[];
  allowedExtensions: string[];
}

export function validateFileUpload(
  file: { mimetype: string; size: number; originalname: string },
  options: FileValidationOptions
): void {
  // Check file size
  if (file.size > options.maxSize) {
    throw new ValidationError(
      `File size exceeds maximum of ${options.maxSize} bytes`,
      'file',
      'FILE_TOO_LARGE'
    );
  }
  
  // Check MIME type
  if (!options.allowedTypes.includes(file.mimetype)) {
    throw new ValidationError(
      `File type ${file.mimetype} is not allowed`,
      'file',
      'INVALID_FILE_TYPE'
    );
  }
  
  // Check file extension
  const extension = file.originalname.split('.').pop()?.toLowerCase();
  if (!extension || !options.allowedExtensions.includes(extension)) {
    throw new ValidationError(
      `File extension .${extension} is not allowed`,
      'file',
      'INVALID_FILE_EXTENSION'
    );
  }
}

/**
 * Rate limiting validation
 */
export class RateLimiter {
  private attempts: Map<string, { count: number; resetTime: number }> = new Map();
  
  constructor(
    private maxAttempts: number = 5,
    private windowMs: number = 15 * 60 * 1000 // 15 minutes
  ) {}
  
  public isAllowed(identifier: string): boolean {
    const now = Date.now();
    const record = this.attempts.get(identifier);
    
    if (!record || now > record.resetTime) {
      this.attempts.set(identifier, { count: 1, resetTime: now + this.windowMs });
      return true;
    }
    
    if (record.count >= this.maxAttempts) {
      return false;
    }
    
    record.count++;
    return true;
  }
  
  public getRemainingAttempts(identifier: string): number {
    const record = this.attempts.get(identifier);
    if (!record || Date.now() > record.resetTime) {
      return this.maxAttempts;
    }
    return Math.max(0, this.maxAttempts - record.count);
  }
  
  public reset(identifier: string): void {
    this.attempts.delete(identifier);
  }
}

/**
 * Input sanitization middleware helper
 */
export function createSanitizationRules(rules: Record<string, any>) {
  return (data: any): any => {
    const sanitized: any = {};
    
    for (const [key, rule] of Object.entries(rules)) {
      if (data[key] !== undefined) {
        try {
          if (rule.type === 'email') {
            sanitized[key] = sanitizeEmail(data[key]);
          } else if (rule.type === 'text') {
            sanitized[key] = sanitizeText(data[key], rule.maxLength);
          } else if (rule.type === 'html') {
            sanitized[key] = sanitizeHTML(data[key]);
          } else if (rule.type === 'url') {
            sanitized[key] = sanitizeURL(data[key]);
          } else if (rule.type === 'filename') {
            sanitized[key] = sanitizeFilename(data[key]);
          } else {
            sanitized[key] = data[key];
          }
        } catch (error) {
          if (error instanceof ValidationError) {
            throw error;
          }
          throw new ValidationError(`Validation failed for field ${key}`, key);
        }
      } else if (rule.required) {
        throw new ValidationError(`Field ${key} is required`, key, 'REQUIRED_FIELD');
      }
    }
    
    return sanitized;
  };
}