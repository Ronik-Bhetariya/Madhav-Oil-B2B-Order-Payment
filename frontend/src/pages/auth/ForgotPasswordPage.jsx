import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { ArrowLeft, KeyRound, Mail } from 'lucide-react';
import api, { extractErrorMessage } from '../../services/api';

export const ForgotPasswordPage = () => {
  const [searchParams] = useSearchParams();
  const urlToken = searchParams.get('token') || '';

  const [step, setStep] = useState(urlToken ? 'reset' : 'request'); // request | reset | done
  const [simToken, setSimToken] = useState('');
  const [requestSent, setRequestSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const reqForm = useForm({ defaultValues: { email: '' } });
  const resetForm = useForm({ defaultValues: { token: urlToken, newPassword: '' } });

  useEffect(() => {
    if (urlToken) {
      resetForm.setValue('token', urlToken);
      setStep('reset');
    }
  }, [urlToken, resetForm]);

  const handleRequest = async (values) => {
    setLoading(true);
    try {
      const res = await api.post('/auth/forgot-password', values);
      toast.success(res.data.message);
      if (res.data.data?.simulatedResetToken) {
        setSimToken(res.data.data.simulatedResetToken);
        resetForm.setValue('token', res.data.data.simulatedResetToken);
        setStep('reset');
      } else {
        setRequestSent(true);
      }
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (values) => {
    setLoading(true);
    try {
      const res = await api.post('/auth/reset-password', values);
      toast.success(res.data.message);
      setStep('done');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-sm p-8">
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-navy-800 mb-6"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
        </Link>

        <h1 className="text-2xl font-bold text-slate-900">Password Recovery</h1>
        <p className="text-sm text-slate-500 mt-1">
          {step === 'request'
            ? 'Enter your registered email to receive password reset instructions.'
            : step === 'reset'
            ? 'Enter the reset token from your email and choose a strong new password.'
            : 'Your password has been updated successfully.'}
        </p>

        {step === 'request' && (
          <form onSubmit={reqForm.handleSubmit(handleRequest)} className="mt-6 space-y-4">
            {requestSent && (
              <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
                If an active account exists for that email, password reset instructions have been sent.
                Check your inbox.
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  {...reqForm.register('email', { required: 'Email is required' })}
                  className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy-500/20 focus:border-navy-700"
                  placeholder="user@company.demo"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 bg-navy-800 hover:bg-navy-900 text-white text-sm font-semibold rounded-lg disabled:opacity-60"
            >
              {loading ? 'Sending...' : 'Send Reset Instructions'}
            </button>
          </form>
        )}

        {step === 'reset' && (
          <form onSubmit={resetForm.handleSubmit(handleReset)} className="mt-6 space-y-4">
            {simToken && (
              <div className="p-3 rounded-lg bg-sky-50 border border-sky-200 text-xs text-sky-900">
                <p className="font-semibold">Simulated Dev Reset Token:</p>
                <p className="font-mono break-all mt-1">{simToken}</p>
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Reset Token
              </label>
              <input
                type="text"
                {...resetForm.register('token', { required: 'Token is required' })}
                className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                New Password (min 8 chars)
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  {...resetForm.register('newPassword', {
                    required: 'New password is required',
                    minLength: { value: 8, message: 'Minimum 8 characters' },
                  })}
                  className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-200 rounded-lg"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 bg-navy-800 hover:bg-navy-900 text-white text-sm font-semibold rounded-lg disabled:opacity-60"
            >
              {loading ? 'Updating...' : 'Reset Password'}
            </button>
          </form>
        )}

        {step === 'done' && (
          <div className="mt-6">
            <Link
              to="/login"
              className="block w-full text-center py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg"
            >
              Proceed to Sign In
            </Link>
          </div>
        )}
      </div>
    </div>
  );
};
