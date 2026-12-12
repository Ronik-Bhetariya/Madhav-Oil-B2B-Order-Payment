export const SIMPLE_PERMISSIONS = [
  {
    key: 'placeOrders',
    label: 'Place orders',
    desc: 'Create and edit pending orders',
  },
  {
    key: 'manageInvoices',
    label: 'Create & approve invoices',
    desc: 'Turn approved orders into invoices and approve them for payment',
  },
  {
    key: 'recordPayments',
    label: 'Record payments',
    desc: 'Log UPI, NEFT, Cheque or Cash and see the ledger',
  },
];

export const SIMPLE_TO_FLAGS = {
  placeOrders: [
    'canViewOrders',
    'canPlaceOrders',
    'canEditOrders',
    'canViewReports',
    'canExportReports',
  ],
  manageInvoices: [
    'canViewOrders',
    'canViewInvoices',
    'canCreateInvoices',
    'canApproveInvoices',
    'canViewReports',
    'canExportReports',
  ],
  recordPayments: [
    'canViewInvoices',
    'canViewPayments',
    'canRecordPayments',
    'canViewReports',
    'canExportReports',
  ],
};

export const hasPermission = (user, permissionKey) => {
  if (!user) return false;
  if (user.role === 'platform_admin' || user.role === 'customer_admin') return true;
  if (!permissionKey) return true;
  if (Array.isArray(permissionKey)) {
    return permissionKey.some((k) => Boolean(user.permissions?.[k]));
  }
  return Boolean(user.permissions?.[permissionKey]);
};

export const simpleFromFlags = (permissions = {}) => ({
  placeOrders: Boolean(permissions.canPlaceOrders),
  manageInvoices: Boolean(permissions.canCreateInvoices || permissions.canApproveInvoices),
  recordPayments: Boolean(permissions.canRecordPayments),
});

export const getDefaultHomeRoute = (user) => {
  if (!user) return '/login';
  return '/dashboard';
};

export const roleLabel = (role) => {
  if (role === 'platform_admin') return 'Platform Admin';
  if (role === 'customer_admin') return 'Customer Admin';
  return 'Team Member';
};
