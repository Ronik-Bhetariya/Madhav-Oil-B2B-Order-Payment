# Madhav Oil Business Portal

**Multi-Tenant B2B Order Management, Invoicing & Payment Reconciliation System** built with the **MERN Stack (JavaScript ES6+)**.

Madhav Oil Business Portal enables B2B fuel and enterprise supply businesses to onboard customer organizations, delegate granular RBAC permissions to team members, manage order approval workflows, generate itemized tax invoices with PDF export, record manual multi-tranche payments (`UPI`, `NEFT`, `Cheque`, `Cash`), reconcile balances in real time, trigger Meta WhatsApp Cloud API (or local simulator) notifications, and maintain an immutable append-only audit trail.

---

## Architecture & Tenant Isolation

- **Level 1 — Platform Admin (`platform_admin`)**: Full platform visibility, creates/manages organizations, assigns Customer Admins, views cross-tenant orders, invoices, payments, global reconciliation, and financial analytics.
- **Level 2 — Customer Admin (`customer_admin`)**: Scoped strictly to their assigned `organizationId`. Creates and manages team members, assigns 14 granular permissions, approves orders/invoices, views org financial dashboards and reports.
- **Level 3 — Team Members (`team_member`)**: Permission-based workspace (`canViewOrders`, `canPlaceOrders`, `canEditOrders`, `canApproveOrders`, `canRejectOrders`, `canViewInvoices`, `canCreateInvoices`, `canApproveInvoices`, `canViewPayments`, `canRecordPayments`, `canViewReports`, `canExportReports`, `canViewTeam`, `canManageTeam`).
- **Backend Tenant Isolation**: Every organization-owned record includes `organizationId`. Middleware (`authenticateUser`, `authorizeRole`, `checkPermission`, `validateOrganizationAccess`) derives `organizationId` exclusively from the authenticated JWT session for non-platform admins and blocks any cross-tenant query, body injection, or direct record access with `403 Forbidden`.

---

## Folder Structure

```text
madhav-oil-business-portal/
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/       # DataTable, FilterBar, Modal, ConfirmDialog, StatCard, StatusBadge, ProtectedRoute
│   │   ├── context/          # AuthContext
│   │   ├── hooks/            # useAuth
│   │   ├── layouts/          # PortalLayout (role & permission-based sidebar + topbar)
│   │   ├── pages/
│   │   │   ├── auth/         # Login, ForgotPassword, ChangePassword
│   │   │   ├── platform/     # PlatformDashboard, OrganizationsList, CreateOrganization, OrganizationDetails, AllUsers
│   │   │   ├── organization/ # OrganizationDashboard, TeamDashboard, TeamManagement, AddTeamMember, PermissionManagement
│   │   │   ├── orders/       # OrdersList, CreateOrder/EditOrder, OrderDetails
│   │   │   ├── invoices/     # InvoicesList, InvoiceDetails (Print + jsPDF download)
│   │   │   ├── payments/     # PaymentsList, RecordPayment
│   │   │   ├── reconciliation/ # ReconciliationLedger
│   │   │   ├── reports/      # ReportsPage (Collections, Outstanding, CSV exports)
│   │   │   └── common/       # NotificationLogs, AuditLogs, Profile, Settings
│   │   ├── services/         # Axios instance with JWT refresh token queue
│   │   ├── utils/            # currency, date, csv, pdf (jsPDF), permissions
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── package.json
│   ├── vite.config.js
│   ├── vercel.json
│   └── .env.example
├── backend/
│   ├── config/               # db.js, env.js
│   ├── controllers/          # auth, organization, user, order, invoice, payment, reconciliation, notification, audit, report
│   ├── middleware/           # auth.middleware.js, error.middleware.js, validate.middleware.js
│   ├── models/               # User, Organization, Order, Invoice, Payment, Notification, AuditLog, RefreshToken, Counter
│   ├── routes/               # Express modular routers
│   ├── services/             # auth.service.js, audit.service.js, notification.service.js
│   ├── validators/           # Zod schemas
│   ├── utils/                # money.js (integer paise math), sanitize.js, sequence.js, transaction.js, permissions.js, apiResponse.js
│   ├── seed/                 # seedData.js
│   ├── tests/                # portal.test.js (Node test runner + supertest)
│   ├── app.js
│   ├── server.js
│   ├── package.json
│   └── .env.example
├── .gitignore
└── README.md
```

---

## Local Setup & Installation

### Prerequisites
- Node.js `>= 20.0.0`
- MongoDB (Local `mongod` on `127.0.0.1:27017` or MongoDB Atlas cluster)

### 1. Backend Setup
```bash
cd madhav-oil-business-portal/backend
npm install
cp .env.example .env
# Edit .env with your MONGO_URI and JWT secrets
npm run seed
npm run dev
```

### 2. Frontend Setup
```bash
cd madhav-oil-business-portal/frontend
npm install
cp .env.example .env
npm run dev
```
Open `http://localhost:5173`.

---

## Environment Variables

