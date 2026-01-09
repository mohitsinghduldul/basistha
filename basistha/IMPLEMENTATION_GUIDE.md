# Basistha Implementation Guide

This guide provides step-by-step instructions for completing the Basistha booking platform implementation.

## 📊 Current Status

### ✅ Completed (Foundation Layer - ~25%)

**Database:**
- Complete PostgreSQL schema (16 tables, indexes, triggers)
- Seed data (geography, services, subscription plans, super admin)

**Backend Core:**
- Express server with TypeScript
- Database connection pool with optimization
- Firebase Admin SDK integration
- Comprehensive TypeScript types

**Authentication & Security:**
- Complete RBAC middleware (5 functions)
- JWT token management (generate, verify, refresh)
- Auth controllers (signup, login, forgot password, OTP)
- Super Admin controller (login, admin management)
- Rate limiting (5 different limiters)
- Audit logging system
- Error handling middleware

### 🚧 Remaining Work (~75%)

**Backend Controllers (Critical Path):**
1. Booking Controller - Core business logic
2. Vendor Matching Service - Transaction-safe matching
3. Vendor Management Controller - Approval workflow
4. Customer Management Controller
5. Service Management Controller
6. Subscription Controller
7. Ticket Controller
8. Feedback Controller
9. Analytics Controller

**Backend Services:**
- Email service (OTP, notifications)
- Notification service (in-app)
- Export service (PDF, Excel, CSV)
- Upload service (Firebase Storage)

**Backend Routes:**
- Wire all controllers
- Apply middleware
- Mount in server.ts

**Frontend (Entire Layer):**
- React + TypeScript + Tailwind setup
- All pages and components
- State management (Zustand)
- API integration
- Forms and validation

---

## 🎯 Implementation Roadmap

### Phase 1: Complete Backend API (Priority 1)

#### 1.1 Booking Controller (`backend/src/controllers/bookingController.ts`)

**Purpose:** Core booking business logic with transaction safety

**Functions to implement:**

```typescript
// Create booking (customer)
export const createBooking = async (req: AuthRequest, res: Response) => {
  // 1. Validate user is customer
  // 2. Validate all required fields
  // 3. Validate scheduled time (min 2 hours ahead)
  // 4. Start transaction
  // 5. Get service details and calculate tentative price
  // 6. Insert booking with status='pending'
  // 7. Insert booking images if any
  // 8. Insert booking_status_history
  // 9. Audit log
  // 10. Commit transaction
  // 11. Trigger vendor matching (async)
  // 12. Return booking data
};

// Accept booking (vendor)
export const acceptBooking = async (req: AuthRequest, res: Response) => {
  // CRITICAL: Use SERIALIZABLE transaction isolation
  // 1. Validate user is vendor
  // 2. Start SERIALIZABLE transaction
  // 3. Lock booking FOR UPDATE
  // 4. Check booking.status === 'pending'
  // 5. Check vendor has active subscription with remaining_bookings > 0
  // 6. Update booking: vendor_id = current vendor, status = 'accepted'
  // 7. Decrement vendor subscription remaining_bookings
  // 8. Insert booking_status_history
  // 9. Audit log
  // 10. Commit transaction
  // 11. Notify customer and admin
  // 12. Return updated booking

  // Error handling:
  // - If booking no longer pending: 409 "Already accepted"
  // - If subscription insufficient: 403 "Insufficient subscription balance"
};

// Cancel booking (customer)
export const cancelBooking = async (req: AuthRequest, res: Response) => {
  // 1. Validate user is customer
  // 2. Check booking belongs to customer
  // 3. If status !== 'pending': require cancellation_reason (min 10 chars)
  // 4. Update booking status = 'cancelled'
  // 5. Set cancelled_by, cancellation_reason, cancelled_at
  // 6. Insert booking_status_history
  // 7. Audit log
  // 8. If vendor was assigned: notify vendor
  // 9. Return success
};

// Vendor cancel booking
export const vendorCancelBooking = async (req: AuthRequest, res: Response) => {
  // 1. Validate user is vendor
  // 2. Check booking.vendor_id === current vendor
  // 3. Require cancellation_reason (min 20 chars)
  // 4. Start transaction
  // 5. Update booking: status = 'pending', vendor_id = NULL
  // 6. Refund vendor subscription: remaining_bookings + 1
  // 7. Insert booking_status_history
  // 8. Audit log
  // 9. Commit transaction
  // 10. Trigger vendor matching again
  // 11. Notify customer and admin
};

// Admin cancel booking
export const adminCancelBooking = async (req: AuthRequest, res: Response) => {
  // 1. Validate user is admin or super_admin
  // 2. Check admin has booking_management permission
  // 3. Require cancellation_reason
  // 4. Start transaction
  // 5. If vendor assigned: refund subscription
  // 6. Update booking status = 'cancelled'
  // 7. Insert booking_status_history with admin details
  // 8. Audit log with admin name and ID
  // 9. Commit transaction
  // 10. Notify all parties
};

// Update booking status (start, complete)
export const updateBookingStatus = async (req: AuthRequest, res: Response) => {
  // Vendor marks in_progress or completed
};

// Get booking details
export const getBookingDetails = async (req: AuthRequest, res: Response) => {
  // Check user has access to this booking
  // Return full details including images, vendor info, history
};

// Get bookings list with filters
export const getBookings = async (req: AuthRequest, res: Response) => {
  // Implement pagination and filters
  // Different queries for customer, vendor, admin
};
```

