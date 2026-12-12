import mongoose from 'mongoose';

const paymentSchema = new mongoose.Schema(
  {
    paymentId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    invoiceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Invoice',
      required: true,
      index: true,
    },
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
    },
    paymentMode: {
      type: String,
      enum: ['UPI', 'NEFT', 'Cheque', 'Cash'],
      required: true,
    },
    referenceNumber: {
      type: String,
      required: [true, 'UTR / Reference number is required'],
      trim: true,
      uppercase: true,
      maxlength: 100,
    },
    amount: {
      type: Number,
      required: [true, 'Payment amount is required'],
      min: [0.01, 'Payment amount must be greater than zero'],
    },
    paymentDate: {
      type: Date,
      required: true,
      default: Date.now,
    },
    notes: {
      type: String,
      trim: true,
      default: '',
      maxlength: 400,
    },
    recordedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

paymentSchema.index({ organizationId: 1, referenceNumber: 1 }, { unique: true });
paymentSchema.index({ organizationId: 1, paymentDate: -1 });
paymentSchema.index({ organizationId: 1, paymentMode: 1 });

export const Payment = mongoose.model('Payment', paymentSchema);
