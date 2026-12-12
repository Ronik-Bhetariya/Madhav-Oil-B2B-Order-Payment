import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatDate } from './date';

const pdfMoney = (val) => {
  const num = Number(val || 0);
  return `INR ${num.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

export const generateInvoicePdf = (invoice) => {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header Banner
  doc.setFillColor(11, 58, 130);
  doc.rect(0, 0, pageWidth, 88, 'F');
  doc.setFillColor(243, 111, 33);
  doc.rect(0, 88, pageWidth, 8, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text('MADHAV OIL BUSINESS PORTAL', 40, 38);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text('Multi-Tenant B2B Fuel & Fleet Settlement Invoice', 40, 56);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('TAX INVOICE', pageWidth - 40, 38, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(invoice.invoiceNumber, pageWidth - 40, 56, { align: 'right' });

  // Customer & Invoice Metadata
  const customer = invoice.customerDetails || {};
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('BILL TO:', 40, 118);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(customer.name || invoice.organizationId?.name || 'Customer Organization', 40, 134);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  const addressLines = doc.splitTextToSize(customer.address || '', 260);
  doc.text(addressLines, 40, 149);
  const nextY = 149 + addressLines.length * 12 + 4;
  if (customer.gstin) doc.text(`GSTIN: ${customer.gstin}`, 40, nextY);
  if (customer.email) doc.text(`Email: ${customer.email}`, 40, nextY + 14);
  if (customer.phone) doc.text(`Phone: ${customer.phone}`, 40, nextY + 28);

  // Right Metadata Box
  const metaX = pageWidth - 220;
  doc.setFont('helvetica', 'bold');
  doc.text('INVOICE DETAILS:', metaX, 118);
  doc.setFont('helvetica', 'normal');
  doc.text(`Invoice Number: ${invoice.invoiceNumber}`, metaX, 134);
  doc.text(`Order Ref: ${invoice.orderId?.orderNumber || '—'}`, metaX, 148);
  doc.text(`Invoice Date: ${formatDate(invoice.invoiceDate)}`, metaX, 162);
  doc.text(`Due Date: ${formatDate(invoice.dueDate)}`, metaX, 176);
  doc.text(`Status: ${invoice.status}`, metaX, 190);

  const tableStartY = Math.max(nextY + 48, 220);

  autoTable(doc, {
    startY: tableStartY,
    head: [['#', 'Item & Description', 'Qty', 'Unit Price', 'Tax %', 'Line Total']],
    body: (invoice.items || []).map((item, idx) => [
      idx + 1,
      item.description ? `${item.itemName}\n${item.description}` : item.itemName,
      `${item.quantity} ${item.unit || ''}`,
      pdfMoney(item.unitPrice),
      `${item.taxRate || 0}%`,
      pdfMoney(item.lineTotal),
    ]),
    styles: {
      fontSize: 9,
      cellPadding: 7,
      textColor: [15, 23, 42],
    },
    headStyles: {
      fillColor: [29, 53, 102],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: 28 },
      2: { halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'right' },
      5: { halign: 'right', fontStyle: 'bold' },
    },
  });

  let y = doc.lastAutoTable.finalY + 22;
  const summaryX = pageWidth - 230;

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text('Subtotal:', summaryX, y);
  doc.text(pdfMoney(invoice.subtotal), pageWidth - 40, y, { align: 'right' });

  y += 16;
  doc.text('Tax Amount:', summaryX, y);
  doc.text(pdfMoney(invoice.taxAmount), pageWidth - 40, y, { align: 'right' });

  y += 18;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Total Amount:', summaryX, y);
  doc.text(pdfMoney(invoice.totalAmount), pageWidth - 40, y, { align: 'right' });

  y += 16;
  doc.setTextColor(22, 163, 74);
  doc.text('Amount Paid:', summaryX, y);
  doc.text(pdfMoney(invoice.amountPaid), pageWidth - 40, y, { align: 'right' });

  y += 16;
  doc.setTextColor(invoice.balanceDue > 0 ? 220 : 15, invoice.balanceDue > 0 ? 38 : 23, 38);
  doc.text('Balance Due:', summaryX, y);
  doc.text(pdfMoney(invoice.balanceDue), pageWidth - 40, y, { align: 'right' });

  if (invoice.payments && invoice.payments.length > 0) {
    doc.setTextColor(15, 23, 42);
    y += 28;
    doc.setFontSize(10.5);
    doc.text('Payment History', 40, y);

    autoTable(doc, {
      startY: y + 8,
      head: [['Payment ID', 'Date', 'Mode', 'UTR / Reference', 'Amount']],
      body: invoice.payments.map((p) => [
        p.paymentId,
        formatDate(p.paymentDate),
        p.paymentMode,
        p.referenceNumber,
        pdfMoney(p.amount),
      ]),
      styles: { fontSize: 8.5, cellPadding: 6 },
      headStyles: { fillColor: [51, 65, 85], textColor: [255, 255, 255] },
      columnStyles: { 4: { halign: 'right', fontStyle: 'bold' } },
    });
  }

  doc.setTextColor(100, 116, 139);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(
    'Generated by Madhav Oil Business Portal | System-verified B2B Financial Record',
    40,
    doc.internal.pageSize.getHeight() - 30
  );

  doc.save(`${invoice.invoiceNumber}.pdf`);
};
