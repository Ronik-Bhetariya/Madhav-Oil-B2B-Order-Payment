import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Building2,
  Users,
  ShoppingBag,
  FileText,
  CreditCard,
  Scale,
  Activity,
  UserCircle,
  LogOut,
  Menu,
  X,
  Droplets,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { hasPermission, roleLabel } from '../utils/permissions';

export const PortalLayout = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const nav = [{ to: '/dashboard', label: 'Home', icon: LayoutDashboard }];

  if (user?.role === 'platform_admin') {
    nav.push({ to: '/organizations', label: 'Customers', icon: Building2 });
  }
  if (user?.role === 'customer_admin') {
    nav.push({ to: '/team', label: 'Team', icon: Users });
  }
  if (hasPermission(user, ['canViewOrders', 'canPlaceOrders'])) {
    nav.push({ to: '/orders', label: 'Orders', icon: ShoppingBag });
  }
  if (hasPermission(user, 'canViewInvoices')) {
    nav.push({ to: '/invoices', label: 'Invoices', icon: FileText });
  }
  if (hasPermission(user, ['canViewPayments', 'canRecordPayments'])) {
    nav.push({ to: '/payments', label: 'Payments', icon: CreditCard });
  }
  if (hasPermission(user, ['canViewPayments', 'canViewReports', 'canViewInvoices'])) {
    nav.push({ to: '/reconciliation', label: 'Ledger', icon: Scale });
  }
  if (
    hasPermission(user, [
      'canViewOrders',
      'canViewInvoices',
      'canViewPayments',
      'canViewReports',
      'canManageTeam',
      'canViewTeam',
    ])
  ) {
    nav.push({ to: '/activity', label: 'Activity', icon: Activity });
  }

  const Sidebar = () => (
    <div className="flex flex-col h-full bg-navy-900 text-white">
      <div className="px-5 py-5 border-b border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-brand-orange flex items-center justify-center shadow-sm">
            <Droplets className="w-5 h-5 text-white" />
          </div>
          <div>
            <p className="text-sm font-bold leading-none tracking-wide">Madhav Oil</p>
            <p className="text-[11px] text-blue-200 mt-1">B2B Portal</p>
          </div>
        </div>
        <button type="button" onClick={() => setSidebarOpen(false)} className="lg:hidden p-1 text-blue-200">
          <X className="w-5 h-5" />
        </button>
      </div>

      {user?.organization && (
        <div className="mx-4 mt-4 px-3 py-2.5 rounded-lg bg-white/10">
          <p className="text-[10px] uppercase tracking-wider text-blue-200 font-semibold">Your company</p>
          <p className="text-sm font-semibold truncate mt-0.5">{user.organization.name}</p>
        </div>
      )}

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {nav.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/dashboard'}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium ${
                  isActive ? 'bg-brand-orange text-white' : 'text-blue-100 hover:bg-white/10'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              {item.label}
            </NavLink>
          );
        })}
      </nav>

      <div className="p-3 border-t border-white/10 space-y-1">
        <NavLink
          to="/profile"
          onClick={() => setSidebarOpen(false)}
          className={({ isActive }) =>
            `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium ${
              isActive ? 'bg-white/15 text-white' : 'text-blue-100 hover:bg-white/10'
            }`
          }
        >
          <UserCircle className="w-4 h-4" />
          Profile
        </NavLink>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-orange-200 hover:bg-white/10"
        >
          <LogOut className="w-4 h-4" />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#f4f7fb]">
      <aside className="hidden lg:block w-60 shrink-0 fixed inset-y-0 left-0 z-30 no-print">
        <Sidebar />
      </aside>

      {sidebarOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex no-print">
          <div className="fixed inset-0 bg-navy-950/50" onClick={() => setSidebarOpen(false)} />
          <div className="relative w-60 h-full z-50">
            <Sidebar />
          </div>
        </div>
      )}

      <div className="flex-1 lg:pl-60 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 bg-white border-b border-slate-200 px-4 sm:px-6 h-14 flex items-center justify-between no-print">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg text-navy-700 hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <p className="text-sm font-semibold text-navy-900">
              {user?.organization?.name || 'Madhav Oil Network'}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden sm:inline-flex px-2.5 py-1 rounded-full text-xs font-semibold bg-orange-50 text-brand-orange border border-orange-200">
              {roleLabel(user?.role)}
            </span>
            <button
              type="button"
              onClick={() => navigate('/profile')}
              className="flex items-center gap-2"
            >
              <div className="w-8 h-8 rounded-full bg-navy-600 text-white flex items-center justify-center text-xs font-bold">
                {user?.name?.charAt(0)?.toUpperCase() || 'U'}
              </div>
              <span className="hidden md:block text-sm font-medium text-slate-800">{user?.name}</span>
            </button>
          </div>
        </header>
        <main className="flex-1 p-4 sm:p-6 max-w-6xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
