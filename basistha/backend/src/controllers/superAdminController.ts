import { Response } from 'express';
import bcrypt from 'bcryptjs';
import { query } from '../config/database';
import { AuthRequest } from '../types';
import { generateAccessToken, generateRefreshToken } from '../utils/jwtUtils';
import { createAuditLog, AuditActions, getRequestMetadata } from '../utils/auditLogger';
import { createError } from '../middleware/errorHandler';

/**
 * POST /api/super-admin/login
 * Super Admin login with username + password (no Firebase)
 */
export const superAdminLogin = async (req: AuthRequest, res: Response) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      throw createError('Username and password are required', 400);
    }

    // Find super admin user
    const result = await query(
      'SELECT * FROM users WHERE name = $1 AND role = $2',
      [username, 'super_admin']
    );

    if (result.rows.length === 0) {
      throw createError('Invalid username or password', 401);
    }

    const user = result.rows[0];

    // Verify password
    if (!user.password_hash) {
      throw createError('Invalid username or password', 401);
    }

    const isValidPassword = await bcrypt.compare(password, user.password_hash);

    if (!isValidPassword) {
      // Audit failed login
      const metadata = getRequestMetadata(req);
      await createAuditLog({
        userId: user.id,
        action: 'super_admin_login_failed',
        details: { username },
        ...metadata,
      });

      throw createError('Invalid username or password', 401);
    }

    // Generate tokens
    const accessToken = generateAccessToken({
      user_id: user.id,
      role: 'super_admin',
    });

    const refreshToken = generateRefreshToken({
      user_id: user.id,
      role: 'super_admin',
    });

    // Store refresh token
    await query(
      `INSERT INTO refresh_tokens (user_id, token, expires_at)
       VALUES ($1, $2, NOW() + INTERVAL '30 days')`,
      [user.id, refreshToken]
    );

    // Audit successful login
    const metadata = getRequestMetadata(req);
    await createAuditLog({
      userId: user.id,
      action: AuditActions.USER_LOGIN,
      details: { role: 'super_admin' },
      ...metadata,
    });

    // Remove sensitive data
    const userResponse = {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    };

    res.json({
      success: true,
      message: 'Login successful',
      data: {
        user: userResponse,
        role: 'super_admin',
        accessToken,
        refreshToken,
      },
    });
  } catch (error: any) {
    console.error('Super admin login error:', error);
    res.status(error.statusCode || 500).json({
      success: false,
      error: error.message || 'Login failed',
    });
  }
};

/**
 * POST /api/super-admin/forgot-password/request
 * Super Admin forgot password (simplified - no OTP)
 */
export const superAdminForgotPasswordRequest = async (req: AuthRequest, res: Response) => {
  try {
    const { username } = req.body;

    if (!username) {
      throw createError('Username is required', 400);
    }

    // Find super admin
    const result = await query(
      'SELECT id FROM users WHERE name = $1 AND role = $2',
      [username, 'super_admin']
    );

    if (result.rows.length === 0) {
      throw createError('Super Admin not found', 404);
    }

    const user = result.rows[0];

    res.json({
      success: true,
      message: 'Super Admin verified',
      data: {
        user_id: user.id,
      },
    });
  } catch (error: any) {
    console.error('Super admin forgot password request error:', error);
    res.status(error.statusCode || 500).json({
      success: false,
      error: error.message || 'Request failed',
    });
  }
};

/**
 * POST /api/super-admin/forgot-password/reset
 * Super Admin password reset
 */
