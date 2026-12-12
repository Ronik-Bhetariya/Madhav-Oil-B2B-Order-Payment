import { z } from 'zod';

export const recordPaymentSchema = z.object({
  invoiceId: z.string().min(1, 'Invoice ID is required'),
  paymentMode: z.enum(['UPI', 'NEFT', 'Cheque', 'Cash']),
  referenceNumber: z
    .string()
    .trim()
    .min(2, 'UTR / Reference number is required')
    .max(100)
    .transform((v) => v.toUpperCase()),
  amount: z.coerce.number().positive('Payment amount must be greater than 0'),
  paymentDate: z.string().optional(),
  notes: z.string().trim().max(400).optional().default(''),
});
