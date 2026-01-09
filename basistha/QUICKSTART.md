# Basistha - Quick Start Guide

Get the Basistha booking platform running in under 10 minutes!

## Prerequisites Check

Before starting, ensure you have:
- ✅ Node.js 20+ (`node --version`)
- ✅ PostgreSQL 15+ (`psql --version`)
- ✅ npm (`npm --version`)
- ✅ Firebase account (free tier works)

## Step 1: Database Setup (2 minutes)

```bash
# Create database
createdb basistha

# Navigate to backend directory
cd backend

# Run schema
psql -d basistha -f schema.sql

# Seed initial data
psql -d basistha -f seed.sql

# Verify setup
psql -d basistha -c "SELECT COUNT(*) FROM users;"
# Should return 1 (super admin user)
```

## Step 2: Firebase Setup (3 minutes)

1. Go to https://console.firebase.google.com
2. Click "Create a project" (or use existing)
3. Enable **Authentication**:
   - Go to Authentication → Sign-in method
   - Enable "Email/Password"
4. Enable **Storage**:
   - Go to Storage → Get Started
   - Use default security rules for now
5. Get service account credentials:
   - Go to Project Settings (gear icon) → Service Accounts
   - Click "Generate new private key"
   - Save the JSON file securely

## Step 3: Backend Configuration (2 minutes)

```bash
# Navigate to backend (if not already there)
cd backend

# Install dependencies
npm install

# Copy environment template
cp .env.example .env
```

Edit `.env` file with your credentials:

```env
# Server
PORT=5000
NODE_ENV=development

# Database (update if different)
DB_HOST=localhost
DB_PORT=5432
DB_NAME=basistha
DB_USER=postgres
DB_PASSWORD=your_postgres_password

# JWT (generate random secret)
JWT_SECRET=your_very_long_random_secret_key_here_change_me
JWT_EXPIRY=24h
REFRESH_TOKEN_EXPIRY=30d

# Firebase (from downloaded JSON)
FIREBASE_PROJECT_ID=your-project-id
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nYour\nPrivate\nKey\nHere\n-----END PRIVATE KEY-----\n"
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-xxxxx@your-project.iam.gserviceaccount.com
FIREBASE_STORAGE_BUCKET=your-project.appspot.com

# Email (optional for now - use Gmail)
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your-email@gmail.com
EMAIL_PASSWORD=your-app-password
EMAIL_FROM=noreply@basistha.com

# Frontend
FRONTEND_URL=http://localhost:3000
```

**Important Firebase Key Format:**
- The `FIREBASE_PRIVATE_KEY` must include `\n` for line breaks
- Keep the quotes around the entire key
- Example: `"-----BEGIN PRIVATE KEY-----\nMIIE...rest of key...\n-----END PRIVATE KEY-----\n"`

## Step 4: Start Backend (1 minute)

```bash
# Run in development mode
npm run dev

# You should see:
# ✅ Database connected successfully
# ✅ Firebase Admin initialized successfully
# 🚀 Server running on port 5000
```

## Step 5: Test the API (2 minutes)

Open a new terminal and test endpoints:

```bash
# Health check
curl http://localhost:5000/health

# Should return: {"success":true,"message":"Server is healthy",...}

# Test super admin login
curl -X POST http://localhost:5000/api/super-admin/login \
  -H "Content-Type: application/json" \
  -d '{
    "username": "superadmin",
    "password": "SuperAdmin@123"
  }'

# Should return access token and user data
```

## What's Included Out of the Box

### Database
- ✅ 16 normalized tables with optimized indexes
- ✅ 8 service categories (Home Appliances, Plumbing, Electrical, etc.)
- ✅ 30+ pre-configured services with pricing
- ✅ 5 Indian states with major districts
- ✅ 6 subscription plans (Basic to Premium)
- ✅ Super admin user ready to use

### Backend API
- ✅ Complete authentication system (Firebase + JWT)
- ✅ RBAC middleware (5 functions)
- ✅ Super admin management (create/manage admins)
- ✅ Rate limiting and security headers
- ✅ Audit logging system
- ✅ Error handling and validation

### Default Super Admin
```
URL: /super-admin/login
Username: superadmin
Password: SuperAdmin@123
Email: superadmin@basistha.com
Phone: +919999999999
```

⚠️ **Change this password immediately in production!**

## Common Issues & Solutions

### Issue: Database connection failed
```bash
# Check PostgreSQL is running
sudo systemctl status postgresql

# Verify database exists
psql -l | grep basistha

# Check connection
psql -d basistha -U postgres -h localhost
```

### Issue: Firebase initialization failed
- Verify JSON credentials are correct
- Check private key format (must include \n for line breaks)
- Ensure Firebase project has Auth and Storage enabled
- Verify service account has proper permissions

### Issue: Port 5000 already in use
```bash
# Change PORT in .env to different value (e.g., 5001)
# Or kill process using port 5000
lsof -ti:5000 | xargs kill
```

### Issue: npm install fails
```bash
# Clear cache and reinstall
rm -rf node_modules package-lock.json
npm cache clean --force
npm install
```

## Next Steps

### For Backend Development
1. Create remaining controllers (booking, vendor, customer, etc.)
2. Create routes and wire controllers
3. Implement email and notification services
4. Add export functionality (PDF/Excel/CSV)
5. Test all endpoints

See `README.md` for detailed implementation guide.

### For Frontend Development
```bash
cd ../frontend
npm create vite@latest . -- --template react-ts
npm install
npm install react-router-dom zustand tailwindcss axios
npx tailwindcss init -p
```

Follow `planning.md` for complete UI specifications.

## Testing Endpoints

### Super Admin Endpoints
```bash
# Login
POST /api/super-admin/login
Body: {"username": "superadmin", "password": "SuperAdmin@123"}

# Create Admin
POST /api/super-admin/admins
Headers: Authorization: Bearer <token>
Body: {
  "firebase_uid": "...",
  "email": "admin@example.com",
  "phone": "+1234567890",
  "name": "Admin User",
  "permissions": ["booking_management", "vendor_management"]
}

# Get All Admins
GET /api/super-admin/admins
Headers: Authorization: Bearer <token>
```

### Authentication Endpoints (To be implemented)
```bash
# Customer Signup
POST /api/auth/signup/customer

# Vendor Signup
POST /api/auth/signup/vendor

# Verify Auth (after Firebase login)
POST /api/auth/verify
Headers: Authorization: Bearer <firebase_token>
```

## Project Structure
```
basistha/
├── backend/                  # You are here! ✅
│   ├── src/
│   │   ├── config/          # Database & Firebase config
│   │   ├── controllers/     # Auth & Super Admin ✅
│   │   ├── middleware/      # RBAC & Security ✅
│   │   ├── types/           # TypeScript interfaces
│   │   ├── utils/           # JWT & Audit logging
│   │   └── server.ts        # Express app
│   ├── schema.sql           # Database schema
│   ├── seed.sql             # Seed data
│   └── package.json
├── frontend/                # To be created
└── planning.md              # Complete specifications
```

## Support

- 📖 Full documentation: `README.md`
- 📋 Complete specifications: `planning.md`
- 🔧 Implementation status: See "Development Status" in README.md

## Quick Reference

**Database Connection:**
- Host: localhost:5432
- Database: basistha
- Tables: 16 (users, bookings, services, etc.)

**API Base URL:**
- Development: http://localhost:5000/api
- Health Check: http://localhost:5000/health

**Ports:**
- Backend: 5000
- Frontend (future): 3000
- PostgreSQL: 5432

---

**🎉 Congratulations! Your backend is now running. Time to build the rest!**
