import express from 'express';
import { authenticateToken, requireRole, requireSelfOrAdmin } from '../middleware/auth';
import User, { UserRole } from '../models/User';
import { Op } from 'sequelize';

const router = express.Router();

/**
 * GET /api/v1/users
 * Get all users (Club Admin only)
 */
router.get('/', 
  authenticateToken, 
  requireRole(UserRole.CLUB_ADMIN), 
  async (req, res) => {
    try {
      const { page = 1, limit = 20, role, clubId, search } = req.query;
      const offset = (Number(page) - 1) * Number(limit);
      
      // Build where clause
      const whereClause: any = {};
      
      if (role && Object.values(UserRole).includes(role as UserRole)) {
        whereClause.role = role;
      }
      
      if (clubId) {
        whereClause.club_id = clubId;
      }
      
      if (search) {
        whereClause[Op.or] = [
          { name: { [Op.iLike]: `%${search}%` } },
          { email: { [Op.iLike]: `%${search}%` } },
        ];
      }
      
      const { count, rows: users } = await User.findAndCountAll({
        where: whereClause,
        limit: Number(limit),
        offset,
        order: [['created_at', 'DESC']],
        attributes: { exclude: ['google_id', 'microsoft_id'] },
      });
      
      res.json({
        users,
        pagination: {
          page: Number(page),
          limit: Number(limit),
          total: count,
          pages: Math.ceil(count / Number(limit)),
        },
      });
    } catch (error) {
      console.error('Get users error:', error);
      res.status(500).json({
        error: {
          message: 'Failed to get users',
          code: 'GET_USERS_ERROR',
        },
      });
    }
  }
);

/**
 * GET /api/v1/users/:id
 * Get user by ID (self or Club Admin)
 */
router.get('/:id', 
  authenticateToken, 
  requireSelfOrAdmin, 
  async (req, res) => {
    try {
      const { id } = req.params;
      
      const user = await User.findByPk(id, {
        attributes: { exclude: ['google_id', 'microsoft_id'] },
      });
      
      if (!user) {
        return res.status(404).json({
          error: {
            message: 'User not found',
            code: 'USER_NOT_FOUND',
          },
        });
      }
      
      res.json({ user });
    } catch (error) {
      console.error('Get user error:', error);
      res.status(500).json({
        error: {
          message: 'Failed to get user',
          code: 'GET_USER_ERROR',
        },
      });
    }
  }
);

/**
 * PUT /api/v1/users/:id/role
 * Update user role (Club Admin only)
 */
router.put('/:id/role', 
  authenticateToken, 
  requireRole(UserRole.CLUB_ADMIN), 
  async (req, res) => {
    try {
      const { id } = req.params;
      const { role } = req.body;
      
      // Validate role
      if (!role || !Object.values(UserRole).includes(role)) {
        return res.status(400).json({
          error: {
            message: 'Invalid role specified',
            code: 'INVALID_ROLE',
            valid_roles: Object.values(UserRole),
          },
        });
      }
      
      const user = await User.findByPk(id);
      
      if (!user) {
        return res.status(404).json({
          error: {
            message: 'User not found',
            code: 'USER_NOT_FOUND',
          },
        });
      }
      
      // Prevent self-demotion from Club Admin
      if (req.user?.id === id && req.user.role === UserRole.CLUB_ADMIN && role !== UserRole.CLUB_ADMIN) {
        return res.status(400).json({
          error: {
            message: 'Cannot demote yourself from Club Admin role',
            code: 'SELF_DEMOTION_FORBIDDEN',
          },
        });
      }
      
      await user.update({ role });
      
      res.json({
        message: 'User role updated successfully',
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          club_id: user.club_id,
        },
      });
    } catch (error) {
      console.error('Update user role error:', error);
      res.status(500).json({
        error: {
          message: 'Failed to update user role',
          code: 'UPDATE_ROLE_ERROR',
        },
      });
    }
  }
);

/**
 * PUT /api/v1/users/:id/club
 * Assign user to club (Club Admin only)
 */
