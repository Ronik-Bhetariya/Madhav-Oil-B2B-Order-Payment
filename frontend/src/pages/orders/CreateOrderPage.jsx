import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { ArrowLeft, Plus, Trash2, ShoppingBag } from 'lucide-react';
import api, { extractErrorMessage } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { formatINR, roundMoney } from '../../utils/currency';

const emptyItem = () => ({
  itemName: '',
  description: '',
  quantity: 100,
  unit: 'Liters',
  unitPrice: 90,
  taxRate: 0,
});

export const CreateOrderPage = () => {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const { user } = useAuth();
  const navigate = useNavigate();

  const [orgs, setOrgs] = useState([]);
  const [organizationId, setOrganizationId] = useState('');
  const [items, setItems] = useState([emptyItem()]);
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(isEdit);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (user?.role === 'platform_admin' && !isEdit) {
      api
        .get('/organizations', { params: { status: 'active', limit: 100 } })
        .then((res) => {
          const list = res.data.data || [];
          setOrgs(list);
          if (list.length > 0) setOrganizationId(list[0]._id);
        })
        .catch(() => {});
    }
  }, [user, isEdit]);

  useEffect(() => {
    if (!isEdit) return;
    api
      .get(`/orders/${id}`)
      .then((res) => {
        const order = res.data.data;
        if (order.status !== 'Pending') {
          toast.error('Only Pending orders can be edited');
          navigate(`/orders/${id}`);
          return;
        }
        setItems(
          order.items.map((i) => ({
            itemName: i.itemName,
            description: i.description || '',
            quantity: i.quantity,
            unit: i.unit || 'Liters',
            unitPrice: i.unitPrice,
            taxRate: i.taxRate || 0,
          }))
        );
        setNotes(order.notes || '');
      })
      .catch((err) => {
        toast.error(extractErrorMessage(err));
        navigate('/orders');
      })
      .finally(() => setLoading(false));
  }, [id, isEdit, navigate]);

  const updateItem = (idx, field, val) => {
    setItems((prev) => prev.map((item, i) => (i === idx ? { ...item, [field]: val } : item)));
  };

  const addItem = () => setItems((prev) => [...prev, emptyItem()]);

  const removeItem = (idx) => {
    if (items.length === 1) return;
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const computed = items.reduce(
    (acc, item) => {
      const qty = Number(item.quantity) || 0;
      const price = Number(item.unitPrice) || 0;
      const taxRate = Number(item.taxRate) || 0;
      const sub = roundMoney(qty * price);
      const tax = roundMoney((sub * taxRate) / 100);
      return {
        subtotal: roundMoney(acc.subtotal + sub),
        taxAmount: roundMoney(acc.taxAmount + tax),
        totalAmount: roundMoney(acc.totalAmount + sub + tax),
      };
    },
    { subtotal: 0, taxAmount: 0, totalAmount: 0 }
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = {
        items: items.map((i) => ({
          itemName: i.itemName,
          description: i.description,
          quantity: Number(i.quantity),
          unit: i.unit,
          unitPrice: Number(i.unitPrice),
          taxRate: Number(i.taxRate || 0),
        })),
        notes,
        ...(user?.role === 'platform_admin' && !isEdit ? { organizationId } : {}),
      };

      if (isEdit) {
        await api.patch(`/orders/${id}`, payload);
        toast.success('Order updated successfully');
        navigate(`/orders/${id}`);
      } else {
        const res = await api.post('/orders', payload);
        toast.success(`Order ${res.data.data.orderNumber} created`);
        navigate(`/orders/${res.data.data._id}`);
      }
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="h-64 bg-white rounded-xl border border-slate-200 animate-pulse" />;
  }

  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <Link
          to={isEdit ? `/orders/${id}` : '/orders'}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-navy-800 mb-3"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back
        </Link>
        <h1 className="text-2xl font-bold text-slate-900">
          {isEdit ? 'Edit Pending Order' : 'Create B2B Fuel Order'}
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Add itemized fuel/lubricant line items. Totals are verified server-side on submission.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-6"
      >
        {user?.role === 'platform_admin' && !isEdit && (
          <div className="max-w-md">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Customer Organization *
            </label>
            <select
              required
              value={organizationId}
              onChange={(e) => setOrganizationId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              {orgs.map((o) => (
                <option key={o._id} value={o._id}>
                  {o.name} ({o.organizationCode})
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Order Line Items</h3>
            <button
              type="button"
              onClick={addItem}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-navy-700 bg-navy-50 hover:bg-navy-100 rounded-lg"
            >
              <Plus className="w-3.5 h-3.5" /> Add Item
            </button>
          </div>

          <div className="space-y-3">
            {items.map((item, idx) => {
              const lineSub = roundMoney((Number(item.quantity) || 0) * (Number(item.unitPrice) || 0));
              const lineTax = roundMoney((lineSub * (Number(item.taxRate) || 0)) / 100);
              const lineTotal = roundMoney(lineSub + lineTax);

              return (
                <div
                  key={idx}
                  className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
                >
                  <div className="md:col-span-3">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Item Name *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. High Speed Diesel"
                      value={item.itemName}
                      onChange={(e) => updateItem(idx, 'itemName', e.target.value)}
                      className="w-full px-2.5 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Description
                    </label>
                    <input
                      type="text"
                      placeholder="Optional specs"
                      value={item.description}
                      onChange={(e) => updateItem(idx, 'description', e.target.value)}
                      className="w-full px-2.5 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                    />
                  </div>
                  <div className="md:col-span-1">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Qty *
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      value={item.quantity}
                      onChange={(e) => updateItem(idx, 'quantity', e.target.value)}
                      className="w-full px-2.5 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                    />
                  </div>
                  <div className="md:col-span-1">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Unit
                    </label>
                    <input
                      type="text"
                      value={item.unit}
                      onChange={(e) => updateItem(idx, 'unit', e.target.value)}
                      className="w-full px-2.5 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Unit Price (₹) *
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      required
                      value={item.unitPrice}
                      onChange={(e) => updateItem(idx, 'unitPrice', e.target.value)}
                      className="w-full px-2.5 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                    />
                  </div>
                  <div className="md:col-span-1">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Tax %
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      max="100"
                      value={item.taxRate}
                      onChange={(e) => updateItem(idx, 'taxRate', e.target.value)}
                      className="w-full px-2.5 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                    />
                  </div>
                  <div className="md:col-span-2 flex items-center justify-between gap-2">
                    <div>
                      <p className="text-[11px] text-slate-500">Line Total</p>
                      <p className="text-sm font-bold text-slate-900">{formatINR(lineTotal)}</p>
                    </div>
                    <button
                      type="button"
                      disabled={items.length === 1}
                      onClick={() => removeItem(idx)}
                      className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg disabled:opacity-30"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 border-t border-slate-200 pt-5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Delivery / Order Notes
            </label>
            <textarea
              rows={3}
              placeholder="Delivery instructions, tanker bay details, or purchase ref..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>

          <div className="bg-slate-50 rounded-xl border border-slate-200 p-4 space-y-2">
            <div className="flex justify-between text-sm text-slate-600">
              <span>Subtotal</span>
              <span className="font-medium text-slate-900">{formatINR(computed.subtotal)}</span>
            </div>
            <div className="flex justify-between text-sm text-slate-600">
              <span>Tax Amount</span>
              <span className="font-medium text-slate-900">{formatINR(computed.taxAmount)}</span>
            </div>
            <div className="flex justify-between text-base font-bold text-navy-900 border-t border-slate-200 pt-2">
              <span>Grand Total</span>
              <span>{formatINR(computed.totalAmount)}</span>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-3">
          <Link
            to="/orders"
            className="px-4 py-2 text-sm border border-slate-200 rounded-lg hover:bg-slate-50"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-navy-800 hover:bg-navy-900 text-white text-sm font-semibold rounded-lg disabled:opacity-60"
          >
            <ShoppingBag className="w-4 h-4" />
            {submitting ? 'Submitting...' : isEdit ? 'Save Order Changes' : 'Submit Order'}
          </button>
        </div>
      </form>
    </div>
  );
};
