import { z } from 'zod';

const permissionsShape = z
  .object({
    canViewOrders: z.boolean().optional(),
    canPlaceOrders: z.boolean().optional(),
    canEditOrders: z.boolean().optional(),
    canApproveOrders: z.boolean().optional(),
    canRejectOrders: z.boolean().optional(),
    canViewInvoices: z.boolean().optional(),
    canCreateInvoices: z.boolean().optional(),
    canApproveInvoices: z.boolean().optional(),
    canViewPayments: z.boolean().optional(),
    canRecordPayments: z.boolean().optional(),
    canViewReports: z.boolean().optional(),
    canExportReports: z.boolean().optional(),
    canViewTeam: z.boolean().optional(),
    canManageTeam: z.boolean().optional(),
  })
  .strict();

const simplePermissionsShape = z
  .object({
    placeOrders: z.boolean().optional(),
    manageInvoices: z.boolean().optional(),
    recordPayments: z.boolean().optional(),
  })
  .strict();

export const createUserSchema = z.object({
  name: z.string().trim().min(2, 'Full name is required').max(100),
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  phone: z.string().trim().max(30).optional().default(''),
  role: z.enum(['customer_admin', 'team_member']).optional().default('team_member'),
  organizationId: z.string().optional(),
  permissions: permissionsShape.optional().default({}),
  simplePermissions: simplePermissionsShape.optional(),
  isActive: z.boolean().optional().default(true),
});

export const updateUserSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  email: z.string().trim().email().toLowerCase().optional(),
  phone: z.string().trim().max(30).optional(),
  password: z.string().min(8).max(128).optional(),
});

export const updatePermissionsSchema = z
  .object({
    permissions: permissionsShape.optional(),
    simplePermissions: simplePermissionsShape.optional(),
  })
  .refine((data) => data.permissions || data.simplePermissions, {
    message: 'permissions or simplePermissions is required',
  });

export const userStatusSchema = z.object({
  isActive: z.boolean(),
});
