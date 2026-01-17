import { Request, Response, NextFunction } from 'express';
import { verifyAccessToken, extractTokenFromHeader, JWTPayload } from '../utils/jwt';
import User, { UserRole } from '../models/User';

/**
 * Authentication middleware - verifies JWT token
 */
export async function authenticateToken(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const token = extractTokenFromHeader(req.headers.authorization);
    
    if (!token) {
      res.status(401).json({
        error: {
          message: 'Access token required',
          code: 'MISSING_TOKEN',
        },
      });
      return;
    }

    // Verify token
    const payload = verifyAccessToken(token);
    
    // Get user from database to ensure they still exist and are active
    const user = await User.findByPk(payload.userId);
    
    if (!user || !user.is_active) {
      res.status(401).json({
        error: {
          message: 'Invalid or inactive user',
          code: 'INVALID_USER',
        },
      });
      return;
    }

    // Attach user and payload to request
    req.user = user;
    req.tokenPayload = payload;
    
    next();
  } catch (error) {
    console.error('Authentication error:', error);
    
    let message = 'Authentication failed';
    let code = 'AUTH_FAILED';
    
    if (error instanceof Error) {
      if (error.message === 'Token expired') {
        message = 'Access token expired';
        code = 'TOKEN_EXPIRED';
      } else if (error.message === 'Invalid token') {
        message = 'Invalid access token';
        code = 'INVALID_TOKEN';
      }
    }
    
    res.status(401).json({
      error: {
        message,
        code,
      },
    });
  }
}

/**
 * Optional authentication middleware - doesn't fail if no token
 */
export async function optionalAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const token = extractTokenFromHeader(req.headers.authorization);
    
    if (!token) {
      return next();
    }

    const payload = verifyAccessToken(token);
    const user = await User.findByPk(payload.userId);
    
    if (user && user.is_active) {
      req.user = user;
      req.tokenPayload = payload;
    }
    
    next();
  } catch (error) {
    // Silently continue without authentication
    next();
  }
}

/**
 * Role-based authorization middleware factory
 */
export function requireRole(roles: UserRole | UserRole[]) {
  const allowedRoles = Array.isArray(roles) ? roles : [roles];
  
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        error: {
          message: 'Authentication required',
          code: 'AUTH_REQUIRED',
        },
      });
      return;
    }

    if (!req.user.hasAnyRole(allowedRoles)) {
      res.status(403).json({
        error: {
          message: 'Insufficient permissions',
          code: 'INSUFFICIENT_PERMISSIONS',
          required_roles: allowedRoles,
          user_role: req.user.role,
        },
      });
      return;
    }

    next();
  };
}

/**
 * Club membership authorization middleware
 */
export function requireClubMembership(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({
      error: {
        message: 'Authentication required',
        code: 'AUTH_REQUIRED',
      },
    });
    return;
  }

  const clubId = req.params.clubId || req.body.clubId;
  
  if (!clubId) {
    res.status(400).json({
      error: {
        message: 'Club ID required',
        code: 'MISSING_CLUB_ID',
      },
    });
    return;
  }

  // Club admins can access any club, others need to be members
  if (req.user.role === UserRole.CLUB_ADMIN || req.user.club_id === clubId) {
    next();
  } else {
    res.status(403).json({
      error: {
        message: 'Club membership required',
        code: 'CLUB_MEMBERSHIP_REQUIRED',
        club_id: clubId,
      },
    });
  }
}

/**
 * Self or admin authorization middleware
 */
export function requireSelfOrAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({
      error: {
        message: 'Authentication required',
        code: 'AUTH_REQUIRED',
      },
    });
    return;
  }

  const targetUserId = req.params.userId || req.params.id;
  
  if (!targetUserId) {
    res.status(400).json({
      error: {
        message: 'User ID required',
        code: 'MISSING_USER_ID',
      },
    });
    return;
  }

  // Allow if user is accessing their own data or is a club admin
  if (req.user.id === targetUserId || req.user.role === UserRole.CLUB_ADMIN) {
    next();
  } else {
    res.status(403).json({
      error: {
        message: 'Access denied',
        code: 'ACCESS_DENIED',
      },
    });
  }
}