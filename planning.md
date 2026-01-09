# Enterprise Booking Platform - Implementation Plan

## Overview
A production-ready, scalable, enterprise-grade booking platform with multi-role RBAC (Super Admin, Admin, Vendor, Customer), Firebase Authentication, PostgreSQL database, React/TypeScript frontend, and Node.js REST API backend. Designed to scale to 1M+ users with transaction-safe booking flows, subscription management, and comprehensive analytics.

## Project Structure

**Monorepo layout:**
```
basistha/
├── frontend/          # React + TypeScript + Tailwind CSS
│   ├── src/
│   │   ├── pages/
│   │   ├── components/
│   │   ├── store/     # Zustand state management
│   │   ├── services/  # API clients
│   │   ├── hooks/
│   │   ├── utils/
│   │   └── types/
│   ├── public/
│   └── package.json
├── backend/           # Node.js + Express + PostgreSQL
│   ├── src/
│   │   ├── routes/
│   │   ├── controllers/
│   │   ├── models/
│   │   ├── middleware/
│   │   ├── services/
│   │   ├── utils/
│   │   └── types/
│   └── package.json
├── shared/            # Shared types and constants
│   ├── types/
│   ├── constants/
│   └── utils/
└── README.md
```

## Technology Stack Confirmation
- **Frontend:** React 18+, TypeScript, React Router v6, Zustand, Tailwind CSS
- **Backend:** Node.js 20+, Express.js, TypeScript
- **Database:** PostgreSQL 15+
- **Authentication:** Firebase Authentication (email/password, OTP)
- **Storage:** Firebase Storage (images, documents)
- **API:** RESTful with clean separation of concerns

---

## Database Schema (PostgreSQL)

### Core Tables

#### users
Stores all user types (Super Admin, Admin, Vendor, Customer)
```sql
id                    UUID PRIMARY KEY DEFAULT gen_random_uuid()
firebase_uid          VARCHAR(255) UNIQUE NOT NULL
role                  VARCHAR(20) NOT NULL CHECK (role IN ('super_admin', 'admin', 'vendor', 'customer'))
email                 VARCHAR(255) UNIQUE NOT NULL
phone                 VARCHAR(20) UNIQUE NOT NULL
name                  VARCHAR(255) NOT NULL
address               TEXT
pincode               VARCHAR(10)
country_id            UUID REFERENCES countries(id)
state_id              UUID REFERENCES states(id)
district_id           UUID REFERENCES districts(id)
profile_image_url     TEXT
govt_id_front_url     TEXT (Vendor only)
govt_id_back_url      TEXT (Vendor only)
category_id           UUID REFERENCES service_categories(id) (Vendor only)
is_approved           BOOLEAN DEFAULT false (Vendor only)
is_blocked            BOOLEAN DEFAULT false
block_reason          TEXT
block_image_url       TEXT
created_at            TIMESTAMP DEFAULT NOW()
updated_at            TIMESTAMP DEFAULT NOW()

Indexes:
- firebase_uid (unique)
- email (unique)
- phone (unique)
- role
- is_approved (for vendor queries)
- is_blocked
```

#### bookings
Core booking entity with transaction-safe status management
```sql
id                        UUID PRIMARY KEY DEFAULT gen_random_uuid()
customer_id               UUID NOT NULL REFERENCES users(id)
service_id                UUID NOT NULL REFERENCES services(id)
vendor_id                 UUID REFERENCES users(id) (NULL until assigned)
work_description          TEXT NOT NULL
scheduled_at              TIMESTAMP NOT NULL
address                   TEXT NOT NULL
pincode                   VARCHAR(10) NOT NULL
latitude                  DECIMAL(10, 8)
longitude                 DECIMAL(11, 8)
status                    VARCHAR(20) NOT NULL CHECK (status IN ('pending', 'accepted', 'in_progress', 'completed', 'cancelled'))
tentative_price           DECIMAL(10, 2) NOT NULL
tentative_time_minutes    INTEGER NOT NULL
cancelled_by              UUID REFERENCES users(id)
cancellation_reason       TEXT
cancelled_at              TIMESTAMP
created_at                TIMESTAMP DEFAULT NOW()
updated_at                TIMESTAMP DEFAULT NOW()

Indexes:
- customer_id
- vendor_id
- service_id
- status
- pincode (for vendor matching)
- scheduled_at
- created_at
- COMPOSITE (status, pincode) for vendor queries
```

#### booking_images
Images uploaded during booking creation
```sql
id                    UUID PRIMARY KEY DEFAULT gen_random_uuid()
booking_id            UUID NOT NULL REFERENCES bookings(id) ON DELETE CASCADE
image_url             TEXT NOT NULL
uploaded_at           TIMESTAMP DEFAULT NOW()

Indexes:
- booking_id
```

#### booking_status_history
Audit trail for booking status changes
```sql
id                    UUID PRIMARY KEY DEFAULT gen_random_uuid()
booking_id            UUID NOT NULL REFERENCES bookings(id) ON DELETE CASCADE
from_status           VARCHAR(20)
to_status             VARCHAR(20) NOT NULL
changed_by            UUID NOT NULL REFERENCES users(id)
reason                TEXT
created_at            TIMESTAMP DEFAULT NOW()

Indexes:
- booking_id
- created_at
```

#### services
Service sub-categories (e.g., "AC Repair", "TV Installation")
```sql
id                        UUID PRIMARY KEY DEFAULT gen_random_uuid()
category_id               UUID NOT NULL REFERENCES service_categories(id)
name                      VARCHAR(255) NOT NULL
description               TEXT NOT NULL
price                     DECIMAL(10, 2) NOT NULL
estimated_time_minutes    INTEGER NOT NULL
discount_percent          DECIMAL(5, 2) DEFAULT 0
image_url                 TEXT NOT NULL
is_active                 BOOLEAN DEFAULT true
created_at                TIMESTAMP DEFAULT NOW()
updated_at                TIMESTAMP DEFAULT NOW()

Indexes:
- category_id
- is_active
- name
```

#### service_categories
Main service categories (e.g., "Home Appliances", "Plumbing")
```sql
id                    UUID PRIMARY KEY DEFAULT gen_random_uuid()
name                  VARCHAR(255) NOT NULL UNIQUE
description           TEXT
icon_url              TEXT
is_active             BOOLEAN DEFAULT true
created_at            TIMESTAMP DEFAULT NOW()
updated_at            TIMESTAMP DEFAULT NOW()

Indexes:
- is_active
```

#### vendor_pincodes
Serviceable pincodes for each vendor (multi-select during signup)
```sql
id                    UUID PRIMARY KEY DEFAULT gen_random_uuid()
vendor_id             UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE
pincode               VARCHAR(10) NOT NULL
created_at            TIMESTAMP DEFAULT NOW()

Indexes:
- vendor_id
- pincode
- COMPOSITE (vendor_id, pincode) UNIQUE
```

#### subscription_plans
Vendor subscription plans
```sql
id                    UUID PRIMARY KEY DEFAULT gen_random_uuid()
name                  VARCHAR(255) NOT NULL
price                 DECIMAL(10, 2) NOT NULL
booking_count         INTEGER NOT NULL
validity_days         INTEGER NOT NULL
discount_percent      DECIMAL(5, 2) DEFAULT 0
coupon_code           VARCHAR(50) UNIQUE
is_active             BOOLEAN DEFAULT true
created_at            TIMESTAMP DEFAULT NOW()
updated_at            TIMESTAMP DEFAULT NOW()

Indexes:
- is_active
- coupon_code
```

#### vendor_subscriptions
Active/expired subscriptions for vendors
```sql
id                    UUID PRIMARY KEY DEFAULT gen_random_uuid()
vendor_id             UUID NOT NULL REFERENCES users(id)
plan_id               UUID NOT NULL REFERENCES subscription_plans(id)
remaining_bookings    INTEGER NOT NULL
expires_at            DATE NOT NULL
purchased_at          TIMESTAMP DEFAULT NOW()

Indexes:
- vendor_id
- expires_at
- COMPOSITE (vendor_id, expires_at) for active subscription queries
```

#### tickets
Support tickets raised by vendors/customers
```sql
id                    UUID PRIMARY KEY DEFAULT gen_random_uuid()
user_id               UUID NOT NULL REFERENCES users(id)
subject               VARCHAR(255) NOT NULL
description           TEXT NOT NULL
status                VARCHAR(20) NOT NULL CHECK (status IN ('pending', 'in_progress', 'resolved', 'not_resolved'))
assigned_to           UUID REFERENCES users(id) (Admin)
resolved_at           TIMESTAMP
created_at            TIMESTAMP DEFAULT NOW()
updated_at            TIMESTAMP DEFAULT NOW()

Indexes:
- user_id
- assigned_to
- status
- created_at
```

#### feedback
Customer feedback for completed bookings
```sql
id                    UUID PRIMARY KEY DEFAULT gen_random_uuid()
booking_id            UUID NOT NULL REFERENCES bookings(id) UNIQUE
customer_id           UUID NOT NULL REFERENCES users(id)
vendor_id             UUID NOT NULL REFERENCES users(id)
rating                INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5)
comment               TEXT
created_at            TIMESTAMP DEFAULT NOW()

Indexes:
- booking_id (unique - one feedback per booking)
- vendor_id (for vendor ratings)
- customer_id
```

#### admin_permissions
Granular permissions for admins (Super Admin only)
```sql
id                    UUID PRIMARY KEY DEFAULT gen_random_uuid()
admin_id              UUID NOT NULL REFERENCES users(id)
permission_type       VARCHAR(50) NOT NULL CHECK (permission_type IN (
                        'booking_management',
                        'vendor_management',
                        'customer_management',
                        'subscription_management',
                        'ticket_management',
                        'service_management',
                        'analytics'
                      ))
granted_at            TIMESTAMP DEFAULT NOW()

Indexes:
- admin_id
- COMPOSITE (admin_id, permission_type) UNIQUE
```

#### countries
Geographic hierarchy - countries
```sql
id                    UUID PRIMARY KEY DEFAULT gen_random_uuid()
name                  VARCHAR(255) NOT NULL UNIQUE
code                  VARCHAR(10) NOT NULL UNIQUE
created_at            TIMESTAMP DEFAULT NOW()

Indexes:
- code
```

#### states
Geographic hierarchy - states/provinces
```sql
id                    UUID PRIMARY KEY DEFAULT gen_random_uuid()
country_id            UUID NOT NULL REFERENCES countries(id)
name                  VARCHAR(255) NOT NULL
code                  VARCHAR(10)
created_at            TIMESTAMP DEFAULT NOW()

Indexes:
- country_id
- COMPOSITE (country_id, name)
```

#### districts
Geographic hierarchy - districts/cities
```sql
id                    UUID PRIMARY KEY DEFAULT gen_random_uuid()
state_id              UUID NOT NULL REFERENCES states(id)
name                  VARCHAR(255) NOT NULL
created_at            TIMESTAMP DEFAULT NOW()

Indexes:
- state_id
```

#### audit_logs
System-wide audit trail for critical actions
```sql
id                    UUID PRIMARY KEY DEFAULT gen_random_uuid()
user_id               UUID REFERENCES users(id)
action                VARCHAR(100) NOT NULL
details               JSONB
created_at            TIMESTAMP DEFAULT NOW()

Indexes:
- user_id
- action
- created_at (DESC) for recent logs
```

### Database Performance Optimizations

**Critical indexes already specified above**

**Additional optimizations:**
- Use JSONB for audit_logs.details (flexible structure, GIN indexing if needed)
- Partitioning for audit_logs by created_at (monthly) once data grows
- Materialized views for analytics queries (refresh hourly)
- Connection pooling (pg-pool with min 10, max 50 connections)
- Read replicas for analytics queries in production

---

## RBAC Permission Matrix

### Role Definitions

#### Super Admin
**Full system control - no restrictions**

**Capabilities:**
- Create, edit, delete, block admins
- Assign granular permissions to admins
- All admin capabilities (even without explicit permissions)
- View admin analytics and activity logs
- Access to separate Super Admin portal (different URL)
- Cannot be blocked or deleted by anyone

**Access:**
- Separate login URL: `/super-admin/login` (not linked in public site)
- Username + password authentication (no OTP)
- Forgot password: Username → New password (direct update, no email)

#### Admin
**Permission-based access - Super Admin assigns specific permissions**

**Available Permissions (granular):**
1. `booking_management` - View all bookings, cancel bookings (with reason), filter/search bookings
2. `vendor_management` - Approve/reject/block vendors, edit vendor details, export vendor data
3. `customer_management` - Block customers (with reason), view customer details, export customer data
4. `subscription_management` - Create/edit subscription plans, view vendor subscriptions, manage coupons
5. `ticket_management` - View all tickets, update ticket status, assign tickets
6. `service_management` - CRUD service categories and sub-categories
7. `analytics` - View system analytics, charts, earnings reports

**Access:**
- Standard login URL: `/login`
- Email/password + OTP for forgot password
- Dashboard shows only permitted sections

**Restrictions:**
- Cannot access sections without permission
- Cannot create other admins
- Cannot modify own permissions
- Can be blocked by Super Admin

#### Vendor
**Service provider with booking acceptance capabilities**

**Capabilities:**
- View available bookings (filtered by serviceable pincodes + service category)
- Accept bookings (if subscription active and remaining_bookings > 0)
- Cancel accepted bookings (with mandatory reason)
- View scheduled bookings (accepted bookings only)
- Purchase subscription plans
- Raise support tickets
- View own profile (read-only except password)
- Change password

**Access:**
- Standard login URL: `/login`
- Email/password + OTP for forgot password
- Must be approved (is_approved = true) to login
- Must have active subscription to accept bookings

**Restrictions:**
- Cannot view bookings outside serviceable pincodes
- Cannot view bookings for different service categories
- Cannot edit profile (must raise ticket)
- Cannot see customer details until booking accepted
- Blocked vendors cannot login

#### Customer
**End user who books services**

**Capabilities:**
- Browse all services (without login)
- Create bookings (requires login)
- Cancel bookings (with mandatory reason if vendor accepted)
- View own bookings with status
- Give feedback (only for completed bookings)
- Edit profile (except email and phone)
- Change password
- Save multiple addresses

**Access:**
- Standard login URL: `/login`
- Email/password + OTP for forgot password
- Can signup as customer

