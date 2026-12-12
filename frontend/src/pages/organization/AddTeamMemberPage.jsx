import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { ArrowLeft, UserPlus } from 'lucide-react';
import api, { extractErrorMessage } from '../../services/api';
import { PERMISSION_GROUPS } from '../../utils/permissions';

export const AddTeamMemberPage = () => {
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [permissions, setPermissions] = useState({
    canViewOrders: true,
  });

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm();

  const togglePerm = (key) => {
    setPermissions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const applyPreset = (preset) => {
    if (preset === 'order_mgr') {
      setPermissions({
        canViewOrders: true,
        canPlaceOrders: true,
        canEditOrders: true,
        canApproveOrders: false,
        canRejectOrders: false,
        canViewInvoices: true,
      });
    } else if (preset === 'invoice_mgr') {
      setPermissions({
        canViewOrders: true,
        canViewInvoices: true,
        canCreateInvoices: true,
        canApproveInvoices: false,
      });
    } else if (preset === 'payment_mgr') {
      setPermissions({
        canViewInvoices: true,
        canViewPayments: true,
        canRecordPayments: true,
        canViewReports: true,
      });
    } else if (preset === 'viewer') {
      setPermissions({
        canViewOrders: true,
        canViewInvoices: true,
        canViewPayments: true,
        canViewReports: true,
      });
    }
  };

  const onSubmit = async (values) => {
    setSubmitting(true);
    try {
      await api.post('/users', {
        name: values.name,
        email: values.email,
        password: values.password,
        phone: values.phone || '',
        role: 'team_member',
        permissions,
      });
      toast.success(`Team member "${values.name}" added`);
      navigate('/team');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <Link
          to="/team"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-navy-800 mb-3"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Team Management
        </Link>
        <h1 className="text-2xl font-bold text-slate-900">Add Team Member</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Create an organization user and configure granular backend-enforced permissions.
        </p>
      </div>

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-6"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name *</label>
            <input
              type="text"
              {...register('name', { required: 'Full name is required' })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
            {errors.name && <p className="text-xs text-rose-600 mt-1">{errors.name.message}</p>}
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Email *</label>
            <input
              type="email"
              {...register('email', { required: 'Email is required' })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
            {errors.email && <p className="text-xs text-rose-600 mt-1">{errors.email.message}</p>}
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Initial Password (min 8 chars) *
            </label>
            <input
              type="password"
              {...register('password', {
                required: 'Password is required',
                minLength: { value: 8, message: 'Min 8 characters' },
              })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
            {errors.password && (
              <p className="text-xs text-rose-600 mt-1">{errors.password.message}</p>
            )}
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
            <input
              type="text"
              placeholder="+91 98..."
              {...register('phone')}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
        </div>

        {/* Presets */}
        <div className="border-t border-slate-200 pt-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Granular Permissions</h3>
              <p className="text-xs text-slate-500">
                Select permissions individually or start from a role template.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => applyPreset('order_mgr')}
                className="px-2.5 py-1 text-xs font-medium border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                Order Placer
              </button>
              <button
                type="button"
                onClick={() => applyPreset('invoice_mgr')}
                className="px-2.5 py-1 text-xs font-medium border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                Invoice Manager
              </button>
              <button
                type="button"
                onClick={() => applyPreset('payment_mgr')}
                className="px-2.5 py-1 text-xs font-medium border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                Payment Manager
              </button>
              <button
                type="button"
                onClick={() => applyPreset('viewer')}
                className="px-2.5 py-1 text-xs font-medium border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                Read-only Viewer
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {PERMISSION_GROUPS.map((group) => (
              <div key={group.group} className="p-4 rounded-xl border border-slate-200 bg-slate-50/70">
                <p className="text-xs font-bold uppercase tracking-wider text-navy-800 mb-3">
                  {group.group}
                </p>
                <div className="space-y-2.5">
                  {group.items.map((item) => (
                    <label key={item.key} className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(permissions[item.key])}
                        onChange={() => togglePerm(item.key)}
                        className="mt-0.5 rounded border-slate-300 text-navy-700 focus:ring-navy-600"
                      />
                      <div>
                        <p className="text-xs font-semibold text-slate-800">{item.label}</p>
                        <p className="text-[11px] text-slate-500">{item.desc}</p>
                      </div>
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex justify-end gap-3">
          <Link
            to="/team"
            className="px-4 py-2 text-sm border border-slate-200 rounded-lg hover:bg-slate-50"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-navy-800 hover:bg-navy-900 text-white text-sm font-semibold rounded-lg disabled:opacity-60"
          >
            <UserPlus className="w-4 h-4" />
            {submitting ? 'Creating...' : 'Create Team Member'}
          </button>
        </div>
      </form>
    </div>
  );
};
