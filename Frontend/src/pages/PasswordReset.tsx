import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import api from '../api/axios';

export default function PasswordReset() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setMessage(''); setError('');
    if (token && password !== confirmation) { setError('The passwords do not match.'); return; }
    setLoading(true);
    try {
      if (token) {
        const response = await api.post('/api/auth/password-reset/confirm', { token, newPassword: password });
        setMessage(response.data.message);
      } else {
        const response = await api.post('/api/auth/password-reset/request', { email });
        setMessage(response.data.message);
      }
    } catch (issue) {
      setError(axios.isAxiosError<{ message?: string }>(issue) ? issue.response?.data?.message || 'Could not complete this request.' : 'Could not complete this request.');
    } finally { setLoading(false); }
  };

  return <main className="grid min-h-screen place-items-center bg-[#f8f5ef] px-4 py-10 text-slate-900">
    <section className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-xl sm:p-9">
      <p className="text-center text-xs font-bold uppercase tracking-[.16em] text-emerald-700">AGACIRO account</p>
      <h1 className="mt-2 text-center text-2xl font-bold">{token ? 'Choose a new password' : 'Reset your password'}</h1>
      <p className="mt-2 text-center text-sm leading-6 text-slate-500">{token ? 'Use at least 12 characters with uppercase and lowercase letters, a number, and a symbol.' : 'Enter your account email and we’ll send a one-time reset link if the account exists.'}</p>
      {error && <p role="alert" className="mt-5 rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
      {message && <p role="status" className="mt-5 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">{message}</p>}
      {!message && <form onSubmit={submit} className="mt-5 space-y-4">
        {!token ? <label className="block text-sm font-semibold">Account email<input required type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-3 font-normal" /></label> : <>
          <label className="block text-sm font-semibold">New password<input required type="password" minLength={12} autoComplete="new-password" value={password} onChange={event => setPassword(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-3 font-normal" /></label>
          <label className="block text-sm font-semibold">Confirm new password<input required type="password" minLength={12} autoComplete="new-password" value={confirmation} onChange={event => setConfirmation(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-3 font-normal" /></label>
        </>}
        <button disabled={loading} className="w-full rounded-xl bg-emerald-700 px-4 py-3 font-bold text-white hover:bg-emerald-800 disabled:opacity-50">{loading ? 'Please wait…' : token ? 'Change password' : 'Send reset link'}</button>
      </form>}
      <Link to="/login" className="mt-5 block text-center text-sm font-semibold text-emerald-800 hover:underline">Back to sign in</Link>
    </section>
  </main>;
}
