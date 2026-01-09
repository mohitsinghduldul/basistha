import { Response } from 'express';
import bcrypt from 'bcryptjs';
import { auth } from '../config/firebase';
import { query, getClient } from '../config/database';
import { AuthRequest, User } from '../types';
import { generateAccessToken, generateRefreshToken } from '../utils/jwtUtils';
import { createAuditLog, AuditActions, getRequestMetadata } from '../utils/auditLogger';
import { createError } from '../middleware/errorHandler';

/**
 * POST /api/auth/verify
 * Verify Firebase token and return JWT + user data
 */
export const verifyAuth = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      throw createError('User not found', 404);
    }

    const user = req.user;

    // Generate JWT token
    const accessToken = generateAccessToken({
      user_id: user.id,
      firebase_uid: user.firebase_uid || undefined,
      role: user.role,
      permissions: req.permissions,
    });

    const refreshToken = generateRefreshToken({
      user_id: user.id,
      firebase_uid: user.firebase_uid || undefined,
      role: user.role,
    });

    // Store refresh token in database
    await query(
      `INSERT INTO refresh_tokens (user_id, token, expires_at)
       VALUES ($1, $2, NOW() + INTERVAL '30 days')`,
      [user.id, refreshToken]
    );

    // Audit log
    const metadata = getRequestMetadata(req);
    await createAuditLog({
      userId: user.id,
      action: AuditActions.USER_LOGIN,
      details: { role: user.role },
      ...metadata,
    });

    // Remove sensitive data
    const userResponse = {
      id: user.id,
      email: user.email,
      phone: user.phone,
      name: user.name,
      role: user.role,
      profile_image_url: user.profile_image_url,
      is_approved: user.is_approved,
    };

    res.json({
      success: true,
      message: 'Authentication successful',
      data: {
        user: userResponse,
        role: user.role,
        permissions: req.permissions || [],
        accessToken,
        refreshToken,
      },
    });
  } catch (error: any) {
    console.error('Verify auth error:', error);
    res.status(error.statusCode || 500).json({
      success: false,
      error: error.message || 'Authentication failed',
    });
  }
};

/**
 * POST /api/auth/signup/customer
 * Customer signup with Firebase
 */
export const customerSignup = async (req: AuthRequest, res: Response) => {
  const { getClient: getDbClient } = await import('../config/database');
  const client = await getDbClient();

  try {
    const {
      firebase_uid,
      email,
      phone,
      name,
      address,
      pincode,
      country_id,
      state_id,
      district_id,
      profile_image_url,
      terms_accepted,
    } = req.body;

    // Validation
    if (!firebase_uid || !email || !phone || !name || !address || !pincode) {
      throw createError('All required fields must be provided', 400);
    }

    if (!terms_accepted) {
      throw createError('You must accept terms and conditions', 400);
    }

    if (!country_id || !state_id || !district_id) {
      throw createError('Country, state, and district are required', 400);
    }

    // Start transaction
    await client.query('BEGIN');

    // Check if email already exists
    const emailCheck = await client.query('SELECT id FROM users WHERE email = $1', [email]);
    if (emailCheck.rows.length > 0) {
      throw createError('Email already registered', 409);
    }

    // Check if phone already exists
    const phoneCheck = await client.query('SELECT id FROM users WHERE phone = $1', [phone]);
    if (phoneCheck.rows.length > 0) {
      throw createError('Phone number already registered', 409);
    }

    // Insert user
    const insertResult = await client.query(
      `INSERT INTO users (
        firebase_uid, role, email, phone, name, address, pincode,
        country_id, state_id, district_id, profile_image_url,
        is_approved, is_blocked, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, NOW(), NOW())
      RETURNING id, email, name, role`,
      [
        firebase_uid,
        'customer',
        email,
        phone,
        name,
        address,
        pincode,
        country_id,
        state_id,
        district_id,
        profile_image_url || null,
        true, // Customers are auto-approved
        false,
      ]
    );

    const newUser = insertResult.rows[0];

    // Audit log
    const metadata = getRequestMetadata(req);
    await client.query(
      `INSERT INTO audit_logs (user_id, action, details, ip_address, user_agent, created_at)
       VALUES ($1, $2, $3, $4, $5, NOW())`,
      [
        newUser.id,
        AuditActions.CUSTOMER_SIGNUP,
        JSON.stringify({ email, name }),
        metadata.ipAddress,
        metadata.userAgent,
      ]
    );

    await client.query('COMMIT');

    res.status(201).json({
      success: true,
      message: 'Account created successfully',
      data: {
        user: newUser,
      },
    });
  } catch (error: any) {
    await client.query('ROLLBACK');
    console.error('Customer signup error:', error);
    res.status(error.statusCode || 500).json({
      success: false,
      error: error.message || 'Failed to create account',
    });
  } finally {
    client.release();
  }
};

/**
 * POST /api/auth/signup/vendor
 * Vendor signup with Firebase (requires approval)
 */
