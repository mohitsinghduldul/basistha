-- Seed Data for Basistha Enterprise Booking Platform
-- Insert initial data for development and testing

-- ============================================
-- GEOGRAPHIC DATA
-- ============================================

-- Insert Countries
INSERT INTO countries (name, code) VALUES
('India', 'IN'),
('United States', 'US'),
('United Kingdom', 'GB'),
('Canada', 'CA'),
('Australia', 'AU');

-- Insert Indian States
INSERT INTO states (country_id, name, code)
SELECT id, 'Assam', 'AS' FROM countries WHERE code = 'IN'
UNION ALL
SELECT id, 'Maharashtra', 'MH' FROM countries WHERE code = 'IN'
UNION ALL
SELECT id, 'Karnataka', 'KA' FROM countries WHERE code = 'IN'
UNION ALL
SELECT id, 'Tamil Nadu', 'TN' FROM countries WHERE code = 'IN'
UNION ALL
SELECT id, 'Delhi', 'DL' FROM countries WHERE code = 'IN'
UNION ALL
SELECT id, 'Gujarat', 'GJ' FROM countries WHERE code = 'IN'
UNION ALL
SELECT id, 'West Bengal', 'WB' FROM countries WHERE code = 'IN'
UNION ALL
SELECT id, 'Rajasthan', 'RJ' FROM countries WHERE code = 'IN'
UNION ALL
SELECT id, 'Uttar Pradesh', 'UP' FROM countries WHERE code = 'IN'
UNION ALL
SELECT id, 'Telangana', 'TG' FROM countries WHERE code = 'IN';

-- Insert Districts for Assam
INSERT INTO districts (state_id, name)
SELECT id, 'Kamrup Metropolitan' FROM states WHERE code = 'AS'
UNION ALL
SELECT id, 'Kamrup' FROM states WHERE code = 'AS'
UNION ALL
SELECT id, 'Nagaon' FROM states WHERE code = 'AS'
UNION ALL
SELECT id, 'Dibrugarh' FROM states WHERE code = 'AS'
UNION ALL
SELECT id, 'Jorhat' FROM states WHERE code = 'AS'
UNION ALL
SELECT id, 'Sivasagar' FROM states WHERE code = 'AS'
UNION ALL
SELECT id, 'Tinsukia' FROM states WHERE code = 'AS';

-- Insert Districts for Maharashtra
INSERT INTO districts (state_id, name)
SELECT id, 'Mumbai' FROM states WHERE code = 'MH'
UNION ALL
SELECT id, 'Pune' FROM states WHERE code = 'MH'
UNION ALL
SELECT id, 'Nagpur' FROM states WHERE code = 'MH'
UNION ALL
SELECT id, 'Thane' FROM states WHERE code = 'MH'
UNION ALL
SELECT id, 'Nashik' FROM states WHERE code = 'MH';

-- Insert Districts for Karnataka
INSERT INTO districts (state_id, name)
SELECT id, 'Bangalore Urban' FROM states WHERE code = 'KA'
UNION ALL
SELECT id, 'Mysore' FROM states WHERE code = 'KA'
UNION ALL
SELECT id, 'Mangalore' FROM states WHERE code = 'KA'
UNION ALL
SELECT id, 'Hubli' FROM states WHERE code = 'KA';

-- Insert Districts for Tamil Nadu
INSERT INTO districts (state_id, name)
SELECT id, 'Chennai' FROM states WHERE code = 'TN'
UNION ALL
SELECT id, 'Coimbatore' FROM states WHERE code = 'TN'
UNION ALL
SELECT id, 'Madurai' FROM states WHERE code = 'TN'
UNION ALL
SELECT id, 'Tiruchirappalli' FROM states WHERE code = 'TN';

-- Insert Districts for Delhi
INSERT INTO districts (state_id, name)
SELECT id, 'Central Delhi' FROM states WHERE code = 'DL'
UNION ALL
SELECT id, 'North Delhi' FROM states WHERE code = 'DL'
UNION ALL
SELECT id, 'South Delhi' FROM states WHERE code = 'DL'
UNION ALL
SELECT id, 'East Delhi' FROM states WHERE code = 'DL'
UNION ALL
SELECT id, 'West Delhi' FROM states WHERE code = 'DL';

