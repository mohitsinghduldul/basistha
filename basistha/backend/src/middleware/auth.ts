import { Response, NextFunction } from 'express';
import { auth } from '../config/firebase';
import { query } from '../config/database';
import { AuthRequest, User, UserRole, PermissionType } from '../types';
import { verifyToken } from '../utils/jwtUtils';

/**
 * Middleware 1: Authenticate Firebase Token
 * Verifies Firebase ID token from Authorization header
 */
export const authenticateFirebase = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        error: 'No token provided',
      });
    }

    const token = authHeader.split('Bearer ')[1];

    // For super_admin routes, use JWT verification
    if (req.path.startsWith('/super-admin')) {
      try {
        const decoded = verifyToken(token);

        if (decoded.role !== 'super_admin') {
          return res.status(403).json({
            success: false,
            error: 'Super admin access required',
          });
        }

        // Load user from database
        const result = await query(
          'SELECT * FROM users WHERE id = $1 AND role = $2',
          [decoded.user_id, 'super_admin']
        );

        if (result.rows.length === 0) {
          return res.status(401).json({
            success: false,
            error: 'User not found',
          });
        }

        req.user = result.rows[0] as User;
        return next();
      } catch (error: any) {
        return res.status(401).json({
          success: false,
          error: error.message || 'Invalid token',
        });
      }
    }

    // For all other routes, verify Firebase token
    const decodedToken = await auth.verifyIdToken(token);
    const firebaseUid = decodedToken.uid;

    // Store firebase_uid in request for next middleware
    req.body.firebase_uid = firebaseUid;

    next();
  } catch (error: any) {
    console.error('Firebase authentication error:', error);
    return res.status(401).json({
      success: false,
      error: 'Authentication failed',
    });
  }
};

/**
 * Middleware 2: Load User from Database
 * Loads user data from database using firebase_uid
 */
export const loadUser = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    // Skip for super_admin (already loaded)
    if (req.user && req.user.role === 'super_admin') {
      return next();
    }

    const firebaseUid = req.body.firebase_uid;

    if (!firebaseUid) {
      return res.status(401).json({
        success: false,
        error: 'User authentication required',
      });
    }

    // Query user from database
    const result = await query(
      'SELECT * FROM users WHERE firebase_uid = $1',
      [firebaseUid]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'User not found. Please contact support.',
      });
    }

    const user = result.rows[0] as User;

    // Check if user is blocked
    if (user.is_blocked) {
      return res.status(403).json({
        success: false,
        error: 'Your account has been blocked. Contact support.',
      });
    }

    // Check if vendor is approved
    if (user.role === 'vendor' && !user.is_approved) {
      return res.status(403).json({
        success: false,
        error: 'Your account is pending approval.',
      });
    }

    // Load admin permissions if user is admin
    if (user.role === 'admin') {
      const permissionsResult = await query(
        'SELECT permission_type FROM admin_permissions WHERE admin_id = $1',
        [user.id]
      );

      req.permissions = permissionsResult.rows.map(
        (row) => row.permission_type as PermissionType
      );
    }

    // Attach user to request
    req.user = user;

    next();
  } catch (error: any) {
    console.error('Load user error:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to load user data',
    });
  }
};

/**
 * Middleware 3: Require Role
 * Checks if user has one of the allowed roles
 */
export const requireRole = (...allowedRoles: UserRole[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required',
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        error: 'Access denied. Insufficient permissions.',
      });
    }

    next();
  };
};

/**
 * Middleware 4: Require Permission
 * For admins only - checks if admin has specific permission
 * Super admins bypass permission checks
 */
export const requirePermission = (permission: PermissionType) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required',
      });
    }

    // Super admin has all permissions
    if (req.user.role === 'super_admin') {
      return next();
    }

    // Check if admin
    if (req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        error: 'Admin access required',
      });
    }

    // Check if admin has the required permission
    if (!req.permissions || !req.permissions.includes(permission)) {
      return res.status(403).json({
        success: false,
        error: `Permission denied. ${permission} permission required.`,
      });
    }

    next();
  };
};

/**
 * Middleware 5: Require Own Resource
 * Ensures user can only access their own resources
 * Admins and Super Admins can access all resources
 */
export const requireOwnResource = (resourceKey: string) => {
  return async (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required',
      });
    }

    // Super admin and admin can access all resources
    if (req.user.role === 'super_admin' || req.user.role === 'admin') {
      return next();
    }

    // Get resource ID from params, query, or body
    const resourceId =
      req.params[resourceKey] ||
      req.query[resourceKey] ||
      req.body[resourceKey];

    if (!resourceId) {
      return res.status(400).json({
        success: false,
        error: 'Resource ID not provided',
      });
    }

    // Check if resource belongs to user
    if (resourceId !== req.user.id) {
      return res.status(403).json({
        success: false,
        error: 'Access denied. You can only access your own resources.',
      });
    }

    next();
  };
};

/**
 * Helper: Check if user has permission (programmatic check)
 */
export const hasPermission = (
  user: User,
  permissions: PermissionType[] | undefined,
  requiredPermission: PermissionType
): boolean => {
  // Super admin has all permissions
  if (user.role === 'super_admin') return true;

  // Check admin permissions
  if (user.role === 'admin' && permissions) {
    return permissions.includes(requiredPermission);
  }

  return false;
};

/**
 * Optional Authentication
 * Loads user if token provided, but doesn't require it
 */
export const optionalAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next(); // No token, continue without user
    }

    const token = authHeader.split('Bearer ')[1];

    // Try to verify Firebase token
    const decodedToken = await auth.verifyIdToken(token);
    const firebaseUid = decodedToken.uid;

    // Load user
    const result = await query(
      'SELECT * FROM users WHERE firebase_uid = $1 AND is_blocked = false',
      [firebaseUid]
    );

    if (result.rows.length > 0) {
      req.user = result.rows[0] as User;

      // Load permissions if admin
      if (req.user.role === 'admin') {
        const permissionsResult = await query(
          'SELECT permission_type FROM admin_permissions WHERE admin_id = $1',
          [req.user.id]
        );
        req.permissions = permissionsResult.rows.map(
          (row) => row.permission_type as PermissionType
        );
      }
    }

    next();
  } catch (error) {
    // Token invalid or expired, continue without user
    next();
  }
};
