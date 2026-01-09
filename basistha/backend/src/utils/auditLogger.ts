import { query } from '../config/database';
import { Request } from 'express';

export interface AuditLogData {
  userId?: string;
  action: string;
  details?: Record<string, any>;
  ipAddress?: string;
  userAgent?: string;
}

/**
 * Create audit log entry
 */
export const createAuditLog = async (data: AuditLogData): Promise<void> => {
  try {
    await query(
      `INSERT INTO audit_logs (user_id, action, details, ip_address, user_agent, created_at)
       VALUES ($1, $2, $3, $4, $5, NOW())`,
      [
        data.userId || null,
        data.action,
        data.details ? JSON.stringify(data.details) : null,
        data.ipAddress || null,
        data.userAgent || null,
      ]
    );
  } catch (error) {
    // Don't throw error - audit logging should not break the application
    console.error('Audit log error:', error);
  }
};

/**
 * Helper to extract IP and user agent from request
 */
export const getRequestMetadata = (req: Request) => {
  const ipAddress =
    (req.headers['x-forwarded-for'] as string) ||
    (req.headers['x-real-ip'] as string) ||
    req.socket.remoteAddress ||
    '';

  const userAgent = req.headers['user-agent'] || '';

  return {
    ipAddress: Array.isArray(ipAddress) ? ipAddress[0] : ipAddress,
    userAgent,
  };
};

/**
 * Audit log action types (constants)
 */
export const AuditActions = {
  // Authentication
  USER_LOGIN: 'user_login',
  USER_LOGOUT: 'user_logout',
  PASSWORD_RESET: 'password_reset',
  PASSWORD_CHANGED: 'password_changed',
  CUSTOMER_SIGNUP: 'customer_signup',
  VENDOR_SIGNUP: 'vendor_signup',

  // Bookings
  BOOKING_CREATED: 'booking_created',
  BOOKING_ACCEPTED: 'booking_accepted',
  BOOKING_STARTED: 'booking_started',
  BOOKING_COMPLETED: 'booking_completed',
  BOOKING_CANCELLED: 'booking_cancelled',
  CUSTOMER_CANCELLED_AFTER_ACCEPT: 'customer_cancelled_after_accept',
  VENDOR_CANCELLED_BOOKING: 'vendor_cancelled_booking',
  ADMIN_CANCELLED_BOOKING: 'admin_cancelled_booking',

  // Vendor Management
  VENDOR_APPROVED: 'vendor_approved',
  VENDOR_REJECTED: 'vendor_rejected',
  VENDOR_BLOCKED: 'vendor_blocked',
  VENDOR_UNBLOCKED: 'vendor_unblocked',
  VENDOR_EDITED: 'vendor_edited',

  // Customer Management
  CUSTOMER_BLOCKED: 'customer_blocked',
  CUSTOMER_UNBLOCKED: 'customer_unblocked',

  // Subscription
  SUBSCRIPTION_PURCHASED: 'subscription_purchased',
  SUBSCRIPTION_PLAN_CREATED: 'subscription_plan_created',
  SUBSCRIPTION_PLAN_UPDATED: 'subscription_plan_updated',

  // Admin Management
  ADMIN_CREATED: 'admin_created',
  ADMIN_PERMISSIONS_GRANTED: 'admin_permissions_granted',
  ADMIN_PERMISSIONS_REVOKED: 'admin_permissions_revoked',
  ADMIN_BLOCKED: 'admin_blocked',
  ADMIN_DELETED: 'admin_deleted',

  // Tickets
  TICKET_CREATED: 'ticket_created',
  TICKET_STATUS_UPDATED: 'ticket_status_updated',
  TICKET_ASSIGNED: 'ticket_assigned',

  // Feedback
  FEEDBACK_SUBMITTED: 'feedback_submitted',

  // Services
  SERVICE_CREATED: 'service_created',
  SERVICE_UPDATED: 'service_updated',
  SERVICE_DELETED: 'service_deleted',
  SERVICE_CATEGORY_CREATED: 'service_category_created',
  SERVICE_CATEGORY_UPDATED: 'service_category_updated',
  SERVICE_CATEGORY_DELETED: 'service_category_deleted',
} as const;