**Reference:** `planning.md` lines 880-1314 for complete booking flow specifications

**Implementation time:** 4-6 hours

---

#### 1.2 Vendor Matching Service (`backend/src/services/vendorMatchingService.ts`)

**Purpose:** Find and notify eligible vendors for bookings

```typescript
// Find eligible vendors for a booking
export const findEligibleVendors = async (bookingId: string) => {
  // Query from planning.md line 1001-1014
  // SELECT vendors WHERE:
  // - role = 'vendor'
  // - category_id matches service category
  // - pincode in vendor_pincodes
  // - is_approved = true
  // - is_blocked = false
  // - has active subscription with remaining_bookings > 0

  // Return array of eligible vendor IDs
};

// Notify all eligible vendors
export const notifyVendors = async (
  vendorIds: string[],
  bookingData: any
) => {
  // Create in-app notifications
  // Send push notifications (if implemented)
  // Send email notifications (optional)
};

// Handle vendor acceptance with race condition safety
export const handleVendorAcceptance = async (
  bookingId: string,
  vendorId: string
) => {
  // This wraps the acceptBooking transaction logic
  // Returns success or error (booking already accepted, etc.)
};
```

**Reference:** `planning.md` lines 995-1102

**Implementation time:** 2-3 hours

---

#### 1.3 Additional Controllers

**Vendor Management Controller** (`backend/src/controllers/vendorController.ts`):
- `approveVendor()` - Admin approves vendor application
- `rejectVendor()` - Admin rejects with reason and optional image
- `blockVendor()` - Admin blocks vendor with reason
- `unblockVendor()` - Admin unblocks vendor
- `editVendor()` - Admin edits vendor details
- `getVendors()` - List vendors with filters (pending, approved, blocked)
- `getVendorDetails()` - Full vendor profile

**Reference:** `planning.md` lines 1831-1918

**Customer Management Controller** (`backend/src/controllers/customerController.ts`):
- `blockCustomer()` - Admin blocks customer with reason
- `unblockCustomer()` - Admin unblocks customer
- `getCustomers()` - List customers with filters
- `getCustomerDetails()` - Full customer profile

**Reference:** `planning.md` lines 1919-1967

**Service Management Controller** (`backend/src/controllers/serviceController.ts`):
- `createServiceCategory()` - Admin creates category
- `updateServiceCategory()` - Admin updates category
- `deleteServiceCategory()` - Admin deletes category
- `createService()` - Admin creates service
- `updateService()` - Admin updates service
- `deleteService()` - Admin deletes service
- `getServices()` - Public endpoint, filter by category
- `getServiceDetails()` - Public endpoint

**Subscription Controller** (`backend/src/controllers/subscriptionController.ts`):
- `getSubscriptionPlans()` - Get all active plans
- `purchaseSubscription()` - Vendor purchases plan
- `validateCoupon()` - Validate coupon code
- `getCurrentSubscription()` - Get vendor's active subscription
- `getVendorSubscriptions()` - Admin views all subscriptions

