import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    eventType: {
      type: String,
      enum: [
        'ORDER_CREATED',
        'ORDER_APPROVED',
        'ORDER_REJECTED',
        'INVOICE_GENERATED',
        'INVOICE_APPROVED',
        'PAYMENT_RECORDED',
        'TEST_NOTIFICATION',
      ],
      required: true,
    },
    recipient: {
      type: String,
      required: true,
      trim: true,
    },
    message: {
      type: String,
      required: true,
    },
    provider: {
      type: String,
      enum: ['whatsapp_cloud_api', 'simulator'],
      required: true,
    },
    providerMessageId: {
      type: String,
      default: null,
    },
    status: {
      type: String,
      enum: ['sent', 'delivered', 'read', 'simulated', 'failed'],
      required: true,
    },
    errorDetails: {
      type: String,
      default: null,
    },
    relatedEntityType: {
      type: String,
      default: null,
    },
    relatedEntityId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

notificationSchema.index({ organizationId: 1, createdAt: -1 });
notificationSchema.index({ providerMessageId: 1 });

export const Notification = mongoose.model('Notification', notificationSchema);