**Restrictions:**
- Cannot book without login
- Cannot give feedback for incomplete bookings
- Cannot edit email/phone (must raise ticket)
- Blocked customers cannot login
- Cannot see vendor details until booking accepted

### Permission Enforcement

#### Frontend Route Protection
```
Public routes (no auth):
- / (Home)
- /services (Service list)
- /services/:id (Service detail)
- /about
- /contact
- /login
- /signup
- /become-vendor
- /super-admin/login

Protected routes (auth required):
Customer:
- /customer/dashboard
- /customer/profile
- /customer/bookings
- /customer/bookings/:id
- /customer/feedback

Vendor:
- /vendor/dashboard
- /vendor/profile
- /vendor/bookings
- /vendor/bookings/:id
- /vendor/subscription
- /vendor/scheduled-bookings

Admin (permission-based):
- /admin/dashboard
- /admin/profile
- /admin/bookings (requires booking_management)
- /admin/vendors (requires vendor_management)
- /admin/customers (requires customer_management)
- /admin/subscriptions (requires subscription_management)
- /admin/tickets (requires ticket_management)
- /admin/services (requires service_management)
- /admin/analytics (requires analytics)

Super Admin:
- /super-admin/dashboard
- /super-admin/admins
- /super-admin/analytics
- All admin routes (unrestricted)
```

#### Backend API Protection

**Every API endpoint must:**
1. Verify Firebase token
2. Extract user from database using firebase_uid
3. Check role and permissions
4. Validate access to specific resources

**Middleware chain:**
```
Request → authenticateFirebase → loadUser → checkRole → checkPermission → controller
```

**Implementation location:** backend/src/middleware/auth.ts

**Middleware functions needed:**
- `authenticateFirebase()` - Verifies Firebase token, extracts firebase_uid
- `loadUser()` - Loads user from database, attaches to req.user
- `requireRole(...roles)` - Checks if user.role is in allowed roles
- `requirePermission(permission)` - For admins, checks admin_permissions table
- `requireOwnResource(resourceKey)` - Ensures user can only access own resources

**Example usage:**
```
GET /api/bookings/:id
Middleware: [authenticateFirebase, loadUser, requireRole('customer', 'vendor', 'admin', 'super_admin'), checkBookingAccess]

Where checkBookingAccess verifies:
- Customer: booking.customer_id === req.user.id
- Vendor: booking.vendor_id === req.user.id (only if accepted)
- Admin: has booking_management permission
- Super Admin: always allowed
```

### Role-Based UI Rendering

**Frontend must conditionally render based on:**
- Current user role (from Zustand store)
- Admin permissions (from Zustand store)
- Resource ownership (booking belongs to current user)

**Implementation:**
- Zustand store: frontend/src/store/authStore.ts
- Contains: user object, role, permissions array, isAuthenticated boolean
- Helper functions: hasPermission(permission), isRole(role), canAccess(resource)

---

## Authentication Flows

### Customer/Vendor/Admin Login

**Route:** POST /api/auth/login
**Frontend page:** /login

**Flow:**
1. User enters email + password
2. Frontend calls Firebase `signInWithEmailAndPassword(email, password)`
3. Firebase returns token and user UID
4. Frontend sends token to backend: POST /api/auth/verify with Authorization header
5. Backend verifies token with Firebase Admin SDK `verifyIdToken(token)`
6. Backend extracts firebase_uid from token
7. Backend queries database: `SELECT * FROM users WHERE firebase_uid = ?`
8. Backend checks:
   - User exists in database
   - User not blocked (is_blocked = false)
   - If vendor: is_approved = true
9. Backend loads admin permissions if role = 'admin'
10. Backend generates JWT containing: user_id, role, permissions (if admin)
11. Backend returns: `{ token: jwt, user: {...}, role, permissions }`
12. Frontend stores in Zustand authStore and localStorage
13. Frontend redirects based on role:
    - customer → /customer/dashboard
    - vendor → /vendor/dashboard
    - admin → /admin/dashboard

**Error handling:**
- Invalid credentials: "Invalid email or password"
- User not found in database: "Account not found. Please contact support."
- Vendor not approved: "Your account is pending approval"
- User blocked: "Your account has been blocked. Contact support."

**Implementation files:**
- Frontend: frontend/src/pages/Login.tsx
- Frontend service: frontend/src/services/authService.ts
- Backend: backend/src/routes/auth.ts
- Backend controller: backend/src/controllers/authController.ts

### Super Admin Login

**Route:** POST /api/super-admin/login
**Frontend page:** /super-admin/login

**Flow:**
1. User enters username + password (NO email/Firebase)
2. Frontend sends: POST /api/super-admin/login with { username, password }
3. Backend queries: `SELECT * FROM users WHERE role = 'super_admin' AND name = ?`
4. Backend verifies password using bcrypt: `bcrypt.compare(password, user.password_hash)`
5. Backend generates JWT containing: user_id, role='super_admin'
6. Backend returns: `{ token: jwt, user: {...}, role: 'super_admin' }`
7. Frontend stores in Zustand and localStorage
8. Frontend redirects to /super-admin/dashboard

**Security:**
- Password must be hashed with bcrypt (cost factor 12)
- Rate limiting: 5 attempts per 15 minutes per IP
- Failed attempts logged to audit_logs

**Error handling:**
- Invalid credentials: "Invalid username or password"
- Rate limited: "Too many attempts. Try again in 15 minutes."

**Implementation files:**
- Frontend: frontend/src/pages/SuperAdminLogin.tsx
- Backend: backend/src/routes/superAdmin.ts
- Backend controller: backend/src/controllers/superAdminController.ts

### Forgot Password - Customer/Vendor/Admin

