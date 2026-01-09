-- Enterprise Booking Platform Database Schema
-- PostgreSQL 15+
-- Production-ready with indexes and constraints

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================
-- GEOGRAPHIC HIERARCHY TABLES
-- ============================================

CREATE TABLE countries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL UNIQUE,
    code VARCHAR(10) NOT NULL UNIQUE,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_countries_code ON countries(code);

CREATE TABLE states (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    country_id UUID NOT NULL REFERENCES countries(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    code VARCHAR(10),
    created_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(country_id, name)
);

CREATE INDEX idx_states_country_id ON states(country_id);
CREATE INDEX idx_states_country_name ON states(country_id, name);

CREATE TABLE districts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    state_id UUID NOT NULL REFERENCES states(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_districts_state_id ON districts(state_id);

-- ============================================
-- SERVICE MANAGEMENT TABLES
-- ============================================

CREATE TABLE service_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL UNIQUE,
    description TEXT,
    icon_url TEXT,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_service_categories_active ON service_categories(is_active);

CREATE TABLE services (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category_id UUID NOT NULL REFERENCES service_categories(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    price DECIMAL(10, 2) NOT NULL,
    estimated_time_minutes INTEGER NOT NULL,
    discount_percent DECIMAL(5, 2) DEFAULT 0 CHECK (discount_percent >= 0 AND discount_percent <= 100),
    image_url TEXT NOT NULL,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_services_category_id ON services(category_id);
CREATE INDEX idx_services_active ON services(is_active);
CREATE INDEX idx_services_name ON services(name);

-- ============================================
-- USER MANAGEMENT TABLE
-- ============================================

CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    firebase_uid VARCHAR(255) UNIQUE,
    role VARCHAR(20) NOT NULL CHECK (role IN ('super_admin', 'admin', 'vendor', 'customer')),
    email VARCHAR(255) UNIQUE NOT NULL,
    phone VARCHAR(20) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    password_hash VARCHAR(255),
    address TEXT,
    pincode VARCHAR(10),
    country_id UUID REFERENCES countries(id),
    state_id UUID REFERENCES states(id),
    district_id UUID REFERENCES districts(id),
    profile_image_url TEXT,
    govt_id_front_url TEXT,
    govt_id_back_url TEXT,
    category_id UUID REFERENCES service_categories(id),
    is_approved BOOLEAN DEFAULT false,
    is_blocked BOOLEAN DEFAULT false,
    block_reason TEXT,
    block_image_url TEXT,
    rejection_reason TEXT,
    rejection_image_url TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE UNIQUE INDEX idx_users_firebase_uid ON users(firebase_uid) WHERE firebase_uid IS NOT NULL;
CREATE UNIQUE INDEX idx_users_email ON users(email);
CREATE UNIQUE INDEX idx_users_phone ON users(phone);
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_users_approved ON users(is_approved);
CREATE INDEX idx_users_blocked ON users(is_blocked);

-- ============================================
-- VENDOR-SPECIFIC TABLES
-- ============================================

CREATE TABLE vendor_pincodes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    vendor_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    pincode VARCHAR(10) NOT NULL,
    created_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(vendor_id, pincode)
);

CREATE INDEX idx_vendor_pincodes_vendor_id ON vendor_pincodes(vendor_id);
CREATE INDEX idx_vendor_pincodes_pincode ON vendor_pincodes(pincode);
CREATE INDEX idx_vendor_pincodes_composite ON vendor_pincodes(vendor_id, pincode);

-- ============================================
-- SUBSCRIPTION MANAGEMENT TABLES
-- ============================================

CREATE TABLE subscription_plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    price DECIMAL(10, 2) NOT NULL,
    booking_count INTEGER NOT NULL CHECK (booking_count > 0),
    validity_days INTEGER NOT NULL CHECK (validity_days > 0),
    discount_percent DECIMAL(5, 2) DEFAULT 0 CHECK (discount_percent >= 0 AND discount_percent <= 100),
    coupon_code VARCHAR(50) UNIQUE,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_subscription_plans_active ON subscription_plans(is_active);
CREATE INDEX idx_subscription_plans_coupon ON subscription_plans(coupon_code) WHERE coupon_code IS NOT NULL;

CREATE TABLE vendor_subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    vendor_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    plan_id UUID NOT NULL REFERENCES subscription_plans(id),
    remaining_bookings INTEGER NOT NULL CHECK (remaining_bookings >= 0),
    expires_at DATE NOT NULL,
    purchased_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_vendor_subscriptions_vendor_id ON vendor_subscriptions(vendor_id);
CREATE INDEX idx_vendor_subscriptions_expires_at ON vendor_subscriptions(expires_at);
CREATE INDEX idx_vendor_subscriptions_active ON vendor_subscriptions(vendor_id, expires_at);

-- ============================================
-- BOOKING MANAGEMENT TABLES
-- ============================================

CREATE TABLE bookings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id UUID NOT NULL REFERENCES users(id),
    service_id UUID NOT NULL REFERENCES services(id),
    vendor_id UUID REFERENCES users(id),
    work_description TEXT NOT NULL,
    scheduled_at TIMESTAMP NOT NULL,
    address TEXT NOT NULL,
    pincode VARCHAR(10) NOT NULL,
    latitude DECIMAL(10, 8),
    longitude DECIMAL(11, 8),
    status VARCHAR(20) NOT NULL CHECK (status IN ('pending', 'accepted', 'in_progress', 'completed', 'cancelled')) DEFAULT 'pending',
    tentative_price DECIMAL(10, 2) NOT NULL,
    tentative_time_minutes INTEGER NOT NULL,
    cancelled_by UUID REFERENCES users(id),
    cancellation_reason TEXT,
    cancelled_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_bookings_customer_id ON bookings(customer_id);
CREATE INDEX idx_bookings_vendor_id ON bookings(vendor_id);
CREATE INDEX idx_bookings_service_id ON bookings(service_id);
CREATE INDEX idx_bookings_status ON bookings(status);
CREATE INDEX idx_bookings_pincode ON bookings(pincode);
CREATE INDEX idx_bookings_scheduled_at ON bookings(scheduled_at);
CREATE INDEX idx_bookings_created_at ON bookings(created_at DESC);
CREATE INDEX idx_bookings_status_pincode ON bookings(status, pincode);

CREATE TABLE booking_images (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    booking_id UUID NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    image_url TEXT NOT NULL,
    uploaded_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_booking_images_booking_id ON booking_images(booking_id);

CREATE TABLE booking_status_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    booking_id UUID NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    from_status VARCHAR(20),
    to_status VARCHAR(20) NOT NULL,
    changed_by UUID NOT NULL REFERENCES users(id),
    reason TEXT,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_booking_status_history_booking_id ON booking_status_history(booking_id);
CREATE INDEX idx_booking_status_history_created_at ON booking_status_history(created_at DESC);

-- ============================================
-- FEEDBACK TABLE
-- ============================================

CREATE TABLE feedback (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    booking_id UUID NOT NULL UNIQUE REFERENCES bookings(id),
    customer_id UUID NOT NULL REFERENCES users(id),
    vendor_id UUID NOT NULL REFERENCES users(id),
    rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
    comment TEXT,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE UNIQUE INDEX idx_feedback_booking_id ON feedback(booking_id);
CREATE INDEX idx_feedback_vendor_id ON feedback(vendor_id);
CREATE INDEX idx_feedback_customer_id ON feedback(customer_id);

-- ============================================
-- TICKET MANAGEMENT TABLE
-- ============================================

CREATE TABLE tickets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id),
    subject VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    status VARCHAR(20) NOT NULL CHECK (status IN ('pending', 'in_progress', 'resolved', 'not_resolved')) DEFAULT 'pending',
    assigned_to UUID REFERENCES users(id),
    resolved_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_tickets_user_id ON tickets(user_id);
CREATE INDEX idx_tickets_assigned_to ON tickets(assigned_to);
CREATE INDEX idx_tickets_status ON tickets(status);
CREATE INDEX idx_tickets_created_at ON tickets(created_at DESC);

-- ============================================
-- ADMIN PERMISSIONS TABLE
-- ============================================

CREATE TABLE admin_permissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    admin_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    permission_type VARCHAR(50) NOT NULL CHECK (permission_type IN (
        'booking_management',
        'vendor_management',
        'customer_management',
        'subscription_management',
        'ticket_management',
        'service_management',
        'analytics'
    )),
    granted_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(admin_id, permission_type)
);

CREATE INDEX idx_admin_permissions_admin_id ON admin_permissions(admin_id);
CREATE INDEX idx_admin_permissions_composite ON admin_permissions(admin_id, permission_type);

-- ============================================
-- OTP VERIFICATIONS TABLE
-- ============================================

CREATE TABLE otp_verifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id),
    otp_code VARCHAR(6) NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    is_used BOOLEAN DEFAULT false,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_otp_verifications_user_id ON otp_verifications(user_id);
CREATE INDEX idx_otp_verifications_expires_at ON otp_verifications(expires_at);

-- ============================================
-- REFRESH TOKENS TABLE
-- ============================================

CREATE TABLE refresh_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token VARCHAR(500) NOT NULL UNIQUE,
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_refresh_tokens_user_id ON refresh_tokens(user_id);
CREATE INDEX idx_refresh_tokens_token ON refresh_tokens(token);
CREATE INDEX idx_refresh_tokens_expires_at ON refresh_tokens(expires_at);

-- ============================================
-- AUDIT LOGS TABLE
-- ============================================

CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id),
    action VARCHAR(100) NOT NULL,
    details JSONB,
    ip_address VARCHAR(45),
    user_agent TEXT,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_audit_logs_user_id ON audit_logs(user_id);
CREATE INDEX idx_audit_logs_action ON audit_logs(action);
CREATE INDEX idx_audit_logs_created_at ON audit_logs(created_at DESC);

-- ============================================
-- FUNCTIONS AND TRIGGERS
-- ============================================

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply updated_at trigger to relevant tables
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_services_updated_at BEFORE UPDATE ON services
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_service_categories_updated_at BEFORE UPDATE ON service_categories
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_bookings_updated_at BEFORE UPDATE ON bookings
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_tickets_updated_at BEFORE UPDATE ON tickets
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_subscription_plans_updated_at BEFORE UPDATE ON subscription_plans
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- PERFORMANCE VIEWS (Optional)
-- ============================================

-- View for active vendor subscriptions
CREATE VIEW active_vendor_subscriptions AS
SELECT
    vs.*,
    u.name AS vendor_name,
    sp.name AS plan_name
FROM vendor_subscriptions vs
JOIN users u ON vs.vendor_id = u.id
JOIN subscription_plans sp ON vs.plan_id = sp.id
WHERE vs.expires_at >= CURRENT_DATE
  AND vs.remaining_bookings > 0
  AND u.is_blocked = false
  AND u.is_approved = true;

-- View for available bookings (for vendor matching)
CREATE VIEW available_bookings AS
SELECT
    b.*,
    s.name AS service_name,
    s.category_id,
    sc.name AS category_name,
    u.name AS customer_name
FROM bookings b
JOIN services s ON b.service_id = s.id
JOIN service_categories sc ON s.category_id = sc.id
JOIN users u ON b.customer_id = u.id
WHERE b.status = 'pending'
  AND b.scheduled_at > NOW();

-- ============================================
-- COMMENTS
-- ============================================

COMMENT ON TABLE users IS 'Stores all user types: super_admin, admin, vendor, customer';
COMMENT ON TABLE bookings IS 'Core booking entity with transaction-safe status management';
COMMENT ON TABLE booking_status_history IS 'Audit trail for all booking status changes';
COMMENT ON TABLE vendor_pincodes IS 'Serviceable pincodes for vendors (multi-select during signup)';
COMMENT ON TABLE admin_permissions IS 'Granular permissions for admins assigned by super admin';
COMMENT ON TABLE audit_logs IS 'System-wide audit trail for critical actions';
COMMENT ON TABLE otp_verifications IS 'Temporary OTP codes for password reset flow';
COMMENT ON TABLE refresh_tokens IS 'JWT refresh tokens for session management';
