import crypto from 'crypto';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { Organization } from '../models/Organization.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { ApiError, sendSuccess } from '../utils/apiResponse.js';
import {
  generateAccessToken,
  issueRefreshToken,
  rotateRefreshToken,
  revokeRefreshToken,
} from '../services/auth.service.js';
import { recordAudit, getClientIp } from '../services/audit.service.js';
import { sendPasswordResetEmail } from '../services/email.service.js';

const setRefreshCookie = (res, token) => {
  res.cookie('refreshToken', token, {
    httpOnly: true,
    secure: env.nodeEnv === 'production',
    sameSite: env.nodeEnv === 'production' ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/api/auth',
  });
};

export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email }).select('+password');

    if (!user || !(await user.comparePassword(password))) {
      await recordAudit({
        userId: user?._id || null,
        organizationId: user?.organizationId || null,
        action: 'USER_LOGIN_FAILED',
        entityType: 'Auth',
        entityId: email,
        newValues: { email },
        ipAddress: getClientIp(req),
      });
      throw new ApiError(401, 'Invalid email or password');
    }

    if (!user.isActive) {
      throw new ApiError(403, 'Your account has been deactivated. Contact your administrator.');
    }

    let organization = null;
    if (user.role !== 'platform_admin') {
      organization = await Organization.findById(user.organizationId).lean();
      if (!organization || organization.status !== 'active') {
        throw new ApiError(403, 'Your organization is inactive. Please contact platform support.');
      }
    }

    user.lastLoginAt = new Date();
    await user.save();

    const accessToken = generateAccessToken(user);
    const { rawToken: refreshToken } = await issueRefreshToken(user, {
      userAgent: req.headers['user-agent'] || '',
      ipAddress: getClientIp(req) || '',
    });

    setRefreshCookie(res, refreshToken);

    await recordAudit({
      userId: user._id,
      organizationId: user.organizationId || null,
      action: 'USER_LOGIN',
      entityType: 'User',
      entityId: user._id,
      newValues: { email: user.email, role: user.role },
      ipAddress: getClientIp(req),
    });

    const safeUser = user.toSafeObject();
    return sendSuccess(res, 200, 'Login successful', {
      accessToken,
      refreshToken,
      user: {
        ...safeUser,
        organization,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const refresh = async (req, res, next) => {
  try {
    const incomingToken = req.cookies?.refreshToken || req.body?.refreshToken;
    if (!incomingToken) {
      throw new ApiError(401, 'Refresh token is required');
    }

    const rotated = await rotateRefreshToken(incomingToken, {
      userAgent: req.headers['user-agent'] || '',
      ipAddress: getClientIp(req) || '',
    });

    if (!rotated) {
      throw new ApiError(401, 'Invalid or expired refresh token');
    }

    const user = await User.findById(rotated.userId);
    if (!user || !user.isActive) {
      throw new ApiError(403, 'Account is inactive or unavailable');
    }

    let organization = null;
    if (user.role !== 'platform_admin') {
      organization = await Organization.findById(user.organizationId).lean();
      if (!organization || organization.status !== 'active') {
        throw new ApiError(403, 'Organization is inactive');
      }
    }

    const accessToken = generateAccessToken(user);
    setRefreshCookie(res, rotated.rawToken);

    return sendSuccess(res, 200, 'Session refreshed', {
      accessToken,
      refreshToken: rotated.rawToken,
      user: {
        ...user.toSafeObject(),
        organization,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const logout = async (req, res, next) => {
  try {
    const incomingToken = req.cookies?.refreshToken || req.body?.refreshToken;
    await revokeRefreshToken(incomingToken);

    res.clearCookie('refreshToken', {
      httpOnly: true,
      secure: env.nodeEnv === 'production',
      sameSite: env.nodeEnv === 'production' ? 'none' : 'lax',
      path: '/api/auth',
    });

    if (req.user) {
      await recordAudit({
        userId: req.user._id,
        organizationId: req.user.organizationId || null,
        action: 'USER_LOGOUT',
        entityType: 'User',
        entityId: req.user._id,
        ipAddress: getClientIp(req),
      });
    }

    return sendSuccess(res, 200, 'Logged out successfully');
  } catch (error) {
    next(error);
  }
};

export const getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).lean();
    if (!user) {
      throw new ApiError(404, 'User not found');
    }

    let organization = null;
    if (user.organizationId) {
      organization = await Organization.findById(user.organizationId).lean();
    }

    return sendSuccess(res, 200, 'Authenticated profile fetched', {
      user: {
        ...user,
        organization,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user._id).select('+password');
    if (!user) {
      throw new ApiError(404, 'User not found');
    }

    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      throw new ApiError(400, 'Current password is incorrect');
    }

    user.password = newPassword;
    await user.save();

    await RefreshToken.updateMany(
      { userId: user._id, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );

    await recordAudit({
      userId: user._id,
      organizationId: user.organizationId || null,
      action: 'PASSWORD_CHANGED',
      entityType: 'User',
      entityId: user._id,
      ipAddress: getClientIp(req),
    });

    return sendSuccess(res, 200, 'Password changed successfully. Please sign in again if prompted.');
  } catch (error) {
    next(error);
  }
};

export const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    const user = await User.findOne({ email });

    let demoResetToken = null;
    if (user && user.isActive) {
      const rawToken = crypto.randomBytes(32).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

      user.passwordResetTokenHash = tokenHash;
      user.passwordResetExpiresAt = new Date(Date.now() + 30 * 60 * 1000);
      await user.save();

      await sendPasswordResetEmail({
        to: user.email,
        name: user.name,
        rawToken,
        expiresMinutes: 30,
      });

      if (env.nodeEnv !== 'production') {
        demoResetToken = rawToken;
      }

      await recordAudit({
        userId: user._id,
        organizationId: user.organizationId || null,
        action: 'PASSWORD_RESET_REQUESTED',
        entityType: 'User',
        entityId: user._id,
        ipAddress: getClientIp(req),
      });
    }

    return sendSuccess(
      res,
      200,
      'If an active account exists with that email, password reset instructions have been sent.',
      demoResetToken ? { simulatedResetToken: demoResetToken } : null
    );
  } catch (error) {
    next(error);
  }
};

export const resetPassword = async (req, res, next) => {
  try {
    const { token, newPassword } = req.body;
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

    const user = await User.findOne({
      passwordResetTokenHash: tokenHash,
      passwordResetExpiresAt: { $gt: new Date() },
    }).select('+password +passwordResetTokenHash +passwordResetExpiresAt');

    if (!user) {
      throw new ApiError(400, 'Reset token is invalid or has expired');
    }

    user.password = newPassword;
    user.passwordResetTokenHash = null;
    user.passwordResetExpiresAt = null;
    await user.save();

    await RefreshToken.updateMany(
      { userId: user._id, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );

    await recordAudit({
      userId: user._id,
      organizationId: user.organizationId || null,
      action: 'PASSWORD_RESET_COMPLETED',
      entityType: 'User',
      entityId: user._id,
      ipAddress: getClientIp(req),
    });

    return sendSuccess(res, 200, 'Password reset successful. You can now log in.');
  } catch (error) {
    next(error);
  }
};