export const vendorSignup = async (req: AuthRequest, res: Response) => {
  const { getClient: getDbClient } = await import('../config/database');
  const client = await getDbClient();

  try {
    const {
      firebase_uid,
      email,
      phone,
      name,
      address,
      pincode,
      country_id,
      state_id,
      district_id,
      govt_id_front_url,
      govt_id_back_url,
      category_id,
      profile_image_url,
      serviceable_pincodes,
      terms_accepted,
    } = req.body;

    // Validation
    if (
      !firebase_uid ||
      !email ||
      !phone ||
      !name ||
      !address ||
      !pincode ||
      !govt_id_front_url ||
      !govt_id_back_url ||
      !category_id ||
      !profile_image_url ||
      !serviceable_pincodes
    ) {
      throw createError('All required fields must be provided', 400);
    }

    if (!terms_accepted) {
      throw createError('You must accept terms and conditions', 400);
    }

    if (!Array.isArray(serviceable_pincodes) || serviceable_pincodes.length === 0) {
      throw createError('At least one serviceable pincode is required', 400);
    }

    if (serviceable_pincodes.length > 50) {
      throw createError('Maximum 50 serviceable pincodes allowed', 400);
    }

    // Start transaction
    await client.query('BEGIN');

    // Check email
    const emailCheck = await client.query('SELECT id FROM users WHERE email = $1', [email]);
    if (emailCheck.rows.length > 0) {
      throw createError('Email already registered', 409);
    }

    // Check phone
    const phoneCheck = await client.query('SELECT id FROM users WHERE phone = $1', [phone]);
    if (phoneCheck.rows.length > 0) {
      throw createError('Phone number already registered', 409);
    }

    // Verify category exists
    const categoryCheck = await client.query(
      'SELECT id FROM service_categories WHERE id = $1 AND is_active = true',
      [category_id]
    );
    if (categoryCheck.rows.length === 0) {
      throw createError('Invalid service category', 400);
    }

    // Insert vendor
    const insertResult = await client.query(
      `INSERT INTO users (
        firebase_uid, role, email, phone, name, address, pincode,
        country_id, state_id, district_id, profile_image_url,
        govt_id_front_url, govt_id_back_url, category_id,
        is_approved, is_blocked, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, NOW(), NOW())
      RETURNING id, email, name, role`,
      [
        firebase_uid,
        'vendor',
        email,
        phone,
        name,
        address,
        pincode,
        country_id,
        state_id,
        district_id,
        profile_image_url,
        govt_id_front_url,
        govt_id_back_url,
        category_id,
        false, // Vendors require approval
        false,
      ]
    );

    const newVendor = insertResult.rows[0];

    // Insert serviceable pincodes
    const pincodeValues = serviceable_pincodes.map((pc: string) => `('${newVendor.id}', '${pc}')`).join(',');
    await client.query(
      `INSERT INTO vendor_pincodes (vendor_id, pincode, created_at)
       VALUES ${pincodeValues}`
    );

    // Audit log
    const metadata = getRequestMetadata(req);
    await client.query(
      `INSERT INTO audit_logs (user_id, action, details, ip_address, user_agent, created_at)
       VALUES ($1, $2, $3, $4, $5, NOW())`,
      [
        newVendor.id,
        AuditActions.VENDOR_SIGNUP,
        JSON.stringify({ email, name, category_id, pincodes_count: serviceable_pincodes.length }),
        metadata.ipAddress,
        metadata.userAgent,
      ]
    );

    await client.query('COMMIT');

    res.status(201).json({
      success: true,
      message: 'Application submitted. Pending admin approval.',
      data: {
        user: newVendor,
      },
    });
  } catch (error: any) {
    await client.query('ROLLBACK');
    console.error('Vendor signup error:', error);
    res.status(error.statusCode || 500).json({
      success: false,
      error: error.message || 'Failed to submit application',
    });
  } finally {
    client.release();
  }
};

/**
 * POST /api/auth/forgot-password/request
 * Request OTP for password reset
 */
export const requestPasswordReset = async (req: AuthRequest, res: Response) => {
  try {
    const { name, email, phone } = req.body;

    if (!name || !email || !phone) {
      throw createError('Username, email, and phone are required', 400);
    }

    // Find user
    const result = await query(
      'SELECT id, email, firebase_uid FROM users WHERE name = $1 AND email = $2 AND phone = $3 AND firebase_uid IS NOT NULL',
      [name, email, phone]
    );

    if (result.rows.length === 0) {
      throw createError('No account found with these details', 404);
    }

    const user = result.rows[0];

    // Generate 6-digit OTP
    const otpCode = Math.floor(100000 + Math.random() * 900000).toString();

    // Store OTP in database
    await query(
      `INSERT INTO otp_verifications (user_id, otp_code, expires_at, is_used, created_at)
       VALUES ($1, $2, NOW() + INTERVAL '10 minutes', false, NOW())`,
      [user.id, otpCode]
    );

    // TODO: Send email with OTP (implement email service)
    console.log(`OTP for ${email}: ${otpCode}`); // Development only

    res.json({
      success: true,
      message: 'OTP sent to your email',
      data: {
        user_id: user.id, // Masked in production
      },
    });
  } catch (error: any) {
    console.error('Request password reset error:', error);
    res.status(error.statusCode || 500).json({
      success: false,
      error: error.message || 'Failed to process request',
    });
  }
};