-- ============================================
-- SERVICE CATEGORIES & SERVICES
-- ============================================

-- Insert Service Categories
INSERT INTO service_categories (name, description, is_active) VALUES
('Home Appliances', 'Repair and maintenance of home appliances', true),
('Plumbing', 'Plumbing services for residential and commercial', true),
('Electrical', 'Electrical repair and installation services', true),
('Carpentry', 'Furniture repair and carpentry work', true),
('Cleaning', 'Home and office cleaning services', true),
('Painting', 'Interior and exterior painting services', true),
('HVAC', 'Air conditioning and heating services', true),
('Pest Control', 'Pest and termite control services', true);

-- Insert Services for Home Appliances
INSERT INTO services (category_id, name, description, price, estimated_time_minutes, discount_percent, image_url, is_active)
SELECT
    id,
    'AC Repair',
    'Complete air conditioner repair including gas refill, motor repair, and general servicing',
    1500.00,
    120,
    10,
    'https://via.placeholder.com/300x200?text=AC+Repair',
    true
FROM service_categories WHERE name = 'Home Appliances'
UNION ALL
SELECT
    id,
    'Washing Machine Repair',
    'Repair all types of washing machines including drum and top-load models',
    800.00,
    90,
    5,
    'https://via.placeholder.com/300x200?text=Washing+Machine',
    true
FROM service_categories WHERE name = 'Home Appliances'
UNION ALL
SELECT
    id,
    'Refrigerator Repair',
    'Refrigerator and freezer repair, gas refill, and maintenance',
    1200.00,
    120,
    10,
    'https://via.placeholder.com/300x200?text=Refrigerator',
    true
FROM service_categories WHERE name = 'Home Appliances'
UNION ALL
SELECT
    id,
    'TV Repair',
    'LED/LCD/Smart TV repair and installation',
    900.00,
    60,
    0,
    'https://via.placeholder.com/300x200?text=TV+Repair',
    true
FROM service_categories WHERE name = 'Home Appliances'
UNION ALL
SELECT
    id,
    'Microwave Repair',
    'Microwave oven repair and maintenance',
    600.00,
    45,
    5,
    'https://via.placeholder.com/300x200?text=Microwave',
    true
FROM service_categories WHERE name = 'Home Appliances';

-- Insert Services for Plumbing
INSERT INTO services (category_id, name, description, price, estimated_time_minutes, discount_percent, image_url, is_active)
SELECT
    id,
    'Tap & Pipe Repair',
    'Fix leaking taps, pipes, and fittings',
    500.00,
    60,
    0,
    'https://via.placeholder.com/300x200?text=Plumbing',
    true
FROM service_categories WHERE name = 'Plumbing'
UNION ALL
SELECT
    id,
    'Bathroom Fitting',
    'Install and repair bathroom fixtures including sinks, toilets, showers',
    1500.00,
    180,
    10,
    'https://via.placeholder.com/300x200?text=Bathroom',
    true
FROM service_categories WHERE name = 'Plumbing'
UNION ALL
SELECT
    id,
    'Water Tank Cleaning',
    'Professional water tank cleaning and sanitization',
    1000.00,
    120,
    15,
    'https://via.placeholder.com/300x200?text=Tank+Cleaning',
    true
FROM service_categories WHERE name = 'Plumbing'
UNION ALL
SELECT
    id,
    'Drain Cleaning',
    'Unclog drains and sewage lines',
    700.00,
    90,
    5,
    'https://via.placeholder.com/300x200?text=Drain+Cleaning',
    true
FROM service_categories WHERE name = 'Plumbing';

-- Insert Services for Electrical
INSERT INTO services (category_id, name, description, price, estimated_time_minutes, discount_percent, image_url, is_active)
SELECT
    id,
    'Switch & Socket Repair',
    'Repair or replace electrical switches, sockets, and boards',
    400.00,
    45,
    0,
    'https://via.placeholder.com/300x200?text=Electrical',
    true
FROM service_categories WHERE name = 'Electrical'
UNION ALL
SELECT
    id,
    'Fan Installation',
    'Install ceiling fans, exhaust fans, and wall fans',
    600.00,
    60,
    5,
    'https://via.placeholder.com/300x200?text=Fan+Install',
    true
