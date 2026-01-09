import { Request } from 'express';

// User Roles
export type UserRole = 'super_admin' | 'admin' | 'vendor' | 'customer';

// Permission Types
export type PermissionType =
  | 'booking_management'
  | 'vendor_management'
  | 'customer_management'
  | 'subscription_management'
  | 'ticket_management'
  | 'service_management'
  | 'analytics';

// Booking Status
export type BookingStatus = 'pending' | 'accepted' | 'in_progress' | 'completed' | 'cancelled';

// Ticket Status
export type TicketStatus = 'pending' | 'in_progress' | 'resolved' | 'not_resolved';

// User Interface
export interface User {
  id: string;
  firebase_uid: string | null;
  role: UserRole;
  email: string;
  phone: string;
  name: string;
  password_hash?: string;
  address?: string;
  pincode?: string;
  country_id?: string;
  state_id?: string;
  district_id?: string;
  profile_image_url?: string;
  govt_id_front_url?: string;
  govt_id_back_url?: string;
  category_id?: string;
  is_approved: boolean;
  is_blocked: boolean;
  block_reason?: string;
  block_image_url?: string;
  rejection_reason?: string;
  rejection_image_url?: string;
  created_at: Date;
  updated_at: Date;
}

// Booking Interface
export interface Booking {
  id: string;
  customer_id: string;
  service_id: string;
  vendor_id?: string;
  work_description: string;
  scheduled_at: Date;
  address: string;
  pincode: string;
  latitude?: number;
  longitude?: number;
  status: BookingStatus;
  tentative_price: number;
  tentative_time_minutes: number;
  cancelled_by?: string;
  cancellation_reason?: string;
  cancelled_at?: Date;
  created_at: Date;
  updated_at: Date;
}

// Service Interface
export interface Service {
  id: string;
  category_id: string;
  name: string;
  description: string;
  price: number;
  estimated_time_minutes: number;
  discount_percent: number;
  image_url: string;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
}

// Service Category Interface
export interface ServiceCategory {
  id: string;
  name: string;
  description?: string;
  icon_url?: string;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
}

// Subscription Plan Interface
export interface SubscriptionPlan {
  id: string;
  name: string;
  price: number;
  booking_count: number;
  validity_days: number;
  discount_percent: number;
  coupon_code?: string;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
}

// Vendor Subscription Interface
export interface VendorSubscription {
  id: string;
  vendor_id: string;
  plan_id: string;
  remaining_bookings: number;
  expires_at: Date;
  purchased_at: Date;
}

// Ticket Interface
export interface Ticket {
  id: string;
  user_id: string;
  subject: string;
  description: string;
  status: TicketStatus;
  assigned_to?: string;
  resolved_at?: Date;
  created_at: Date;
  updated_at: Date;
}

// Feedback Interface
export interface Feedback {
  id: string;
  booking_id: string;
  customer_id: string;
  vendor_id: string;
  rating: number;
  comment?: string;
  created_at: Date;
}

// Admin Permission Interface
export interface AdminPermission {
  id: string;
  admin_id: string;
  permission_type: PermissionType;
  granted_at: Date;
}

// Audit Log Interface
export interface AuditLog {
  id: string;
  user_id?: string;
  action: string;
  details?: Record<string, any>;
  ip_address?: string;
  user_agent?: string;
  created_at: Date;
}

// Extended Express Request with user
export interface AuthRequest extends Request {
  user?: User;
  permissions?: PermissionType[];
}

// JWT Payload
export interface JWTPayload {
  user_id: string;
  firebase_uid?: string;
  role: UserRole;
  permissions?: PermissionType[];
  iat: number;
  exp: number;
}

// API Response Types
export interface ApiResponse<T = any> {
  success: boolean;
  message?: string;
  data?: T;
  error?: string;
}

// Pagination
export interface PaginationParams {
  page: number;
  limit: number;
  sort_by?: string;
  sort_order?: 'ASC' | 'DESC';
}

export interface PaginatedResponse<T> {
  success: boolean;
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    total_pages: number;
  };
}

// Booking Filter Params
export interface BookingFilterParams extends PaginationParams {
  status?: BookingStatus;
  customer_id?: string;
  vendor_id?: string;
  service_id?: string;
  pincode?: string;
  date_from?: string;
  date_to?: string;
  search?: string;
}

// Vendor Stats
export interface VendorStats {
  vendor_id: string;
  vendor_name: string;
  email: string;
  total_bookings: number;
  completed_bookings: number;
  cancelled_by_vendor: number;
  average_rating: number;
  total_reviews: number;
  total_earnings: number;
}

// Customer Stats
export interface CustomerStats {
  customer_id: string;
  customer_name: string;
  email: string;
  total_bookings: number;
  completed_bookings: number;
  cancelled_bookings: number;
  feedback_given: number;
  total_spent: number;
}

// Dashboard Stats
export interface DashboardStats {
  total_bookings?: number;
  pending_bookings?: number;
  active_bookings?: number;
  completed_bookings?: number;
  cancelled_bookings?: number;
  total_vendors?: number;
  active_vendors?: number;
  pending_vendor_approvals?: number;
  total_customers?: number;
  total_revenue?: number;
}

// Country, State, District
export interface Country {
  id: string;
  name: string;
  code: string;
  created_at: Date;
}

export interface State {
  id: string;
  country_id: string;
  name: string;
  code?: string;
  created_at: Date;
}

export interface District {
  id: string;
  state_id: string;
  name: string;
  created_at: Date;
}