**Route:** POST /api/auth/forgot-password/*
**Frontend page:** /forgot-password

**Step 1: Request OTP**
1. User enters username + email + phone
2. Frontend: POST /api/auth/forgot-password/request with { username, email, phone }
3. Backend queries: `SELECT * FROM users WHERE name = ? AND email = ? AND phone = ?`
4. If not found: Return 404 "No account found with these details"
5. Backend generates random 6-digit OTP
6. Backend creates temporary otp_verifications table entry:
   ```sql
   INSERT INTO otp_verifications (user_id, otp_code, expires_at, is_used)
   VALUES (?, ?, NOW() + INTERVAL '10 minutes', false)
   ```
7. Backend sends email with OTP (use nodemailer or SendGrid)
8. Backend returns: `{ message: "OTP sent to your email", user_id: uuid }` (masked)
9. Frontend shows OTP input field

**Step 2: Verify OTP**
1. User enters 6-digit OTP
2. Frontend: POST /api/auth/forgot-password/verify-otp with { user_id, otp_code }
3. Backend queries: `SELECT * FROM otp_verifications WHERE user_id = ? AND otp_code = ? AND is_used = false AND expires_at > NOW()`
4. If not found or expired: Return 400 "Invalid or expired OTP"
5. If valid: Return `{ valid: true, reset_token: jwt }` (short-lived token for password reset)
6. Frontend shows new password fields

**Step 3: Reset Password**
1. User enters new password (min 8 chars, 1 uppercase, 1 number, 1 special)
2. Frontend validates password strength
3. Frontend: POST /api/auth/forgot-password/reset with { reset_token, new_password }
4. Backend verifies reset_token (JWT with 10min expiry)
5. Backend updates Firebase password: `admin.auth().updateUser(firebase_uid, { password })`
6. Backend marks OTP as used: `UPDATE otp_verifications SET is_used = true`
7. Backend logs to audit_logs: action='password_reset'
8. Backend returns: `{ message: "Password updated successfully" }`
9. Frontend redirects to /login with success message

**Security:**
- OTP expires after 10 minutes
- OTP can only be used once
- Rate limiting: 3 requests per hour per email
- Reset token expires after 10 minutes

**OTP Verifications Table (new):**
```sql
CREATE TABLE otp_verifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id),
    otp_code VARCHAR(6) NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    is_used BOOLEAN DEFAULT false,
    created_at TIMESTAMP DEFAULT NOW()
);
CREATE INDEX idx_otp_user_id ON otp_verifications(user_id);
CREATE INDEX idx_otp_expires ON otp_verifications(expires_at);
```

**Implementation files:**
- Frontend: frontend/src/pages/ForgotPassword.tsx
- Backend: backend/src/routes/auth.ts (three endpoints)
- Backend controller: backend/src/controllers/authController.ts
- Email service: backend/src/services/emailService.ts

### Forgot Password - Super Admin

**Route:** POST /api/super-admin/forgot-password
**Frontend page:** /super-admin/forgot-password

**Simplified flow (no email/OTP):**
1. User enters username only
2. Frontend: POST /api/super-admin/forgot-password/request with { username }
3. Backend queries: `SELECT * FROM users WHERE role = 'super_admin' AND name = ?`
4. If not found: Return 404 "Super Admin not found"
5. Backend returns: `{ user_id: uuid }` (allows password reset)
6. Frontend immediately shows new password fields
7. User enters new password
8. Frontend: POST /api/super-admin/forgot-password/reset with { user_id, new_password }
9. Backend verifies user_id is super_admin
10. Backend hashes password: `bcrypt.hash(new_password, 12)`
11. Backend updates: `UPDATE users SET password_hash = ? WHERE id = ?`
12. Backend logs to audit_logs
13. Backend returns: `{ message: "Password updated" }`
14. Frontend redirects to /super-admin/login

**Security consideration:**
- This simplified flow is acceptable because Super Admin login URL is not publicly linked
- Super Admin username must be kept confidential
- Consider adding IP whitelist for super-admin routes in production

**Implementation files:**
- Frontend: frontend/src/pages/SuperAdminForgotPassword.tsx
- Backend: backend/src/routes/superAdmin.ts
- Backend controller: backend/src/controllers/superAdminController.ts

### Signup Flows

#### Customer Signup

**Route:** POST /api/auth/signup/customer
**Frontend page:** /signup

**Required fields (all mandatory except profile photo):**
- name (string, 2-100 chars)
- email (unique, valid format)
- phone (unique, valid format)
- password (min 8 chars, 1 uppercase, 1 number, 1 special)
- address (text)
- pincode (string, 6 digits)
- country_id (UUID, from dropdown)
- state_id (UUID, from dropdown)
- district_id (UUID, from dropdown)
- profile_image (file, optional, max 5MB, jpg/png only)
- terms_accepted (boolean, must be true)

**Flow:**
1. User fills form and clicks "Sign Up"
2. Frontend validates all fields client-side
3. If profile image provided: Upload to Firebase Storage first, get URL
4. Frontend creates Firebase user: `createUserWithEmailAndPassword(email, password)`
5. Firebase returns firebase_uid and token
6. Frontend: POST /api/auth/signup/customer with all data + firebase_uid
7. Backend validates:
   - Email not already in database
   - Phone not already in database
   - All required fields present
8. Backend creates user in database:
   ```sql
   INSERT INTO users (
     firebase_uid, role, email, phone, name, address, pincode,
     country_id, state_id, district_id, profile_image_url,
     is_approved, is_blocked, created_at
   ) VALUES (?, 'customer', ?, ?, ?, ?, ?, ?, ?, ?, ?, true, false, NOW())
   ```
9. Backend logs to audit_logs: action='customer_signup'
10. Backend returns: `{ message: "Account created successfully", user: {...} }`
11. Frontend redirects to /login with success message

**Error handling:**
- Email exists: "Email already registered"
- Phone exists: "Phone number already registered"
- Validation errors: Specific field errors
- Firebase errors: "Unable to create account. Try again."

**Implementation files:**
- Frontend: frontend/src/pages/Signup.tsx
- Backend: backend/src/routes/auth.ts
- Backend controller: backend/src/controllers/authController.ts
- Firebase service: backend/src/services/firebaseService.ts

#### Vendor Signup

**Route:** POST /api/auth/signup/vendor
**Frontend page:** /become-vendor

**Required fields (ALL mandatory):**
- name (string, 2-100 chars)
- email (unique, valid format)
- phone (unique, valid format)
- password (min 8 chars, 1 uppercase, 1 number, 1 special)
- address (text)
- pincode (string, 6 digits)
- country_id (UUID, from dropdown)
- state_id (UUID, from dropdown)
- district_id (UUID, from dropdown)
- govt_id_front (file, max 5MB, jpg/png/pdf)
- govt_id_back (file, max 5MB, jpg/png/pdf)
- category_id (UUID, from service categories dropdown)
- sub_categories (array of service IDs - vendor can provide multiple services)
- profile_image (file, max 5MB, jpg/png only)
- serviceable_pincodes (array of strings, min 1, max 50)
- terms_accepted (boolean, must be true)

**Flow:**
1. User fills comprehensive vendor form
2. Frontend validates all fields client-side
3. Frontend uploads images to Firebase Storage:
   - govt_id_front → get URL
   - govt_id_back → get URL
   - profile_image → get URL
4. Frontend creates Firebase user: `createUserWithEmailAndPassword(email, password)`
5. Firebase returns firebase_uid and token
6. Frontend: POST /api/auth/signup/vendor with all data + firebase_uid
7. Backend validates all fields
8. Backend starts database transaction:
   ```sql
   BEGIN;

   INSERT INTO users (
     firebase_uid, role, email, phone, name, address, pincode,
     country_id, state_id, district_id, profile_image_url,
     govt_id_front_url, govt_id_back_url, category_id,
     is_approved, is_blocked, created_at
   ) VALUES (..., 'vendor', ..., false, false, NOW())
   RETURNING id;

   -- Insert serviceable pincodes
   INSERT INTO vendor_pincodes (vendor_id, pincode)
   VALUES (vendor_id, pincode1), (vendor_id, pincode2), ...;

   COMMIT;
   ```
9. Backend logs to audit_logs: action='vendor_signup'
10. Backend sends notification to admins (email or in-app)
11. Backend returns: `{ message: "Application submitted. Pending admin approval." }`
12. Frontend shows success message: "Your vendor application is under review. You'll be notified once approved."

**Vendor approval required:**
- is_approved = false by default
- Vendor cannot login until admin approves
- Admin reviews govt IDs and profile before approval

**Error handling:**
- Email exists: "Email already registered"
- Phone exists: "Phone number already registered"
- Missing govt ID: "Government ID documents required"
- Invalid file types: "Only JPG, PNG, PDF files allowed"
- Too many pincodes: "Maximum 50 pincodes allowed"

**Implementation files:**
- Frontend: frontend/src/pages/BecomeVendor.tsx
- Backend: backend/src/routes/auth.ts
- Backend controller: backend/src/controllers/authController.ts
- Firebase service: backend/src/services/firebaseService.ts
- Notification service: backend/src/services/notificationService.ts

### Session Management

**JWT token structure:**
```json
{
  "user_id": "uuid",
  "firebase_uid": "string",
  "role": "customer|vendor|admin|super_admin",
  "permissions": ["permission1", "permission2"], // Only for admins
  "iat": 1234567890,
  "exp": 1234567890
}
```

**Token expiry:**
- Access token: 24 hours
- Refresh token: 30 days (stored in database)

**Token refresh flow:**
- Frontend checks token expiry before each API call
- If expired: POST /api/auth/refresh with refresh_token
- Backend validates refresh_token, issues new access_token
- Frontend updates token in store and localStorage

**Logout:**
- Frontend: POST /api/auth/logout
- Backend invalidates refresh_token in database
- Frontend clears Zustand store and localStorage
- Frontend redirects to /login

**Implementation files:**
- Token utils: backend/src/utils/jwtUtils.ts
- Refresh tokens table needed in database

---

## Core Booking Flow

### Overview
The booking system is the heart of the application. It must be transaction-safe, real-time, and handle race conditions (multiple vendors accepting simultaneously).

### Booking Creation (Customer)

**Trigger:** Customer clicks service card on /services page
**Frontend page:** Modal component overlaying current page

**UI Requirements (see mockup):**
- Modal window 700px wide, max 750px height
- Service image (140x140px) + name + description + tentative price + time
- Work description textarea (mandatory, 10-1000 chars)
- Schedule date/time picker (mandatory, minimum 2 hours from now)
- Optional image upload (max 5 images, 5MB each, jpg/png only)
- Address selection with 3 options:
  1. GPS Location (default) - auto-detect using browser geolocation API
  2. Profile Address - dropdown of saved addresses from user profile
  3. New Address - manual entry with pincode, full address fields
- "Book Now" button - blue background, changes to green on success

**Frontend validation:**
- Work description: required, min 10 chars, max 1000 chars
- Scheduled time: must be at least 2 hours in future
- Address: must include pincode (6 digits)
- Images: validate size and type before upload
- User must be logged in (redirect to /login if not)

**Flow:**
1. Customer clicks service card
2. If not logged in: Redirect to /login with return URL
3. If logged in: Open booking modal
4. Customer fills all required fields
5. If images selected: Upload to Firebase Storage (show progress bar)
6. Customer clicks "Book Now"
7. Button shows loading spinner
8. Frontend: POST /api/bookings with payload:
   ```json
   {
     "service_id": "uuid",
     "work_description": "string",
     "scheduled_at": "ISO datetime",
     "address": "full address string",
     "pincode": "string",
     "latitude": "decimal (if GPS)",
     "longitude": "decimal (if GPS)",
     "image_urls": ["url1", "url2"]
   }
   ```
9. Backend processes (see below)
10. On success: Button turns green, success toast, modal auto-closes after 2 seconds
11. Redirect to /customer/bookings with highlighted new booking

**Backend processing:**
Route: POST /api/bookings
Middleware: [authenticateFirebase, loadUser, requireRole('customer')]
Controller: backend/src/controllers/bookingController.ts → createBooking()

**Transaction-safe flow:**
```sql
BEGIN TRANSACTION;

-- 1. Get service details
SELECT id, category_id, price, estimated_time_minutes, discount_percent
FROM services
WHERE id = ? AND is_active = true;

-- Calculate tentative price after discount
tentative_price = price - (price * discount_percent / 100)

-- 2. Create booking
INSERT INTO bookings (
  customer_id, service_id, work_description, scheduled_at,
  address, pincode, latitude, longitude,
  status, tentative_price, tentative_time_minutes,
  created_at, updated_at
) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, NOW(), NOW())
RETURNING id;

-- 3. Insert images if any
INSERT INTO booking_images (booking_id, image_url, uploaded_at)
VALUES (booking_id, url1, NOW()), (booking_id, url2, NOW()), ...;

-- 4. Insert status history
INSERT INTO booking_status_history (
  booking_id, from_status, to_status, changed_by, created_at
) VALUES (booking_id, NULL, 'pending', customer_id, NOW());

-- 5. Log audit
INSERT INTO audit_logs (user_id, action, details, created_at)
VALUES (customer_id, 'booking_created', '{"booking_id": "..."}', NOW());

COMMIT;
```

**Post-creation actions:**
1. Send notification to admin(s) with booking_management permission
2. Trigger vendor matching process (see below)
3. Return booking object to frontend

**Error handling:**
- Service not found: 404 "Service not available"
- Service inactive: 400 "This service is currently unavailable"
- Invalid scheduled time: 400 "Please schedule at least 2 hours from now"
- Invalid pincode: 400 "Invalid pincode format"
- Database error: 500 "Unable to create booking. Please try again"

**Implementation files:**
- Frontend: frontend/src/components/BookingModal.tsx
- Frontend service: frontend/src/services/bookingService.ts
- Backend route: backend/src/routes/bookings.ts
- Backend controller: backend/src/controllers/bookingController.ts
- Geolocation util: frontend/src/utils/geolocation.ts

### Vendor Matching & Distribution

**Trigger:** Immediately after booking created (status = 'pending')
**Process:** Backend service finds eligible vendors

**Eligibility criteria:**
```sql
SELECT DISTINCT u.id, u.name, u.email, u.phone
FROM users u
JOIN vendor_pincodes vp ON u.id = vp.vendor_id
JOIN vendor_subscriptions vs ON u.id = vs.vendor_id
WHERE u.role = 'vendor'
  AND u.category_id = ? -- booking's service category
  AND vp.pincode = ? -- booking's pincode
  AND u.is_approved = true
  AND u.is_blocked = false
  AND vs.remaining_bookings > 0
  AND vs.expires_at >= CURRENT_DATE
ORDER BY u.created_at ASC -- first come first serve for fairness
```

**Distribution:**
1. Query finds all eligible vendors
2. If no vendors found:
   - Send notification to admin(s): "No vendors available for booking #{id}"
   - Booking remains in pending state
   - Admin can manually assign or cancel
3. If vendors found:
   - Create in-app notifications for all eligible vendors
   - Send push notifications (if implemented)
   - Send email notifications (optional, configurable)
   - Vendors see booking in their "Available Bookings" list

**Vendor view of available bookings:**
- GET /api/vendors/bookings/available
- Returns bookings filtered by vendor's pincodes and category
- Shows: service name, customer name (first name only), scheduled time, address (without full details), pincode, tentative price
- Does NOT show: customer phone, full address details, customer profile

**Race condition handling (critical):**
When multiple vendors click "Accept" simultaneously:
```sql
BEGIN TRANSACTION ISOLATION LEVEL SERIALIZABLE;

-- 1. Lock and check booking still pending
SELECT id, status, service_id, customer_id
FROM bookings
WHERE id = ?
FOR UPDATE;

-- If status != 'pending', abort
IF status != 'pending' THEN
  ROLLBACK;
  RETURN 409 "Booking already accepted by another vendor";
END IF;

-- 2. Verify vendor has active subscription
SELECT id, remaining_bookings
FROM vendor_subscriptions
WHERE vendor_id = ?
  AND remaining_bookings > 0
  AND expires_at >= CURRENT_DATE
FOR UPDATE;

-- If no subscription or no bookings left, abort
IF NOT FOUND OR remaining_bookings <= 0 THEN
  ROLLBACK;
  RETURN 403 "Insufficient subscription balance";
END IF;

-- 3. Accept booking
UPDATE bookings
SET vendor_id = ?,
    status = 'accepted',
    updated_at = NOW()
WHERE id = ?;

-- 4. Decrement vendor subscription
UPDATE vendor_subscriptions
SET remaining_bookings = remaining_bookings - 1
WHERE vendor_id = ?
  AND expires_at >= CURRENT_DATE;

-- 5. Record status change
INSERT INTO booking_status_history (
  booking_id, from_status, to_status, changed_by, created_at
) VALUES (?, 'pending', 'accepted', ?, NOW());

-- 6. Log audit
INSERT INTO audit_logs (user_id, action, details, created_at)
VALUES (?, 'booking_accepted', '{"booking_id": "..."}', NOW());

COMMIT;
```

**Post-acceptance actions:**
1. Remove booking from all other vendors' "Available Bookings" list (real-time)
2. Send notification to customer: "Your booking has been accepted by {vendor_name}"
3. Send notification to admin(s): "Booking #{id} assigned to {vendor_name}"
4. Vendor now sees booking in "Scheduled Bookings" with full customer details (name, phone, full address)
5. Customer can now see vendor name and contact info

**Implementation files:**
- Backend service: backend/src/services/vendorMatchingService.ts
- Backend route: backend/src/routes/bookings.ts
- Backend controller: backend/src/controllers/bookingController.ts → acceptBooking()
- Real-time notifications: backend/src/services/notificationService.ts

### Booking Cancellation Flows

#### Customer Cancels (Before Vendor Accepts)
- Simple cancellation, no reason required
- Booking moves to 'cancelled' status
- No subscription impact on any vendor

**Flow:**
1. Customer: DELETE /api/bookings/:id OR PATCH /api/bookings/:id/cancel
2. Backend checks: booking.status === 'pending' AND booking.customer_id === req.user.id
3. UPDATE bookings SET status = 'cancelled', cancelled_by = customer_id, cancelled_at = NOW()
4. No reason required
5. Remove from vendors' available list

#### Customer Cancels (After Vendor Accepts)
- Mandatory cancellation reason
- Vendor notified with reason
- Admin sees reason in cancellation list
- Vendor's subscription booking count NOT refunded (booking was allocated)

**Flow:**
1. Customer clicks "Cancel Booking" on booking detail page
2. Frontend shows modal: "Cancel Booking" with textarea for reason (mandatory, min 10 chars)
3. Customer enters reason and confirms
4. Frontend: PATCH /api/bookings/:id/cancel with { cancellation_reason }
5. Backend validates:
   - booking.status === 'accepted' OR 'in_progress'
   - booking.customer_id === req.user.id
   - cancellation_reason present and >= 10 chars
6. Transaction:
   ```sql
   BEGIN;
   UPDATE bookings SET
     status = 'cancelled',
     cancelled_by = customer_id,
     cancellation_reason = ?,
     cancelled_at = NOW(),
     updated_at = NOW()
   WHERE id = ?;

   INSERT INTO booking_status_history (
     booking_id, from_status, to_status, changed_by, reason, created_at
   ) VALUES (?, previous_status, 'cancelled', customer_id, reason, NOW());

   INSERT INTO audit_logs (user_id, action, details, created_at)
   VALUES (customer_id, 'customer_cancelled_after_accept', '{"booking_id": "...", "reason": "..."}', NOW());
   COMMIT;
   ```
7. Notifications:
   - Vendor: "Customer cancelled booking #{id}. Reason: {reason}"
   - Admin: "Booking #{id} cancelled by customer. Reason: {reason}"
8. Vendor's remaining_bookings NOT incremented (booking was consumed)

#### Vendor Cancels (After Accepting)
- Mandatory cancellation reason
- Booking reopens for other vendors (status back to 'pending', vendor_id = NULL)
- Vendor's subscription booking count REFUNDED
- Admin tracks vendor cancellation separately

**Flow:**
1. Vendor clicks "Cancel Booking" on scheduled booking
2. Frontend shows modal: "Cancel Accepted Booking" with textarea (mandatory, min 20 chars - more detailed)
3. Vendor enters reason and confirms
4. Frontend: PATCH /api/bookings/:id/vendor-cancel with { cancellation_reason }
5. Backend validates:
   - booking.vendor_id === req.user.id
   - booking.status === 'accepted' OR 'in_progress'
   - cancellation_reason >= 20 chars
6. Transaction:
   ```sql
   BEGIN;

   -- Get vendor subscription
   SELECT id FROM vendor_subscriptions
   WHERE vendor_id = ? AND expires_at >= CURRENT_DATE
   FOR UPDATE;

   -- Reopen booking
   UPDATE bookings SET
     status = 'pending',
     vendor_id = NULL,
     cancelled_by = vendor_id,
     cancellation_reason = ?,
     cancelled_at = NOW(),
     updated_at = NOW()
   WHERE id = ?;

   -- Refund subscription booking
   UPDATE vendor_subscriptions
   SET remaining_bookings = remaining_bookings + 1
   WHERE vendor_id = ? AND expires_at >= CURRENT_DATE;

   -- Record status change
   INSERT INTO booking_status_history (
     booking_id, from_status, to_status, changed_by, reason, created_at
   ) VALUES (?, previous_status, 'pending', vendor_id, reason, NOW());

   -- Audit log
   INSERT INTO audit_logs (user_id, action, details, created_at)
   VALUES (vendor_id, 'vendor_cancelled_booking', '{"booking_id": "...", "reason": "..."}', NOW());

   COMMIT;
   ```
7. Notifications:
   - Customer: "Your booking #{id} has been cancelled by vendor. We're finding another vendor for you."
   - All eligible vendors: Booking reappears in available list
   - Admin: "Vendor {name} cancelled booking #{id}. Reason: {reason}"
8. Vendor matching process runs again

**Vendor cancellation tracking:**
- Track vendor_cancellation_count in separate analytics
- High cancellation rate flags vendor for review
- Admin dashboard shows vendors with high cancellation rates

#### Admin Cancels Booking
- Admin can cancel any booking regardless of status
- Mandatory reason
- Admin name and ID auto-recorded
- If vendor assigned and subscription active: Refund booking count

**Flow:**
1. Admin (with booking_management permission) clicks "Cancel Booking"
2. Frontend modal: "Admin Cancel Booking" with textarea (mandatory)
3. Admin enters reason and confirms
4. Frontend: PATCH /api/bookings/:id/admin-cancel with { cancellation_reason }
5. Backend validates:
   - User is admin or super_admin
   - User has booking_management permission (if admin)
6. Transaction:
   ```sql
   BEGIN;

   -- If vendor assigned and subscription active, refund
   IF booking.vendor_id IS NOT NULL THEN
     UPDATE vendor_subscriptions
     SET remaining_bookings = remaining_bookings + 1
     WHERE vendor_id = booking.vendor_id AND expires_at >= CURRENT_DATE;
   END IF;

   -- Cancel booking
   UPDATE bookings SET
     status = 'cancelled',
     cancelled_by = admin_id,
     cancellation_reason = ?,
     cancelled_at = NOW(),
     updated_at = NOW()
   WHERE id = ?;

   -- Record with admin details
   INSERT INTO booking_status_history (
     booking_id, from_status, to_status, changed_by, reason, created_at
   ) VALUES (?, previous_status, 'cancelled', admin_id, reason, NOW());

   -- Audit log with admin info
   INSERT INTO audit_logs (user_id, action, details, created_at)
   VALUES (admin_id, 'admin_cancelled_booking', '{"booking_id": "...", "admin_name": "...", "reason": "..."}', NOW());

   COMMIT;
   ```
7. Notifications:
   - Customer: "Your booking has been cancelled by admin. Reason: {reason}"
   - Vendor (if assigned): "Booking cancelled by admin. Reason: {reason}"

**Implementation files:**
- Frontend: frontend/src/components/CancelBookingModal.tsx
- Backend: backend/src/routes/bookings.ts (three cancel endpoints)
- Backend controller: backend/src/controllers/bookingController.ts → cancelBooking(), vendorCancelBooking(), adminCancelBooking()

### Booking Status Lifecycle

**Valid status transitions:**
```
pending → accepted (vendor accepts)
pending → cancelled (customer/admin cancels)

accepted → in_progress (vendor marks started)
accepted → completed (vendor marks done)
accepted → cancelled (customer/vendor/admin cancels)
accepted → pending (vendor cancels - reopens)

in_progress → completed (vendor marks done)
in_progress → cancelled (customer/admin cancels)

completed → (terminal state, no further changes)
cancelled → (terminal state, no further changes)
```

**Status update endpoints:**
- PATCH /api/bookings/:id/accept (vendor)
- PATCH /api/bookings/:id/start (vendor) - marks in_progress
- PATCH /api/bookings/:id/complete (vendor) - marks completed
- PATCH /api/bookings/:id/cancel (customer)
- PATCH /api/bookings/:id/vendor-cancel (vendor)
- PATCH /api/bookings/:id/admin-cancel (admin)

**Each status change must:**
1. Validate current status allows transition
2. Check user has permission for this action
3. Use database transaction
4. Update booking.status and booking.updated_at
5. Insert booking_status_history record
6. Insert audit_logs record
7. Send relevant notifications
8. Return updated booking object

**Implementation files:**
- Backend: backend/src/routes/bookings.ts
- Backend controller: backend/src/controllers/bookingController.ts
- Status validation: backend/src/utils/bookingStatusValidator.ts

---

## Dashboard Specifications

### Customer Dashboard

**Route:** /customer/dashboard
**Access:** Authenticated customers only

**Layout (see mockup):**
- Top bar: Logo, user name, avatar, logout button
- Left sidebar (240px): Navigation links
  - Dashboard (default)
  - Profile
  - Bookings
  - Feedback
- Main content area: Stats cards + recent bookings table

**Stats Cards (4 cards):**
1. Total Bookings - Count of all bookings by customer
2. Pending - Count where status = 'pending'
3. Completed - Count where status = 'completed'
4. Cancelled - Count where status = 'cancelled'

**Recent Bookings Table:**
- Shows last 10 bookings ordered by created_at DESC
- Columns: Booking ID, Service Name + Scheduled Date, Vendor Name, Status Badge, Price, View Button
- Status badges color-coded:
  - Pending: Yellow background (#fff3cd)
  - Accepted: Blue background (#d1ecf1)
  - In Progress: Purple background (#e2d5f7)
  - Completed: Green background (#d4edda)
  - Cancelled: Red background (#f8d7da)
- Filters: Search text, status dropdown, service dropdown, date range
- Click "View" → Navigate to /customer/bookings/:id

**API endpoint:**
- GET /api/customer/dashboard
- Returns: { stats: {...}, recent_bookings: [...] }

**Frontend implementation:**
- Page: frontend/src/pages/customer/Dashboard.tsx
- Components: frontend/src/components/customer/StatCard.tsx, BookingTable.tsx
- Service: frontend/src/services/customerService.ts

### Customer Profile Page

**Route:** /customer/profile
**Access:** Authenticated customers only

**Editable fields:**
- Name (2-100 chars)
- Address (full text)
- Pincode (6 digits)
- Country (dropdown, loads from countries table)
- State (dropdown, dynamic based on country)
- District (dropdown, dynamic based on state)
- Profile Image (upload, max 5MB, jpg/png)

**Read-only fields (shown but grayed out):**
- Email
- Phone
- Note displayed: "To change email/phone, raise a support ticket"

**Change Password section:**
- Current Password (required)
- New Password (min 8 chars, validation)
- Confirm New Password (must match)
- "Update Password" button

**Flow:**
1. Load customer data: GET /api/customer/profile
2. User edits fields
3. If image changed: Upload to Firebase Storage first
4. PATCH /api/customer/profile with updated fields
5. Backend validates, updates database
6. Show success message

**API endpoints:**
- GET /api/customer/profile
- PATCH /api/customer/profile
- PATCH /api/customer/change-password

**Password change flow:**
1. Validate current password with Firebase
2. Update password in Firebase: admin.auth().updateUser()
3. Log to audit_logs
4. Show success, optionally force re-login

**Frontend implementation:**
- Page: frontend/src/pages/customer/Profile.tsx
- Components: frontend/src/components/customer/ProfileForm.tsx
- Service: frontend/src/services/customerService.ts

### Customer Bookings Page

**Route:** /customer/bookings
**Access:** Authenticated customers only

**Features:**
- Full bookings list (paginated, 20 per page)
- Advanced filters (10+ filter options):
  1. Search text (service name, booking ID)
  2. Status (dropdown)
  3. Service category (dropdown)
  4. Date range (from-to date pickers)
  5. Price range (min-max inputs)
  6. Pincode
  7. Vendor name (if assigned)
  8. Sort by: created_at, scheduled_at, price (ASC/DESC)
- Export options: PDF, Excel, CSV (download button)

**Booking list item shows:**
- Booking ID
- Service name + image thumbnail
- Scheduled date/time
- Status badge
- Vendor info (if assigned)
- Price
- Actions: View Detail, Cancel (if applicable), Give Feedback (if completed)

**Click booking → Navigate to /customer/bookings/:id (detail view)**

**Booking Detail View:**
- Service information (name, image, description)
- Work description provided
- Uploaded images (if any)
- Scheduled date/time
- Full address
- Status with history timeline
- Vendor details (name, phone, profile image) - only if accepted
- Price breakdown
- Cancellation reason (if cancelled)
- Actions:
  - Cancel Booking (if status = pending/accepted/in_progress)
  - Give Feedback (if status = completed and no feedback given yet)
  - Download Invoice (if completed)

**API endpoints:**
- GET /api/customer/bookings (with query params for filters, pagination)
- GET /api/customer/bookings/:id (detail)
- PATCH /api/bookings/:id/cancel (cancellation)

**Frontend implementation:**
- Page: frontend/src/pages/customer/Bookings.tsx
- Page: frontend/src/pages/customer/BookingDetail.tsx
- Components: BookingFilters.tsx, BookingCard.tsx, StatusTimeline.tsx
- Service: frontend/src/services/bookingService.ts

### Customer Feedback Page

**Route:** /customer/feedback
**Access:** Authenticated customers only

**Shows:**
- List of completed bookings without feedback
- Each item: Service name, vendor name, completion date, "Give Feedback" button

**Give Feedback modal:**
- Rating: 1-5 stars (mandatory)
- Comment: Textarea (optional, max 500 chars)
- Submit button

**Flow:**
1. Customer clicks "Give Feedback"
2. Modal opens with booking context
3. Customer selects rating (1-5 stars)
4. Customer optionally writes comment
5. POST /api/feedback with { booking_id, rating, comment }
6. Backend validates:
   - Booking exists and belongs to customer
   - Booking status = 'completed'
   - No existing feedback for this booking
7. Backend transaction:
   ```sql
   INSERT INTO feedback (
     booking_id, customer_id, vendor_id, rating, comment, created_at
   ) VALUES (?, ?, ?, ?, ?, NOW());
   ```
8. Update vendor average rating (calculate in real-time or cache)
9. Send notification to vendor
10. Show success, remove from list

**API endpoint:**
- GET /api/customer/feedback/pending (completed bookings without feedback)
- POST /api/feedback

**Frontend implementation:**
- Page: frontend/src/pages/customer/Feedback.tsx
- Component: frontend/src/components/customer/FeedbackModal.tsx
- Service: frontend/src/services/feedbackService.ts

### Vendor Dashboard

**Route:** /vendor/dashboard
**Access:** Authenticated, approved vendors only

**Layout:**
- Similar structure to customer dashboard
- Sidebar navigation:
  - Dashboard
  - Profile (read-only)
  - Bookings
  - Subscription
  - Scheduled Bookings

**Stats Cards (5 cards):**
1. Available Bookings - Count of pending bookings in vendor's pincodes/category
2. Accepted Bookings - Count where vendor_id = current vendor AND status = 'accepted'
3. Completed This Month - Count completed in current month
4. Total Earnings - Sum of tentative_price for completed bookings
5. Subscription Balance - remaining_bookings from active subscription

**Available Bookings Section:**
- List of pending bookings matching vendor's serviceable pincodes and category
- Each item shows:
  - Booking ID
  - Service name
  - Customer first name only (privacy)
  - Scheduled date/time
  - Pincode (not full address)
  - Tentative price
  - "Accept" button
- Click "Accept" → Transaction (see booking flow above)
- Real-time updates (booking disappears if another vendor accepts)

**API endpoints:**
- GET /api/vendor/dashboard
- GET /api/vendor/bookings/available

**Frontend implementation:**
- Page: frontend/src/pages/vendor/Dashboard.tsx
- Components: AvailableBookingCard.tsx, VendorStatCard.tsx
- Service: frontend/src/services/vendorService.ts

### Vendor Profile Page

**Route:** /vendor/profile
**Access:** Authenticated, approved vendors only

**All fields read-only:**
- Name
- Email
- Phone
- Address
- Pincode
- Country, State, District
- Profile image
- Govt ID images (front/back)
- Service category
- Serviceable pincodes

**Message displayed prominently:**
"To update any information, please raise a support ticket."

**Change Password section:**
- Same as customer (editable)

**"Raise Ticket" button:**
- Opens ticket creation modal
- Pre-filled subject: "Profile Update Request"
- User fills description
- Submit → Creates ticket

**API endpoint:**
- GET /api/vendor/profile

**Frontend implementation:**
- Page: frontend/src/pages/vendor/Profile.tsx
- Component: ReadOnlyField.tsx

### Vendor Bookings Page

**Route:** /vendor/bookings
**Access:** Authenticated, approved vendors only

**Features:**
- List of all bookings where vendor_id = current vendor
- Filters (10+ options):
  1. Search (booking ID, customer name)
  2. Status dropdown
  3. Service dropdown
  4. Date range
  5. Price range
  6. Pincode
  7. Completion status
  8. Sort options
- Export: PDF, Excel, CSV

**Booking actions based on status:**
- accepted → Mark as "In Progress", Cancel, View Detail
- in_progress → Mark as "Completed", View Detail
- completed → View Detail, View Feedback (if given)
- cancelled → View Detail (read-only)

**API endpoints:**
- GET /api/vendor/bookings (with filters)
- GET /api/vendor/bookings/:id
- PATCH /api/bookings/:id/start
- PATCH /api/bookings/:id/complete
- PATCH /api/bookings/:id/vendor-cancel

**Frontend implementation:**
- Page: frontend/src/pages/vendor/Bookings.tsx
- Page: frontend/src/pages/vendor/BookingDetail.tsx
- Service: frontend/src/services/bookingService.ts

### Vendor Subscription Page

**Route:** /vendor/subscription
**Access:** Authenticated, approved vendors only

**Current Subscription Section:**
- Plan name (e.g., "Gold Plan")
- Remaining bookings (large, prominent)
- Expiry date
- Purchased date
- Original booking count

**Available Plans Section:**
- Card-based grid layout (2-3 columns)
- Each plan card shows:
  - Plan name
  - Price (large, bold)
  - Booking count included
  - Validity in days
  - Discount percentage (if any)
  - "Purchase" button
- Most popular plan highlighted

**Coupon Code Input:**
- Text input above plan cards
- "Apply Coupon" button
- On apply: Validates coupon, shows discounted prices

**Purchase Flow:**
1. Vendor clicks "Purchase" on a plan
2. Modal opens: "Confirm Purchase"
   - Plan details
   - Final price (after discount)
   - Payment method selection (placeholder - "Pay on Delivery" for MVP)
3. Vendor confirms
4. POST /api/vendor/subscriptions/purchase with { plan_id, coupon_code? }
5. Backend transaction:
   ```sql
   BEGIN;

   -- Validate plan active
   SELECT * FROM subscription_plans WHERE id = ? AND is_active = true;

   -- Apply coupon if provided
   IF coupon_code THEN
     validate_coupon(coupon_code, plan_id);
     calculate_discount();
   END IF;

   -- Create subscription
   INSERT INTO vendor_subscriptions (
     vendor_id, plan_id, remaining_bookings, expires_at, purchased_at
   ) VALUES (
     ?, ?, plan.booking_count,
     CURRENT_DATE + plan.validity_days,
     NOW()
   );

   -- Log audit
   INSERT INTO audit_logs (user_id, action, details, created_at)
   VALUES (?, 'subscription_purchased', '{"plan_id": "...", "price": ...}', NOW());

   COMMIT;
   ```
6. Show success message
7. Update subscription display

**Note on payment:**
For MVP, use "Cash on Delivery" or manual payment confirmation. In production, integrate Stripe/Razorpay.

**API endpoints:**
- GET /api/vendor/subscription/current
- GET /api/vendor/subscription/plans
- POST /api/vendor/subscription/purchase
- POST /api/vendor/subscription/validate-coupon

**Frontend implementation:**
- Page: frontend/src/pages/vendor/Subscription.tsx
- Components: SubscriptionPlanCard.tsx, CurrentSubscriptionDisplay.tsx
- Service: frontend/src/services/subscriptionService.ts

### Vendor Scheduled Bookings Page

**Route:** /vendor/scheduled-bookings
**Access:** Authenticated, approved vendors only

**Shows:**
- Only bookings where:
  - vendor_id = current vendor
  - status = 'accepted' OR 'in_progress'
  - scheduled_at >= NOW()
- Sorted by scheduled_at ASC (upcoming first)

**Calendar view option:**
- Toggle between list view and calendar view
- Calendar shows bookings on their scheduled dates

**Each booking shows:**
- Service name
- Customer name + phone (full details visible)
- Full address
- Scheduled date/time
- Work description
- Uploaded images
- Price
- Actions: Call Customer, Get Directions (Google Maps link), Mark Started, Complete

**API endpoint:**
- GET /api/vendor/bookings/scheduled

**Frontend implementation:**
- Page: frontend/src/pages/vendor/ScheduledBookings.tsx
- Components: ScheduledBookingCard.tsx, BookingCalendar.tsx (optional)
- Service: frontend/src/services/bookingService.ts

### Admin Dashboard

**Route:** /admin/dashboard
**Access:** Authenticated admins with appropriate permissions

**Permission-based sidebar:**
Sidebar items conditionally rendered based on admin permissions:
- Dashboard (always visible)
- Profile (always visible)
- Bookings (requires booking_management)
- Vendors (requires vendor_management)
- Customers (requires customer_management)
- Subscriptions (requires subscription_management)
- Tickets (requires ticket_management)
- Services (requires service_management)
- Analytics (requires analytics)

**Stats Cards (varies based on permissions):**
If has booking_management:
- Total Bookings
- Pending Bookings
- Active Bookings (accepted + in_progress)
- Completed Today

If has vendor_management:
- Total Vendors
- Pending Approvals
- Active Vendors

If has customer_management:
- Total Customers
- Active Customers

**Recent Activity Feed:**
- Last 20 actions across the system
- Shows: timestamp, user, action, resource
- Real-time updates

**API endpoint:**
- GET /api/admin/dashboard (returns data based on permissions)

**Frontend implementation:**
- Page: frontend/src/pages/admin/Dashboard.tsx
- Components: AdminStatCard.tsx, ActivityFeed.tsx
- Service: frontend/src/services/adminService.ts

### Admin Booking Management

**Route:** /admin/bookings
**Access:** Requires booking_management permission

**Features:**
- View ALL bookings across all customers and vendors
- Advanced filters (15+ options):
  1. Booking ID search
  2. Customer name search
  3. Vendor name search
  4. Service category
  5. Service name
  6. Status
  7. Date range (created, scheduled, completed)
  8. Price range
  9. Pincode
  10. Country, State, District filters
  11. Cancellation status (who cancelled)
  12. Has feedback
  13. Sort by multiple fields
- Export: PDF, Excel, CSV with selected filters

**Booking Actions (admin powers):**
- View full details
- Cancel booking (with mandatory reason - auto-logs admin name/ID)
- Manually assign vendor (if no vendor accepted yet)
- View cancellation history
- View status history timeline

**Cancellation Tracking View:**
- Separate tab: "Cancellations"
- Shows all cancelled bookings
- Columns: Booking ID, Customer, Vendor, Cancelled By (customer/vendor/admin), Reason, Timestamp
- Filter by who cancelled

**API endpoints:**
- GET /api/admin/bookings (with extensive query params)
- GET /api/admin/bookings/:id
- PATCH /api/admin/bookings/:id/assign-vendor
- PATCH /api/bookings/:id/admin-cancel
- GET /api/admin/bookings/cancellations

**Frontend implementation:**
- Page: frontend/src/pages/admin/Bookings.tsx
- Page: frontend/src/pages/admin/BookingDetail.tsx
- Components: AdminBookingFilters.tsx, BookingActionMenu.tsx
- Service: frontend/src/services/adminBookingService.ts

### Admin Vendor Management

**Route:** /admin/vendors
**Access:** Requires vendor_management permission

**Features:**
- List of all vendors with status (pending/approved/blocked)
- Tabs: All, Pending Approval, Approved, Blocked
- Filters: Name, email, phone, category, pincode, registration date
- Export: PDF, Excel, CSV

**Pending Approval Tab:**
- Shows vendors where is_approved = false
- Each vendor card shows:
  - Name, email, phone
  - Profile image thumbnail
  - Govt ID images (front + back) - clickable to view full size
  - Service category
  - Serviceable pincodes
  - Address details
  - Registration date
- Actions: Approve, Reject

**Approve Flow:**
1. Admin clicks "Approve"
2. Confirmation modal
3. POST /api/admin/vendors/:id/approve
4. Backend: UPDATE users SET is_approved = true WHERE id = ?
5. Send email notification to vendor: "Your account has been approved"
6. Log audit

**Reject Flow:**
1. Admin clicks "Reject"
2. Modal: "Reject Vendor Application"
   - Reason (textarea, mandatory, min 20 chars)
   - Upload image (optional - screenshot of issue with govt ID, etc.)
3. POST /api/admin/vendors/:id/reject with { reason, image_url? }
4. Backend:
   - Keep user record but flag as rejected
   - Store rejection reason
   - Send email to vendor with reason
   - Log audit
5. Vendor removed from pending list

**Approved Vendors List:**
- Each vendor shows: Name, email, phone, category, active subscription, total completed bookings, rating
- Actions: View Details, Edit, Block

**Edit Vendor Flow:**
1. Admin clicks "Edit" on approved vendor
2. Opens edit form with all vendor fields (except govt IDs)
3. Admin can modify: Name, phone, address, category, serviceable pincodes
4. PATCH /api/admin/vendors/:id with updated fields
5. Backend updates, logs audit with admin info
6. Vendor notified of changes

**Block Vendor Flow:**
1. Admin clicks "Block"
2. Modal: "Block Vendor"
   - Reason (mandatory)
   - Upload image (optional - evidence)
3. POST /api/admin/vendors/:id/block with { reason, image_url? }
4. Backend:
   - UPDATE users SET is_blocked = true, block_reason = ?, block_image_url = ?
   - Vendor cannot login
   - All pending/accepted bookings auto-cancelled
   - Log audit
5. Send email to vendor

**Unblock Flow:**
- Admin can unblock from blocked list
- Requires reason
- Similar process, updates is_blocked = false

**API endpoints:**
- GET /api/admin/vendors (with filters, tabs)
- GET /api/admin/vendors/:id
- POST /api/admin/vendors/:id/approve
- POST /api/admin/vendors/:id/reject
- PATCH /api/admin/vendors/:id (edit)
- POST /api/admin/vendors/:id/block
- POST /api/admin/vendors/:id/unblock

**Frontend implementation:**
- Page: frontend/src/pages/admin/Vendors.tsx
- Page: frontend/src/pages/admin/VendorDetail.tsx
- Components: VendorCard.tsx, ApprovalActions.tsx, VendorEditForm.tsx
- Service: frontend/src/services/adminVendorService.ts

### Admin Customer Management

**Route:** /admin/customers
**Access:** Requires customer_management permission

**Features:**
- List of all customers
- Filters: Name, email, phone, registration date, blocked status
- Shows: Name, email, phone, total bookings, registration date, status
- Export: PDF, Excel, CSV

**Actions:**
- View customer details
- Block customer
- Unblock customer (if blocked)
- View customer's bookings

**Block Customer Flow:**
1. Admin clicks "Block" on customer
2. Modal: "Block Customer"
   - Reason (mandatory, min 20 chars)
   - Upload image (optional - evidence of policy violation)
3. POST /api/admin/customers/:id/block with { reason, image_url? }
4. Backend:
   - UPDATE users SET is_blocked = true, block_reason = ?, block_image_url = ?
   - Customer cannot login
   - All pending bookings auto-cancelled
   - Log audit with admin info
5. Send email notification to customer

**Customer Detail View:**
- Full profile information
- Booking history (with stats)
- Feedback given
- Block/unblock status
- Block reason (if blocked)

**API endpoints:**
- GET /api/admin/customers (with filters)
- GET /api/admin/customers/:id
- POST /api/admin/customers/:id/block
- POST /api/admin/customers/:id/unblock

**Frontend implementation:**
- Page: frontend/src/pages/admin/Customers.tsx
- Page: frontend/src/pages/admin/CustomerDetail.tsx
- Components: CustomerCard.tsx, BlockCustomerModal.tsx
- Service: frontend/src/services/adminCustomerService.ts

### Admin Subscription Management

**Route:** /admin/subscriptions
**Access:** Requires subscription_management permission

**Two sections:**

**1. Manage Plans:**
- CRUD operations on subscription_plans table
- List of all plans (active + inactive)
- Each plan card shows: Name, price, booking count, validity days, discount, coupon code, active status
- Actions: Edit, Deactivate/Activate, Delete (if no subscriptions using it)

**Create Plan Form:**
- Name (string, required)
- Price (decimal, required)
- Booking count (integer, required)
- Validity days (integer, required)
- Discount percentage (decimal, 0-100)
- Coupon code (string, optional, unique)
- Is active (checkbox, default true)

**Edit Plan:**
- All fields editable
- Changes apply to NEW subscriptions only (existing subscriptions unchanged)

**2. Vendor Subscriptions View:**
- List of all vendor_subscriptions
- Shows: Vendor name, plan name, purchased date, expiry date, remaining bookings, status (active/expired)
- Filters (10+ options):
  1. Vendor name search
  2. Plan name
  3. Status (active/expired)
  4. Purchased date range
  5. Expiry date range
  6. Remaining bookings range
  7. Sort options
- Export: PDF, Excel, CSV

**Admin can:**
- View subscription details
- Manually extend expiry (emergency action)
- Add bookings to subscription (customer service compensation)

**API endpoints:**
- GET /api/admin/subscriptions/plans
- POST /api/admin/subscriptions/plans
- PATCH /api/admin/subscriptions/plans/:id
- DELETE /api/admin/subscriptions/plans/:id
- GET /api/admin/subscriptions/vendors (vendor subscriptions list)
- GET /api/admin/subscriptions/vendors/:id
- PATCH /api/admin/subscriptions/vendors/:id/extend
- PATCH /api/admin/subscriptions/vendors/:id/add-bookings

**Frontend implementation:**
- Page: frontend/src/pages/admin/Subscriptions.tsx
- Components: PlanCard.tsx, PlanForm.tsx, VendorSubscriptionList.tsx
- Service: frontend/src/services/adminSubscriptionService.ts

### Admin Ticket Management

**Route:** /admin/tickets
**Access:** Requires ticket_management permission

**Features:**
- View all tickets raised by customers and vendors
- Filter by: Status, user type (customer/vendor), user name, subject, date range
- Sort by: created_at, updated_at, priority

**Ticket List View:**
- Each ticket shows:
  - Ticket ID
  - Subject
  - Raised by (user name + role)
  - Status badge (Pending/In Progress/Resolved/Not Resolved)
  - Created date
  - Assigned admin (if any)
  - "View" button

**Ticket Detail Modal:**
- Full ticket information:
  - Ticket ID
  - Subject
  - Description (full text)
  - Raised by (name, email, phone, role)
  - Created date
  - Current status
  - Assigned admin
  - Status history timeline

**Admin Actions:**
- Assign to self (or another admin with ticket_management permission)
- Update status dropdown: Pending → In Progress → Resolved/Not Resolved
- Add internal notes (not visible to customer/vendor)
- Send response to user (email notification)

**Status Update Flow:**
1. Admin changes status dropdown
2. If changing to "Resolved" or "Not Resolved": Optional resolution note (visible to user)
3. POST /api/admin/tickets/:id/update-status with { status, note? }
4. Backend transaction:
   ```sql
   UPDATE tickets SET status = ?, updated_at = NOW()
   WHERE id = ?;

   IF status = 'resolved' THEN
     UPDATE tickets SET resolved_at = NOW();
   END IF;

   -- Log status change
   INSERT INTO audit_logs (user_id, action, details, created_at)
   VALUES (?, 'ticket_status_updated', '{"ticket_id": "...", "new_status": "..."}', NOW());
   ```
5. Send email notification to user: "Your ticket #{id} status updated to {status}"
6. Update ticket detail view

**Ticket Assignment:**
- Admin clicks "Assign to Me"
- Or admin selects from dropdown of admins with ticket_management permission
- UPDATE tickets SET assigned_to = admin_id
- Assigned admin receives notification

**API endpoints:**
- GET /api/admin/tickets (with filters)
- GET /api/admin/tickets/:id
- PATCH /api/admin/tickets/:id/assign
- PATCH /api/admin/tickets/:id/update-status
- POST /api/admin/tickets/:id/add-note

**Ticket Creation (Customer/Vendor):**
- Component available in customer/vendor dashboards
- "Raise Ticket" button
- Modal form:
  - Subject (string, required, max 200 chars)
  - Description (textarea, required, min 20 chars, max 2000 chars)
  - Submit button
- POST /api/tickets with { subject, description }
- Backend:
  ```sql
  INSERT INTO tickets (
    user_id, subject, description, status, created_at
  ) VALUES (?, ?, ?, 'pending', NOW());
  ```
- Notification sent to admins with ticket_management permission
- Success message: "Ticket created. ID: #{ticket_id}"

**API endpoint (customers/vendors):**
- POST /api/tickets (create)
- GET /api/tickets (own tickets only)
- GET /api/tickets/:id (own ticket detail)

**Frontend implementation:**
- Page: frontend/src/pages/admin/Tickets.tsx
- Component: frontend/src/components/admin/TicketDetailModal.tsx
- Component (shared): frontend/src/components/shared/RaiseTicketModal.tsx
- Service: frontend/src/services/ticketService.ts

### Admin Service Management

**Route:** /admin/services
**Access:** Requires service_management permission

**Two-level structure:**

**1. Service Categories:**
- List of all service_categories
- Each shows: Name, description, icon, active status, service count
- Actions: Add Category, Edit, Activate/Deactivate, Delete (if no services under it)

**Add/Edit Category Modal:**
- Name (string, required, max 100 chars)
- Description (textarea, optional, max 500 chars)
- Icon URL (text input or upload)
- Is Active (checkbox)

**2. Services (Sub-categories):**
- Nested under each category
- List shows: Service name, price, estimated time, discount, image, active status
- Actions: Add Service, Edit, Activate/Deactivate, Delete (if no bookings using it)

**Add/Edit Service Modal:**
- Category (dropdown, required)
- Name (string, required, max 100 chars)
- Description (textarea, required, max 1000 chars)
- Price (decimal, required, min 0)
- Estimated time in minutes (integer, required, min 15)
- Discount percentage (decimal, 0-100, default 0)
- Image (upload, required, max 5MB, jpg/png)
- Is Active (checkbox, default true)

**Flow:**
1. Admin fills form
2. If image: Upload to Firebase Storage first
3. POST /api/admin/services/categories OR /api/admin/services with data
4. Backend validates:
   - Name unique within category (for services)
   - Price positive
   - Estimated time >= 15 minutes
5. Backend inserts:
   ```sql
   INSERT INTO services (
     category_id, name, description, price, estimated_time_minutes,
     discount_percent, image_url, is_active, created_at
   ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW());
   ```
6. Log audit
7. Show success, refresh list

**Deactivate vs Delete:**
- Deactivate: Sets is_active = false, service hidden from public but data retained
- Delete: Physically removes record (only if no bookings reference it)

**API endpoints:**
- GET /api/admin/services/categories
- POST /api/admin/services/categories
- PATCH /api/admin/services/categories/:id
- DELETE /api/admin/services/categories/:id
- GET /api/admin/services (with category_id filter)
- POST /api/admin/services
- PATCH /api/admin/services/:id
- DELETE /api/admin/services/:id

**Frontend implementation:**
- Page: frontend/src/pages/admin/Services.tsx
- Components: CategoryCard.tsx, ServiceCard.tsx, ServiceForm.tsx
- Service: frontend/src/services/adminServiceService.ts

### Admin Analytics

**Route:** /admin/analytics
**Access:** Requires analytics permission

**Dashboard Sections:**

**1. Overview Cards (Top Row):**
- Total Revenue (sum of completed booking prices)
- Total Bookings
- Total Active Vendors
- Total Customers
- Average Booking Value
- Completion Rate (completed / total bookings %)

**2. Earnings Chart:**
- Line/bar chart showing earnings over time
- Filter buttons: Day, Week, Month, Year
- X-axis: Time period
- Y-axis: Revenue
- Hoverable data points showing exact values

**Day view:** Last 24 hours (hourly)
**Week view:** Last 7 days (daily)
**Month view:** Last 30 days (daily)
**Year view:** Last 12 months (monthly)

**3. Bookings by Status (Pie Chart):**
- Pending: Count + percentage
- Accepted: Count + percentage
- In Progress: Count + percentage
- Completed: Count + percentage
- Cancelled: Count + percentage

**4. Top Services (Bar Chart):**
- Top 10 services by booking count
- X-axis: Service name
- Y-axis: Booking count

**5. Top Vendors (Table):**
- Top 10 vendors by completed bookings
- Columns: Vendor name, completed bookings, total earnings, average rating, completion rate
- Sortable

**6. Customer Growth (Line Chart):**
- Customer signups over time
- Last 6 months, grouped by week

**7. Vendor Performance Metrics:**
- Average acceptance time (time between booking created and accepted)
- Average completion time (time between accepted and completed)
- Cancellation rate by vendors

**API endpoint:**
- GET /api/admin/analytics/overview
- GET /api/admin/analytics/earnings?filter=day|week|month|year
- GET /api/admin/analytics/bookings-by-status
- GET /api/admin/analytics/top-services?limit=10
- GET /api/admin/analytics/top-vendors?limit=10
- GET /api/admin/analytics/customer-growth?months=6
- GET /api/admin/analytics/vendor-performance

**Backend Analytics Queries:**
All analytics should use efficient SQL queries with proper indexing. Consider using materialized views for expensive queries, refreshed hourly.

**Example earnings query (month view):**
```sql
SELECT
  DATE(created_at) as date,
  SUM(tentative_price) as revenue,
  COUNT(*) as booking_count
FROM bookings
WHERE status = 'completed'
  AND created_at >= NOW() - INTERVAL '30 days'
GROUP BY DATE(created_at)
ORDER BY date ASC;
```

**Frontend implementation:**
- Page: frontend/src/pages/admin/Analytics.tsx
- Components: EarningsChart.tsx, PieChart.tsx, BarChart.tsx, TopVendorsTable.tsx
- Chart library: recharts or chart.js
- Service: frontend/src/services/adminAnalyticsService.ts

### Super Admin Dashboard

**Route:** /super-admin/dashboard
**Access:** Super Admin only (role = 'super_admin')

**All Admin Powers + Additional:**

**Super Admin Specific Sections:**

**1. Admin Management:**
- Create new admins
- View all admins
- Assign/revoke permissions for each admin
- Block/unblock admins
- Delete admins
- View admin activity logs

**Admin List:**
- Shows: Name, email, phone, assigned permissions (comma-separated or badges), status, created date
- Actions: Edit Permissions, Block, Delete, View Activity

**Create Admin Flow:**
1. Super Admin clicks "Create Admin"
2. Modal form:
   - Name (required)
   - Email (required, unique)
   - Phone (required, unique)
   - Password (generated or manual, min 8 chars)
   - Assign Permissions (multi-select checkboxes):
     * Booking Management
     * Vendor Management
     * Customer Management
     * Subscription Management
     * Ticket Management
     * Service Management
     * Analytics
3. POST /api/super-admin/admins with data
4. Backend transaction:
   ```sql
   BEGIN;

   -- Create Firebase user
   firebase_uid = createFirebaseUser(email, password);

   -- Insert admin
   INSERT INTO users (
     firebase_uid, role, email, phone, name, is_approved, is_blocked, created_at
   ) VALUES (?, 'admin', ?, ?, ?, true, false, NOW())
   RETURNING id;

   -- Assign permissions
   INSERT INTO admin_permissions (admin_id, permission_type, granted_at)
   VALUES
     (admin_id, 'booking_management', NOW()),
     (admin_id, 'vendor_management', NOW()),
     ...;

   -- Log audit
   INSERT INTO audit_logs (user_id, action, details, created_at)
   VALUES (super_admin_id, 'admin_created', '{"admin_id": "...", "email": "..."}', NOW());

   COMMIT;
   ```
5. Send email to new admin with credentials
6. Show success

**Edit Permissions Flow:**
1. Super Admin clicks "Edit Permissions" on admin
2. Modal shows current permissions with checkboxes
3. Super Admin toggles permissions
4. PATCH /api/super-admin/admins/:id/permissions with { permissions: [...] }
5. Backend:
   - DELETE existing admin_permissions for this admin
   - INSERT new permissions
   - Log audit
6. Admin's next request will reflect new permissions (JWT refresh required)

**Block Admin:**
- Similar to blocking customer/vendor
- Requires reason
- Admin cannot login
- All assigned tickets unassigned

**Delete Admin:**
- Confirmation modal: "Are you sure? This action cannot be undone."
- Requires reason
- Physically removes admin record
- All audit logs retained (user_id will be orphaned but that's ok for historical data)

**2. Super Admin Analytics:**
- All admin analytics +
- Admin activity metrics:
  - Most active admins (by action count)
  - Admin performance (tickets resolved, vendors approved, etc.)
  - Admin login history

**API endpoints:**
- GET /api/super-admin/admins
- POST /api/super-admin/admins (create)
- GET /api/super-admin/admins/:id
- PATCH /api/super-admin/admins/:id (edit admin details)
- PATCH /api/super-admin/admins/:id/permissions (edit permissions)
- POST /api/super-admin/admins/:id/block
- DELETE /api/super-admin/admins/:id
- GET /api/super-admin/analytics (includes admin metrics)

**Frontend implementation:**
- Page: frontend/src/pages/superAdmin/Dashboard.tsx
- Page: frontend/src/pages/superAdmin/Admins.tsx
- Components: AdminCard.tsx, CreateAdminModal.tsx, PermissionEditor.tsx
- Service: frontend/src/services/superAdminService.ts

---

## Complete API Architecture

### Base URL
- Development: http://localhost:5000/api
- Production: https://api.yourdomain.com/api

### API Versioning
- Use /api/v1/ for future versioning flexibility
- Current: /api (implicitly v1)

### Request/Response Format
- Content-Type: application/json
- Authorization: Bearer {JWT_TOKEN}
- All timestamps in ISO 8601 format
- All currency in decimal (2 decimal places)

### Error Response Format
```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable error message",
    "details": {}
  }
}
```

**Standard HTTP status codes:**
- 200: Success
- 201: Created
- 400: Bad Request (validation errors)
- 401: Unauthorized (missing/invalid token)
- 403: Forbidden (insufficient permissions)
- 404: Not Found
- 409: Conflict (race condition, duplicate resource)
- 500: Internal Server Error

### API Endpoint Catalog

#### Authentication Endpoints

**POST /api/auth/signup/customer**
- Body: { name, email, phone, password, address, pincode, country_id, state_id, district_id, profile_image_url?, terms_accepted }
- Response: { message, user }
- Public

**POST /api/auth/signup/vendor**
- Body: { name, email, phone, password, address, pincode, country_id, state_id, district_id, govt_id_front_url, govt_id_back_url, category_id, profile_image_url, serviceable_pincodes[], terms_accepted }
- Response: { message }
- Public

**POST /api/auth/login**
- Body: { email, password }
- Response: { token, user, role, permissions? }
- Public (uses Firebase authentication)

**POST /api/auth/verify**
- Headers: Authorization: Bearer {firebase_token}
- Response: { token, user, role, permissions? }
- Public

**POST /api/auth/logout**
- Headers: Authorization: Bearer {jwt_token}
- Response: { message }
- Authenticated

**POST /api/auth/refresh**
- Body: { refresh_token }
- Response: { token }
- Public

**POST /api/auth/forgot-password/request**
- Body: { username, email, phone }
- Response: { message, user_id }
- Public

**POST /api/auth/forgot-password/verify-otp**
- Body: { user_id, otp_code }
- Response: { valid, reset_token }
- Public

**POST /api/auth/forgot-password/reset**
- Body: { reset_token, new_password }
- Response: { message }
- Public

**POST /api/super-admin/login**
- Body: { username, password }
- Response: { token, user }
- Public

**POST /api/super-admin/forgot-password/request**
- Body: { username }
- Response: { user_id }
- Public

**POST /api/super-admin/forgot-password/reset**
- Body: { user_id, new_password }
- Response: { message }
- Public

#### Geographic Data Endpoints

**GET /api/countries**
- Query: none
- Response: { countries: [...] }
- Public

**GET /api/states?country_id={uuid}**
- Query: country_id
- Response: { states: [...] }
- Public

**GET /api/districts?state_id={uuid}**
- Query: state_id
- Response: { districts: [...] }
- Public

#### Service Endpoints

**GET /api/services**
- Query: category_id?, is_active?
- Response: { services: [...] }
- Public

**GET /api/services/categories**
- Query: is_active?
- Response: { categories: [...] }
- Public

**GET /api/services/:id**
- Response: { service: {...} }
- Public

#### Booking Endpoints

**POST /api/bookings**
- Body: { service_id, work_description, scheduled_at, address, pincode, latitude?, longitude?, image_urls? }
- Response: { booking: {...} }
- Auth: Customer

**GET /api/bookings/:id**
- Response: { booking: {...} }
- Auth: Customer/Vendor/Admin (ownership check)

**PATCH /api/bookings/:id/accept**
- Body: none
- Response: { booking: {...} }
- Auth: Vendor

**PATCH /api/bookings/:id/start**
- Body: none
- Response: { booking: {...} }
- Auth: Vendor (assigned to booking)

**PATCH /api/bookings/:id/complete**
- Body: none
- Response: { booking: {...} }
- Auth: Vendor (assigned to booking)

**PATCH /api/bookings/:id/cancel**
- Body: { cancellation_reason? }
- Response: { booking: {...} }
- Auth: Customer (owner)

**PATCH /api/bookings/:id/vendor-cancel**
- Body: { cancellation_reason }
- Response: { booking: {...} }
- Auth: Vendor (assigned)

**PATCH /api/bookings/:id/admin-cancel**
- Body: { cancellation_reason }
- Response: { booking: {...} }
- Auth: Admin (booking_management permission)

#### Customer Endpoints

**GET /api/customer/dashboard**
- Response: { stats: {...}, recent_bookings: [...] }
- Auth: Customer

**GET /api/customer/profile**
- Response: { user: {...} }
- Auth: Customer

**PATCH /api/customer/profile**
- Body: { name?, address?, pincode?, country_id?, state_id?, district_id?, profile_image_url? }
- Response: { user: {...} }
- Auth: Customer

**PATCH /api/customer/change-password**
- Body: { current_password, new_password }
- Response: { message }
- Auth: Customer

**GET /api/customer/bookings**
- Query: page?, limit?, status?, service_id?, date_from?, date_to?, sort?
- Response: { bookings: [...], total, page, limit }
- Auth: Customer

**GET /api/customer/bookings/:id**
- Response: { booking: {...} }
- Auth: Customer (ownership check)

**GET /api/customer/feedback/pending**
- Response: { bookings: [...] }
- Auth: Customer

**POST /api/feedback**
- Body: { booking_id, rating, comment? }
- Response: { feedback: {...} }
- Auth: Customer

#### Vendor Endpoints

**GET /api/vendor/dashboard**
- Response: { stats: {...}, available_bookings: [...] }
- Auth: Vendor (approved)

**GET /api/vendor/profile**
- Response: { user: {...} }
- Auth: Vendor

**GET /api/vendor/bookings**
- Query: page?, limit?, status?, date_from?, date_to?, sort?
- Response: { bookings: [...], total, page, limit }
- Auth: Vendor

**GET /api/vendor/bookings/available**
- Query: page?, limit?
- Response: { bookings: [...] }
- Auth: Vendor (approved, shows only eligible bookings)

**GET /api/vendor/bookings/scheduled**
- Response: { bookings: [...] }
- Auth: Vendor (shows upcoming accepted/in_progress)

**GET /api/vendor/bookings/:id**
- Response: { booking: {...} }
- Auth: Vendor (assigned check)

**GET /api/vendor/subscription/current**
- Response: { subscription: {...} }
- Auth: Vendor

**GET /api/vendor/subscription/plans**
- Response: { plans: [...] }
- Auth: Vendor

**POST /api/vendor/subscription/purchase**
- Body: { plan_id, coupon_code? }
- Response: { subscription: {...} }
- Auth: Vendor

**POST /api/vendor/subscription/validate-coupon**
- Body: { coupon_code, plan_id }
- Response: { valid, discount_amount }
- Auth: Vendor

#### Ticket Endpoints

**POST /api/tickets**
- Body: { subject, description }
- Response: { ticket: {...} }
- Auth: Customer/Vendor

**GET /api/tickets**
- Query: page?, limit?, status?
- Response: { tickets: [...], total }
- Auth: Customer/Vendor (own tickets only)

**GET /api/tickets/:id**
- Response: { ticket: {...} }
- Auth: Customer/Vendor (ownership check)

#### Admin Endpoints

**GET /api/admin/dashboard**
- Response: { stats: {...}, recent_activity: [...] }
- Auth: Admin

**GET /api/admin/bookings**
- Query: page?, limit?, status?, customer_name?, vendor_name?, service_id?, date_from?, date_to?, pincode?, sort?
- Response: { bookings: [...], total }
- Auth: Admin (booking_management)

**GET /api/admin/bookings/:id**
- Response: { booking: {...} }
- Auth: Admin (booking_management)

**PATCH /api/admin/bookings/:id/assign-vendor**
- Body: { vendor_id }
- Response: { booking: {...} }
- Auth: Admin (booking_management)

**GET /api/admin/bookings/cancellations**
- Query: page?, limit?, cancelled_by?
- Response: { bookings: [...], total }
- Auth: Admin (booking_management)

**GET /api/admin/vendors**
- Query: page?, limit?, status?, category_id?, name?, email?, phone?
- Response: { vendors: [...], total }
- Auth: Admin (vendor_management)

**GET /api/admin/vendors/:id**
- Response: { vendor: {...} }
- Auth: Admin (vendor_management)

**POST /api/admin/vendors/:id/approve**
- Body: none
- Response: { message }
- Auth: Admin (vendor_management)

**POST /api/admin/vendors/:id/reject**
- Body: { reason, image_url? }
- Response: { message }
- Auth: Admin (vendor_management)

**PATCH /api/admin/vendors/:id**
- Body: { name?, phone?, address?, category_id?, serviceable_pincodes? }
- Response: { vendor: {...} }
- Auth: Admin (vendor_management)

**POST /api/admin/vendors/:id/block**
- Body: { reason, image_url? }
- Response: { message }
- Auth: Admin (vendor_management)

**POST /api/admin/vendors/:id/unblock**
- Body: { reason }
- Response: { message }
- Auth: Admin (vendor_management)

**GET /api/admin/customers**
- Query: page?, limit?, name?, email?, phone?, registration_date_from?, registration_date_to?
- Response: { customers: [...], total }
- Auth: Admin (customer_management)

**GET /api/admin/customers/:id**
- Response: { customer: {...}, booking_stats: {...} }
- Auth: Admin (customer_management)

**POST /api/admin/customers/:id/block**
- Body: { reason, image_url? }
- Response: { message }
- Auth: Admin (customer_management)

**POST /api/admin/customers/:id/unblock**
- Body: { reason }
- Response: { message }
- Auth: Admin (customer_management)

**GET /api/admin/subscriptions/plans**
- Response: { plans: [...] }
- Auth: Admin (subscription_management)

**POST /api/admin/subscriptions/plans**
- Body: { name, price, booking_count, validity_days, discount_percent?, coupon_code?, is_active }
- Response: { plan: {...} }
- Auth: Admin (subscription_management)

**PATCH /api/admin/subscriptions/plans/:id**
- Body: { name?, price?, booking_count?, validity_days?, discount_percent?, coupon_code?, is_active? }
- Response: { plan: {...} }
- Auth: Admin (subscription_management)

**DELETE /api/admin/subscriptions/plans/:id**
- Response: { message }
- Auth: Admin (subscription_management)

**GET /api/admin/subscriptions/vendors**
- Query: page?, limit?, vendor_name?, plan_id?, status?, expires_before?, expires_after?
- Response: { subscriptions: [...], total }
- Auth: Admin (subscription_management)

**GET /api/admin/subscriptions/vendors/:id**
- Response: { subscription: {...} }
- Auth: Admin (subscription_management)

**PATCH /api/admin/subscriptions/vendors/:id/extend**
- Body: { days }
- Response: { subscription: {...} }
- Auth: Admin (subscription_management)

**PATCH /api/admin/subscriptions/vendors/:id/add-bookings**
- Body: { count }
- Response: { subscription: {...} }
- Auth: Admin (subscription_management)

**GET /api/admin/tickets**
- Query: page?, limit?, status?, user_type?, assigned_to?
- Response: { tickets: [...], total }
- Auth: Admin (ticket_management)

**GET /api/admin/tickets/:id**
- Response: { ticket: {...} }
- Auth: Admin (ticket_management)

**PATCH /api/admin/tickets/:id/assign**
- Body: { admin_id }
- Response: { ticket: {...} }
- Auth: Admin (ticket_management)

**PATCH /api/admin/tickets/:id/update-status**
- Body: { status, note? }
- Response: { ticket: {...} }
- Auth: Admin (ticket_management)

**POST /api/admin/tickets/:id/add-note**
- Body: { note }
- Response: { ticket: {...} }
- Auth: Admin (ticket_management)

**GET /api/admin/services/categories**
- Response: { categories: [...] }
- Auth: Admin (service_management)

**POST /api/admin/services/categories**
- Body: { name, description?, icon_url?, is_active }
- Response: { category: {...} }
- Auth: Admin (service_management)

**PATCH /api/admin/services/categories/:id**
- Body: { name?, description?, icon_url?, is_active? }
- Response: { category: {...} }
- Auth: Admin (service_management)

**DELETE /api/admin/services/categories/:id**
- Response: { message }
- Auth: Admin (service_management)

**GET /api/admin/services**
- Query: category_id?, is_active?
- Response: { services: [...] }
- Auth: Admin (service_management)

**POST /api/admin/services**
- Body: { category_id, name, description, price, estimated_time_minutes, discount_percent?, image_url, is_active }
- Response: { service: {...} }
- Auth: Admin (service_management)

**PATCH /api/admin/services/:id**
- Body: { category_id?, name?, description?, price?, estimated_time_minutes?, discount_percent?, image_url?, is_active? }
- Response: { service: {...} }
- Auth: Admin (service_management)

**DELETE /api/admin/services/:id**
- Response: { message }
- Auth: Admin (service_management)

**GET /api/admin/analytics/overview**
- Response: { total_revenue, total_bookings, active_vendors, total_customers, avg_booking_value, completion_rate }
- Auth: Admin (analytics)

**GET /api/admin/analytics/earnings**
- Query: filter (day|week|month|year)
- Response: { data: [{ date, revenue, booking_count }] }
- Auth: Admin (analytics)

**GET /api/admin/analytics/bookings-by-status**
- Response: { pending, accepted, in_progress, completed, cancelled }
- Auth: Admin (analytics)

**GET /api/admin/analytics/top-services**
- Query: limit?
- Response: { services: [{ service_name, booking_count }] }
- Auth: Admin (analytics)

**GET /api/admin/analytics/top-vendors**
- Query: limit?
- Response: { vendors: [{ vendor_name, completed_bookings, total_earnings, avg_rating, completion_rate }] }
- Auth: Admin (analytics)

**GET /api/admin/analytics/customer-growth**
- Query: months?
- Response: { data: [{ week, signup_count }] }
- Auth: Admin (analytics)

**GET /api/admin/analytics/vendor-performance**
- Response: { avg_acceptance_time, avg_completion_time, cancellation_rate }
- Auth: Admin (analytics)

#### Super Admin Endpoints

**GET /api/super-admin/admins**
- Query: page?, limit?, name?, email?
- Response: { admins: [...], total }
- Auth: Super Admin

**POST /api/super-admin/admins**
- Body: { name, email, phone, password, permissions[] }
- Response: { admin: {...} }
- Auth: Super Admin

**GET /api/super-admin/admins/:id**
- Response: { admin: {...}, permissions: [...] }
- Auth: Super Admin

**PATCH /api/super-admin/admins/:id**
- Body: { name?, email?, phone? }
- Response: { admin: {...} }
- Auth: Super Admin

**PATCH /api/super-admin/admins/:id/permissions**
- Body: { permissions: [...] }
- Response: { admin: {...}, permissions: [...] }
- Auth: Super Admin

**POST /api/super-admin/admins/:id/block**
- Body: { reason }
- Response: { message }
- Auth: Super Admin

**DELETE /api/super-admin/admins/:id**
- Body: { reason }
- Response: { message }
- Auth: Super Admin

**GET /api/super-admin/analytics**
- Response: { ...all admin analytics, admin_metrics: {...} }
- Auth: Super Admin

### API Rate Limiting
- Authentication endpoints: 5 requests per 15 minutes per IP
- Other endpoints: 100 requests per minute per user
- Use express-rate-limit middleware

### API Security Headers
- helmet.js for security headers
- CORS configuration (whitelist frontend domain)
- JWT secret stored in environment variable (min 256-bit)
- HTTPS only in production
- Input validation with Joi or express-validator
- SQL injection protection (parameterized queries only)
- XSS protection (sanitize inputs)

---

## Frontend Architecture

### State Management (Zustand)

**Auth Store (authStore.ts):**
```typescript
interface AuthState {
  user: User | null;
  token: string | null;
  role: 'customer' | 'vendor' | 'admin' | 'super_admin' | null;
  permissions: string[];
  isAuthenticated: boolean;
  login: (token: string, user: User, role: string, permissions?: string[]) => void;
  logout: () => void;
  updateUser: (user: Partial<User>) => void;
  hasPermission: (permission: string) => boolean;
  isRole: (role: string) => boolean;
}
```

**Booking Store (bookingStore.ts):**
```typescript
interface BookingState {
  bookings: Booking[];
  currentBooking: Booking | null;
  filters: BookingFilters;
  setBookings: (bookings: Booking[]) => void;
  addBooking: (booking: Booking) => void;
  updateBooking: (id: string, updates: Partial<Booking>) => void;
  removeBooking: (id: string) => void;
  setCurrentBooking: (booking: Booking | null) => void;
  setFilters: (filters: Partial<BookingFilters>) => void;
}
```

**UI Store (uiStore.ts):**
```typescript
interface UIState {
  sidebarOpen: boolean;
  modalOpen: boolean;
  modalContent: React.ReactNode | null;
  toast: { message: string; type: 'success' | 'error' | 'info' } | null;
  toggleSidebar: () => void;
  openModal: (content: React.ReactNode) => void;
  closeModal: () => void;
  showToast: (message: string, type: 'success' | 'error' | 'info') => void;
  clearToast: () => void;
}
```

### Routing Structure

**React Router v6 configuration:**

```typescript
// Public routes
/ → HomePage
/services → ServicesPage
/services/:id → ServiceDetailPage
/about → AboutPage
/contact → ContactPage
/login → LoginPage
/signup → SignupPage
/become-vendor → BecomeVendorPage
/forgot-password → ForgotPasswordPage
/super-admin/login → SuperAdminLoginPage

// Protected routes - Customer
/customer → CustomerLayout (with sidebar)
  /customer/dashboard → CustomerDashboard
  /customer/profile → CustomerProfile
  /customer/bookings → CustomerBookings
  /customer/bookings/:id → BookingDetail
  /customer/feedback → CustomerFeedback

// Protected routes - Vendor
/vendor → VendorLayout
  /vendor/dashboard → VendorDashboard
  /vendor/profile → VendorProfile
  /vendor/bookings → VendorBookings
  /vendor/bookings/:id → BookingDetail
  /vendor/subscription → VendorSubscription
  /vendor/scheduled-bookings → ScheduledBookings

// Protected routes - Admin
/admin → AdminLayout
  /admin/dashboard → AdminDashboard
  /admin/profile → AdminProfile
  /admin/bookings → AdminBookings (permission check)
  /admin/bookings/:id → AdminBookingDetail
  /admin/vendors → AdminVendors (permission check)
  /admin/vendors/:id → VendorDetail
  /admin/customers → AdminCustomers (permission check)
  /admin/customers/:id → CustomerDetail
  /admin/subscriptions → AdminSubscriptions (permission check)
  /admin/tickets → AdminTickets (permission check)
  /admin/tickets/:id → TicketDetail
  /admin/services → AdminServices (permission check)
  /admin/analytics → AdminAnalytics (permission check)

// Protected routes - Super Admin
/super-admin → SuperAdminLayout
  /super-admin/dashboard → SuperAdminDashboard
  /super-admin/admins → AdminManagement
  /super-admin/admins/:id → AdminDetail
  /super-admin/analytics → SuperAdminAnalytics
  All /admin routes also accessible
```

### Component Structure

**Shared Components (frontend/src/components/shared/):**
- Button.tsx
- Input.tsx
- Select.tsx
- Modal.tsx
- Toast.tsx
- Loader.tsx
- ErrorBoundary.tsx
- ProtectedRoute.tsx
- PermissionGate.tsx (checks admin permissions)
- Sidebar.tsx
- Topbar.tsx
- StatusBadge.tsx
- Pagination.tsx
- FileUpload.tsx
- DatePicker.tsx
- SearchBar.tsx
- FilterPanel.tsx

**Feature-specific Components:**
- customer/BookingCard.tsx
- customer/StatCard.tsx
- customer/ProfileForm.tsx
- customer/FeedbackModal.tsx
- vendor/AvailableBookingCard.tsx
- vendor/SubscriptionPlanCard.tsx
- vendor/ScheduledBookingCalendar.tsx
- admin/VendorCard.tsx
- admin/AdminStatCard.tsx
- admin/BookingFilters.tsx
- admin/TicketDetailModal.tsx
- admin/ServiceForm.tsx
- admin/EarningsChart.tsx
- superAdmin/AdminCard.tsx
- superAdmin/CreateAdminModal.tsx
- superAdmin/PermissionEditor.tsx
- shared/BookingModal.tsx (service booking)
- shared/CancelBookingModal.tsx
- shared/RaiseTicketModal.tsx
- shared/StatusTimeline.tsx

---

## Deployment & Environment Setup

### Environment Variables

**Backend (.env):**
```
NODE_ENV=development|production
PORT=5000
DATABASE_URL=postgresql://user:password@localhost:5432/booking_db
JWT_SECRET=your-256-bit-secret
JWT_EXPIRES_IN=24h
REFRESH_TOKEN_SECRET=your-refresh-secret
REFRESH_TOKEN_EXPIRES_IN=30d

FIREBASE_PROJECT_ID=your-project-id
FIREBASE_PRIVATE_KEY=your-private-key
FIREBASE_CLIENT_EMAIL=your-client-email

FIREBASE_STORAGE_BUCKET=your-bucket.appspot.com

EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your-email@gmail.com
EMAIL_PASSWORD=your-app-password
EMAIL_FROM=noreply@yourdomain.com

FRONTEND_URL=http://localhost:3000

SUPER_ADMIN_USERNAME=superadmin
SUPER_ADMIN_PASSWORD_HASH=bcrypt-hash-here
```

**Frontend (.env):**
```
REACT_APP_API_BASE_URL=http://localhost:5000/api
REACT_APP_FIREBASE_API_KEY=your-api-key
REACT_APP_FIREBASE_AUTH_DOMAIN=your-auth-domain
REACT_APP_FIREBASE_PROJECT_ID=your-project-id
REACT_APP_FIREBASE_STORAGE_BUCKET=your-bucket
REACT_APP_FIREBASE_MESSAGING_SENDER_ID=your-sender-id
REACT_APP_FIREBASE_APP_ID=your-app-id
```

### Database Setup

**Initial migration script (backend/src/database/migrations/001_initial_schema.sql):**
- Create all tables in order (respecting foreign key dependencies)
- Create all indexes
- Insert seed data:
  - Super Admin user
  - Sample countries, states, districts
  - Sample service categories
  - Sample subscription plans

**Database Connection (backend/src/database/connection.ts):**
- Use pg-pool for connection pooling
- Min connections: 10
- Max connections: 50
- Idle timeout: 30 seconds
- Connection timeout: 10 seconds

### File Structure Summary

```
basistha/
├── frontend/
│   ├── public/
│   │   ├── index.html
│   │   └── assets/
│   ├── src/
│   │   ├── pages/
│   │   │   ├── public/
│   │   │   ├── customer/
│   │   │   ├── vendor/
│   │   │   ├── admin/
│   │   │   └── superAdmin/
│   │   ├── components/
│   │   │   ├── shared/
│   │   │   ├── customer/
│   │   │   ├── vendor/
│   │   │   ├── admin/
│   │   │   └── superAdmin/
│   │   ├── store/
│   │   │   ├── authStore.ts
│   │   │   ├── bookingStore.ts
│   │   │   └── uiStore.ts
│   │   ├── services/
│   │   │   ├── api.ts (axios instance)
│   │   │   ├── authService.ts
│   │   │   ├── bookingService.ts
│   │   │   ├── customerService.ts
│   │   │   ├── vendorService.ts
│   │   │   ├── adminService.ts
│   │   │   └── superAdminService.ts
│   │   ├── hooks/
│   │   │   ├── useAuth.ts
│   │   │   ├── useBookings.ts
│   │   │   └── usePermissions.ts
│   │   ├── utils/
│   │   │   ├── validation.ts
│   │   │   ├── formatters.ts
│   │   │   ├── geolocation.ts
│   │   │   └── constants.ts
│   │   ├── types/
│   │   │   ├── user.ts
│   │   │   ├── booking.ts
│   │   │   ├── service.ts
│   │   │   └── index.ts
│   │   ├── App.tsx
│   │   ├── index.tsx
│   │   └── index.css
│   ├── package.json
│   ├── tsconfig.json
│   └── tailwind.config.js
├── backend/
│   ├── src/
│   │   ├── routes/
│   │   │   ├── auth.ts
│   │   │   ├── bookings.ts
│   │   │   ├── customer.ts
│   │   │   ├── vendor.ts
│   │   │   ├── admin.ts
│   │   │   ├── superAdmin.ts
│   │   │   └── index.ts
│   │   ├── controllers/
│   │   │   ├── authController.ts
│   │   │   ├── bookingController.ts
│   │   │   ├── customerController.ts
│   │   │   ├── vendorController.ts
│   │   │   ├── adminController.ts
│   │   │   └── superAdminController.ts
│   │   ├── middleware/
│   │   │   ├── auth.ts (authenticateFirebase, loadUser, requireRole, requirePermission)
│   │   │   ├── errorHandler.ts
│   │   │   ├── rateLimiter.ts
│   │   │   └── validator.ts
│   │   ├── models/
│   │   │   ├── User.ts
│   │   │   ├── Booking.ts
│   │   │   ├── Service.ts
│   │   │   ├── Subscription.ts
│   │   │   └── index.ts
│   │   ├── services/
│   │   │   ├── firebaseService.ts
│   │   │   ├── emailService.ts
│   │   │   ├── vendorMatchingService.ts
│   │   │   ├── notificationService.ts
│   │   │   └── analyticsService.ts
│   │   ├── utils/
│   │   │   ├── jwtUtils.ts
│   │   │   ├── validation.ts
│   │   │   ├── bookingStatusValidator.ts
│   │   │   └── logger.ts
│   │   ├── database/
│   │   │   ├── connection.ts
│   │   │   ├── migrations/
│   │   │   │   └── 001_initial_schema.sql
│   │   │   └── seeds/
│   │   │       └── 001_seed_data.sql
│   │   ├── types/
│   │   │   ├── express.d.ts (extend Request with user)
│   │   │   └── index.ts
│   │   ├── server.ts
│   │   └── app.ts
│   ├── package.json
│   ├── tsconfig.json
│   └── .env.example
├── shared/
│   ├── types/
│   │   ├── user.ts
│   │   ├── booking.ts
│   │   ├── service.ts
│   │   └── index.ts
│   ├── constants/
│   │   ├── roles.ts
│   │   ├── permissions.ts
│   │   ├── bookingStatuses.ts
│   │   └── index.ts
│   └── utils/
│       └── shared-validators.ts
├── .gitignore
├── README.md
└── package.json (root - for workspaces)
```

---

## Testing Strategy (Future Enhancement)

**Backend testing (Jest + Supertest):**
- Unit tests for services, utils, validators
- Integration tests for API endpoints
- Database transaction tests

**Frontend testing (Jest + React Testing Library):**
- Component unit tests
- Integration tests for user flows
- E2E tests with Cypress (optional)

**Test coverage target:** 70%+ for critical paths

---

## Security Checklist

- [x] All passwords hashed with bcrypt (cost 12)
- [x] JWT tokens with secure secret (256-bit minimum)
- [x] HTTPS only in production
- [x] CORS properly configured
- [x] Rate limiting on all endpoints
- [x] Input validation on all endpoints
- [x] SQL injection protection (parameterized queries)
- [x] XSS protection (input sanitization)
- [x] CSRF protection (SameSite cookies)
- [x] Firebase Admin SDK for server-side auth
- [x] Role-based access control on all routes
- [x] Permission checks on admin routes
- [x] Audit logging for sensitive actions
- [x] Secure file upload (type/size validation)
- [x] Environment variables for secrets
- [x] Database connection pooling
- [x] Transaction isolation for race conditions
- [x] Error messages don't leak sensitive info

---

## Performance Optimizations

**Database:**
- Proper indexing on all foreign keys and filter columns
- Composite indexes for common query patterns
- Connection pooling (min 10, max 50)
- Query optimization (avoid N+1 queries)
- Materialized views for analytics (refresh hourly)
- Database partitioning for large tables (audit_logs, bookings)

**Backend:**
- Response caching for public endpoints (services, categories)
- Redis for session storage and rate limiting (optional)
- Pagination on all list endpoints (default 20, max 100)
- Lazy loading for related data
- Background jobs for emails and notifications (optional: Bull queue)

**Frontend:**
- Code splitting (React.lazy)
- Image optimization (lazy loading, webp format)
- Debouncing for search inputs
- Memoization for expensive computations (React.memo, useMemo)
- Virtual scrolling for long lists (react-window)
- Service worker for offline capability (optional)
- CDN for static assets in production

---

## Deployment Architecture

**Recommended stack for production:**

**Frontend:**
- Host: Vercel / Netlify / AWS S3 + CloudFront
- Build: npm run build
- Environment: Production .env with production API URL

**Backend:**
- Host: AWS EC2 / DigitalOcean / Heroku
- Process Manager: PM2 (for Node.js)
- Reverse Proxy: Nginx
- SSL: Let's Encrypt

**Database:**
- Host: AWS RDS PostgreSQL / DigitalOcean Managed Database
- Backups: Automated daily backups
- Read replicas for analytics queries

**File Storage:**
- Firebase Storage (already configured)
- Alternative: AWS S3

**Monitoring:**
- Application: PM2 monitoring / DataDog / New Relic
- Database: Built-in RDS monitoring
- Logs: Winston + CloudWatch / Loggly

**CI/CD:**
- GitHub Actions / GitLab CI
- Automated tests before deployment
- Staging environment for testing

---

## Future Enhancements (Post-MVP)

1. **Payment Integration:** Stripe / Razorpay for subscription payments
2. **Real-time Notifications:** WebSockets / Socket.io for live updates
3. **Mobile Apps:** React Native for iOS and Android
4. **Vendor Ratings System:** Visible ratings on vendor profiles
5. **Advanced Search:** Elasticsearch for faster, smarter search
6. **Geofencing:** Auto-match vendors based on GPS proximity
7. **Multi-language Support:** i18n for internationalization
8. **Chat System:** In-app chat between customer and vendor
9. **Invoice Generation:** Automated PDF invoices for completed bookings
10. **Referral Program:** Customer referrals with rewards
11. **Promotional Campaigns:** Email marketing integration
12. **Vendor App:** Dedicated mobile app for vendors
13. **Push Notifications:** FCM for mobile notifications
14. **Advanced Analytics:** Machine learning for demand forecasting
15. **Booking Scheduler:** Auto-assign vendors based on availability

---

## Manual Testing Checklist

### Customer Flow
- [ ] Signup with all required fields
- [ ] Login with email/password
- [ ] Browse services without login
- [ ] Create booking (requires login redirect)
- [ ] Upload booking images
- [ ] Select address (GPS, profile, new)
- [ ] View booking status
- [ ] Cancel booking (before and after vendor accept)
- [ ] Give feedback on completed booking
- [ ] Edit profile (except email/phone)
- [ ] Change password
- [ ] Logout

### Vendor Flow
- [ ] Signup with all vendor-specific fields
- [ ] Upload govt IDs
- [ ] Wait for admin approval
- [ ] Login after approval
- [ ] View available bookings (filtered by pincodes/category)
- [ ] Accept booking (subscription check)
- [ ] Mark booking as started
- [ ] Mark booking as completed
- [ ] Cancel accepted booking (with reason)
- [ ] Purchase subscription plan
- [ ] Apply coupon code
- [ ] View scheduled bookings
- [ ] Raise ticket for profile update
- [ ] Change password

### Admin Flow
- [ ] Login with admin credentials
- [ ] View dashboard (permission-based stats)
- [ ] Approve/reject vendor applications
- [ ] View vendor govt IDs
- [ ] Edit vendor details
- [ ] Block/unblock vendor
- [ ] View all bookings
- [ ] Filter bookings (15+ filters)
- [ ] Cancel booking with reason
- [ ] Manually assign vendor
- [ ] View cancellation history
- [ ] Block/unblock customer
- [ ] Create/edit subscription plans
- [ ] Extend vendor subscription
- [ ] View all tickets
- [ ] Update ticket status
- [ ] Assign ticket to admin
- [ ] Create/edit service categories
- [ ] Create/edit services
- [ ] View analytics dashboard
- [ ] Export data (PDF, Excel, CSV)

### Super Admin Flow
- [ ] Login with username/password (separate URL)
- [ ] Create new admin
- [ ] Assign permissions to admin
- [ ] Edit admin permissions
- [ ] Block/delete admin
- [ ] View admin analytics
- [ ] Access all admin features
- [ ] Forgot password (simplified flow)

### Edge Cases
- [ ] Multiple vendors accepting same booking (race condition)
- [ ] Booking without active subscription
- [ ] Vendor cancelling reopens for others
- [ ] Customer cancelling after vendor accept (no refund)
- [ ] Admin cancelling refunds vendor
- [ ] Expired OTP for password reset
- [ ] Blocked user trying to login
- [ ] Unapproved vendor trying to login
- [ ] Admin without permission accessing restricted route
- [ ] Customer giving feedback twice for same booking
- [ ] Vendor accepting booking outside serviceable pincode
- [ ] File upload size/type validation
- [ ] Form validation errors displayed correctly
- [ ] Loading states shown during async operations
- [ ] Error messages clear and actionable
- [ ] Success toasts displayed and auto-dismissed

---

## Implementation Notes

**Priority order for implementation:**
1. Database setup + seed data
2. Backend authentication (all flows)
3. Backend RBAC middleware
4. Frontend authentication pages + state management
5. Public pages (Home, Services, About, Contact)
6. Customer booking flow (highest priority)
7. Vendor matching and acceptance
8. Customer dashboard + bookings list
9. Vendor dashboard + available bookings
10. Admin vendor management (approval/rejection)
11. Subscription system
12. Admin booking management
13. Ticket system
14. Analytics
15. Super Admin features
16. Export functionality
17. Email notifications
18. Testing and bug fixes
19. Deployment

**Critical success factors:**
- Transaction-safe booking logic (race conditions handled)
- Proper RBAC enforcement at API level
- Clean, intuitive UI/UX
- Fast performance (< 2s page loads, < 500ms API responses)
- Comprehensive error handling
- Thorough testing of all flows
- Complete audit logging
- Security best practices followed

**Known technical decisions:**
- Zustand over Redux (simpler, less boilerplate)
- Tailwind CSS over styled-components (faster development)
- PostgreSQL over MongoDB (relational data, strong consistency)
- Firebase Auth over custom (reduces development time)
- JWT over sessions (stateless, scalable)
- Monorepo over separate repos (easier type sharing)
- TypeScript everywhere (type safety, better DX)

