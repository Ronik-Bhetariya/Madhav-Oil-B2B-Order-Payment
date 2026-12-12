import { z } from 'zod';

const orderItemSchema = z.object({
  itemName: z.string().trim().min(1, 'Item name is required').max(140),
  description: z.string().trim().max(300).optional().default(''),
  quantity: z.coerce.number().positive('Quantity must be greater than 0'),
  unit: z.string().trim().min(1).max(40).optional().default('Liters'),
  unitPrice: z.coerce.number().min(0, 'Unit price cannot be negative'),
  taxRate: z.coerce.number().min(0).max(100).optional().default(0),
});

export const createOrderSchema = z.object({
  items: z.array(orderItemSchema).min(1, 'At least one item is required'),
  notes: z.string().trim().max(500).optional().default(''),
  orderDate: z.string().optional(),
  organizationId: z.string().optional(),
});

export const updateOrderSchema = z.object({
  items: z.array(orderItemSchema).min(1, 'At least one item is required').optional(),
  notes: z.string().trim().max(500).optional(),
});

export const rejectOrderSchema = z.object({
  reason: z.string().trim().max(300).optional().default(''),
});
