import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const permissionsSchema = new mongoose.Schema(
  {
    canViewOrders: { type: Boolean, default: false },
    canPlaceOrders: { type: Boolean, default: false },
    canEditOrders: { type: Boolean, default: false },
    canApproveOrders: { type: Boolean, default: false },
    canRejectOrders: { type: Boolean, default: false },
    canViewInvoices: { type: Boolean, default: false },
    canCreateInvoices: { type: Boolean, default: false },
    canApproveInvoices: { type: Boolean, default: false },
    canViewPayments: { type: Boolean, default: false },
    canRecordPayments: { type: Boolean, default: false },
    canViewReports: { type: Boolean, default: false },
    canExportReports: { type: Boolean, default: false },
    canViewTeam: { type: Boolean, default: false },
    canManageTeam: { type: Boolean, default: false },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      maxlength: 100,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: 6,
      select: false,
    },
    phone: {
      type: String,
      trim: true,
      default: '',
      maxlength: 30,
    },
    role: {
      type: String,
      enum: ['platform_admin', 'customer_admin', 'team_member'],
      required: true,
    },
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      default: null,
      validate: {
        validator: function (val) {
          if (this.role === 'platform_admin') return true;
          return Boolean(val);
        },
        message: 'Organization ID is required for customer admins and team members',
      },
    },
    permissions: {
      type: permissionsSchema,
      default: () => ({}),
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
    passwordResetTokenHash: {
      type: String,
      select: false,
      default: null,
    },
    passwordResetExpiresAt: {
      type: Date,
      select: false,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

userSchema.index({ organizationId: 1, role: 1 });
userSchema.index({ organizationId: 1, isActive: 1 });

userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(12);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

userSchema.methods.toSafeObject = function () {
  const obj = this.toObject();
  delete obj.password;
  delete obj.passwordResetTokenHash;
  delete obj.passwordResetExpiresAt;
  return obj;
};

export const User = mongoose.model('User', userSchema);
