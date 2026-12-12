export const ALL_PERMISSIONS = [
  'canViewOrders',
  'canPlaceOrders',
  'canEditOrders',
  'canApproveOrders',
  'canRejectOrders',
  'canViewInvoices',
  'canCreateInvoices',
  'canApproveInvoices',
  'canViewPayments',
  'canRecordPayments',
  'canViewReports',
  'canExportReports',
  'canViewTeam',
  'canManageTeam',
];

/** Three customer-facing permission groups mapped onto backend flags. */
export const SIMPLE_PERMISSION_FLAGS = {
  placeOrders: ['canViewOrders', 'canPlaceOrders', 'canEditOrders', 'canViewReports', 'canExportReports'],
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

export const expandSimplePermissions = (simple = {}) => {
  const flags = {};
  if (simple.placeOrders) {
    for (const key of SIMPLE_PERMISSION_FLAGS.placeOrders) flags[key] = true;
  }
  if (simple.manageInvoices) {
    for (const key of SIMPLE_PERMISSION_FLAGS.manageInvoices) flags[key] = true;
  }
  if (simple.recordPayments) {
    for (const key of SIMPLE_PERMISSION_FLAGS.recordPayments) flags[key] = true;
  }
  return flags;
};

export const buildDefaultPermissions = (overrides = {}) => {
  const perms = {};
  for (const key of ALL_PERMISSIONS) {
    perms[key] = Boolean(overrides[key]);
  }
  return perms;
};

export const buildFullOrgPermissions = () => {
  const perms = {};
  for (const key of ALL_PERMISSIONS) {
    perms[key] = true;
  }
  return perms;
};

export const hasAnyPermission = (user, requiredPermissions = []) => {
  if (!user) return false;
  if (user.role === 'platform_admin' || user.role === 'customer_admin') {
    return true;
  }
  if (!requiredPermissions.length) return true;
  return requiredPermissions.some((perm) => Boolean(user.permissions?.[perm]));
};
