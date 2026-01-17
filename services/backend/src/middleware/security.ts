import { Request, Response, NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import { ValidationError, RateLimiter, validateFileUpload } from '../utils/validation';
import { sanitizeForLogging } from '../utils/encryption';

/**
 * Security middleware for data protection and validation
 */

/**
 * Request sanitization middleware
 */
export function sanitizeRequest(req: Request, res: Response, next: NextFunction): void {
  try {
    // Sanitize query parameters
    if (req.query) {
      for (const [key, value] of Object.entries(req.query)) {
        if (typeof value === 'string') {
          // Remove null bytes and control characters
          req.query[key] = value.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
        }
      }
    }
    
    // Sanitize request body
    if (req.body && typeof req.body === 'object') {
      req.body = sanitizeObject(req.body);
    }
    
    next();
  } catch (error) {
    res.status(400).json({
      error: {
        message: 'Invalid request data',
        code: 'INVALID_REQUEST'
      }
    });
  }
}

/**
 * Recursively sanitize object properties
 */
function sanitizeObject(obj: any): any {
  if (obj === null || typeof obj !== 'object') {
    return obj;
  }
  
  if (Array.isArray(obj)) {
    return obj.map(sanitizeObject);
  }
  
  const sanitized: any = {};
  
  for (const [key, value] of Object.entries(obj)) {
    // Skip prototype pollution attempts
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
      continue;
    }
    
    if (typeof value === 'string') {
      // Remove null bytes and control characters except newlines and tabs
      sanitized[key] = value.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
    } else if (typeof value === 'object') {
      sanitized[key] = sanitizeObject(value);
    } else {
      sanitized[key] = value;
    }
  }
  
  return sanitized;
}

/**
 * Content Security Policy middleware
 */
export function setSecurityHeaders(req: Request, res: Response, next: NextFunction): void {
  // Content Security Policy
  res.setHeader('Content-Security-Policy', [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: https:",
    "font-src 'self'",
    "connect-src 'self'",
    "media-src 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'"
  ].join('; '));
  
  // Additional security headers
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  
  // Remove server information
  res.removeHeader('X-Powered-By');
  
  next();
}

/**
 * Rate limiting configurations
 */
export const createRateLimit = (options: {
  windowMs: number;
  max: number;
  message?: string;
  skipSuccessfulRequests?: boolean;
}) => {
  return rateLimit({
    windowMs: options.windowMs,
    max: options.max,
    message: {
      error: {
        message: options.message || 'Too many requests, please try again later',
        code: 'RATE_LIMIT_EXCEEDED'
      }
    },
    skipSuccessfulRequests: options.skipSuccessfulRequests || false,
    standardHeaders: true,
    legacyHeaders: false,
  });
};

// Predefined rate limiters
export const authRateLimit = createRateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // 5 attempts per window
  message: 'Too many authentication attempts, please try again later'
});

export const apiRateLimit = createRateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // 100 requests per window
  message: 'Too many API requests, please try again later'
});

export const uploadRateLimit = createRateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 20, // 20 uploads per hour
  message: 'Too many file uploads, please try again later'
});

/**
 * File upload security middleware
 */
export function validateFileUploadSecurity(
  allowedTypes: string[],
  allowedExtensions: string[],
  maxSize: number = 10 * 1024 * 1024 // 10MB default
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      if (!req.file && !req.files) {
        return next();
      }
      
      const files = req.files ? (Array.isArray(req.files) ? req.files : [req.file]) : [req.file];
      
      for (const file of files) {
        if (file) {
          validateFileUpload(file, {
            maxSize,
            allowedTypes,
            allowedExtensions
          });
        }
      }
      
      next();
    } catch (error) {
      if (error instanceof ValidationError) {
        res.status(400).json({
          error: {
            message: error.message,
            code: error.code,
            field: error.field
          }
        });
      } else {
        res.status(400).json({
          error: {
            message: 'File validation failed',
            code: 'FILE_VALIDATION_ERROR'
          }
        });
      }
    }
  };
}

/**
 * Request size limiting middleware
 */
export function limitRequestSize(maxSize: number = 10 * 1024 * 1024) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const contentLength = parseInt(req.headers['content-length'] || '0');
    
    if (contentLength > maxSize) {
      res.status(413).json({
        error: {
          message: 'Request entity too large',
          code: 'REQUEST_TOO_LARGE',
          maxSize
        }
      });
      return;
    }
    
    next();
  };
}

/**
 * IP whitelist middleware
 */