export const superAdminResetPassword = async (req: AuthRequest, res: Response) => {
  try {
    const { user_id, new_password } = req.body;

    if (!user_id || !new_password) {
      throw createError('User ID and new password are required', 400);
    }

    // Verify user is super admin
    const result = await query(
      'SELECT id FROM users WHERE id = $1 AND role = $2',
      [user_id, 'super_admin']
    );

    if (result.rows.length === 0) {
      throw createError('Super Admin not found', 404);
    }

    // Hash new password
    const passwordHash = await bcrypt.hash(new_password, 12);

    // Update password
    await query(
      'UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2',
      [passwordHash, user_id]
    );

    // Audit log
    const metadata = getRequestMetadata(req);
    await createAuditLog({
      userId: user_id,
      action: AuditActions.PASSWORD_RESET,
      details: { role: 'super_admin' },
      ...metadata,
    });

    res.json({
      success: true,
      message: 'Password updated successfully',
    });
  } catch (error: any) {
    console.error('Super admin reset password error:', error);
    res.status(error.statusCode || 500).json({
      success: false,
      error: error.message || 'Password reset failed',
    });
  }
};

/**
 * POST /api/super-admin/admins
 * Create new admin
 */
export const createAdmin = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user || req.user.role !== 'super_admin') {
      throw createError('Super admin access required', 403);
    }

    const {
      firebase_uid,
      email,
      phone,
      name,
      permissions, // Array of permission types
    } = req.body;

    if (!firebase_uid || !email || !phone || !name) {
      throw createError('All fields are required', 400);
    }

    // Check if email exists
    const emailCheck = await query('SELECT id FROM users WHERE email = $1', [email]);
    if (emailCheck.rows.length > 0) {
      throw createError('Email already registered', 409);
    }

    // Insert admin
    const result = await query(
      `INSERT INTO users (
        firebase_uid, role, email, phone, name, is_approved, is_blocked, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
      RETURNING id, email, name, role`,
      [firebase_uid, 'admin', email, phone, name, true, false]
    );

    const newAdmin = result.rows[0];

    // Grant permissions if provided
    if (permissions && Array.isArray(permissions) && permissions.length > 0) {
      const permissionValues = permissions
        .map((p: string) => `('${newAdmin.id}', '${p}', NOW())`)
        .join(',');

      await query(
        `INSERT INTO admin_permissions (admin_id, permission_type, granted_at)
         VALUES ${permissionValues}`
      );
    }

    // Audit log
    const metadata = getRequestMetadata(req);
    await createAuditLog({
      userId: req.user.id,
      action: AuditActions.ADMIN_CREATED,
      details: { admin_id: newAdmin.id, email, permissions },
      ...metadata,
    });

    res.status(201).json({
      success: true,
      message: 'Admin created successfully',
      data: {
        admin: newAdmin,
        permissions,
      },
    });
  } catch (error: any) {
    console.error('Create admin error:', error);
    res.status(error.statusCode || 500).json({
      success: false,
      error: error.message || 'Failed to create admin',
    });
  }
};

/**
 * GET /api/super-admin/admins
 * Get all admins
 */
export const getAllAdmins = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user || req.user.role !== 'super_admin') {
      throw createError('Super admin access required', 403);
    }

    // Get all admins with their permissions
    const result = await query(
      `SELECT
        u.id, u.email, u.phone, u.name, u.is_blocked, u.created_at,
        COALESCE(
          JSON_AGG(
            ap.permission_type
          ) FILTER (WHERE ap.permission_type IS NOT NULL),
          '[]'
        ) as permissions
       FROM users u
       LEFT JOIN admin_permissions ap ON u.id = ap.admin_id
       WHERE u.role = 'admin'
       GROUP BY u.id
       ORDER BY u.created_at DESC`
    );

    res.json({
      success: true,
      data: {
        admins: result.rows,
      },
    });
  } catch (error: any) {
    console.error('Get all admins error:', error);
    res.status(error.statusCode || 500).json({
      success: false,
      error: error.message || 'Failed to fetch admins',
    });
  }
};

/**
 * PATCH /api/super-admin/admins/:id/permissions
 * Grant or revoke admin permissions
 */