### Backend (`backend/.env`)
| Variable | Description |
| --- | --- |
| `NODE_ENV` | `development` or `production` |
| `PORT` | Server port (default `5000`) |
| `MONGO_URI` | MongoDB / MongoDB Atlas SRV connection string |
| `MONGO_URI_TEST` | Dedicated test database URI |
| `JWT_ACCESS_SECRET` | Strong random secret for 15m access tokens |
| `JWT_REFRESH_SECRET` | Strong random secret for 7d refresh tokens |
| `CORS_ORIGIN` | Comma-separated allowed frontend URLs |
| `FRONTEND_URL` | Public frontend base URL used to build password reset links |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | SMTP delivery for password reset emails; required in production |
| `WHATSAPP_ACCESS_TOKEN` | Meta WhatsApp Cloud API bearer token (optional — blank enables Simulator Mode) |
| `WHATSAPP_PHONE_NUMBER_ID` | Meta WhatsApp Phone Number ID (optional) |
| `WHATSAPP_TEST_RECIPIENT` | Fallback recipient number |
| `WHATSAPP_API_VERSION` | e.g. `v21.0` |
| `WHATSAPP_WEBHOOK_VERIFY_TOKEN` | Verification token for Meta webhook |

### Frontend (`frontend/.env`)
| Variable | Description |
| --- | --- |
| `VITE_API_BASE_URL` | Backend base URL (e.g. `http://localhost:5000/api`) |

---

## Demo Credentials (Development Only)

| Role | Organization | Email | Password |
| --- | --- | --- | --- |
| Platform Admin | Global | `admin@madhavoil.demo` | `Admin@123` |
| Customer Admin | ABC Fuel Distributors | `customer@abc.demo` | `Customer@123` |
| Order Manager | ABC Fuel Distributors | `orders@abc.demo` | `Team@123` |
| Payment & Invoice Mgr | ABC Fuel Distributors | `payments@abc.demo` | `Team@123` |
| Auditor (Read-Only) | ABC Fuel Distributors | `viewer@abc.demo` | `Team@123` |
| Customer Admin | XYZ Transport Solutions | `customer@xyz.demo` | `Customer@123` |

---

## API Endpoints Summary

- **Health**: `GET /api/health`
- **Auth**: `POST /api/auth/login`, `POST /api/auth/logout`, `POST /api/auth/refresh`, `GET /api/auth/me`, `POST /api/auth/change-password`, `POST /api/auth/forgot-password`, `POST /api/auth/reset-password`
- **Organizations**: `GET /api/organizations`, `POST /api/organizations`, `GET /api/organizations/:id`, `PUT /api/organizations/:id`, `PATCH /api/organizations/:id/status`
- **Users**: `GET /api/users`, `POST /api/users`, `PUT /api/users/:id`, `PATCH /api/users/:id/permissions`, `PATCH /api/users/:id/status`, `GET /api/users/:id/activity`
- **Orders**: `GET /api/orders`, `POST /api/orders`, `GET /api/orders/:id`, `PATCH /api/orders/:id`, `POST /api/orders/:id/approve`, `POST /api/orders/:id/reject`
- **Invoices**: `GET /api/invoices`, `POST /api/invoices/from-order/:orderId`, `GET /api/invoices/:id`, `POST /api/invoices/:id/approve`
- **Payments**: `GET /api/payments`, `POST /api/payments`, `GET /api/payments/:id`
- **Reconciliation**: `GET /api/reconciliation`, `GET /api/reconciliation/:invoiceId`
- **Notifications**: `GET /api/notifications`, `POST /api/notifications/test`, `GET/POST /api/notifications/webhook`
- **Audit Logs**: `GET /api/audit-logs`
- **Reports & CSV**: `GET /api/reports/dashboard`, `GET /api/reports/collections`, `GET /api/reports/outstanding`, `GET /api/reports/export/:type`

---

## Running Automated Backend Tests

```bash
cd madhav-oil-business-portal/backend
npm test
```

Tests verify JWT login & refresh token rotation, organization provisioning, granular RBAC enforcement, privilege escalation prevention, full Order → Invoice → Partial UPI + NEFT Payment → Reconciliation flow (`₹50,000 -> ₹30,000 -> ₹0 Paid`), cross-organization tenant isolation (`403 Forbidden`), notification logging, and append-only audit logs.

---

## Deployment Guide

### MongoDB Atlas
1. Create a free M0/shared cluster on MongoDB Atlas.
2. Add a database user and configure network IP access.
3. Copy the SRV connection string (`mongodb+srv://...`) into `MONGO_URI`.

### Backend on Render
- **Root Directory**: `backend`
- **Build Command**: `npm install`
- **Start Command**: `npm start`
- **Health Check Path**: `/api/health`
- Set `NODE_ENV=production`, `MONGO_URI`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, and `CORS_ORIGIN=https://<your-vercel-domain>`.

### Frontend on Vercel
- **Root Directory**: `frontend`
- **Framework Preset**: `Vite`
- **Build Command**: `npm run build`
- **Output Directory**: `dist`
- Set `VITE_API_BASE_URL=https://<your-render-service>.onrender.com/api`.
- `frontend/vercel.json` is preconfigured for SPA client-side routing rewrites.
