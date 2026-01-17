import { UserRole } from '../models/User';

// Define all available permissions
export enum Permission {
  // Profile permissions
  VIEW_OWN_PROFILE = 'view_own_profile',
  UPDATE_OWN_PROFILE = 'update_own_profile',
  
  // Content creation permissions
  CREATE_CONTENT_BRIEF = 'create_content_brief',
  EDIT_OWN_CONTENT = 'edit_own_content',
  EDIT_OTHERS_CONTENT = 'edit_others_content',
  EDIT_ANY_CONTENT = 'edit_any_content',
  
  // Template permissions
  CREATE_TEMPLATES = 'create_templates',
  ADVANCED_EDITING = 'advanced_editing',
  
  // Approval permissions
  VIEW_CONTENT = 'view_content',
  APPROVE_CONTENT = 'approve_content',
  REJECT_CONTENT = 'reject_content',
  ADD_COMMENTS = 'add_comments',
  
  // Analytics permissions
  VIEW_ANALYTICS = 'view_analytics',
  VIEW_ALL_ANALYTICS = 'view_all_analytics',
  
  // Export permissions
  EXPORT_CONTENT = 'export_content',
  
  // Administrative permissions
  MANAGE_USERS = 'manage_users',
  MANAGE_ROLES = 'manage_roles',
  MANAGE_CLUB_SETTINGS = 'manage_club_settings',
  MANAGE_BRAND_KIT = 'manage_brand_kit',
  MANAGE_COMPLIANCE = 'manage_compliance',
}

// Role-based permission mapping
const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  [UserRole.STUDENT_ORGANIZER]: [
    Permission.VIEW_OWN_PROFILE,
    Permission.UPDATE_OWN_PROFILE,
    Permission.CREATE_CONTENT_BRIEF,
    Permission.EDIT_OWN_CONTENT,
    Permission.VIEW_ANALYTICS,
    Permission.EXPORT_CONTENT,
  ],
  
  [UserRole.STUDENT_DESIGNER]: [
    Permission.VIEW_OWN_PROFILE,
    Permission.UPDATE_OWN_PROFILE,
    Permission.CREATE_CONTENT_BRIEF,
    Permission.EDIT_OWN_CONTENT,
    Permission.EDIT_OTHERS_CONTENT,
    Permission.CREATE_TEMPLATES,
    Permission.ADVANCED_EDITING,
    Permission.VIEW_ANALYTICS,
    Permission.EXPORT_CONTENT,
  ],
  
  [UserRole.CLUB_ADMIN]: [
    Permission.VIEW_OWN_PROFILE,
    Permission.UPDATE_OWN_PROFILE,
    Permission.MANAGE_USERS,
    Permission.MANAGE_ROLES,
    Permission.MANAGE_CLUB_SETTINGS,
    Permission.MANAGE_BRAND_KIT,
    Permission.CREATE_CONTENT_BRIEF,
    Permission.EDIT_ANY_CONTENT,
    Permission.APPROVE_CONTENT,
    Permission.VIEW_ALL_ANALYTICS,
    Permission.EXPORT_CONTENT,
    Permission.MANAGE_COMPLIANCE,
  ],
  
  [UserRole.VIEWER_APPROVER]: [
    Permission.VIEW_OWN_PROFILE,
    Permission.UPDATE_OWN_PROFILE,
    Permission.VIEW_CONTENT,
    Permission.APPROVE_CONTENT,
    Permission.REJECT_CONTENT,
    Permission.ADD_COMMENTS,
    Permission.VIEW_ANALYTICS,
  ],
};

/**
 * Check if a role has a specific permission
 */
export function hasPermission(role: UserRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) || false;
}

/**
 * Check if a role has any of the specified permissions
 */
export function hasAnyPermission(role: UserRole, permissions: Permission[]): boolean {
  return permissions.some(permission => hasPermission(role, permission));
}

/**
 * Check if a role has all of the specified permissions
 */
export function hasAllPermissions(role: UserRole, permissions: Permission[]): boolean {
  return permissions.every(permission => hasPermission(role, permission));
}

/**
 * Get all permissions for a role
 */
export function getRolePermissions(role: UserRole): Permission[] {
  return ROLE_PERMISSIONS[role] || [];
}

/**
 * Get permission hierarchy (roles that have more permissions than the given role)
 */
export function getHigherRoles(role: UserRole): UserRole[] {
  const currentPermissions = getRolePermissions(role);
  const higherRoles: UserRole[] = [];
  
  for (const [checkRole, permissions] of Object.entries(ROLE_PERMISSIONS)) {
    if (permissions.length > currentPermissions.length) {
      // Check if the role has all permissions of the current role plus more
      const hasAllCurrent = currentPermissions.every(perm => permissions.includes(perm));
      if (hasAllCurrent) {
        higherRoles.push(checkRole as UserRole);
      }
    }
  }
  
  return higherRoles;
}

/**
 * Check if user can perform action on resource
 */
export function canAccessResource(
  userRole: UserRole,
  userId: string,
  resourceOwnerId: string,
  requiredPermission: Permission
): boolean {
  // Check if user has the required permission
  if (!hasPermission(userRole, requiredPermission)) {
    return false;
  }
  
  // Club admins can access any resource
  if (userRole === UserRole.CLUB_ADMIN) {
    return true;
  }
  
  // For own resources, check if user has permission for own content
  if (userId === resourceOwnerId) {
    return hasPermission(userRole, Permission.EDIT_OWN_CONTENT) || 
           hasPermission(userRole, requiredPermission);
  }
  
  // For others' resources, check if user has permission for others' content
  return hasPermission(userRole, Permission.EDIT_OTHERS_CONTENT) ||
         hasPermission(userRole, Permission.EDIT_ANY_CONTENT);
}

/**
 * Get permission description
 */
export function getPermissionDescription(permission: Permission): string {
  const descriptions: Record<Permission, string> = {
    [Permission.VIEW_OWN_PROFILE]: 'View own user profile',
    [Permission.UPDATE_OWN_PROFILE]: 'Update own user profile',
    [Permission.CREATE_CONTENT_BRIEF]: 'Create new content briefs',
    [Permission.EDIT_OWN_CONTENT]: 'Edit own content',
    [Permission.EDIT_OTHERS_CONTENT]: 'Edit content created by others',
    [Permission.EDIT_ANY_CONTENT]: 'Edit any content in the system',
    [Permission.CREATE_TEMPLATES]: 'Create reusable templates',
    [Permission.ADVANCED_EDITING]: 'Access advanced editing features',
    [Permission.VIEW_CONTENT]: 'View content for review',
    [Permission.APPROVE_CONTENT]: 'Approve content for publication',
    [Permission.REJECT_CONTENT]: 'Reject content with feedback',
    [Permission.ADD_COMMENTS]: 'Add comments to content',
    [Permission.VIEW_ANALYTICS]: 'View analytics and performance metrics',
    [Permission.VIEW_ALL_ANALYTICS]: 'View analytics for all content',
    [Permission.EXPORT_CONTENT]: 'Export content in various formats',
    [Permission.MANAGE_USERS]: 'Manage user accounts and assignments',
    [Permission.MANAGE_ROLES]: 'Assign and modify user roles',
    [Permission.MANAGE_CLUB_SETTINGS]: 'Manage club settings and configuration',
    [Permission.MANAGE_BRAND_KIT]: 'Manage brand kits and guidelines',
    [Permission.MANAGE_COMPLIANCE]: 'Manage compliance settings and rules',
  };
  
  return descriptions[permission] || 'Unknown permission';
}