import { z } from 'zod';

export const testNotificationSchema = z.object({
  organizationId: z.string().optional(),
  recipient: z.string().trim().min(7, 'Recipient phone number is required').max(30).optional(),
  message: z.string().trim().min(3, 'Message text is required').max(1000).optional(),
});
