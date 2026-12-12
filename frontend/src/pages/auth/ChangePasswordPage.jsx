import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { KeyRound } from 'lucide-react';
import api, { extractErrorMessage } from '../../services/api';

export const ChangePasswordPage = () => {
  const [saving, setSaving] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm();

  const newPassword = watch('newPassword');

  const onSubmit = async (values) => {
    setSaving(true);
    try {
      const res = await api.post('/auth/change-password', {
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      toast.success(res.data.message);
      reset();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-lg space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Change Password</h1>
        <p className="text-sm text-slate-500 mt-1">
          Updating your password invalidates all prior refresh sessions.
        </p>
      </div>

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4"
      >
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Current Password
          </label>
          <input
            type="password"
            {...register('currentPassword', { required: 'Current password is required' })}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
          {errors.currentPassword && (
            <p className="text-xs text-rose-600 mt-1">{errors.currentPassword.message}</p>
          )}
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            New Password
          </label>
          <input
            type="password"
            {...register('newPassword', {
              required: 'New password is required',
              minLength: { value: 8, message: 'Password must be at least 8 characters' },
            })}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
          {errors.newPassword && (
            <p className="text-xs text-rose-600 mt-1">{errors.newPassword.message}</p>
          )}
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Confirm New Password
          </label>
          <input
            type="password"
            {...register('confirmPassword', {
              required: 'Please confirm your new password',
              validate: (val) => val === newPassword || 'Passwords do not match',
            })}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
          {errors.confirmPassword && (
            <p className="text-xs text-rose-600 mt-1">{errors.confirmPassword.message}</p>
          )}
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-navy-800 hover:bg-navy-900 text-white text-sm font-semibold rounded-lg disabled:opacity-60"
        >
          <KeyRound className="w-4 h-4" />
          {saving ? 'Updating...' : 'Update Password'}
        </button>
      </form>
    </div>
  );
};