FROM service_categories WHERE name = 'Electrical'
UNION ALL
SELECT
    id,
    'Light Fixture Installation',
    'Install and repair all types of light fixtures',
    500.00,
    45,
    0,
    'https://via.placeholder.com/300x200?text=Lighting',
    true
FROM service_categories WHERE name = 'Electrical'
UNION ALL
SELECT
    id,
    'Wiring & Rewiring',
    'Complete electrical wiring and rewiring services',
    2000.00,
    240,
    15,
    'https://via.placeholder.com/300x200?text=Wiring',
    true
FROM service_categories WHERE name = 'Electrical';

-- Insert Services for Carpentry
INSERT INTO services (category_id, name, description, price, estimated_time_minutes, discount_percent, image_url, is_active)
SELECT
    id,
    'Furniture Repair',
    'Repair damaged furniture including chairs, tables, beds',
    800.00,
    120,
    5,
    'https://via.placeholder.com/300x200?text=Furniture',
    true
FROM service_categories WHERE name = 'Carpentry'
UNION ALL
SELECT
    id,
    'Door & Window Repair',
    'Fix doors, windows, and frames',
    700.00,
    90,
    0,
    'https://via.placeholder.com/300x200?text=Door+Repair',
    true
FROM service_categories WHERE name = 'Carpentry'
UNION ALL
SELECT
    id,
    'Cabinet Installation',
    'Install kitchen and bathroom cabinets',
    1500.00,
    180,
    10,
    'https://via.placeholder.com/300x200?text=Cabinet',
    true
FROM service_categories WHERE name = 'Carpentry';

-- Insert Services for Cleaning
INSERT INTO services (category_id, name, description, price, estimated_time_minutes, discount_percent, image_url, is_active)
SELECT
    id,
    'Deep House Cleaning',
    'Complete deep cleaning of entire house',
    2000.00,
    240,
    20,
    'https://via.placeholder.com/300x200?text=House+Cleaning',
    true
FROM service_categories WHERE name = 'Cleaning'
UNION ALL
SELECT
    id,
    'Kitchen Cleaning',
    'Professional kitchen deep cleaning including appliances',
    1200.00,
    120,
    15,
    'https://via.placeholder.com/300x200?text=Kitchen+Clean',
    true
FROM service_categories WHERE name = 'Cleaning'
UNION ALL
SELECT
    id,
    'Bathroom Cleaning',
    'Deep cleaning and sanitization of bathrooms',
    800.00,
    90,
    10,
    'https://via.placeholder.com/300x200?text=Bathroom+Clean',
    true
FROM service_categories WHERE name = 'Cleaning'
UNION ALL
SELECT
    id,
    'Sofa & Carpet Cleaning',
    'Professional sofa and carpet steam cleaning',
    1000.00,
    120,
    10,
    'https://via.placeholder.com/300x200?text=Sofa+Clean',
    true
FROM service_categories WHERE name = 'Cleaning';

-- Insert Services for Painting
INSERT INTO services (category_id, name, description, price, estimated_time_minutes, discount_percent, image_url, is_active)
SELECT
    id,
    'Interior Wall Painting',
    'Professional interior wall painting service',
    3000.00,
    480,
    15,
    'https://via.placeholder.com/300x200?text=Interior+Paint',
    true
FROM service_categories WHERE name = 'Painting'
UNION ALL
SELECT
    id,
    'Exterior Wall Painting',
    'Exterior wall painting and waterproofing',
    5000.00,
    600,
    10,
    'https://via.placeholder.com/300x200?text=Exterior+Paint',
    true
FROM service_categories WHERE name = 'Painting';

-- Insert Services for HVAC
INSERT INTO services (category_id, name, description, price, estimated_time_minutes, discount_percent, image_url, is_active)
SELECT
    id,
    'AC Installation',
    'Professional air conditioner installation',
    2000.00,
    180,
    10,
    'https://via.placeholder.com/300x200?text=AC+Install',
    true
FROM service_categories WHERE name = 'HVAC'
UNION ALL
SELECT
    id,
    'AC Servicing',
    'Regular AC maintenance and servicing',
    700.00,
    60,
    5,
    'https://via.placeholder.com/300x200?text=AC+Service',
    true