**Reference:** `planning.md` lines 1969-2041

**Ticket Controller** (`backend/src/controllers/ticketController.ts`):
- `createTicket()` - User creates support ticket
- `getTickets()` - List tickets (filtered by user or all for admin)
- `getTicketDetails()` - View ticket details
- `updateTicketStatus()` - Admin updates status
- `assignTicket()` - Admin assigns to self

**Feedback Controller** (`backend/src/controllers/feedbackController.ts`):
- `submitFeedback()` - Customer gives rating for completed booking
- `getPendingFeedback()` - Get completed bookings without feedback
- `getVendorFeedback()` - Get all feedback for a vendor

**Analytics Controller** (`backend/src/controllers/analyticsController.ts`):
- `getDashboardStats()` - Get stats based on role and permissions
- `getBookingAnalytics()` - Booking trends and charts
- `getVendorAnalytics()` - Vendor performance metrics
- `getRevenueAnalytics()` - Revenue charts (day/week/month/year filters)

---

#### 1.4 Backend Routes (`backend/src/routes/`)

Create route files and wire controllers:

**auth.ts:**
```typescript
import express from 'express';
import { authenticateFirebase, loadUser, requireRole } from '../middleware/auth';
import { authLimiter, otpLimiter } from '../middleware/rateLimiter';
import * as authController from '../controllers/authController';

const router = express.Router();

// Public routes
router.post('/verify', authenticateFirebase, loadUser, authController.verifyAuth);
router.post('/signup/customer', authLimiter, authController.customerSignup);
router.post('/signup/vendor', authLimiter, authController.vendorSignup);
router.post('/forgot-password/request', otpLimiter, authController.requestPasswordReset);
router.post('/forgot-password/verify-otp', authController.verifyOTP);
router.post('/forgot-password/reset', authController.resetPassword);

// Protected routes
router.post('/logout', authenticateFirebase, loadUser, authController.logout);
router.post('/change-password', authenticateFirebase, loadUser, authController.changePassword);

export default router;
```

**superAdmin.ts:**
```typescript
import express from 'express';
import { authenticateFirebase, loadUser, requireRole } from '../middleware/auth';
import { superAdminLimiter } from '../middleware/rateLimiter';
import * as superAdminController from '../controllers/superAdminController';

const router = express.Router();

router.post('/login', superAdminLimiter, superAdminController.superAdminLogin);
router.post('/forgot-password/request', superAdminController.superAdminForgotPasswordRequest);
router.post('/forgot-password/reset', superAdminController.superAdminResetPassword);

// Admin management
router.use(authenticateFirebase);
router.use(loadUser);
router.use(requireRole('super_admin'));

router.post('/admins', superAdminController.createAdmin);
router.get('/admins', superAdminController.getAllAdmins);
router.patch('/admins/:id/permissions', superAdminController.updateAdminPermissions);
router.post('/admins/:id/block', superAdminController.blockAdmin);
router.delete('/admins/:id', superAdminController.deleteAdmin);

export default router;
```

Create similar route files for:
- `bookings.ts`
- `vendors.ts`
- `customers.ts`
- `services.ts`
- `subscriptions.ts`
- `tickets.ts`
- `feedback.ts`
- `analytics.ts`

**Mount all routes in `server.ts`:**
```typescript
import authRoutes from './routes/auth';
import superAdminRoutes from './routes/superAdmin';
import bookingRoutes from './routes/bookings';
// ... import other routes

app.use('/api/auth', authRoutes);
app.use('/api/super-admin', superAdminRoutes);
app.use('/api/bookings', bookingRoutes);
// ... mount other routes
```

---

#### 1.5 Backend Services

**Email Service** (`backend/src/services/emailService.ts`):
```typescript
import nodemailer from 'nodemailer';

const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST,
  port: parseInt(process.env.EMAIL_PORT || '587'),
  secure: false,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASSWORD,
  },
});

export const sendOTPEmail = async (email: string, otp: string) => {
  await transporter.sendMail({
    from: process.env.EMAIL_FROM,
    to: email,
    subject: 'Password Reset OTP',
    html: `<p>Your OTP is: <strong>${otp}</strong></p><p>Valid for 10 minutes.</p>`,
  });
};

export const sendVendorApprovalEmail = async (email: string, name: string) => {
  // Implementation
};

export const sendBookingNotification = async (email: string, bookingData: any) => {
  // Implementation
};
```

