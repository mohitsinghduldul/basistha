# Basistha - Enterprise Booking Platform

A production-ready, scalable, enterprise-grade booking and service management platform with multi-role RBAC, Firebase Authentication, and PostgreSQL database. Designed to scale to 1M+ users.

## 🎯 Project Overview

Basistha is a comprehensive booking platform connecting customers with service providers (vendors) through an intelligent matching system. The platform supports multiple user roles with granular permissions and features a complete admin management system.

### Key Features

- 🔐 **Multi-Role Authentication**: Super Admin, Admin, Vendor, Customer
- 📊 **Granular RBAC**: Permission-based access control
- 📅 **Transaction-Safe Booking**: Race condition handling
- 🔔 **Real-Time Notifications**: Booking updates and vendor matching
- 💳 **Subscription Management**: Vendor subscription plans
- 📈 **Analytics Dashboard**: Comprehensive reporting
- 🎫 **Support Tickets**: Integrated help desk
- ⭐ **Feedback System**: Ratings and reviews
- 🔒 **Enterprise Security**: Rate limiting, audit logs, input validation

## 📋 Table of Contents

- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Database Schema](#database-schema)
- [Setup Instructions](#setup-instructions)
- [API Documentation](#api-documentation)
- [User Roles & Permissions](#user-roles--permissions)
- [Booking Flow](#booking-flow)
- [Development Status](#development-status)
- [Next Steps](#next-steps)

## 🛠️ Tech Stack

### Backend
- **Runtime**: Node.js 20+
- **Framework**: Express.js
- **Language**: TypeScript
- **Database**: PostgreSQL 15+
- **Authentication**: Firebase Authentication
- **Storage**: Firebase Storage
- **JWT**: jsonwebtoken for session management
- **Security**: Helmet, bcryptjs, express-rate-limit

### Frontend (To be implemented)
- **Framework**: React 18+
- **Language**: TypeScript
- **Routing**: React Router v6
- **State Management**: Zustand
- **Styling**: Tailwind CSS
- **Build Tool**: Vite

## 📁 Project Structure

```
basistha/
├── backend/                    # Backend API
│   ├── src/
│   │   ├── config/            # Configuration files
│   │   │   ├── database.ts    # PostgreSQL connection pool
│   │   │   └── firebase.ts    # Firebase Admin SDK setup
│   │   ├── controllers/       # Route controllers
│   │   │   ├── authController.ts
│   │   │   └── superAdminController.ts
│   │   ├── middleware/        # Express middleware
│   │   │   ├── auth.ts        # RBAC middleware (5 functions)
│   │   │   ├── errorHandler.ts
│   │   │   └── rateLimiter.ts
│   │   ├── routes/           # API routes (to be created)
│   │   ├── services/         # Business logic (to be created)
│   │   ├── types/            # TypeScript interfaces
│   │   │   └── index.ts
│   │   ├── utils/            # Utility functions
│   │   │   ├── jwtUtils.ts
│   │   │   └── auditLogger.ts
│   │   └── server.ts         # Express app entry point
│   ├── schema.sql            # Complete database schema
│   ├── seed.sql              # Seed data
│   ├── package.json
│   ├── tsconfig.json
│   └── .env.example
├── frontend/                 # React application (to be created)
├── shared/                   # Shared types and constants
│   ├── types/
│   ├── constants/
│   └── utils/
└── README.md
```

## 🗄️ Database Schema

The platform uses PostgreSQL with 16 normalized tables:

### Core Tables
- **users**: All user types (super_admin, admin, vendor, customer)
- **bookings**: Core booking entity with transaction-safe status management
- **booking_images**: Multiple images per booking
- **booking_status_history**: Complete audit trail

### Service Management
- **service_categories**: Main categories (e.g., "Home Appliances")
- **services**: Sub-services with pricing and time estimates

### Vendor System
- **vendor_pincodes**: Serviceable locations (multi-select)
- **subscription_plans**: Vendor subscription tiers
- **vendor_subscriptions**: Active/expired subscriptions

### Support & Feedback
- **tickets**: Support ticket system
- **feedback**: Customer ratings and reviews

### Admin & Security
- **admin_permissions**: Granular permissions for admins
- **otp_verifications**: Password reset OTP codes
- **refresh_tokens**: JWT refresh token management
- **audit_logs**: System-wide audit trail

### Geography
- **countries**, **states**, **districts**: Location hierarchy

### Key Features
- ✅ UUID primary keys
- ✅ Optimized indexes for all queries
- ✅ Triggers for `updated_at` timestamps
- ✅ Views for complex queries
- ✅ JSONB for flexible audit log details

## 🚀 Setup Instructions

### Prerequisites

- Node.js 20+ and npm
- PostgreSQL 15+
- Firebase project (for Authentication and Storage)

### 1. Database Setup

```bash
# Create database
createdb basistha

# Run schema
psql -d basistha -f backend/schema.sql

# Seed initial data
psql -d basistha -f backend/seed.sql
```

### 2. Firebase Setup

1. Create a Firebase project at https://console.firebase.google.com
2. Enable Authentication (Email/Password)
3. Enable Storage
4. Generate service account key (Project Settings → Service Accounts)
5. Note down:
   - Project ID
   - Private Key
   - Client Email
   - Storage Bucket name

### 3. Backend Setup

```bash
cd backend

# Install dependencies
npm install

# Copy environment file
cp .env.example .env

# Edit .env with your credentials
nano .env
```

**Required Environment Variables:**

```env
# Server
PORT=5000
NODE_ENV=development

# Database
DB_HOST=localhost
DB_PORT=5432
DB_NAME=basistha
DB_USER=postgres
DB_PASSWORD=your_password

# JWT
JWT_SECRET=your_super_secret_jwt_key_change_in_production
JWT_EXPIRY=24h
REFRESH_TOKEN_EXPIRY=30d

# Firebase
FIREBASE_PROJECT_ID=your-project-id
FIREBASE_PRIVATE_KEY=your-private-key
FIREBASE_CLIENT_EMAIL=your-client-email
FIREBASE_STORAGE_BUCKET=your-bucket-name

# Email (for OTP)
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your-email@gmail.com
EMAIL_PASSWORD=your-app-password
EMAIL_FROM=noreply@basistha.com

# Frontend
FRONTEND_URL=http://localhost:3000
```

```bash
# Run development server
npm run dev

# Or build and run production
npm run build
npm start
```

### 4. Test Endpoints

```bash
# Health check
curl http://localhost:5000/health

# Should return:
# {"success":true,"message":"Server is healthy",...}
```

## 📡 API Documentation

### Authentication Endpoints

#### POST /api/auth/verify
Verify Firebase token and return JWT + user data
- **Middleware**: `authenticateFirebase`, `loadUser`
- **Returns**: Access token, refresh token, user data, permissions

#### POST /api/auth/signup/customer
Customer registration with Firebase
- **Required**: All fields except profile_image
- **Returns**: User data, pending login

#### POST /api/auth/signup/vendor
Vendor registration (requires admin approval)
- **Required**: All fields including govt IDs and serviceable pincodes
- **Returns**: Application submitted message

#### POST /api/auth/forgot-password/request
Request OTP for password reset
- **Required**: name, email, phone
- **Returns**: OTP sent (email/console)

#### POST /api/auth/forgot-password/verify-otp
Verify OTP code
- **Required**: user_id, otp_code
- **Returns**: reset_token

#### POST /api/auth/forgot-password/reset
Reset password with verified OTP
- **Required**: reset_token, new_password
- **Returns**: Success message

#### POST /api/auth/logout
Invalidate refresh token
- **Required**: refresh_token
- **Returns**: Success message

#### POST /api/auth/change-password
Change password for authenticated user
- **Middleware**: `authenticateFirebase`, `loadUser`
- **Required**: current_password, new_password
- **Returns**: Success message

### Super Admin Endpoints

#### POST /api/super-admin/login
Super Admin login (username + password, no Firebase)
- **Required**: username, password
- **Rate Limited**: 5 attempts per 15 minutes
- **Returns**: Access token, refresh token

#### POST /api/super-admin/forgot-password/request
Super Admin password reset request (simplified)
- **Required**: username
- **Returns**: user_id

#### POST /api/super-admin/forgot-password/reset
Reset Super Admin password
- **Required**: user_id, new_password
- **Returns**: Success message

#### POST /api/super-admin/admins
Create new admin user
- **Auth**: Super Admin only
- **Required**: firebase_uid, email, phone, name
- **Optional**: permissions array
- **Returns**: Admin data with permissions

#### GET /api/super-admin/admins
Get all admins with permissions
- **Auth**: Super Admin only
- **Returns**: Array of admins with their permissions

#### PATCH /api/super-admin/admins/:id/permissions
Update admin permissions
- **Auth**: Super Admin only
- **Required**: permissions array
- **Returns**: Updated permissions

#### POST /api/super-admin/admins/:id/block
Block an admin
- **Auth**: Super Admin only
- **Required**: reason
- **Returns**: Success message

#### DELETE /api/super-admin/admins/:id
Delete an admin
- **Auth**: Super Admin only
- **Returns**: Success message

### Additional Endpoints (To be created)

- **Bookings**: Create, accept, cancel, update status
- **Vendor Management**: Approve, reject, block, edit
- **Customer Management**: Block, view details
- **Services**: CRUD operations
- **Subscriptions**: Purchase, view plans
- **Tickets**: Create, update status
- **Feedback**: Submit ratings
- **Analytics**: Dashboard stats

## 👥 User Roles & Permissions

### Super Admin
- Full system control
- Create/manage admins
- Assign granular permissions
- Access all features
- Separate login URL: `/super-admin/login`

### Admin (Permission-Based)
Available permissions:
- `booking_management`: View/cancel bookings
- `vendor_management`: Approve/reject/block vendors
- `customer_management`: Block customers
- `subscription_management`: Manage plans
- `ticket_management`: Handle support tickets
- `service_management`: CRUD services
- `analytics`: View reports

### Vendor
- View available bookings (filtered by pincode + category)
- Accept bookings (requires active subscription)
- Cancel bookings (with reason)
- Purchase subscriptions
- Raise support tickets
- View scheduled bookings
- Profile is read-only (must raise ticket to edit)

### Customer
- Browse services (no login required)
- Create bookings (login required)
- Cancel bookings (with reason if vendor accepted)
- Edit profile (except email/phone)
- Give feedback on completed bookings
- View booking history

## 📦 Booking Flow

### 1. Customer Creates Booking
```
1. Select service from catalog
2. Fill booking modal:
   - Work description (mandatory)
   - Schedule date/time (min 2 hours ahead)
   - Upload images (optional, max 5)
   - Select address:
     * GPS location (auto-detect)
     * Saved profile address
     * New address with pincode
3. Submit → Transaction-safe creation
```

### 2. Vendor Matching
```
System finds eligible vendors:
- Same service category
- Serviceable pincode match
- Approved and not blocked
- Active subscription with remaining bookings

All eligible vendors see booking in "Available" list
```

### 3. Vendor Accepts
```
First vendor to accept:
- Transaction with SERIALIZABLE isolation
- Checks booking still pending (race condition handling)
- Decrements vendor subscription
- Updates booking status to 'accepted'
- Removes from other vendors' lists
- Notifies customer and admin
```

### 4. Status Lifecycle
```
pending → accepted (vendor accepts)
accepted → in_progress (vendor starts work)
in_progress → completed (vendor finishes)

Cancellation:
- Customer cancels (before accept): No impact
- Customer cancels (after accept): Reason required, vendor notified
- Vendor cancels: Booking reopens, subscription refunded
- Admin cancels: Reason required, all parties notified
```

## 📊 Development Status

### ✅ Completed

**Database Layer:**
- [x] Complete PostgreSQL schema (16 tables)
- [x] Optimized indexes
- [x] Triggers and views
- [x] Seed data with 8 categories, 30+ services

**Backend Core:**
- [x] Express server setup
- [x] Database connection pool
- [x] Firebase Admin SDK integration
- [x] TypeScript interfaces and types

**Authentication System:**
- [x] Firebase authentication middleware
- [x] RBAC middleware (5 functions)
  - `authenticateFirebase`
  - `loadUser`
  - `requireRole`
  - `requirePermission`
  - `requireOwnResource`
- [x] JWT utilities (generate, verify, refresh)
- [x] Auth controllers (login, signup, forgot password, OTP)
- [x] Super Admin authentication (bcrypt)

**Security:**
- [x] Rate limiters (API, auth, OTP, booking)
- [x] Helmet security headers
- [x] CORS configuration
- [x] Audit logging system
- [x] Error handling middleware

**Admin Management:**
- [x] Super Admin login
- [x] Create admins
- [x] Assign permissions
- [x] Block/delete admins

### 🚧 To Be Implemented

**Backend Controllers:**
- [ ] Booking controller (create, accept, cancel)
- [ ] Vendor matching service
- [ ] Vendor management controller (approve, reject, block)
- [ ] Customer management controller
- [ ] Service management controller
- [ ] Subscription controller
- [ ] Ticket controller
- [ ] Feedback controller
- [ ] Analytics controller

**Backend Routes:**
- [ ] Wire all controllers to routes
- [ ] Mount routes in server.ts

**Backend Services:**
- [ ] Email service (nodemailer)
- [ ] Notification service
- [ ] Export service (PDF, Excel, CSV)
- [ ] Image upload service (Firebase Storage)

**Frontend (Complete):**
- [ ] Vite + React + TypeScript setup
- [ ] Tailwind CSS configuration
- [ ] React Router setup with protected routes
- [ ] Zustand store (auth, bookings, etc.)
- [ ] Authentication pages (Login, Signup, Forgot Password)
- [ ] Public pages (Home, Services, About, Contact)
- [ ] Customer dashboard and booking management
- [ ] Vendor dashboard and available bookings
- [ ] Admin dashboard with permission-based UI
- [ ] Super Admin dashboard
- [ ] Booking modal component
- [ ] All forms and validation
- [ ] API integration layer

**Testing:**
- [ ] Unit tests for critical functions
- [ ] Integration tests for booking flow
- [ ] Manual testing checklist

**Deployment:**
- [ ] Environment-specific configs
- [ ] Docker containers
- [ ] CI/CD pipeline
- [ ] Deployment documentation

## 🎯 Next Steps

### Priority 1: Complete Backend API

1. **Create Booking Controller** (`backend/src/controllers/bookingController.ts`)
   - `createBooking()` - Transaction-safe booking creation
   - `acceptBooking()` - With race condition handling
   - `cancelBooking()`, `vendorCancelBooking()`, `adminCancelBooking()`
   - `updateBookingStatus()` - Start, complete
   - `getBookingDetails()`, `getBookings()`

2. **Create Vendor Matching Service** (`backend/src/services/vendorMatchingService.ts`)
   - `findEligibleVendors()` - Query with pincode + category
   - `notifyVendors()` - Send notifications
   - `handleVendorAcceptance()` - Transaction logic

3. **Create Remaining Controllers**
   - `vendorController.ts` - Vendor management
   - `customerController.ts` - Customer management
   - `serviceController.ts` - Service CRUD
   - `subscriptionController.ts` - Plans and purchases
   - `ticketController.ts` - Support tickets
   - `feedbackController.ts` - Ratings
   - `analyticsController.ts` - Dashboard stats

4. **Create Routes** (`backend/src/routes/`)
   - Wire all controllers
   - Apply appropriate middleware
   - Mount in `server.ts`

5. **Create Services**
   - `emailService.ts` - Send OTP and notifications
   - `notificationService.ts` - In-app notifications
   - `exportService.ts` - PDF/Excel/CSV generation
   - `uploadService.ts` - Firebase Storage uploads

### Priority 2: Frontend Setup

1. **Initialize Frontend**
```bash
cd frontend
npm create vite@latest . -- --template react-ts
npm install
npm install react-router-dom zustand tailwindcss
npx tailwindcss init -p
```

2. **Setup Structure**
```
frontend/src/
├── pages/           # All page components
├── components/      # Reusable components
├── store/           # Zustand stores
├── services/        # API clients
├── hooks/           # Custom React hooks
├── utils/           # Utilities
├── types/           # TypeScript interfaces
└── App.tsx
```

3. **Implement Core Features**
   - Auth pages → Customer/Vendor dashboards → Admin panels
   - Follow planning.md for UI specifications

### Priority 3: Testing & Deployment

1. Test all authentication flows
2. Test complete booking flow end-to-end
3. Test RBAC permissions
4. Set up production environment
5. Deploy backend and frontend

## 🔐 Default Super Admin Credentials

```
Username: superadmin
Password: SuperAdmin@123
Email: superadmin@basistha.com
Phone: +919999999999
```

**⚠️ IMPORTANT: Change these credentials immediately in production!**

## 📝 Notes

- All timestamps use PostgreSQL `NOW()`
- UUIDs are generated via `gen_random_uuid()`
- Password hashing uses bcrypt with cost factor 12
- JWT tokens expire after 24 hours (configurable)
- Rate limiting is environment-aware (disabled in development for super admin)
- Audit logs are non-blocking (failures don't break requests)
- Database transactions use SERIALIZABLE isolation for booking acceptance

## 🤝 Contributing

This is an enterprise project following strict patterns:
- TypeScript for type safety
- Transaction-safe database operations
- Comprehensive error handling
- Audit logging for all critical actions
- RBAC at both API and UI levels

## 📄 License

Proprietary - Enterprise Grade Application

## 📞 Support

For implementation questions, refer to `planning.md` for detailed specifications.

---

**Built with enterprise-grade architecture for scalability, security, and maintainability.**
