import mongoose from 'mongoose';

const organizationSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Organization name is required'],
      trim: true,
      maxlength: 140,
    },
    organizationCode: {
      type: String,
      required: [true, 'Organization code is required'],
      unique: true,
      uppercase: true,
      trim: true,
      maxlength: 30,
    },
    contactPerson: {
      type: String,
      required: [true, 'Contact person is required'],
      trim: true,
      maxlength: 100,
    },
    email: {
      type: String,
      required: [true, 'Organization email is required'],
      lowercase: true,
      trim: true,
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true,
      maxlength: 30,
    },
    address: {
      type: String,
      required: [true, 'Billing address is required'],
      trim: true,
      maxlength: 400,
    },
    gstin: {
      type: String,
      uppercase: true,
      trim: true,
      default: '',
      maxlength: 20,
    },
    customerAdminId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    status: {
      type: String,
      enum: ['active', 'inactive'],
      default: 'active',
    },
  },
  {
    timestamps: true,
  }
);

organizationSchema.index({ status: 1, createdAt: -1 });
organizationSchema.index({ name: 'text', organizationCode: 'text', email: 'text' });

export const Organization = mongoose.model('Organization', organizationSchema);