/**
 * POST /api/auth/forgot-password/verify-otp
 * Verify OTP and return reset token
 */
export const verifyOTP = async (req: AuthRequest, res: Response) => {
  try {
    const { user_id, otp_code } = req.body;

    if (!user_id || !otp_code) {
      throw createError('User ID and OTP code are required', 400);
    }

    // Verify OTP
    const result = await query(
      `SELECT id, user_id FROM otp_verifications
       WHERE user_id = $1 AND otp_code = $2 AND is_used = false AND expires_at > NOW()
       ORDER BY created_at DESC LIMIT 1`,
      [user_id, otp_code]
    );

    if (result.rows.length === 0) {
      throw createError('Invalid or expired OTP', 400);
    }

    // Generate short-lived reset token
    const resetToken = generateAccessToken({
      user_id: user_id,
      role: 'customer', // Placeholder
    });

    res.json({
      success: true,
      message: 'OTP verified successfully',
      data: {
        reset_token: resetToken,
      },
    });
  } catch (error: any) {
    console.error('Verify OTP error:', error);
    res.status(error.statusCode || 500).json({
      success: false,
      error: error.message || 'OTP verification failed',
    });
  }
};

/**
 * POST /api/auth/forgot-password/reset
 * Reset password with verified OTP
 */
export const resetPassword = async (req: AuthRequest, res: Response) => {
  try {
    const { reset_token, new_password } = req.body;

    if (!reset_token || !new_password) {
      throw createError('Reset token and new password are required', 400);
    }

    // Verify reset token
    const { verifyToken } = await import('../utils/jwtUtils');
    const decoded = verifyToken(reset_token);

    // Get user
    const userResult = await query('SELECT firebase_uid FROM users WHERE id = $1', [decoded.user_id]);
    if (userResult.rows.length === 0) {
      throw createError('User not found', 404);
    }

    const user = userResult.rows[0];

    // Update password in Firebase
    await auth.updateUser(user.firebase_uid, {
      password: new_password,
    });

    // Mark OTP as used
    await query(
      'UPDATE otp_verifications SET is_used = true WHERE user_id = $1 AND is_used = false',
      [decoded.user_id]
    );

    // Audit log
    const metadata = getRequestMetadata(req);
    await createAuditLog({
      userId: decoded.user_id,
      action: AuditActions.PASSWORD_RESET,
      ...metadata,
    });

    res.json({
      success: true,
      message: 'Password updated successfully',
    });
  } catch (error: any) {
    console.error('Reset password error:', error);
    res.status(error.statusCode || 500).json({
      success: false,
      error: error.message || 'Password reset failed',
    });
  }
};

/**
 * POST /api/auth/logout
 * Invalidate refresh token
 */
export const logout = async (req: AuthRequest, res: Response) => {
  try {
    const { refresh_token } = req.body;

    if (refresh_token) {
      // Invalidate refresh token
      await query('DELETE FROM refresh_tokens WHERE token = $1', [refresh_token]);
    }

    // Audit log
    if (req.user) {
      const metadata = getRequestMetadata(req);
      await createAuditLog({
        userId: req.user.id,
        action: AuditActions.USER_LOGOUT,
        ...metadata,
      });
    }

    res.json({
      success: true,
      message: 'Logged out successfully',
    });
  } catch (error: any) {
    console.error('Logout error:', error);
    res.status(500).json({
      success: false,
      error: 'Logout failed',
    });
  }
};

/**
 * POST /api/auth/change-password
 * Change password for authenticated user
 */
export const changePassword = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      throw createError('Authentication required', 401);
    }

    const { current_password, new_password } = req.body;

    if (!current_password || !new_password) {
      throw createError('Current and new password are required', 400);
    }

    // Verify current password with Firebase
    // Note: Firebase doesn't provide password verification, so we rely on reauthentication on frontend

    // Update password in Firebase
    if (req.user.firebase_uid) {
      await auth.updateUser(req.user.firebase_uid, {
        password: new_password,
      });
    }

    // Audit log
    const metadata = getRequestMetadata(req);
    await createAuditLog({
      userId: req.user.id,
      action: AuditActions.PASSWORD_CHANGED,
      ...metadata,
    });

    res.json({
      success: true,
      message: 'Password changed successfully',
    });
  } catch (error: any) {
    console.error('Change password error:', error);
    res.status(error.statusCode || 500).json({
      success: false,
      error: error.message || 'Password change failed',
    });
  }
};
