import crypto from 'crypto';
import { env } from '../config/env.js';
import { Notification } from '../models/Notification.js';
import { Organization } from '../models/Organization.js';

const formatINR = (amount) => {
  const num = Number(amount || 0);
  return `₹${num.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
};

export const buildNotificationMessage = (eventType, payload = {}) => {
  const orgName = payload.organizationName || 'Valued Partner';

  switch (eventType) {
    case 'ORDER_CREATED':
      return [
        `Hello ${orgName},`,
        `A new order ${payload.orderNumber} has been created.`,
        `Order Amount: ${formatINR(payload.totalAmount)}`,
        `Status: Pending Approval`,
        `Thank you,`,
        `Madhav Oil Business Portal.`,
      ].join('\n');

    case 'ORDER_APPROVED':
      return [
        `Hello ${orgName},`,
        `Your order ${payload.orderNumber} has been approved.`,
        `Order Amount: ${formatINR(payload.totalAmount)}`,
        `Status: Approved`,
        `Thank you,`,
        `Madhav Oil Business Portal.`,
      ].join('\n');

    case 'ORDER_REJECTED':
      return [
        `Hello ${orgName},`,
        `Your order ${payload.orderNumber} was rejected.`,
        payload.reason ? `Reason: ${payload.reason}` : null,
        `Status: Rejected`,
        `Thank you,`,
        `Madhav Oil Business Portal.`,
      ]
        .filter(Boolean)
        .join('\n');

    case 'INVOICE_GENERATED':
      return [
        `Hello ${orgName},`,
        `Invoice ${payload.invoiceNumber} has been generated for order ${payload.orderNumber}.`,
        `Total Amount: ${formatINR(payload.totalAmount)}`,
        `Status: ${payload.status || 'Pending Approval'}`,
        `Thank you,`,
        `Madhav Oil Business Portal.`,
      ].join('\n');

    case 'INVOICE_APPROVED':
      return [
        `Hello ${orgName},`,
        `Invoice ${payload.invoiceNumber} has been approved for payment.`,
        `Total Amount: ${formatINR(payload.totalAmount)}`,
        `Balance Due: ${formatINR(payload.balanceDue)}`,
        `Thank you,`,
        `Madhav Oil Business Portal.`,
      ].join('\n');

    case 'PAYMENT_RECORDED':
      return [
        `Hello ${orgName},`,
        `Your payment has been recorded successfully.`,
        `Invoice: ${payload.invoiceNumber}`,
        `Payment Mode: ${payload.paymentMode}`,
        `Amount: ${formatINR(payload.amount)}`,
        `Reference: ${payload.referenceNumber}`,
        `Remaining Balance: ${formatINR(payload.balanceDue)}`,
        `Thank you,`,
        `Madhav Oil Business Portal.`,
      ].join('\n');

    default:
      return (
        payload.message ||
        `Hello ${orgName},\nThis is a notification from Madhav Oil Business Portal.\nThank you,\nMadhav Oil Business Portal.`
      );
  }
};

const isWhatsAppConfigured = () => {
  return Boolean(env.whatsapp.accessToken && env.whatsapp.phoneNumberId);
};

const normalizePhone = (raw = '') => {
  const digits = String(raw).replace(/[^\d]/g, '');
  if (!digits) return env.whatsapp.testRecipient || '919999999999';
  return digits.length === 10 ? `91${digits}` : digits;
};

const sendViaWhatsAppCloudApi = async ({ recipient, message }) => {
  const url = `https://graph.facebook.com/${env.whatsapp.apiVersion}/${env.whatsapp.phoneNumberId}/messages`;

  const body = env.whatsapp.templateName
    ? {
        messaging_product: 'whatsapp',
        to: recipient,
        type: 'template',
        template: {
          name: env.whatsapp.templateName,
          language: { code: 'en' },
          components: [
            {
              type: 'body',
              parameters: [{ type: 'text', text: message.slice(0, 1000) }],
            },
          ],
        },
      }
    : {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: recipient,
        type: 'text',
        text: {
          preview_url: false,
          body: message,
        },
      };

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.whatsapp.accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const errMsg = data?.error?.message || `WhatsApp API error (${response.status})`;
    throw new Error(errMsg);
  }

  return data?.messages?.[0]?.id || null;
};

/**
 * Sends a notification via Meta WhatsApp Cloud API when configured,
 * or falls back seamlessly to the local simulator.
 * Never throws so notification failure never rolls back business transactions.
 */
export const dispatchNotification = async ({
  organizationId,
  eventType,
  recipientPhone = '',
  payload = {},
  relatedEntityType = null,
  relatedEntityId = null,
}) => {
  try {
    let orgName = payload.organizationName;
    let targetPhone = recipientPhone;

    if (organizationId && (!orgName || !targetPhone)) {
      const org = await Organization.findById(organizationId).select('name phone').lean();
      if (org) {
        orgName = orgName || org.name;
        targetPhone = targetPhone || org.phone;
      }
    }

    const recipient = normalizePhone(targetPhone || env.whatsapp.testRecipient);
    const message = buildNotificationMessage(eventType, {
      ...payload,
      organizationName: orgName,
    });

    const useRealApi = isWhatsAppConfigured();
    let provider = useRealApi ? 'whatsapp_cloud_api' : 'simulator';
    let providerMessageId = null;
    let status = 'simulated';
    let errorDetails = null;

    if (useRealApi) {
      try {
        providerMessageId = await sendViaWhatsAppCloudApi({ recipient, message });
        status = 'sent';
      } catch (apiError) {
        status = 'failed';
        errorDetails = apiError.message;
      }
    } else {
      providerMessageId = `sim_wamid_${crypto.randomBytes(8).toString('hex')}`;
      status = 'simulated';
    }

    return await Notification.create({
      organizationId,
      eventType,
      recipient,
      message,
      provider,
      providerMessageId,
      status,
      errorDetails,
      relatedEntityType,
      relatedEntityId,
    });
  } catch (err) {
    console.error('[Notification Dispatch Error]', err.message);
    return null;
  }
};