FROM service_categories WHERE name = 'HVAC';

-- Insert Services for Pest Control
INSERT INTO services (category_id, name, description, price, estimated_time_minutes, discount_percent, image_url, is_active)
SELECT
    id,
    'General Pest Control',
    'Complete pest control for cockroaches, ants, and common pests',
    1500.00,
    120,
    10,
    'https://via.placeholder.com/300x200?text=Pest+Control',
    true
FROM service_categories WHERE name = 'Pest Control'
UNION ALL
SELECT
    id,
    'Termite Control',
    'Professional termite treatment and prevention',
    2500.00,
    180,
    15,
    'https://via.placeholder.com/300x200?text=Termite',
    true
FROM service_categories WHERE name = 'Pest Control';

-- ============================================
-- SUBSCRIPTION PLANS
-- ============================================

INSERT INTO subscription_plans (name, price, booking_count, validity_days, discount_percent, is_active) VALUES
('Basic', 999.00, 10, 30, 0, true),
('Silver', 2499.00, 30, 60, 5, true),
('Gold', 4499.00, 60, 90, 10, true),
('Platinum', 7999.00, 120, 180, 15, true),
('Premium', 14999.00, 250, 365, 20, true);

-- Insert promotional plan with coupon
INSERT INTO subscription_plans (name, price, booking_count, validity_days, discount_percent, coupon_code, is_active) VALUES
('New Vendor Special', 499.00, 5, 15, 0, 'NEWVENDOR2024', true);

-- ============================================
-- DEMO SUPER ADMIN USER
-- ============================================
-- Password: SuperAdmin@123
-- BCrypt hash with cost factor 12

INSERT INTO users (firebase_uid, role, email, phone, name, password_hash, is_approved, is_blocked)
VALUES (
    NULL,
    'super_admin',
    'superadmin@basistha.com',
    '+919999999999',
    'superadmin',
    '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewY5GyYqFfNE6F92',
    true,
    false
);

-- Note: For other user types (customer, vendor, admin), they will be created through signup flows
-- which use Firebase Authentication. Only super_admin uses direct database authentication.

-- ============================================
-- ANALYTICS HELPER VIEWS
-- ============================================

CREATE OR REPLACE VIEW vendor_stats AS
SELECT
    u.id AS vendor_id,
    u.name AS vendor_name,
    u.email,
    COUNT(DISTINCT b.id) AS total_bookings,
    COUNT(DISTINCT CASE WHEN b.status = 'completed' THEN b.id END) AS completed_bookings,
    COUNT(DISTINCT CASE WHEN b.cancelled_by = u.id THEN b.id END) AS cancelled_by_vendor,
    COALESCE(AVG(f.rating), 0) AS average_rating,
    COUNT(DISTINCT f.id) AS total_reviews,
    COALESCE(SUM(CASE WHEN b.status = 'completed' THEN b.tentative_price ELSE 0 END), 0) AS total_earnings
FROM users u
LEFT JOIN bookings b ON u.id = b.vendor_id
LEFT JOIN feedback f ON u.id = f.vendor_id
WHERE u.role = 'vendor'
GROUP BY u.id, u.name, u.email;

CREATE OR REPLACE VIEW customer_stats AS
SELECT
    u.id AS customer_id,
    u.name AS customer_name,
    u.email,
    COUNT(DISTINCT b.id) AS total_bookings,
    COUNT(DISTINCT CASE WHEN b.status = 'completed' THEN b.id END) AS completed_bookings,
    COUNT(DISTINCT CASE WHEN b.status = 'cancelled' THEN b.id END) AS cancelled_bookings,
    COUNT(DISTINCT f.id) AS feedback_given,
    COALESCE(SUM(b.tentative_price), 0) AS total_spent
FROM users u
LEFT JOIN bookings b ON u.id = b.customer_id
LEFT JOIN feedback f ON u.id = f.customer_id
WHERE u.role = 'customer'
GROUP BY u.id, u.name, u.email;

COMMENT ON VIEW vendor_stats IS 'Aggregated statistics for vendors including ratings and earnings';
COMMENT ON VIEW customer_stats IS 'Aggregated statistics for customers including bookings and spending';
