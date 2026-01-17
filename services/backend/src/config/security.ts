/**
 * Security configuration and constants
 */

export const SECURITY_CONFIG = {
  // Encryption settings
  encryption: {
    algorithm: 'aes-256-gcm',
    keyLength: 32,
    ivLength: 16,
    tagLength: 16,
    saltRounds: 12
  },
  
  // Rate limiting
  rateLimits: {
    auth: {
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: 5 // 5 attempts per window
    },
    api: {
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: 100 // 100 requests per window
    },
    upload: {
      windowMs: 60 * 60 * 1000, // 1 hour
      max: 20 // 20 uploads per hour
    }
  },
  
  // File upload limits
  fileUpload: {
    maxSize: 10 * 1024 * 1024, // 10MB
    allowedImageTypes: [
      'image/jpeg',
      'image/png',
      'image/gif',
      'image/webp',
      'image/svg+xml'
    ],
    allowedImageExtensions: ['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg'],
    allowedAudioTypes: [
      'audio/mpeg',
      'audio/wav',
      'audio/ogg',
      'audio/mp4'
    ],
    allowedAudioExtensions: ['mp3', 'wav', 'ogg', 'm4a'],
    allowedDocumentTypes: [
      'application/pdf',
      'text/plain',
      'application/json'
    ],
    allowedDocumentExtensions: ['pdf', 'txt', 'json']
  },
  
  // Password requirements
  password: {
    minLength: 8,
    maxLength: 128,
    requireLowercase: true,
    requireUppercase: true,
    requireNumbers: true,
    requireSpecialChars: true,
    specialChars: '!@#$%^&*()_+-=[]{}|;:,.<>?'
  },
  
  // Session settings
  session: {
    maxAge: 24 * 60 * 60 * 1000, // 24 hours
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    sameSite: 'strict' as const
  },
  
  // JWT settings
  jwt: {
    accessTokenExpiry: '15m',
    refreshTokenExpiry: '7d',
    issuer: 'campus-content-co-creator',
    audience: 'campus-content-users'
  },
  
  // CORS settings
  cors: {
    allowedOrigins: [
      process.env.FRONTEND_URL || 'http://localhost:3000',
      'http://localhost:3000',
      'https://localhost:3000'
    ],
    allowedMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-Requested-With',
      'X-API-Key'
    ],
    credentials: true,
    maxAge: 86400 // 24 hours
  },
  
  // Content Security Policy
  csp: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:', 'https:'],
      fontSrc: ["'self'"],
      connectSrc: ["'self'"],
      mediaSrc: ["'self'"],
      objectSrc: ["'none'"],
      frameAncestors: ["'none'"]
    }
  },
  
  // Backup settings
  backup: {
    enabled: process.env.BACKUP_ENABLED === 'true',
    schedule: process.env.BACKUP_SCHEDULE || '0 2 * * *', // Daily at 2 AM
    retention: parseInt(process.env.BACKUP_RETENTION || '7'), // 7 days
    compression: true,
    includeData: true,
    outputDir: process.env.BACKUP_DIR || './backups'
  },
  
  // Audit logging
  audit: {
    enabled: process.env.AUDIT_LOGGING === 'true',
    logLevel: process.env.LOG_LEVEL || 'info',
    sensitiveFields: [
      'password',
      'token',
      'secret',
      'key',
      'auth',
      'credential',
      'oauth_token',
      'refresh_token',
      'access_token'
    ]
  },
  
  // Data retention
  dataRetention: {
    // Delete inactive users after 2 years
    inactiveUserDays: 730,
    // Delete old audit logs after 1 year
    auditLogDays: 365,
    // Delete temporary files after 24 hours
    tempFilesHours: 24,
    // Delete failed login attempts after 30 days
    failedLoginDays: 30
  },
  
  // IP restrictions
  ipRestrictions: {
    enabled: process.env.IP_RESTRICTIONS_ENABLED === 'true',
    whitelist: process.env.IP_WHITELIST?.split(',') || [],
    blacklist: process.env.IP_BLACKLIST?.split(',') || []
  },
  
  // API security
  api: {
    requireApiKey: process.env.REQUIRE_API_KEY === 'true',
    apiKeyHeader: 'X-API-Key',
    maxRequestSize: 10 * 1024 * 1024, // 10MB
    timeout: 30000 // 30 seconds
  }
};

/**
 * Validate security configuration
 */
export function validateSecurityConfig(): void {
  const errors: string[] = [];
  
  // Check required environment variables
  if (process.env.NODE_ENV === 'production') {
    if (!process.env.JWT_SECRET) {
      errors.push('JWT_SECRET is required in production');
    }
    
    if (!process.env.ENCRYPTION_KEY) {
      errors.push('ENCRYPTION_KEY is required in production');
    }
    
    if (!process.env.SESSION_SECRET) {
      errors.push('SESSION_SECRET is required in production');
    }
    
    if (!process.env.DATABASE_URL) {
      errors.push('DATABASE_URL is required in production');
    }
  }
  
  // Validate JWT secret length
  if (process.env.JWT_SECRET && process.env.JWT_SECRET.length < 32) {
    errors.push('JWT_SECRET must be at least 32 characters long');
  }
  
  // Validate encryption key
  if (process.env.ENCRYPTION_KEY) {
    try {
      const key = Buffer.from(process.env.ENCRYPTION_KEY, 'hex');
      if (key.length !== SECURITY_CONFIG.encryption.keyLength) {
        errors.push(`ENCRYPTION_KEY must be ${SECURITY_CONFIG.encryption.keyLength} bytes (${SECURITY_CONFIG.encryption.keyLength * 2} hex characters)`);
      }
    } catch (error) {
      errors.push('ENCRYPTION_KEY must be a valid hex string');
    }
  }
  
  if (errors.length > 0) {
    console.error('❌ Security configuration errors:');
    errors.forEach(error => console.error(`  - ${error}`));
    throw new Error('Invalid security configuration');
  }
  
  console.log('✅ Security configuration validated');
}

/**
 * Get environment-specific security settings
 */
export function getSecuritySettings() {
  const isDevelopment = process.env.NODE_ENV === 'development';
  const isProduction = process.env.NODE_ENV === 'production';
  
  return {
    ...SECURITY_CONFIG,
    
    // Adjust settings based on environment
    session: {
      ...SECURITY_CONFIG.session,
      secure: isProduction,
      sameSite: isProduction ? 'strict' : 'lax'
    },
    
    cors: {
      ...SECURITY_CONFIG.cors,
      allowedOrigins: isDevelopment 
        ? [...SECURITY_CONFIG.cors.allowedOrigins, 'http://localhost:3001']
        : SECURITY_CONFIG.cors.allowedOrigins
    },
    
    rateLimits: {
      ...SECURITY_CONFIG.rateLimits,
      // More lenient in development
      api: {
        ...SECURITY_CONFIG.rateLimits.api,
        max: isDevelopment ? 1000 : SECURITY_CONFIG.rateLimits.api.max
      }
    }
  };
}