export const updateAdminPermissions = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user || req.user.role !== 'super_admin') {
      throw createError('Super admin access required', 403);
    }

    const { id } = req.params;
    const { permissions } = req.body; // Array of permission types to grant

    // Verify admin exists
    const adminCheck = await query('SELECT id FROM users WHERE id = $1 AND role = $2', [id, 'admin']);
    if (adminCheck.rows.length === 0) {
      throw createError('Admin not found', 404);
    }

    // Delete existing permissions
    await query('DELETE FROM admin_permissions WHERE admin_id = $1', [id]);

    // Grant new permissions
    if (permissions && Array.isArray(permissions) && permissions.length > 0) {
      const permissionValues = permissions.map((p: string) => `('${id}', '${p}', NOW())`).join(',');

      await query(
        `INSERT INTO admin_permissions (admin_id, permission_type, granted_at)
         VALUES ${permissionValues}`
      );
    }

    // Audit log
    const metadata = getRequestMetadata(req);
    await createAuditLog({
      userId: req.user.id,
      action: AuditActions.ADMIN_PERMISSIONS_GRANTED,
      details: { admin_id: id, permissions },
      ...metadata,
    });

    res.json({
      success: true,
      message: 'Permissions updated successfully',
      data: {
        admin_id: id,
        permissions,
      },
    });
  } catch (error: any) {
    console.error('Update admin permissions error:', error);
    res.status(error.statusCode || 500).json({
      success: false,
      error: error.message || 'Failed to update permissions',
    });
  }
};

/**
 * POST /api/super-admin/admins/:id/block
 * Block an admin
 */
export const blockAdmin = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user || req.user.role !== 'super_admin') {
      throw createError('Super admin access required', 403);
    }

    const { id } = req.params;
    const { reason } = req.body;

    if (!reason) {
      throw createError('Block reason is required', 400);
    }

    // Verify admin exists
    const adminCheck = await query('SELECT id FROM users WHERE id = $1 AND role = $2', [id, 'admin']);
    if (adminCheck.rows.length === 0) {
      throw createError('Admin not found', 404);
    }

    // Block admin
    await query(
      'UPDATE users SET is_blocked = true, block_reason = $1, updated_at = NOW() WHERE id = $2',
      [reason, id]
    );

    // Audit log
    const metadata = getRequestMetadata(req);
    await createAuditLog({
      userId: req.user.id,
      action: AuditActions.ADMIN_BLOCKED,
      details: { admin_id: id, reason },
      ...metadata,
    });

    res.json({
      success: true,
      message: 'Admin blocked successfully',
    });
  } catch (error: any) {
    console.error('Block admin error:', error);
    res.status(error.statusCode || 500).json({
      success: false,
      error: error.message || 'Failed to block admin',
    });
  }
};

/**
 * DELETE /api/super-admin/admins/:id
 * Delete an admin
 */
export const deleteAdmin = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user || req.user.role !== 'super_admin') {
      throw createError('Super admin access required', 403);
    }

    const { id } = req.params;

    // Verify admin exists
    const adminCheck = await query('SELECT id, firebase_uid FROM users WHERE id = $1 AND role = $2', [
      id,
      'admin',
    ]);
    if (adminCheck.rows.length === 0) {
      throw createError('Admin not found', 404);
    }

    const admin = adminCheck.rows[0];

    // Delete from Firebase if firebase_uid exists
    if (admin.firebase_uid) {
      try {
        await auth.deleteUser(admin.firebase_uid);
      } catch (error) {
        console.error('Firebase delete error:', error);
        // Continue with database deletion even if Firebase fails
      }
    }

    // Delete admin (permissions will be cascade deleted)
    await query('DELETE FROM users WHERE id = $1', [id]);

    // Audit log
    const metadata = getRequestMetadata(req);
    await createAuditLog({
      userId: req.user.id,
      action: AuditActions.ADMIN_DELETED,
      details: { admin_id: id },
      ...metadata,
    });

    res.json({
      success: true,
      message: 'Admin deleted successfully',
    });
  } catch (error: any) {
    console.error('Delete admin error:', error);
    res.status(error.statusCode || 500).json({
      success: false,
      error: error.message || 'Failed to delete admin',
    });
  }
};
