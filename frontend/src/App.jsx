import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { AuthProvider } from './context/AuthContext';
import { useAuth } from './hooks/useAuth';
import { ProtectedRoute } from './components/ProtectedRoute';
import { PortalLayout } from './layouts/PortalLayout';
import { getDefaultHomeRoute } from './utils/permissions';

import { LoginPage } from './pages/auth/LoginPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { ChangePasswordPage } from './pages/auth/ChangePasswordPage';

import { DashboardPage } from './pages/DashboardPage';
import { OrganizationsListPage } from './pages/platform/OrganizationsListPage';
import { CreateOrganizationPage } from './pages/platform/CreateOrganizationPage';
import { OrganizationDetailsPage } from './pages/platform/OrganizationDetailsPage';
import { TeamPage } from './pages/organization/TeamPage';

import { OrdersListPage } from './pages/orders/OrdersListPage';
import { CreateOrderPage } from './pages/orders/CreateOrderPage';
import { OrderDetailsPage } from './pages/orders/OrderDetailsPage';

import { InvoicesListPage } from './pages/invoices/InvoicesListPage';
import { InvoiceDetailsPage } from './pages/invoices/InvoiceDetailsPage';

import { PaymentsListPage } from './pages/payments/PaymentsListPage';
import { RecordPaymentPage } from './pages/payments/RecordPaymentPage';

import { ReconciliationLedgerPage } from './pages/reconciliation/ReconciliationLedgerPage';
import { ActivityPage } from './pages/common/ActivityPage';
import { ProfilePage } from './pages/common/ProfilePage';

const HomeRedirect = () => {
  const { user, loading } = useAuth();
  if (loading) return null;
  return <Navigate to={getDefaultHomeRoute(user)} replace />;
};

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Toaster position="top-right" richColors closeButton />
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/" element={<HomeRedirect />} />

          <Route element={<ProtectedRoute />}>
            <Route element={<PortalLayout />}>
              <Route path="/dashboard" element={<DashboardPage />} />

              <Route element={<ProtectedRoute allowedRoles={['platform_admin']} />}>
                <Route path="/organizations" element={<OrganizationsListPage />} />
                <Route path="/organizations/new" element={<CreateOrganizationPage />} />
                <Route path="/organizations/:id" element={<OrganizationDetailsPage />} />
                <Route path="/platform/organizations" element={<Navigate to="/organizations" replace />} />
                <Route path="/platform/organizations/new" element={<Navigate to="/organizations/new" replace />} />
                <Route path="/platform/organizations/:id" element={<OrganizationDetailsPage />} />
                <Route path="/platform/dashboard" element={<Navigate to="/dashboard" replace />} />
                <Route path="/platform/users" element={<Navigate to="/organizations" replace />} />
              </Route>

              <Route element={<ProtectedRoute allowedRoles={['customer_admin']} />}>
                <Route path="/team" element={<TeamPage />} />
                <Route path="/org/dashboard" element={<Navigate to="/dashboard" replace />} />
                <Route path="/team/permissions" element={<Navigate to="/team" replace />} />
                <Route path="/team/new" element={<Navigate to="/team" replace />} />
              </Route>

              <Route path="/team/dashboard" element={<Navigate to="/dashboard" replace />} />

              <Route
                path="/orders"
                element={
                  <ProtectedRoute requiredPermissions={['canViewOrders', 'canPlaceOrders']}>
                    <OrdersListPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/orders/new"
                element={
                  <ProtectedRoute requiredPermissions="canPlaceOrders">
                    <CreateOrderPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/orders/:id/edit"
                element={
                  <ProtectedRoute requiredPermissions="canEditOrders">
                    <CreateOrderPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/orders/:id"
                element={
                  <ProtectedRoute requiredPermissions={['canViewOrders', 'canPlaceOrders']}>
                    <OrderDetailsPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/invoices"
                element={
                  <ProtectedRoute requiredPermissions="canViewInvoices">
                    <InvoicesListPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/invoices/:id"
                element={
                  <ProtectedRoute requiredPermissions="canViewInvoices">
                    <InvoiceDetailsPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/payments"
                element={
                  <ProtectedRoute requiredPermissions={['canViewPayments', 'canRecordPayments']}>
                    <PaymentsListPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/payments/new"
                element={
                  <ProtectedRoute requiredPermissions="canRecordPayments">
                    <RecordPaymentPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/reconciliation"
                element={
                  <ProtectedRoute
                    requiredPermissions={['canViewPayments', 'canViewReports', 'canViewInvoices']}
                  >
                    <ReconciliationLedgerPage />
                  </ProtectedRoute>
                }
              />

              <Route path="/activity" element={<ActivityPage />} />
              <Route path="/notifications" element={<Navigate to="/activity" replace />} />
              <Route path="/audit-logs" element={<Navigate to="/activity?tab=audit" replace />} />
              <Route path="/reports" element={<Navigate to="/reconciliation" replace />} />
              <Route path="/settings" element={<Navigate to="/profile" replace />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/change-password" element={<ChangePasswordPage />} />
            </Route>
          </Route>

          <Route path="*" element={<HomeRedirect />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
