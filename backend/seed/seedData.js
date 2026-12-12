import { connectDB, disconnectDB } from '../config/db.js';
import { Organization } from '../models/Organization.js';
import { User } from '../models/User.js';
import { Order } from '../models/Order.js';
import { Invoice } from '../models/Invoice.js';
import { Payment } from '../models/Payment.js';
import { Notification } from '../models/Notification.js';
import { AuditLog } from '../models/AuditLog.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { Counter } from '../models/Counter.js';
import { buildDefaultPermissions, buildFullOrgPermissions } from '../utils/permissions.js';
import { calculateOrderTotals } from '../utils/money.js';

const daysAgo = (days) => new Date(Date.now() - days * 24 * 60 * 60 * 1000);
const daysFromNow = (days) => new Date(Date.now() + days * 24 * 60 * 60 * 1000);

const seedDatabase = async () => {
  await connectDB();
  console.log('Clearing existing database collections...');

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

  console.log('Creating Platform Admin & Organizations...');

  const platformAdmin = await User.create({
    name: 'Vikram Mehta (Platform Admin)',
    email: 'admin@madhavoil.demo',
    password: 'Admin@123',
    phone: '+91 98200 10001',
    role: 'platform_admin',
    organizationId: null,
    permissions: buildFullOrgPermissions(),
    isActive: true,
  });

  const orgA = await Organization.create({
    name: 'ABC Fuel Distributors',
    organizationCode: 'ABC-FUEL',
    contactPerson: 'Rajesh Sharma',
    email: 'billing@abcfuel.demo',
    phone: '+91 98111 22334',
    address: 'Plot 42, Industrial Estate Phase II, Pune, Maharashtra 411026',
    gstin: '27AABCA1234F1Z5',
    status: 'active',
  });

  const orgB = await Organization.create({
    name: 'XYZ Transport Solutions',
    organizationCode: 'XYZ-TRANS',
    contactPerson: 'Anita Nair',
    email: 'accounts@xyztransport.demo',
    phone: '+91 98450 55667',
    address: 'Sector 18 Logistics Park, Gurugram, Haryana 122015',
    gstin: '06AABCX5678K1Z2',
    status: 'active',
  });

  const customerAdminA = await User.create({
    name: 'Rajesh Sharma',
    email: 'customer@abc.demo',
    password: 'Customer@123',
    phone: '+91 98111 22334',
    role: 'customer_admin',
    organizationId: orgA._id,
    permissions: buildFullOrgPermissions(),
    isActive: true,
  });

  const customerAdminB = await User.create({
    name: 'Anita Nair',
    email: 'customer@xyz.demo',
    password: 'Customer@123',
    phone: '+91 98450 55667',
    role: 'customer_admin',
    organizationId: orgB._id,
    permissions: buildFullOrgPermissions(),
    isActive: true,
  });

  orgA.customerAdminId = customerAdminA._id;
  orgB.customerAdminId = customerAdminB._id;
  await Promise.all([orgA.save(), orgB.save()]);

  const orderManagerA = await User.create({
    name: 'Suresh Patil (Order Manager)',
    email: 'orders@abc.demo',
    password: 'Team@123',
    phone: '+91 98111 33445',
    role: 'team_member',
    organizationId: orgA._id,
    permissions: buildDefaultPermissions({
      canViewOrders: true,
      canPlaceOrders: true,
      canEditOrders: true,
      canViewInvoices: true,
      canViewReports: true,
      canExportReports: true,
    }),
    isActive: true,
  });

  const paymentManagerA = await User.create({
    name: 'Priya Deshmukh (Finance & Payments)',
    email: 'payments@abc.demo',
    password: 'Team@123',
    phone: '+91 98111 44556',
    role: 'team_member',
    organizationId: orgA._id,
    permissions: buildDefaultPermissions({
      canViewOrders: true,
      canViewInvoices: true,
      canCreateInvoices: true,
      canApproveInvoices: true,
      canViewPayments: true,
      canRecordPayments: true,
      canViewReports: true,
      canExportReports: true,
    }),
    isActive: true,
  });

  const viewerA = await User.create({
    name: 'Karan Joshi (Auditor)',
    email: 'viewer@abc.demo',
    password: 'Team@123',
    phone: '+91 98111 66778',
    role: 'team_member',
    organizationId: orgA._id,
    permissions: buildDefaultPermissions({
      canViewOrders: true,
      canViewInvoices: true,
      canViewPayments: true,
      canViewReports: true,
      canViewTeam: true,
    }),
    isActive: true,
  });

  const orderMemberB = await User.create({
    name: 'Deepak Verma',
    email: 'orders@xyz.demo',
    password: 'Team@123',
    phone: '+91 98450 77889',
    role: 'team_member',
    organizationId: orgB._id,
    permissions: buildDefaultPermissions({
      canViewOrders: true,
      canPlaceOrders: true,
      canViewInvoices: true,
      canViewPayments: true,
    }),
    isActive: true,
  });

  console.log('Creating Orders, Invoices, and Payments...');

  const year = new Date().getFullYear();

  const makeOrder = async ({
    orderNumber,
    org,
    createdBy,
    orderDate,
    rawItems,
    status,
    approvedBy = null,
    approvedAt = null,
    notes = '',
  }) => {
    const totals = calculateOrderTotals(rawItems);
    return Order.create({
      orderNumber,
      organizationId: org._id,
      createdBy: createdBy._id,
      orderDate,
      items: totals.items,
      subtotal: totals.subtotal,
      taxAmount: totals.taxAmount,
      totalAmount: totals.totalAmount,
      status,
      approvedBy: approvedBy?._id || null,
      approvedAt,
      notes,
    });
  };

  // Org A Orders
  const ordA1 = await makeOrder({
    orderNumber: `ORD-${year}-0001`,
    org: orgA,
    createdBy: orderManagerA,
    orderDate: daysAgo(45),
    rawItems: [
      {
        itemName: 'High Speed Diesel (HSD) Bulk',
        description: 'Tanker delivery 5,000L',
        quantity: 5000,
        unit: 'Liters',
        unitPrice: 88,
        taxRate: 0,
      },
    ],
    status: 'Invoiced',
    approvedBy: customerAdminA,
    approvedAt: daysAgo(44),
    notes: 'Priority fleet depot replenishment',
  });

  const ordA2 = await makeOrder({
    orderNumber: `ORD-${year}-0002`,
    org: orgA,
    createdBy: orderManagerA,
    orderDate: daysAgo(20),
    rawItems: [
      {
        itemName: 'Diesel Exhaust Fluid (DEF / AdBlue)',
        description: '200L Drums x 5',
        quantity: 1000,
        unit: 'Liters',
        unitPrice: 42.37,
        taxRate: 18,
      },
    ],
    status: 'Invoiced',
    approvedBy: customerAdminA,
    approvedAt: daysAgo(19),
    notes: 'Quarterly DEF supply',
  });

  const ordA3 = await makeOrder({
    orderNumber: `ORD-${year}-0003`,
    org: orgA,
    createdBy: orderManagerA,
    orderDate: daysAgo(8),
    rawItems: [
      {
        itemName: 'Industrial LDO Fuel',
        description: 'Boiler grade delivery',
        quantity: 1500,
        unit: 'Liters',
        unitPrice: 74,
        taxRate: 18,
      },
    ],
    status: 'Invoiced',
    approvedBy: customerAdminA,
    approvedAt: daysAgo(7),
    notes: 'Overdue simulation invoice order',
  });

  const ordA4 = await makeOrder({
    orderNumber: `ORD-${year}-0004`,
    org: orgA,
    createdBy: orderManagerA,
    orderDate: daysAgo(3),
    rawItems: [
      {
        itemName: 'High Speed Diesel (HSD) Bulk',
        description: 'Express Tanker Batch #92',
        quantity: 2000,
        unit: 'Liters',
        unitPrice: 90,
        taxRate: 0,
      },
    ],
    status: 'Approved',
    approvedBy: customerAdminA,
    approvedAt: daysAgo(2),
    notes: 'Ready to convert to invoice',
  });

  const ordA5 = await makeOrder({
    orderNumber: `ORD-${year}-0005`,
    org: orgA,
    createdBy: orderManagerA,
    orderDate: daysAgo(1),
    rawItems: [
      {
        itemName: 'Synthetic Fleet Engine Oil 15W-40',
        description: 'Commercial grade barrels',
        quantity: 400,
        unit: 'Liters',
        unitPrice: 245,
        taxRate: 18,
      },
    ],
    status: 'Pending',
    notes: 'Awaiting Customer Admin approval',
  });

  // Org B Orders
  const ordB1 = await makeOrder({
    orderNumber: `ORD-${year}-0006`,
    org: orgB,
    createdBy: orderMemberB,
    orderDate: daysAgo(35),
    rawItems: [
      {
        itemName: 'High Speed Diesel (HSD) Bulk',
        description: 'Hub Gurugram Bulk Drop',
        quantity: 4000,
        unit: 'Liters',
        unitPrice: 89,
        taxRate: 0,
      },
    ],
    status: 'Invoiced',
    approvedBy: customerAdminB,
    approvedAt: daysAgo(34),
    notes: 'Monthly hub supply',
  });

  const ordB2 = await makeOrder({
    orderNumber: `ORD-${year}-0007`,
    org: orgB,
    createdBy: orderMemberB,
    orderDate: daysAgo(6),
    rawItems: [
      {
        itemName: 'Fuel Additive Concentrate',
        description: '20L canisters',
        quantity: 200,
        unit: 'Liters',
        unitPrice: 320,
        taxRate: 18,
      },
    ],
    status: 'Invoiced',
    approvedBy: customerAdminB,
    approvedAt: daysAgo(5),
    notes: 'Winter cold-flow additive',
  });

  const ordB3 = await makeOrder({
    orderNumber: `ORD-${year}-0008`,
    org: orgB,
    createdBy: orderMemberB,
    orderDate: daysAgo(2),
    rawItems: [
      {
        itemName: 'Bio-Diesel B20 Blend',
        description: 'Trial fleet batch',
        quantity: 1200,
        unit: 'Liters',
        unitPrice: 82,
        taxRate: 5,
      },
    ],
    status: 'Pending',
    notes: 'Pending approval by Anita',
  });

  const createInv = async ({
    invoiceNumber,
    org,
    order,
    invoiceDate,
    dueDate,
    amountPaid,
    status,
    createdBy,
    approvedBy = null,
    approvedAt = null,
  }) => {
    const inv = await Invoice.create({
      invoiceNumber,
      organizationId: org._id,
      orderId: order._id,
      customerDetails: {
        name: org.name,
        organizationCode: org.organizationCode,
        contactPerson: org.contactPerson,
        email: org.email,
        phone: org.phone,
        address: org.address,
        gstin: org.gstin,
      },
      invoiceDate,
      dueDate,
      items: order.items,
      subtotal: order.subtotal,
      taxAmount: order.taxAmount,
      totalAmount: order.totalAmount,
      amountPaid,
      balanceDue: Math.round((order.totalAmount - amountPaid) * 100) / 100,
      status,
      createdBy: createdBy._id,
      approvedBy: approvedBy?._id || null,
      approvedAt,
      notes: order.notes,
    });
    order.invoiceId = inv._id;
    await order.save();
    return inv;
  };

  // Invoices
  const invA1 = await createInv({
    invoiceNumber: `INV-${year}-0001`,
    org: orgA,
    order: ordA1,
    invoiceDate: daysAgo(43),
    dueDate: daysAgo(28),
    amountPaid: ordA1.totalAmount,
    status: 'Paid',
    createdBy: paymentManagerA,
    approvedBy: customerAdminA,
    approvedAt: daysAgo(43),
  });

  const invA2 = await createInv({
    invoiceNumber: `INV-${year}-0002`,
    org: orgA,
    order: ordA2,
    invoiceDate: daysAgo(18),
    dueDate: daysFromNow(12),
    amountPaid: 20000,
    status: 'Partially Paid',
    createdBy: paymentManagerA,
    approvedBy: customerAdminA,
    approvedAt: daysAgo(18),
  });

  const invA3 = await createInv({
    invoiceNumber: `INV-${year}-0003`,
    org: orgA,
    order: ordA3,
    invoiceDate: daysAgo(25),
    dueDate: daysAgo(5),
    amountPaid: 0,
    status: 'Overdue',
    createdBy: paymentManagerA,
    approvedBy: customerAdminA,
    approvedAt: daysAgo(24),
  });

  const invB1 = await createInv({
    invoiceNumber: `INV-${year}-0004`,
    org: orgB,
    order: ordB1,
    invoiceDate: daysAgo(33),
    dueDate: daysAgo(18),
    amountPaid: 200000,
    status: 'Partially Paid',
    createdBy: customerAdminB,
    approvedBy: customerAdminB,
    approvedAt: daysAgo(33),
  });

  const invB2 = await createInv({
    invoiceNumber: `INV-${year}-0005`,
    org: orgB,
    order: ordB2,
    invoiceDate: daysAgo(4),
    dueDate: daysFromNow(15),
    amountPaid: 0,
    status: 'Pending Approval',
    createdBy: customerAdminB,
  });

  // Payments
  await Payment.create([
    {
      paymentId: `PAY-${year}-0001`,
      organizationId: orgA._id,
      invoiceId: invA1._id,
      orderId: ordA1._id,
      paymentMode: 'NEFT',
      referenceNumber: 'NEFT2601988412',
      amount: 240000,
      paymentDate: daysAgo(38),
      notes: 'First tranche via HDFC Corporate',
      recordedBy: paymentManagerA._id,
    },
    {
      paymentId: `PAY-${year}-0002`,
      organizationId: orgA._id,
      invoiceId: invA1._id,
      orderId: ordA1._id,
      paymentMode: 'NEFT',
      referenceNumber: 'NEFT2602099123',
      amount: 200000,
      paymentDate: daysAgo(31),
      notes: 'Final settlement for INV-0001',
      recordedBy: paymentManagerA._id,
    },
    {
      paymentId: `PAY-${year}-0003`,
      organizationId: orgA._id,
      invoiceId: invA2._id,
      orderId: ordA2._id,
      paymentMode: 'UPI',
      referenceNumber: 'UTR419822301988',
      amount: 20000,
      paymentDate: daysAgo(12),
      notes: 'Partial UPI settlement',
      recordedBy: paymentManagerA._id,
    },
    {
      paymentId: `PAY-${year}-0004`,
      organizationId: orgB._id,
      invoiceId: invB1._id,
      orderId: ordB1._id,
      paymentMode: 'Cheque',
      referenceNumber: 'CHQ884910',
      amount: 200000,
      paymentDate: daysAgo(21),
      notes: 'ICICI Cheque cleared',
      recordedBy: customerAdminB._id,
    },
  ]);

  // Counters aligned with seeded sequences
  await Counter.create([
    { _id: `ORD-${year}`, seq: 8 },
    { _id: `INV-${year}`, seq: 5 },
    { _id: `PAY-${year}`, seq: 4 },
  ]);

  // Notifications
  await Notification.create([
    {
      organizationId: orgA._id,
      eventType: 'ORDER_APPROVED',
      recipient: '919811122334',
      message: `Hello ABC Fuel Distributors,\nYour order ${ordA4.orderNumber} has been approved.\nOrder Amount: ₹1,80,000\nStatus: Approved\nThank you,\nMadhav Oil Business Portal.`,
      provider: 'simulator',
      providerMessageId: 'sim_wamid_seed_001',
      status: 'simulated',
      relatedEntityType: 'Order',
      relatedEntityId: ordA4._id,
    },
    {
      organizationId: orgA._id,
      eventType: 'PAYMENT_RECORDED',
      recipient: '919811122334',
      message: `Hello ABC Fuel Distributors,\nYour payment has been recorded successfully.\nInvoice: ${invA2.invoiceNumber}\nPayment Mode: UPI\nAmount: ₹20,000\nReference: UTR419822301988\nRemaining Balance: ₹${invA2.balanceDue.toLocaleString('en-IN')}\nThank you,\nMadhav Oil Business Portal.`,
      provider: 'simulator',
      providerMessageId: 'sim_wamid_seed_002',
      status: 'simulated',
      relatedEntityType: 'Invoice',
      relatedEntityId: invA2._id,
    },
    {
      organizationId: orgB._id,
      eventType: 'INVOICE_GENERATED',
      recipient: '919845055667',
      message: `Hello XYZ Transport Solutions,\nInvoice ${invB2.invoiceNumber} has been generated for order ${ordB2.orderNumber}.\nTotal Amount: ₹75,520\nStatus: Pending Approval\nThank you,\nMadhav Oil Business Portal.`,
      provider: 'simulator',
      providerMessageId: 'sim_wamid_seed_003',
      status: 'simulated',
      relatedEntityType: 'Invoice',
      relatedEntityId: invB2._id,
    },
  ]);

  // Audit Logs
  await AuditLog.create([
    {
      userId: platformAdmin._id,
      organizationId: orgA._id,
      action: 'ORG_CREATED',
      entityType: 'Organization',
      entityId: orgA._id.toString(),
      newValues: { name: orgA.name, organizationCode: orgA.organizationCode },
      timestamp: daysAgo(50),
      ipAddress: '127.0.0.1',
    },
    {
      userId: customerAdminA._id,
      organizationId: orgA._id,
      action: 'PERMISSIONS_UPDATED',
      entityType: 'User',
      entityId: orderManagerA._id.toString(),
      oldValues: { canPlaceOrders: false },
      newValues: { canViewOrders: true, canPlaceOrders: true, canApproveOrders: true },
      timestamp: daysAgo(46),
      ipAddress: '127.0.0.1',
    },
    {
      userId: customerAdminA._id,
      organizationId: orgA._id,
      action: 'ORDER_APPROVED',
      entityType: 'Order',
      entityId: ordA4._id.toString(),
      oldValues: { status: 'Pending' },
      newValues: { status: 'Approved', orderNumber: ordA4.orderNumber },
      timestamp: daysAgo(2),
      ipAddress: '127.0.0.1',
    },
    {
      userId: paymentManagerA._id,
      organizationId: orgA._id,
      action: 'PAYMENT_RECORDED',
      entityType: 'Payment',
      entityId: invA2._id.toString(),
      oldValues: { amountPaid: 0 },
      newValues: { amount: 20000, paymentMode: 'UPI', referenceNumber: 'UTR419822301988' },
      timestamp: daysAgo(12),
      ipAddress: '127.0.0.1',
    },
  ]);

  console.log('Seed completed successfully!');
  console.log('Demo Accounts:');
  console.log('  Platform Admin : admin@madhavoil.demo / Admin@123');
  console.log('  Customer Admin A: customer@abc.demo / Customer@123');
  console.log('  Order Manager A : orders@abc.demo / Team@123');
  console.log('  Payment Mgr A   : payments@abc.demo / Team@123');
  console.log('  Customer Admin B: customer@xyz.demo / Customer@123');

  await disconnectDB();
};

seedDatabase().catch(async (err) => {
  console.error('Seed failed:', err);
  await disconnectDB();
  process.exit(1);
});
