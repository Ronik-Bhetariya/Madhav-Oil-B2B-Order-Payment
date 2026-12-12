import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { ArrowLeft, Edit3, Power, IndianRupee, ShoppingBag, FileText, Users } from 'lucide-react';
import api, { extractErrorMessage } from '../../services/api';
import { StatusBadge } from '../../components/StatusBadge';
import { StatCard } from '../../components/StatCard';
import { Modal } from '../../components/Modal';
import { formatINR } from '../../utils/currency';
import { formatDate } from '../../utils/date';

export const OrganizationDetailsPage = () => {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formState, setFormState] = useState({});

  const fetchDetails = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/organizations/${id}`);
      setData(res.data.data);
      const org = res.data.data.organization;
      setFormState({
        name: org.name,
        contactPerson: org.contactPerson,
        email: org.email,
        phone: org.phone,
        address: org.address,
        gstin: org.gstin || '',
        customerAdminId: org.customerAdminId?._id || '',
      });
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchDetails();
  }, [fetchDetails]);

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put(`/organizations/${id}`, {
        ...formState,
        customerAdminId: formState.customerAdminId || null,
      });
      toast.success('Organization updated');
      setEditOpen(false);
      fetchDetails();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async () => {
    const org = data.organization;
    const nextStatus = org.status === 'active' ? 'inactive' : 'active';
    try {
      await api.patch(`/organizations/${id}/status`, { status: nextStatus });
      toast.success(`Organization ${nextStatus}`);
      fetchDetails();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  if (loading) {
    return <div className="h-64 bg-white rounded-xl border border-slate-200 animate-pulse" />;
  }

  if (!data) {
    return <div className="p-8 bg-white rounded-xl border">Organization not found.</div>;
  }

  const { organization: org, summary, users, recentOrders, recentPayments } = data;

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/organizations"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-navy-800 mb-3"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Organizations
        </Link>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-slate-900">{org.name}</h1>
              <StatusBadge status={org.status} />
            </div>
            <p className="text-sm text-slate-500 mt-1">
              Code: <span className="font-mono font-semibold">{org.organizationCode}</span> •
              GSTIN: {org.gstin || 'Not provided'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setEditOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium border border-slate-200 bg-white rounded-lg hover:bg-slate-50"
            >
              <Edit3 className="w-4 h-4" /> Edit Organization
            </button>
            <button
              type="button"
              onClick={handleToggleStatus}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg border ${
                org.status === 'active'
                  ? 'border-rose-200 text-rose-700 bg-rose-50 hover:bg-rose-100'
                  : 'border-emerald-200 text-emerald-700 bg-emerald-50 hover:bg-emerald-100'
              }`}
            >
              <Power className="w-4 h-4" />
              {org.status === 'active' ? 'Deactivate' : 'Activate'}
            </button>
          </div>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Organization Users" value={summary.userCount} icon={Users} tone="indigo" />
        <StatCard title="Total Orders" value={summary.orderCount} icon={ShoppingBag} tone="navy" />
        <StatCard
          title="Total Invoiced"
          value={formatINR(summary.totalInvoiced)}
          icon={FileText}
          tone="navy"
        />
        <StatCard
          title="Outstanding Balance"
          value={formatINR(summary.totalOutstanding)}
          subtitle={`Collected: ${formatINR(summary.totalPaid)}`}
          icon={IndianRupee}
          tone="amber"
        />
      </div>

      {/* Profile & Customer Admin */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">Organization Profile</h3>
          <div className="text-sm space-y-2">
            <p><span className="text-slate-500">Contact:</span> {org.contactPerson}</p>
            <p><span className="text-slate-500">Email:</span> {org.email}</p>
            <p><span className="text-slate-500">Phone:</span> {org.phone}</p>
            <p><span className="text-slate-500">Address:</span> {org.address}</p>
            <p>
              <span className="text-slate-500">Customer Admin:</span>{' '}
              {org.customerAdminId ? (
                <span className="font-semibold text-navy-800">
                  {org.customerAdminId.name} ({org.customerAdminId.email})
                </span>
              ) : (
                <span className="text-amber-600">Unassigned</span>
              )}
            </p>
          </div>
        </div>

        {/* Users in Org */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900 mb-3">Organization Users ({users.length})</h3>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead>
                <tr className="text-left text-xs uppercase text-slate-500">
                  <th className="py-2 pr-4">Name</th>
                  <th className="py-2 pr-4">Email</th>
                  <th className="py-2 pr-4">Role</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u._id}>
                    <td className="py-2.5 pr-4 font-medium text-slate-900">{u.name}</td>
                    <td className="py-2.5 pr-4 text-slate-600">{u.email}</td>
                    <td className="py-2.5 pr-4 capitalize">{u.role.replace('_', ' ')}</td>
                    <td className="py-2.5">
                      <StatusBadge status={u.isActive ? 'active' : 'inactive'} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Recent Orders & Payments */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900 mb-3">Recent Orders</h3>
          <div className="divide-y divide-slate-100">
            {recentOrders.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">No orders yet.</p>
            ) : (
              recentOrders.map((o) => (
                <Link
                  key={o._id}
                  to={`/orders/${o._id}`}
                  className="py-2.5 flex items-center justify-between hover:bg-slate-50 px-2 rounded"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-800">{o.orderNumber}</p>
                    <p className="text-xs text-slate-500">{formatDate(o.orderDate)}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold">{formatINR(o.totalAmount)}</p>
                    <StatusBadge status={o.status} />
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900 mb-3">Recent Payments</h3>
          <div className="divide-y divide-slate-100">
            {recentPayments.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">No payments recorded yet.</p>
            ) : (
              recentPayments.map((p) => (
                <div key={p._id} className="py-2.5 flex items-center justify-between px-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-800">
                      {p.paymentId} • {p.paymentMode}
                    </p>
                    <p className="text-xs text-slate-500">
                      {p.referenceNumber} • {formatDate(p.paymentDate)}
                    </p>
                  </div>
                  <p className="text-sm font-bold text-emerald-600">{formatINR(p.amount)}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Edit Modal */}
      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit Organization & Customer Admin"
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Name</label>
            <input
              type="text"
              required
              value={formState.name || ''}
              onChange={(e) => setFormState((s) => ({ ...s, name: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Contact Person
              </label>
              <input
                type="text"
                required
                value={formState.contactPerson || ''}
                onChange={(e) => setFormState((s) => ({ ...s, contactPerson: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
              <input
                type="text"
                required
                value={formState.phone || ''}
                onChange={(e) => setFormState((s) => ({ ...s, phone: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
              <input
                type="email"
                required
                value={formState.email || ''}
                onChange={(e) => setFormState((s) => ({ ...s, email: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">GSTIN</label>
              <input
                type="text"
                value={formState.gstin || ''}
                onChange={(e) => setFormState((s) => ({ ...s, gstin: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg uppercase"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Billing Address</label>
            <textarea
              rows={2}
              required
              value={formState.address || ''}
              onChange={(e) => setFormState((s) => ({ ...s, address: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Assign Customer Admin (from Org Users)
            </label>
            <select
              value={formState.customerAdminId || ''}
              onChange={(e) => setFormState((s) => ({ ...s, customerAdminId: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              <option value="">— Unassigned —</option>
              {users.map((u) => (
                <option key={u._id} value={u._id}>
                  {u.name} ({u.email})
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditOpen(false)}
              className="px-4 py-2 text-sm border border-slate-200 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-semibold bg-navy-800 text-white rounded-lg"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
