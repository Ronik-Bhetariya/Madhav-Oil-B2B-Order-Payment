import { z } from 'zod';

export const createOrganizationSchema = z.object({
  name: z.string().trim().min(2, 'Organization name is required').max(140),
  organizationCode: z
    .string()
    .trim()
    .min(2, 'Organization code is required')
    .max(30)
    .regex(/^[A-Za-z0-9_-]+$/, 'Organization code must contain only letters, numbers, - or _')
    .transform((v) => v.toUpperCase()),
  contactPerson: z.string().trim().min(2, 'Contact person is required').max(100),
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  phone: z.string().trim().min(7, 'Valid phone number is required').max(30),
  address: z.string().trim().min(5, 'Billing address is required').max(400),
  gstin: z
    .string()
    .trim()
    .max(20)
    .optional()
    .default('')
    .transform((v) => v.toUpperCase()),
  status: z.enum(['active', 'inactive']).optional().default('active'),
  customerAdmin: z
    .object({
      name: z.string().trim().min(2, 'Admin name is required'),
      email: z.string().trim().email('Valid admin email is required').toLowerCase(),
      password: z.string().min(8, 'Admin password must be at least 8 characters'),
      phone: z.string().trim().optional().default(''),
    })
    .optional(),
});

export const updateOrganizationSchema = z.object({
  name: z.string().trim().min(2).max(140).optional(),
  contactPerson: z.string().trim().min(2).max(100).optional(),
  email: z.string().trim().email().toLowerCase().optional(),
  phone: z.string().trim().min(7).max(30).optional(),
  address: z.string().trim().min(5).max(400).optional(),
  gstin: z
    .string()
    .trim()
    .max(20)
    .optional()
    .transform((v) => (v !== undefined ? v.toUpperCase() : v)),
  customerAdminId: z.string().optional().nullable(),
});

export const organizationStatusSchema = z.object({
  status: z.enum(['active', 'inactive']),
});
