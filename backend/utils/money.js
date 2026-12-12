/**
 * Precision currency utilities using integer paise/cents arithmetic
 * to avoid IEEE-754 floating-point drift in financial calculations.
 */

export const roundMoney = (value) => {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.round((num + Number.EPSILON) * 100) / 100;
};

export const toPaise = (value) => {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.round((num + Number.EPSILON) * 100);
};

export const fromPaise = (paise) => {
  return Math.round(paise) / 100;
};

export const addMoney = (a, b) => fromPaise(toPaise(a) + toPaise(b));

export const subtractMoney = (a, b) => fromPaise(toPaise(a) - toPaise(b));

export const multiplyMoney = (amount, factor) => {
  const res = Number(amount) * Number(factor);
  return roundMoney(res);
};

export const sumMoney = (values = []) => {
  const totalPaise = values.reduce((acc, v) => acc + toPaise(v), 0);
  return fromPaise(totalPaise);
};

export const calculateOrderTotals = (items = []) => {
  let subtotalPaise = 0;
  let taxPaise = 0;

  const computedItems = items.map((item) => {
    const quantity = Number(item.quantity);
    const unitPrice = roundMoney(item.unitPrice);
    const taxRate = Number(item.taxRate || 0);

    const lineSubtotal = roundMoney(quantity * unitPrice);
    const lineTax = roundMoney((lineSubtotal * taxRate) / 100);
    const lineTotal = addMoney(lineSubtotal, lineTax);

    subtotalPaise += toPaise(lineSubtotal);
    taxPaise += toPaise(lineTax);

    return {
      itemName: String(item.itemName || '').trim(),
      description: String(item.description || '').trim(),
      quantity,
      unit: String(item.unit || 'Liters').trim(),
      unitPrice,
      taxRate,
      lineSubtotal,
      lineTax,
      lineTotal,
    };
  });

  const subtotal = fromPaise(subtotalPaise);
  const taxAmount = fromPaise(taxPaise);
  const totalAmount = fromPaise(subtotalPaise + taxPaise);

  return {
    items: computedItems,
    subtotal,
    taxAmount,
    totalAmount,
  };
};
