import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

let customTransporter = null;

export const setEmailTransporter = (transporter) => {
  customTransporter = transporter;
};

export const isSmtpConfigured = () => {
  return Boolean(env.smtp.host && (env.smtp.from || env.smtp.user));
};

const getTransporter = () => {
  if (customTransporter) return customTransporter;
  if (!isSmtpConfigured()) return null;

  const transportConfig = {
    host: env.smtp.host,
    port: env.smtp.port,
    secure: env.smtp.secure,
  };

  if (env.smtp.user && env.smtp.pass) {
    transportConfig.auth = {
      user: env.smtp.user,
      pass: env.smtp.pass,
    };
  }

  return nodemailer.createTransport(transportConfig);
};

export const buildPasswordResetUrl = (rawToken) => {
  const baseUrl = (env.frontendUrl || 'http://localhost:5173').replace(/\/+$/, '');
  return `${baseUrl}/forgot-password?token=${encodeURIComponent(rawToken)}`;
};

export const sendPasswordResetEmail = async ({ to, name, rawToken, expiresMinutes = 30 }) => {
  const resetUrl = buildPasswordResetUrl(rawToken);
  const transporter = getTransporter();

  if (!transporter) {
    if (env.nodeEnv === 'production') {
      console.warn(
        '[EmailService] SMTP is not configured in production; password reset email could not be delivered.'
      );
    }
    return { delivered: false, mode: 'unconfigured', resetUrl };
  }

  const subject = 'Madhav Oil Business Portal — Password Reset Request';
  const text = [
    `Hello ${name || 'User'},`,
    '',
    'We received a request to reset your Madhav Oil Business Portal password.',
    `Open this link within ${expiresMinutes} minutes to set a new password:`,
    resetUrl,
    '',
    `Or enter this reset token manually: ${rawToken}`,
    '',
    'If you did not request a password reset, you can safely ignore this email.',
    '',
    'Madhav Oil Business Portal Security Team',
  ].join('\n');

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; color: #0f172a;">
      <h2 style="color: #1d3566;">Madhav Oil Business Portal</h2>
      <p>Hello ${name || 'User'},</p>
      <p>We received a request to reset your password. This link expires in <strong>${expiresMinutes} minutes</strong>.</p>
      <p style="margin: 24px 0;">
        <a href="${resetUrl}" style="background-color: #1d3566; color: #ffffff; padding: 12px 20px; text-decoration: none; border-radius: 6px; font-weight: 600;">
          Reset Password
        </a>
      </p>
      <p style="font-size: 13px; color: #475569;">If the button does not work, copy and paste this URL into your browser:</p>
      <p style="font-size: 12px; word-break: break-all; color: #334155;">${resetUrl}</p>
      <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
      <p style="font-size: 12px; color: #64748b;">If you did not request this change, you can ignore this email.</p>
    </div>
  `;

  try {
    const info = await transporter.sendMail({
      from: env.smtp.from,
      to,
      subject,
      text,
      html,
    });
    return { delivered: true, mode: 'smtp', messageId: info?.messageId || null, resetUrl };
  } catch (err) {
    console.error('[EmailService] Failed to send password reset email:', err.message);
    return { delivered: false, mode: 'smtp_error', error: err.message, resetUrl };
  }
};