**Upload Service** (`backend/src/services/uploadService.ts`):
```typescript
import { storage } from '../config/firebase';

export const uploadImage = async (
  file: Buffer,
  path: string,
  contentType: string
): Promise<string> => {
  const bucket = storage.bucket();
  const fileRef = bucket.file(path);

  await fileRef.save(file, {
    contentType,
    metadata: {
      cacheControl: 'public, max-age=31536000',
    },
  });

  await fileRef.makePublic();
  return fileRef.publicUrl();
};
```

---

### Phase 2: Frontend Implementation (Priority 2)

#### 2.1 Initialize Frontend

```bash
cd frontend
npm create vite@latest . -- --template react-ts
npm install react-router-dom zustand tailwindcss postcss autoprefixer
npm install axios firebase lucide-react
npm install -D @types/node
npx tailwindcss init -p
```

#### 2.2 Project Structure

```
frontend/src/
├── pages/
│   ├── public/
│   │   ├── Home.tsx
│   │   ├── Services.tsx
│   │   ├── ServiceDetail.tsx
│   │   ├── About.tsx
│   │   └── Contact.tsx
│   ├── auth/
│   │   ├── Login.tsx
│   │   ├── Signup.tsx
│   │   ├── BecomeVendor.tsx
│   │   ├── ForgotPassword.tsx
│   │   ├── SuperAdminLogin.tsx
│   │   └── SuperAdminForgotPassword.tsx
│   ├── customer/
│   │   ├── Dashboard.tsx
│   │   ├── Profile.tsx
│   │   ├── Bookings.tsx
│   │   ├── BookingDetail.tsx
│   │   └── Feedback.tsx
│   ├── vendor/
│   │   ├── Dashboard.tsx
│   │   ├── Profile.tsx
│   │   ├── Bookings.tsx
│   │   ├── BookingDetail.tsx
│   │   ├── Subscription.tsx
│   │   └── ScheduledBookings.tsx
│   ├── admin/
│   │   ├── Dashboard.tsx
│   │   ├── Profile.tsx
│   │   ├── Bookings.tsx
│   │   ├── Vendors.tsx
│   │   ├── Customers.tsx
│   │   ├── Subscriptions.tsx
│   │   ├── Tickets.tsx
│   │   ├── Services.tsx
│   │   └── Analytics.tsx
│   └── super-admin/
│       ├── Dashboard.tsx
│       ├── Admins.tsx
│       └── Analytics.tsx
├── components/
│   ├── layout/
│   │   ├── Navbar.tsx
│   │   ├── Sidebar.tsx
│   │   └── Footer.tsx
│   ├── booking/
│   │   ├── BookingModal.tsx
│   │   ├── BookingCard.tsx
│   │   ├── BookingFilters.tsx
│   │   └── CancelBookingModal.tsx
│   ├── common/
│   │   ├── Button.tsx
│   │   ├── Input.tsx
│   │   ├── Select.tsx
│   │   ├── Modal.tsx
│   │   ├── Card.tsx
│   │   └── Loader.tsx
│   └── protected/
│       └── ProtectedRoute.tsx
├── store/
│   ├── authStore.ts
│   ├── bookingStore.ts
│   └── serviceStore.ts
├── services/
│   ├── api.ts
│   ├── authService.ts
│   ├── bookingService.ts
│   └── serviceService.ts
├── hooks/
│   ├── useAuth.ts
│   └── useBooking.ts
├── utils/
│   ├── firebase.ts
│   ├── validation.ts
│   └── formatting.ts
├── types/
│   └── index.ts
├── App.tsx
└── main.tsx
```

#### 2.3 Key Implementation Files

