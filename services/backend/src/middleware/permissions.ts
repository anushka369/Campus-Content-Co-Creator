import { Request, Response, NextFunction } from 'express';
import { Permission, hasPermission, hasAnyPermission, canAccessResource } from '../utils/permissions';
import { UserRole, User } from '../models/User';

/**
 * Role-based authorization middleware factory
 */
export function requireRole(allowedRoles: UserRole[]) {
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

    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({
        error: {
          message: 'Insufficient role permissions',
          code: 'INSUFFICIENT_ROLE_PERMISSIONS',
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
 * Permission-based authorization middleware factory
 */
export function requirePermission(permission: Permission) {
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

    if (!hasPermission(req.user.role, permission)) {
      res.status(403).json({
        error: {
          message: 'Insufficient permissions',
          code: 'INSUFFICIENT_PERMISSIONS',
          required_permission: permission,
          user_role: req.user.role,
        },
      });
      return;
    }

    next();
  };
}

/**
 * Multiple permissions authorization middleware factory (requires ANY of the permissions)
 */
export function requireAnyPermission(permissions: Permission[]) {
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

    if (!hasAnyPermission(req.user.role, permissions)) {
      res.status(403).json({
        error: {
          message: 'Insufficient permissions',
          code: 'INSUFFICIENT_PERMISSIONS',
          required_permissions: permissions,
          user_role: req.user.role,
        },
      });
      return;
    }

    next();
  };
}

/**
 * Resource ownership authorization middleware factory
 */
export function requireResourceAccess(permission: Permission, resourceOwnerIdParam: string = 'userId') {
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

    const resourceOwnerId = req.params[resourceOwnerIdParam] || req.body[resourceOwnerIdParam];
    
    if (!resourceOwnerId) {
      res.status(400).json({
        error: {
          message: `Resource owner ID (${resourceOwnerIdParam}) required`,
          code: 'MISSING_RESOURCE_OWNER_ID',
        },
      });
      return;
    }

    if (!canAccessResource(req.user.role, req.user.id, resourceOwnerId, permission)) {
      res.status(403).json({
        error: {
          message: 'Access denied to this resource',
          code: 'RESOURCE_ACCESS_DENIED',
          required_permission: permission,
          resource_owner: resourceOwnerId,
        },
      });
      return;
    }

    next();
  };
}

/**
 * Content editing authorization middleware
 * Checks if user can edit content based on ownership and permissions
 */
export function requireContentEditAccess(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({
      error: {
        message: 'Authentication required',
        code: 'AUTH_REQUIRED',
      },
    });
    return;
  }

  // Club admins can edit any content
  if (hasPermission(req.user.role, Permission.EDIT_ANY_CONTENT)) {
    return next();
  }

  // Get content owner ID from params or body
  const contentOwnerId = req.params.creatorId || req.body.creatorId || req.params.userId;
  
  if (!contentOwnerId) {
    // If no owner specified, check if user can edit others' content
    if (hasPermission(req.user.role, Permission.EDIT_OTHERS_CONTENT)) {
      return next();
    } else {
      res.status(400).json({
        error: {
          message: 'Content owner ID required',
          code: 'MISSING_CONTENT_OWNER_ID',
        },
      });
      return;
    }
  }

  // Check if user can access this specific content
  if (canAccessResource(req.user.role, req.user.id, contentOwnerId, Permission.EDIT_OWN_CONTENT)) {
    next();
  } else {
    res.status(403).json({
      error: {
        message: 'Cannot edit this content',
        code: 'CONTENT_EDIT_DENIED',
        content_owner: contentOwnerId,
      },
    });
  }
}

/**
 * Approval workflow authorization middleware
 */
export function requireApprovalAccess(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({
      error: {
        message: 'Authentication required',
        code: 'AUTH_REQUIRED',
      },
    });
    return;
  }

  if (!hasPermission(req.user.role, Permission.APPROVE_CONTENT)) {
    res.status(403).json({
      error: {
        message: 'Content approval permission required',
        code: 'APPROVAL_PERMISSION_REQUIRED',
        user_role: req.user.role,
      },
    });
    return;
  }

  next();
}

/**
 * Analytics access authorization middleware
 */
export function requireAnalyticsAccess(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({
      error: {
        message: 'Authentication required',
        code: 'AUTH_REQUIRED',
      },
    });
    return;
  }

  // Check if requesting all analytics or specific user analytics
  const targetUserId = req.params.userId || req.query.userId;
  
  if (!targetUserId) {
    // Requesting general analytics - check if user has permission
    if (hasAnyPermission(req.user.role, [Permission.VIEW_ANALYTICS, Permission.VIEW_ALL_ANALYTICS])) {
      return next();
    }
  } else {
    // Requesting specific user analytics
    if (hasPermission(req.user.role, Permission.VIEW_ALL_ANALYTICS)) {
      return next();
    }
    
    // Check if user is requesting their own analytics
    if (req.user.id === targetUserId && hasPermission(req.user.role, Permission.VIEW_ANALYTICS)) {
      return next();
    }
  }

  res.status(403).json({
    error: {
      message: 'Analytics access denied',
      code: 'ANALYTICS_ACCESS_DENIED',
      user_role: req.user.role,
    },
  });
}