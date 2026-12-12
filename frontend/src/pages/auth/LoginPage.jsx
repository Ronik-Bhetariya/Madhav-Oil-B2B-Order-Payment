import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Droplets, Lock, Mail } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { extractErrorMessage } from '../../services/api';
import { getDefaultHomeRoute } from '../../utils/permissions';

const DEMO_ACCOUNTS = [
  { label: 'Platform Admin', email: 'admin@madhavoil.demo', pass: 'Admin@123' },
  { label: 'Customer Admin', email: 'customer@abc.demo', pass: 'Customer@123' },
  { label: 'Orders', email: 'orders@abc.demo', pass: 'Team@123' },
  { label: 'Payments', email: 'payments@abc.demo', pass: 'Team@123' },
];

export const LoginPage = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm({ defaultValues: { email: '', password: '' } });

  const onSubmit = async (values) => {
    setSubmitting(true);
    try {
      const loggedUser = await login(values.email, values.password);
      toast.success(`Welcome, ${loggedUser.name.split(' ')[0]}`);
      navigate(getDefaultHomeRoute(loggedUser), { replace: true });
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Invalid email or password'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      <div className="hidden lg:flex flex-col justify-between bg-navy-900 text-white p-12">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-brand-orange flex items-center justify-center">
            <Droplets className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xl font-bold">Madhav Oil</p>
            <p className="text-sm text-blue-200">Order & payment portal</p>
          </div>
        </div>
        <div className="my-auto">
          <h1 className="text-4xl font-bold leading-tight">Simple B2B orders, invoices and payments.</h1>
          <p className="mt-4 text-blue-100 max-w-md">
            Place an order, approve it, raise an invoice, record UPI / NEFT / Cheque / Cash, and see
            what is still due.
          </p>
          <div className="mt-8 flex gap-2">
            <span className="h-1.5 w-16 rounded-full bg-navy-600" />
            <span className="h-1.5 w-16 rounded-full bg-white" />
            <span className="h-1.5 w-16 rounded-full bg-brand-orange" />
          </div>
        </div>
      </div>

      <div className="flex items-center justify-center p-6 sm:p-12 bg-[#f4f7fb]">
        <div className="w-full max-w-md space-y-5">
          <div className="lg:hidden flex items-center gap-2 mb-2">
            <div className="w-9 h-9 rounded-lg bg-brand-orange flex items-center justify-center text-white">
              <Droplets className="w-5 h-5" />
            </div>
            <p className="font-bold text-navy-900">Madhav Oil</p>
          </div>

          <div className="card p-8">
            <h2 className="text-2xl font-bold text-navy-900">Sign in</h2>
            <p className="text-sm text-slate-500 mt-1">Use your work email.</p>

            <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
              <div>
                <label className="label">Email</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    className="input pl-9"
                    placeholder="you@company.com"
                    {...register('email', { required: 'Email is required' })}
                  />
                </div>
                {errors.email && <p className="text-xs text-rose-600 mt-1">{errors.email.message}</p>}
              </div>
              <div>
                <div className="flex justify-between mb-1.5">
                  <label className="text-xs font-semibold text-slate-700">Password</label>
                  <Link to="/forgot-password" className="text-xs font-medium text-navy-600 hover:underline">
                    Forgot?
                  </Link>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    className="input pl-9"
                    {...register('password', { required: 'Password is required' })}
                  />
                </div>
                {errors.password && (
                  <p className="text-xs text-rose-600 mt-1">{errors.password.message}</p>
                )}
              </div>
              <button type="submit" disabled={submitting} className="btn-primary w-full">
                {submitting ? 'Signing in…' : 'Sign in'}
              </button>
            </form>
          </div>

          <div className="card p-4">
            <p className="text-xs font-semibold text-slate-500 mb-2">Demo logins — click to fill</p>
            <div className="flex flex-wrap gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => {
                    setValue('email', acc.email);
                    setValue('password', acc.pass);
                  }}
                  className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 hover:border-brand-orange hover:text-brand-orange"
                >
                  {acc.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