**Zustand Auth Store** (`src/store/authStore.ts`):
```typescript
import create from 'zustand';
import { persist } from 'zustand/middleware';

interface AuthState {
  user: User | null;
  role: UserRole | null;
  permissions: PermissionType[];
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  login: (data: LoginData) => void;
  logout: () => void;
  updateUser: (user: User) => void;
  hasPermission: (permission: PermissionType) => boolean;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      role: null,
      permissions: [],
      accessToken: null,
      refreshToken: null,
      isAuthenticated: false,

      login: (data) => set({
        user: data.user,
        role: data.role,
        permissions: data.permissions || [],
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        isAuthenticated: true,
      }),

      logout: () => set({
        user: null,
        role: null,
        permissions: [],
        accessToken: null,
        refreshToken: null,
        isAuthenticated: false,
      }),

      updateUser: (user) => set({ user }),

      hasPermission: (permission) => {
        const state = get();
        if (state.role === 'super_admin') return true;
        return state.permissions.includes(permission);
      },
    }),
    {
      name: 'auth-storage',
    }
  )
);
```

**API Client** (`src/services/api.ts`):
```typescript
import axios from 'axios';
import { useAuthStore } from '../store/authStore';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor
api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Response interceptor (token refresh logic)
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    // Handle 401, refresh token, retry
    // Implementation
    return Promise.reject(error);
  }
);

export default api;
```

**Protected Route Component** (`src/components/protected/ProtectedRoute.tsx`):
```typescript
import { Navigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';

interface Props {
  children: React.ReactNode;
  allowedRoles: UserRole[];
  requirePermission?: PermissionType;
}

export const ProtectedRoute: React.FC<Props> = ({
  children,
  allowedRoles,
  requirePermission,
}) => {
  const { isAuthenticated, role, hasPermission } = useAuthStore();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (!allowedRoles.includes(role!)) {
    return <Navigate to="/" replace />;
  }

  if (requirePermission && !hasPermission(requirePermission)) {
    return <Navigate to="/unauthorized" replace />;
  }

  return <>{children}</>;
};
```

**Follow planning.md lines 2932-3085 for complete frontend specifications**

---

### Phase 3: Testing & Deployment (Priority 3)

#### 3.1 Manual Testing Checklist

**Authentication Flow:**
- [ ] Customer signup with all fields
- [ ] Vendor signup with govt IDs
- [ ] Customer login
- [ ] Vendor login (approved vendor only)
- [ ] Admin login
- [ ] Super Admin login (separate URL)
- [ ] Forgot password flow (OTP)
- [ ] Super Admin forgot password (simplified)

**Booking Flow:**
- [ ] Customer creates booking
- [ ] Vendor matching finds eligible vendors
- [ ] Multiple vendors see booking
- [ ] First vendor accepts (others see "already accepted")
- [ ] Subscription decrements correctly
- [ ] Customer cancels (before vendor accepts)
- [ ] Customer cancels (after vendor accepts) - reason required
- [ ] Vendor cancels - booking reopens, subscription refunded
- [ ] Admin cancels - all parties notified

**RBAC:**
- [ ] Super Admin can access everything
- [ ] Admin sees only permitted sections
- [ ] Vendor sees only own bookings
- [ ] Customer sees only own bookings
- [ ] Blocked users cannot login

#### 3.2 Deployment

**Environment Setup:**
```bash
# Production .env
NODE_ENV=production
PORT=5000
DB_HOST=your-postgres-host
DB_NAME=basistha_prod
# ... other production values
```

**Docker (Optional):**
```dockerfile
# Dockerfile for backend
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
RUN npm run build
CMD ["npm", "start"]
```

---

## 📚 Reference Documents

- **planning.md**: Complete specifications (3522 lines)
- **README.md**: Project overview and setup
- **QUICKSTART.md**: Get started in 10 minutes
- **schema.sql**: Database structure
- **seed.sql**: Initial data

## 🚀 Estimated Timeline

- **Backend API completion**: 3-5 days
- **Frontend implementation**: 5-7 days
- **Testing & bug fixes**: 2-3 days
- **Total**: 10-15 days (full-time)

## 💡 Tips for Success

1. **Follow the planning document**: Every detail is specified
2. **Implement in order**: Booking system → Vendor management → Rest
3. **Test as you go**: Don't wait until everything is done
4. **Use transactions**: Especially for booking acceptance
5. **Add audit logs**: For all critical actions
6. **Handle errors gracefully**: Return meaningful messages
7. **Keep security in mind**: Validate everything, check permissions
8. **Document as you code**: Update README with any changes

---

**You have a solid foundation. The hard parts (database, auth, RBAC) are done. Now build the features!**