router.put('/:id/club', 
  authenticateToken, 
  requireRole(UserRole.CLUB_ADMIN), 
  async (req, res) => {
    try {
      const { id } = req.params;
      const { clubId } = req.body;
      
      const user = await User.findByPk(id);
      
      if (!user) {
        return res.status(404).json({
          error: {
            message: 'User not found',
            code: 'USER_NOT_FOUND',
          },
        });
      }
      
      // TODO: Validate that club exists when Club model is implemented
      
      await user.update({ club_id: clubId || null });
      
      res.json({
        message: 'User club assignment updated successfully',
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          club_id: user.club_id,
        },
      });
    } catch (error) {
      console.error('Update user club error:', error);
      res.status(500).json({
        error: {
          message: 'Failed to update user club assignment',
          code: 'UPDATE_CLUB_ERROR',
        },
      });
    }
  }
);

/**
 * PUT /api/v1/users/:id/status
 * Activate/deactivate user (Club Admin only)
 */
router.put('/:id/status', 
  authenticateToken, 
  requireRole(UserRole.CLUB_ADMIN), 
  async (req, res) => {
    try {
      const { id } = req.params;
      const { isActive } = req.body;
      
      if (typeof isActive !== 'boolean') {
        return res.status(400).json({
          error: {
            message: 'isActive must be a boolean value',
            code: 'INVALID_STATUS',
          },
        });
      }
      
      const user = await User.findByPk(id);
      
      if (!user) {
        return res.status(404).json({
          error: {
            message: 'User not found',
            code: 'USER_NOT_FOUND',
          },
        });
      }
      
      // Prevent self-deactivation
      if (req.user?.id === id && !isActive) {
        return res.status(400).json({
          error: {
            message: 'Cannot deactivate your own account',
            code: 'SELF_DEACTIVATION_FORBIDDEN',
          },
        });
      }
      
      await user.update({ is_active: isActive });
      
      res.json({
        message: `User ${isActive ? 'activated' : 'deactivated'} successfully`,
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          is_active: user.is_active,
        },
      });
    } catch (error) {
      console.error('Update user status error:', error);
      res.status(500).json({
        error: {
          message: 'Failed to update user status',
          code: 'UPDATE_STATUS_ERROR',
        },
      });
    }
  }
);

/**
 * GET /api/v1/users/roles
 * Get available user roles
 */
router.get('/roles', authenticateToken, (req, res) => {
  const roles = Object.values(UserRole).map(role => ({
    value: role,
    label: role.replace(/_/g, ' '),
    description: getRoleDescription(role),
  }));
  
  res.json({ roles });
});

/**
 * GET /api/v1/users/permissions
 * Get current user's permissions
 */
router.get('/permissions', authenticateToken, (req, res) => {
  if (!req.user) {
    return res.status(401).json({
      error: {
        message: 'User not authenticated',
        code: 'NOT_AUTHENTICATED',
      },
    });
  }
  
  const permissions = getRolePermissions(req.user.role);
  
  res.json({
    role: req.user.role,
    permissions,
  });
});

// Helper function to get role descriptions
function getRoleDescription(role: UserRole): string {
  switch (role) {
    case UserRole.STUDENT_ORGANIZER:
      return 'Can create content briefs, perform basic editing, and view analytics';
    case UserRole.STUDENT_DESIGNER:
      return 'Has advanced editing capabilities, can create templates, and review designs';
    case UserRole.CLUB_ADMIN:
      return 'Full administrative access including user management and brand kit control';
    case UserRole.VIEWER_APPROVER:
      return 'Can review and approve/reject content before publication';
    default:
      return 'Unknown role';
  }
}

// Helper function to get role permissions
function getRolePermissions(role: UserRole): string[] {
  const basePermissions = ['view_own_profile', 'update_own_profile'];
  
  switch (role) {
    case UserRole.STUDENT_ORGANIZER:
      return [
        ...basePermissions,
        'create_content_brief',
        'edit_own_content',
        'view_analytics',
        'export_content',
      ];
    
    case UserRole.STUDENT_DESIGNER:
      return [
        ...basePermissions,
        'create_content_brief',
        'edit_own_content',
        'edit_others_content',
        'create_templates',
        'advanced_editing',
        'view_analytics',
        'export_content',
      ];
    
    case UserRole.CLUB_ADMIN:
      return [
        ...basePermissions,
        'manage_users',
        'manage_roles',
        'manage_club_settings',
        'manage_brand_kit',
        'create_content_brief',
        'edit_any_content',
        'approve_content',
        'view_all_analytics',
        'export_content',
        'manage_compliance',
      ];
    
    case UserRole.VIEWER_APPROVER:
      return [
        ...basePermissions,
        'view_content',
        'approve_content',
        'reject_content',
        'add_comments',
        'view_analytics',
      ];
    
    default:
      return basePermissions;
  }
}

export default router;