export function ipWhitelist(allowedIPs: string[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const clientIP = req.ip || req.connection.remoteAddress || req.headers['x-forwarded-for'];
    
    if (!clientIP || !allowedIPs.includes(clientIP as string)) {
      res.status(403).json({
        error: {
          message: 'Access denied from this IP address',
          code: 'IP_NOT_ALLOWED'
        }
      });
      return;
    }
    
    next();
  };
}

/**
 * Request logging middleware with sensitive data protection
 */
export function secureRequestLogging(req: Request, res: Response, next: NextFunction): void {
  const startTime = Date.now();
  
  // Log request (sanitized)
  const logData = {
    method: req.method,
    url: req.url,
    ip: req.ip,
    userAgent: req.headers['user-agent'],
    timestamp: new Date().toISOString(),
    body: sanitizeForLogging(req.body),
    query: sanitizeForLogging(req.query)
  };
  
  console.log('📥 Request:', JSON.stringify(logData));
  
  // Log response
  const originalSend = res.send;
  res.send = function(body) {
    const duration = Date.now() - startTime;
    
    console.log('📤 Response:', JSON.stringify({
      method: req.method,
      url: req.url,
      statusCode: res.statusCode,
      duration: `${duration}ms`,
      timestamp: new Date().toISOString()
    }));
    
    return originalSend.call(this, body);
  };
  
  next();
}

/**
 * CORS security middleware
 */
export function secureCORS(allowedOrigins: string[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const origin = req.headers.origin;
    
    if (origin && allowedOrigins.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
    }
    
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Max-Age', '86400'); // 24 hours
    
    if (req.method === 'OPTIONS') {
      res.status(200).end();
      return;
    }
    
    next();
  };
}

/**
 * SQL injection protection middleware
 */
export function preventSQLInjection(req: Request, res: Response, next: NextFunction): void {
  const sqlInjectionPatterns = [
    /(\b(SELECT|INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|EXEC|UNION|SCRIPT)\b)/i,
    /(--|\/\*|\*\/|;|'|"|`)/,
    /(\bOR\b|\bAND\b).*?[=<>]/i,
    /\b(WAITFOR|DELAY)\b/i
  ];
  
  const checkForSQLInjection = (value: any): boolean => {
    if (typeof value === 'string') {
      return sqlInjectionPatterns.some(pattern => pattern.test(value));
    }
    if (typeof value === 'object' && value !== null) {
      return Object.values(value).some(checkForSQLInjection);
    }
    return false;
  };
  
  // Check query parameters
  if (req.query && checkForSQLInjection(req.query)) {
    res.status(400).json({
      error: {
        message: 'Potentially malicious query detected',
        code: 'MALICIOUS_QUERY'
      }
    });
    return;
  }
  
  // Check request body
  if (req.body && checkForSQLInjection(req.body)) {
    res.status(400).json({
      error: {
        message: 'Potentially malicious request detected',
        code: 'MALICIOUS_REQUEST'
      }
    });
    return;
  }
  
  next();
}

/**
 * Error handling middleware with secure error messages
 */
export function secureErrorHandler(err: any, req: Request, res: Response, next: NextFunction): void {
  // Log full error details (server-side only)
  console.error('🚨 Error:', {
    message: err.message,
    stack: err.stack,
    url: req.url,
    method: req.method,
    ip: req.ip,
    timestamp: new Date().toISOString()
  });
  
  // Send sanitized error response
  let statusCode = err.statusCode || err.status || 500;
  let message = 'Internal server error';
  let code = 'INTERNAL_ERROR';
  
  if (err instanceof ValidationError) {
    statusCode = 400;
    message = err.message;
    code = err.code;
  } else if (err.name === 'SequelizeValidationError') {
    statusCode = 400;
    message = 'Validation error';
    code = 'VALIDATION_ERROR';
  } else if (err.name === 'SequelizeUniqueConstraintError') {
    statusCode = 409;
    message = 'Resource already exists';
    code = 'DUPLICATE_RESOURCE';
  } else if (statusCode === 404) {
    message = 'Resource not found';
    code = 'NOT_FOUND';
  } else if (statusCode === 401) {
    message = 'Authentication required';
    code = 'UNAUTHORIZED';
  } else if (statusCode === 403) {
    message = 'Access denied';
    code = 'FORBIDDEN';
  }
  
  // Don't expose internal errors in production
  if (process.env.NODE_ENV === 'production' && statusCode >= 500) {
    message = 'Internal server error';
    code = 'INTERNAL_ERROR';
  }
  
  res.status(statusCode).json({
    error: {
      message,
      code,
      timestamp: new Date().toISOString()
    }
  });
}