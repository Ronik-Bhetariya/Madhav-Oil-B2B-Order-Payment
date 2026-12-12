import { z } from 'zod';

export const createInvoiceFromOrderSchema = z.object({
  dueDate: z.string().optional(),
  notes: z.string().trim().max(500).optional().default(''),
  status: z.enum(['Draft', 'Pending Approval']).optional().default('Pending Approval'),
});
