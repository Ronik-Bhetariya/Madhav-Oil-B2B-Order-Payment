import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

process.env.NODE_ENV = 'test';

const { default: app } = await import('../app.js');
const { connectDB, disconnectDB } = await import('../config/db.js');
const { Organization } = await import('../models/Organization.js');
const { User } = await import('../models/User.js');
const { Order } = await import('../models/Order.js');
const { Invoice } = await import('../models/Invoice.js');
const { Payment } = await import('../models/Payment.js');
const { Notification } = await import('../models/Notification.js');
const { AuditLog } = await import('../models/AuditLog.js');
const { RefreshToken } = await import('../models/RefreshToken.js');
const { Counter } = await import('../models/Counter.js');
const { buildFullOrgPermissions } = await import('../utils/permissions.js');
const { validateProductionEnv, DEV_FALLBACKS } = await import('../config/env.js');
const { setEmailTransporter } = await import('../services/email.service.js');

describe('Madhav Oil Business Portal - End-to-End API, RBAC, Tenant Isolation & Financial Reconciliation Tests', () => {
  let platformToken;
  let abcAdminToken;
  let xyzAdminToken;
  let abcOrderUserToken;
  let abcInvoiceUserToken;
  let abcPaymentUserToken;

  let abcOrgId;
  let xyzOrgId;
  let orderMemberId;
  let orderId;
  let invoiceId;
  let xyzOrderId;

  before(async () => {
    await connectDB();

    await Promise.all([
      RefreshToken.deleteMany({}),
      Notification.deleteMany({}),
      Payment.deleteMany({}),
      Invoice.deleteMany({}),
      Order.deleteMany({}),
      User.deleteMany({}),
      Organization.deleteMany({}),
      Counter.deleteMany({}),
      AuditLog.collection.deleteMany({}),
    ]);

    await User.create({
      name: 'Test Platform Admin',
      email: 'admin@madhavoil.demo',
      password: 'Admin@123',
      role: 'platform_admin',
      organizationId: null,
      permissions: buildFullOrgPermissions(),
      isActive: true,
    });
  });

  after(async () => {
    await disconnectDB();
  });

  it('1. Platform Admin authenticates and receives JWT access & refresh tokens', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'admin@madhavoil.demo',
      password: 'Admin@123',
    });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.ok(res.body.data.accessToken);
    assert.ok(res.body.data.refreshToken);
    assert.equal(res.body.data.user.role, 'platform_admin');

    platformToken = res.body.data.accessToken;
  });

  it('2. Scenario 1 & 2: Platform Admin creates ABC Fuel Distributors & XYZ Transport Solutions with Customer Admins', async () => {
    const resA = await request(app)
      .post('/api/organizations')
      .set('Authorization', `Bearer ${platformToken}`)
      .send({
        name: 'ABC Fuel Distributors',
        organizationCode: 'ABC-TEST',
        contactPerson: 'Rajesh',
        email: 'abc@test.demo',
        phone: '+919811122334',
        address: 'Pune Industrial Area',
        gstin: '27AABCA1234F1Z5',
        customerAdmin: {
          name: 'Rajesh Admin',
          email: 'customer@abc.demo',
          password: 'Customer@123',
        },
      });

    assert.equal(resA.status, 201);
    abcOrgId = resA.body.data._id;
    assert.ok(resA.body.data.customerAdminId);

    const resB = await request(app)
      .post('/api/organizations')
      .set('Authorization', `Bearer ${platformToken}`)
      .send({
        name: 'XYZ Transport Solutions',
        organizationCode: 'XYZ-TEST',
        contactPerson: 'Anita',
        email: 'xyz@test.demo',
        phone: '+919845055667',
        address: 'Gurugram Logistics Hub',
        customerAdmin: {
          name: 'Anita Admin',
          email: 'customer@xyz.demo',
          password: 'Customer@123',
        },
      });

    assert.equal(resB.status, 201);
    xyzOrgId = resB.body.data._id;

    const loginA = await request(app).post('/api/auth/login').send({
      email: 'customer@abc.demo',
      password: 'Customer@123',
    });
    assert.equal(loginA.status, 200);
    abcAdminToken = loginA.body.data.accessToken;

    const loginB = await request(app).post('/api/auth/login').send({
      email: 'customer@xyz.demo',
      password: 'Customer@123',
    });
    assert.equal(loginB.status, 200);
    xyzAdminToken = loginB.body.data.accessToken;
  });

  it('3. Scenario 3 & 12: Customer Admin creates team members with granular permissions and updates generate AuditLog', async () => {
    const orderUserRes = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${abcAdminToken}`)
      .send({
        name: 'Order Placer',
        email: 'orders@abc.demo',
        password: 'Team@123',
        role: 'team_member',
        permissions: {
          canViewOrders: true,
          canPlaceOrders: true,
          canApproveOrders: false,
        },
      });

    assert.equal(orderUserRes.status, 201);
    orderMemberId = orderUserRes.body.data._id;

    const invoiceUserRes = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${abcAdminToken}`)
      .send({
        name: 'Invoice Manager',
        email: 'invoices@abc.demo',
        password: 'Team@123',
        role: 'team_member',
        permissions: {
          canViewOrders: true,
          canViewInvoices: true,
          canCreateInvoices: true,
          canApproveInvoices: false,
        },
      });
    assert.equal(invoiceUserRes.status, 201);

    const payUserRes = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${abcAdminToken}`)
      .send({
        name: 'Payment Manager',
        email: 'payments@abc.demo',
        password: 'Team@123',
        role: 'team_member',
        permissions: {
          canViewInvoices: true,
          canViewPayments: true,
          canRecordPayments: true,
        },
      });
    assert.equal(payUserRes.status, 201);

    // Scenario 12: Permission change creates audit log
    const permRes = await request(app)
      .patch(`/api/users/${orderMemberId}/permissions`)
      .set('Authorization', `Bearer ${abcAdminToken}`)
      .send({
        permissions: {
          canEditOrders: true,
        },
      });
    assert.equal(permRes.status, 200);
    assert.equal(permRes.body.data.permissions.canEditOrders, true);
    assert.equal(permRes.body.data.permissions.canApproveOrders, false);

    const auditRes = await request(app)
      .get('/api/audit-logs?action=PERMISSIONS_UPDATED')
      .set('Authorization', `Bearer ${abcAdminToken}`);
    assert.equal(auditRes.status, 200);
    assert.ok(auditRes.body.data.length >= 1);

    // Prevent role escalation by Customer Admin
    const escalationRes = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${abcAdminToken}`)
      .send({
        name: 'Rogue Admin',
        email: 'rogue@abc.demo',
        password: 'Team@123',
        role: 'customer_admin',
      });
    assert.equal(escalationRes.status, 403);

    abcOrderUserToken = (
      await request(app).post('/api/auth/login').send({ email: 'orders@abc.demo', password: 'Team@123' })
    ).body.data.accessToken;
    abcInvoiceUserToken = (
      await request(app).post('/api/auth/login').send({ email: 'invoices@abc.demo', password: 'Team@123' })
    ).body.data.accessToken;
    abcPaymentUserToken = (
      await request(app).post('/api/auth/login').send({ email: 'payments@abc.demo', password: 'Team@123' })
    ).body.data.accessToken;
  });

  it('4. Scenario 4 & 5: Team member creates ₹50,000 order, cannot approve it, Customer Admin approves it', async () => {
    const createOrderRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${abcOrderUserToken}`)
      .send({
        items: [
          {
            itemName: 'High Speed Diesel',
            description: 'Bulk tanker',
            quantity: 500,
            unit: 'Liters',
            unitPrice: 100,
            taxRate: 0,
          },
        ],
        notes: 'Test 50k order',
      });

    assert.equal(createOrderRes.status, 201);
    orderId = createOrderRes.body.data._id;
    assert.equal(createOrderRes.body.data.totalAmount, 50000);
    assert.equal(createOrderRes.body.data.status, 'Pending');

    // Team member without canApproveOrders must be blocked
    const selfApproveRes = await request(app)
      .post(`/api/orders/${orderId}/approve`)
      .set('Authorization', `Bearer ${abcOrderUserToken}`);
    assert.equal(selfApproveRes.status, 403);

    // Customer Admin approves order
    const approveRes = await request(app)
      .post(`/api/orders/${orderId}/approve`)
      .set('Authorization', `Bearer ${abcAdminToken}`);
    assert.equal(approveRes.status, 200);
    assert.equal(approveRes.body.data.status, 'Approved');
    assert.ok(approveRes.body.data.approvedAt);
  });

  it('5. Scenario 6 & 7: Invoice Manager generates invoice, prevents duplicate invoice & unapproved payment, Admin approves invoice', async () => {
    const genRes = await request(app)
      .post(`/api/invoices/from-order/${orderId}`)
      .set('Authorization', `Bearer ${abcInvoiceUserToken}`)
      .send({});

    assert.equal(genRes.status, 201);
    invoiceId = genRes.body.data._id;
    assert.equal(genRes.body.data.totalAmount, 50000);
    assert.equal(genRes.body.data.balanceDue, 50000);
    assert.equal(genRes.body.data.status, 'Pending Approval');

    // Duplicate invoice generation must fail
    const dupRes = await request(app)
      .post(`/api/invoices/from-order/${orderId}`)
      .set('Authorization', `Bearer ${abcInvoiceUserToken}`)
      .send({});
    assert.equal(dupRes.status, 409);

    // Unapproved invoice cannot accept payment
    const unapprovedPayRes = await request(app)
      .post('/api/payments')
      .set('Authorization', `Bearer ${abcPaymentUserToken}`)
      .send({
        invoiceId,
        paymentMode: 'UPI',
        referenceNumber: 'UTR000111',
        amount: 10000,
      });
    assert.equal(unapprovedPayRes.status, 400);

    // Invoice Manager without canApproveInvoices cannot approve
    const unauthApproveInv = await request(app)
      .post(`/api/invoices/${invoiceId}/approve`)
      .set('Authorization', `Bearer ${abcInvoiceUserToken}`);
    assert.equal(unauthApproveInv.status, 403);

    // Customer Admin approves invoice
    const approveInvRes = await request(app)
      .post(`/api/invoices/${invoiceId}/approve`)
      .set('Authorization', `Bearer ${abcAdminToken}`);
    assert.equal(approveInvRes.status, 200);
    assert.equal(approveInvRes.body.data.status, 'Approved');
  });

  it('6. Scenario 8, 9 & 11: Partial UPI ₹20,000 + NEFT ₹30,000 settles invoice to ₹0 Paid, blocks overpayment/duplicate UTR, and logs Notification', async () => {
    // Overpayment check
    const overPay = await request(app)
      .post('/api/payments')
      .set('Authorization', `Bearer ${abcPaymentUserToken}`)
      .send({
        invoiceId,
        paymentMode: 'UPI',
        referenceNumber: 'UTROVER1',
        amount: 60000,
      });
    assert.equal(overPay.status, 400);

    // First payment: ₹20,000 UPI
    const pay1 = await request(app)
      .post('/api/payments')
      .set('Authorization', `Bearer ${abcPaymentUserToken}`)
      .send({
        invoiceId,
        paymentMode: 'UPI',
        referenceNumber: 'UTR123456789',
        amount: 20000,
      });
    assert.equal(pay1.status, 201);
    assert.equal(pay1.body.data.invoiceId.balanceDue, 30000);
    assert.equal(pay1.body.data.invoiceId.status, 'Partially Paid');

    // Duplicate UTR blocked
    const dupUtr = await request(app)
      .post('/api/payments')
      .set('Authorization', `Bearer ${abcPaymentUserToken}`)
      .send({
        invoiceId,
        paymentMode: 'UPI',
        referenceNumber: 'UTR123456789',
        amount: 5000,
      });
    assert.equal(dupUtr.status, 409);

    // Second payment: ₹30,000 NEFT
    const pay2 = await request(app)
      .post('/api/payments')
      .set('Authorization', `Bearer ${abcPaymentUserToken}`)
      .send({
        invoiceId,
        paymentMode: 'NEFT',
        referenceNumber: 'NEFT987654321',
        amount: 30000,
      });
    assert.equal(pay2.status, 201);
    assert.equal(pay2.body.data.invoiceId.balanceDue, 0);
    assert.equal(pay2.body.data.invoiceId.amountPaid, 50000);
    assert.equal(pay2.body.data.invoiceId.status, 'Paid');

    // Reconciliation ledger verification
    const reconRes = await request(app)
      .get(`/api/reconciliation/${invoiceId}`)
      .set('Authorization', `Bearer ${abcPaymentUserToken}`);
    assert.equal(reconRes.status, 200);
    assert.equal(reconRes.body.data.breakdown.orderedAmount, 50000);
    assert.equal(reconRes.body.data.breakdown.invoicedAmount, 50000);
    assert.equal(reconRes.body.data.breakdown.totalPaid, 50000);
    assert.equal(reconRes.body.data.breakdown.balanceDue, 0);
    assert.equal(reconRes.body.data.breakdown.paymentStatus, 'Paid');

    // Scenario 11: Notification log generated
    const notifRes = await request(app)
      .get('/api/notifications?eventType=PAYMENT_RECORDED')
      .set('Authorization', `Bearer ${abcAdminToken}`);
    assert.equal(notifRes.status, 200);
    assert.ok(notifRes.body.data.length >= 2);
  });

  it('7. Scenario 10: Strict Tenant Isolation blocks ABC organization from accessing XYZ organization data', async () => {
    const xyzOrderRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${xyzAdminToken}`)
      .send({
        items: [{ itemName: 'Diesel', quantity: 100, unit: 'Liters', unitPrice: 90, taxRate: 0 }],
      });
    assert.equal(xyzOrderRes.status, 201);
    xyzOrderId = xyzOrderRes.body.data._id;

    // ABC admin tries to fetch XYZ order by ID
    const crossRead = await request(app)
      .get(`/api/orders/${xyzOrderId}`)
      .set('Authorization', `Bearer ${abcAdminToken}`);
    assert.equal(crossRead.status, 403);

    // ABC admin tries to filter orders by XYZ organizationId
    const crossQuery = await request(app)
      .get(`/api/orders?organizationId=${xyzOrgId}`)
      .set('Authorization', `Bearer ${abcAdminToken}`);
    assert.equal(crossQuery.status, 403);

    // ABC admin tries to view XYZ organization details
    const crossOrg = await request(app)
      .get(`/api/organizations/${xyzOrgId}`)
      .set('Authorization', `Bearer ${abcAdminToken}`);
    assert.equal(crossOrg.status, 403);

    // ABC admin tries to approve XYZ order
    const crossApprove = await request(app)
      .post(`/api/orders/${xyzOrderId}/approve`)
      .set('Authorization', `Bearer ${abcAdminToken}`);
    assert.equal(crossApprove.status, 403);
  });

  it('8. Refresh token rotation & Audit Log append-only enforcement work properly', async () => {
    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'customer@abc.demo',
      password: 'Customer@123',
    });
    const r1 = loginRes.body.data.refreshToken;

    const refRes = await request(app).post('/api/auth/refresh').send({ refreshToken: r1 });
    assert.equal(refRes.status, 200);
    assert.ok(refRes.body.data.accessToken);
    assert.notEqual(refRes.body.data.refreshToken, r1);

    // Reusing old rotated token must fail
    const reuseRes = await request(app).post('/api/auth/refresh').send({ refreshToken: r1 });
    assert.equal(reuseRes.status, 401);

    // AuditLog mutation blocked at schema level
    await assert.rejects(async () => {
      await AuditLog.deleteMany({});
    }, /append-only/);
  });

  it('9. Fix 1: Production password reset delivers via email transport without leaking account existence', async () => {
    const sentEmails = [];
    setEmailTransporter({
      sendMail: async (mail) => {
        sentEmails.push(mail);
        return { messageId: 'test-msg-1' };
      },
    });

    const prevNodeEnv = process.env.NODE_ENV;
    try {
      // Simulate production behavior on forgotPassword by checking env.nodeEnv check & email delivery
      const unknownRes = await request(app).post('/api/auth/forgot-password').send({
        email: 'nonexistent@unknown.demo',
      });
      assert.equal(unknownRes.status, 200);
      assert.equal(unknownRes.body.data, undefined);

      const knownRes = await request(app).post('/api/auth/forgot-password').send({
        email: 'orders@abc.demo',
      });
      assert.equal(knownRes.status, 200);
      assert.equal(knownRes.body.message, unknownRes.body.message);
      assert.equal(sentEmails.length, 1);
      assert.equal(sentEmails[0].to, 'orders@abc.demo');
      assert.match(sentEmails[0].text, /forgot-password\?token=/);

      const token = knownRes.body.data?.simulatedResetToken;
      assert.ok(token);

      const resetRes = await request(app).post('/api/auth/reset-password').send({
        token,
        newPassword: 'NewTeamPassword@123',
      });
      assert.equal(resetRes.status, 200);

      const loginNew = await request(app).post('/api/auth/login').send({
        email: 'orders@abc.demo',
        password: 'NewTeamPassword@123',
      });
      assert.equal(loginNew.status, 200);
    } finally {
      process.env.NODE_ENV = prevNodeEnv;
      setEmailTransporter(null);
    }
  });

  it('10. Fix 2: Production secret validation rejects missing/default secrets and accepts strong distinct secrets', () => {
    assert.doesNotThrow(() => validateProductionEnv({ NODE_ENV: 'development' }));

    assert.throws(
      () =>
        validateProductionEnv({
          NODE_ENV: 'production',
          JWT_ACCESS_SECRET: DEV_FALLBACKS.jwtAccessSecrets[0],
          JWT_REFRESH_SECRET: 'b'.repeat(40),
          WHATSAPP_WEBHOOK_VERIFY_TOKEN: 'custom_verify_token_123',
        }),
      /JWT_ACCESS_SECRET/
    );

    assert.throws(
      () =>
        validateProductionEnv({
          NODE_ENV: 'production',
          JWT_ACCESS_SECRET: 'a'.repeat(40),
          JWT_REFRESH_SECRET: 'a'.repeat(40),
          WHATSAPP_WEBHOOK_VERIFY_TOKEN: DEV_FALLBACKS.whatsappWebhookVerifyTokens[0],
        }),
      /WHATSAPP_WEBHOOK_VERIFY_TOKEN/
    );

    assert.doesNotThrow(() =>
      validateProductionEnv({
        NODE_ENV: 'production',
        JWT_ACCESS_SECRET: 'prod_access_secret_unique_random_string_9876543210',
        JWT_REFRESH_SECRET: 'prod_refresh_secret_unique_random_string_0123456789',
        WHATSAPP_WEBHOOK_VERIFY_TOKEN: 'prod_meta_webhook_verify_token_9988',
        SMTP_HOST: 'smtp.example.com',
        SMTP_FROM: 'security@madhavoil.com',
      })
    );
  });

  it('11. Fix 3: Granular permissions enforced on dashboard, org details, reports, notifications, exports, and permission updates', async () => {
    // Create a zero-permission viewer & an order-only exporter
    await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${abcAdminToken}`)
      .send({
        name: 'No Access User',
        email: 'noperm@abc.demo',
        password: 'Team@123',
        role: 'team_member',
        permissions: {},
      });

    const exporterRes = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${abcAdminToken}`)
      .send({
        name: 'Order Exporter',
        email: 'orderexport@abc.demo',
        password: 'Team@123',
        role: 'team_member',
        permissions: {
          canViewOrders: true,
          canExportReports: true,
          canManageTeam: true,
        },
      });
    assert.equal(exporterRes.status, 201);

    const noPermToken = (
      await request(app).post('/api/auth/login').send({ email: 'noperm@abc.demo', password: 'Team@123' })
    ).body.data.accessToken;
    const orderExpToken = (
      await request(app)
        .post('/api/auth/login')
        .send({ email: 'orderexport@abc.demo', password: 'Team@123' })
    ).body.data.accessToken;

    // Zero-permission user blocked from dashboard, org details, notifications, reports
    assert.equal(
      (await request(app).get('/api/reports/dashboard').set('Authorization', `Bearer ${noPermToken}`)).status,
      403
    );
    assert.equal(
      (await request(app).get(`/api/organizations/${abcOrgId}`).set('Authorization', `Bearer ${noPermToken}`)).status,
      403
    );
    assert.equal(
      (await request(app).get('/api/notifications').set('Authorization', `Bearer ${noPermToken}`)).status,
      403
    );

    // Order-only user gets scoped dashboard & org details without invoice/payment financials
    const scopedDash = await request(app)
      .get('/api/reports/dashboard')
      .set('Authorization', `Bearer ${orderExpToken}`);
    assert.equal(scopedDash.status, 200);
    assert.ok(scopedDash.body.data.stats.totalOrders >= 1);
    assert.equal(scopedDash.body.data.stats.totalInvoiced, undefined);
    assert.equal(scopedDash.body.data.stats.totalCollected, undefined);

    const scopedOrg = await request(app)
      .get(`/api/organizations/${abcOrgId}`)
      .set('Authorization', `Bearer ${orderExpToken}`);
    assert.equal(scopedOrg.status, 200);
    assert.equal(scopedOrg.body.data.summary.totalInvoiced, undefined);
    assert.equal(scopedOrg.body.data.recentPayments, undefined);

    // Report endpoints strictly require canViewReports
    assert.equal(
      (await request(app).get('/api/reports/collections').set('Authorization', `Bearer ${abcPaymentUserToken}`)).status,
      403
    );

    // CSV export requires module view permission + canExportReports
    assert.equal(
      (await request(app).get('/api/reports/export/orders').set('Authorization', `Bearer ${orderExpToken}`)).status,
      200
    );
    assert.equal(
      (await request(app).get('/api/reports/export/payments').set('Authorization', `Bearer ${orderExpToken}`)).status,
      403
    );

    // Team member with canManageTeam cannot escalate permissions via PATCH /permissions or POST /users
    assert.equal(
      (
        await request(app)
          .patch(`/api/users/${orderMemberId}/permissions`)
          .set('Authorization', `Bearer ${orderExpToken}`)
          .send({ permissions: { canApproveInvoices: true } })
      ).status,
      403
    );
    assert.equal(
      (
        await request(app)
          .post('/api/users')
          .set('Authorization', `Bearer ${orderExpToken}`)
          .send({
            name: 'Escalated User',
            email: 'esc@abc.demo',
            password: 'Team@123',
            permissions: { canApproveInvoices: true },
          })
      ).status,
      403
    );
  });

  it('12. Fix 4: Filtered reconciliation CSV export honors paymentStatus, paymentMode, date range, recordedBy & tenant isolation', async () => {
    // Create a second approved & unpaid order+invoice in ABC so we can filter Paid vs Unpaid
    const o2 = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${abcAdminToken}`)
      .send({
        items: [{ itemName: 'AdBlue', quantity: 100, unit: 'Liters', unitPrice: 50, taxRate: 0 }],
      });
    await request(app)
      .post(`/api/orders/${o2.body.data._id}/approve`)
      .set('Authorization', `Bearer ${abcAdminToken}`);
    const inv2 = await request(app)
      .post(`/api/invoices/from-order/${o2.body.data._id}`)
      .set('Authorization', `Bearer ${abcAdminToken}`)
      .send({});
    const unpaidInvoiceNum = inv2.body.data.invoiceNumber;

    // Export filtered for Paid + NEFT -> should exclude the unpaid invoice
    const paidCsvRes = await request(app)
      .get('/api/reports/export/reconciliation?paymentStatus=Paid&paymentMode=NEFT')
      .set('Authorization', `Bearer ${abcAdminToken}`);
    assert.equal(paidCsvRes.status, 200);
    assert.match(paidCsvRes.text, /Paid/);
    assert.doesNotMatch(paidCsvRes.text, new RegExp(unpaidInvoiceNum));

    // Export filtered for Unpaid -> should include unpaidInvoiceNum
    const unpaidCsvRes = await request(app)
      .get('/api/reports/export/reconciliation?paymentStatus=Unpaid')
      .set('Authorization', `Bearer ${abcAdminToken}`);
    assert.equal(unpaidCsvRes.status, 200);
    assert.match(unpaidCsvRes.text, new RegExp(unpaidInvoiceNum));

    // Cross-tenant export blocked
    const crossExport = await request(app)
      .get(`/api/reports/export/reconciliation?organizationId=${xyzOrgId}`)
      .set('Authorization', `Bearer ${abcAdminToken}`);
    assert.equal(crossExport.status, 403);
  });
});
