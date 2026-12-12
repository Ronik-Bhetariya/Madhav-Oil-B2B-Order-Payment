import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { ArrowLeft, Building2 } from 'lucide-react';
import api, { extractErrorMessage } from '../../services/api';

export const CreateOrganizationPage = () => {
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [createAdminNow, setCreateAdminNow] = useState(true);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    defaultValues: {
      status: 'active',
    },
  });

  const onSubmit = async (values) => {
    setSubmitting(true);
    try {
      const payload = {
        name: values.name,
        organizationCode: values.organizationCode,
        contactPerson: values.contactPerson,
        email: values.email,
        phone: values.phone,
        address: values.address,
        gstin: values.gstin || '',
        status: values.status,
      };

      if (createAdminNow) {
        payload.customerAdmin = {
          name: values.adminName,
          email: values.adminEmail,
          password: values.adminPassword,
          phone: values.phone,
        };
      }

      const res = await api.post('/organizations', payload);
      toast.success(`Organization "${res.data.data.name}" created!`);
      navigate(`/organizations/${res.data.data._id}`);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <Link
          to="/organizations"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-navy-800 mb-3"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Organizations
        </Link>
        <h1 className="text-2xl font-bold text-slate-900">Create Customer Organization</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Provision a new isolated B2B tenant and optionally assign its Customer Admin.
        </p>
      </div>

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-6"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Organization Name *
            </label>
            <input
              type="text"
              placeholder="e.g. Bharat Logistics Pvt Ltd"
              {...register('name', { required: 'Organization name is required' })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
            {errors.name && <p className="text-xs text-rose-600 mt-1">{errors.name.message}</p>}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Unique Organization Code *
            </label>
            <input
              type="text"
              placeholder="e.g. BLR-LOG"
              {...register('organizationCode', { required: 'Organization code is required' })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg uppercase font-mono"
            />
            {errors.organizationCode && (
              <p className="text-xs text-rose-600 mt-1">{errors.organizationCode.message}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              GSTIN (Optional)
            </label>
            <input
              type="text"
              placeholder="27AABCA1234F1Z5"
              {...register('gstin')}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg uppercase font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Primary Contact Person *
            </label>
            <input
              type="text"
              {...register('contactPerson', { required: 'Contact person is required' })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Organization Email *
            </label>
            <input
              type="email"
              {...register('email', { required: 'Email is required' })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Phone (WhatsApp Alerts) *
            </label>
            <input
              type="text"
              placeholder="+91 98111 22334"
              {...register('phone', { required: 'Phone is required' })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
            <select
              {...register('status')}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Billing Address *
            </label>
            <textarea
              rows={2}
              {...register('address', { required: 'Billing address is required' })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
        </div>

        <div className="border-t border-slate-200 pt-5">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={createAdminNow}
              onChange={(e) => setCreateAdminNow(e.target.checked)}
              className="rounded border-slate-300 text-navy-700 focus:ring-navy-600"
            />
            <span className="text-sm font-semibold text-slate-800">
              Create & assign initial Customer Admin account now
            </span>
          </label>

          {createAdminNow && (
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Admin Name *
                </label>
                <input
                  type="text"
                  {...register('adminName', { required: createAdminNow && 'Admin name required' })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Admin Email *
                </label>
                <input
                  type="email"
                  {...register('adminEmail', { required: createAdminNow && 'Admin email required' })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Initial Password *
                </label>
                <input
                  type="password"
                  {...register('adminPassword', {
                    required: createAdminNow && 'Password required',
                    minLength: { value: 8, message: 'Min 8 characters' },
                  })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                />
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-3">
          <Link
            to="/organizations"
            className="btn-ghost"
          >
            Cancel
          </Link>
          <button type="submit" disabled={submitting} className="btn-primary">
            <Building2 className="w-4 h-4" />
            {submitting ? 'Creating...' : 'Create Organization'}
          </button>
        </div>
      </form>
    </div>
  );
};
