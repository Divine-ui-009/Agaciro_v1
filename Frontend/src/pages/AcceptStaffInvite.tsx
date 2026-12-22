import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiErrorMessage } from '../api/errorMessage';
import Logo from '../assets/logo.png';

export default function AcceptStaffInvite() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { acceptStaffInvite, authReady } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const token = params.get('token') || '';

  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setError('');
    if (!token) { setError('This invitation link is missing its setup code. Ask the super admin to send a new one.'); return; }
    const strongPassword = newPassword.length >= 12 && /[a-z]/.test(newPassword) && /[A-Z]/.test(newPassword) && /\d/.test(newPassword) && /[^A-Za-z0-9]/.test(newPassword);
    if (!currentPassword) { setError('Enter the password you used to create this account.'); return; }
    if (!strongPassword) { setError('Choose at least 12 characters, including uppercase and lowercase letters, a number, and a symbol.'); return; }
    if (newPassword === currentPassword) { setError('Choose a new password that is different from your current password.'); return; }
    if (newPassword !== confirmPassword) { setError('The new passwords do not match.'); return; }
    setLoading(true);
    try { await acceptStaffInvite(token, currentPassword, newPassword); navigate('/admin/dashboard', { replace: true }); }
    catch (err) { setError(apiErrorMessage(err, 'This invitation could not be accepted.')); }
    finally { setLoading(false); }
  };

  return <main className="flex min-h-screen items-center justify-center bg-[#f8f5ef] px-4 py-10">
    <section className="w-full max-w-md rounded-3xl border border-white bg-white p-6 shadow-xl shadow-slate-900/5 sm:p-9">
      <img src={Logo} alt="Agaciro Ventures" className="mx-auto mb-5 h-16 w-16 rounded-2xl object-contain p-2 shadow-sm" />
      <p className="text-center text-[10px] font-bold uppercase tracking-[.18em] text-emerald-700">Staff account setup</p>
      <h1 className="mt-2 text-center text-2xl font-bold tracking-tight">Accept your invitation</h1>
      <p className="mt-2 text-center text-sm leading-6 text-slate-500">Verify your account with the password you used when you registered. Then set a new strong password to activate stock manager access. This setup link expires after 24 hours.</p>
      {!token && <p role="alert" className="mt-5 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">This invitation link is missing its setup code. Ask the super admin to create a new one.</p>}
      {error && <p role="alert" className="mt-5 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
      <form onSubmit={submit} className="mt-6 space-y-4">
        <label className="block text-sm font-medium text-slate-700">Current account password<input type="password" autoComplete="current-password" required value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10" /></label>
        <label className="block text-sm font-medium text-slate-700">New strong password<input type="password" autoComplete="new-password" minLength={12} required value={newPassword} onChange={e => setNewPassword(e.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10" /><span className="mt-1 block text-xs font-normal text-slate-500">At least 12 characters with uppercase, lowercase, a number, and a symbol.</span></label>
        <label className="block text-sm font-medium text-slate-700">Confirm new password<input type="password" autoComplete="new-password" minLength={12} required value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10" /></label>
        <button disabled={loading || !authReady || !token} className="w-full rounded-xl bg-emerald-700 px-4 py-3 font-semibold text-white hover:bg-emerald-800 disabled:opacity-50">{loading ? 'Setting up account…' : !authReady ? 'Loading…' : 'Activate stock manager account'}</button>
      </form>
      <p className="mt-5 text-center text-sm text-slate-500"><Link to="/shop" className="font-semibold text-emerald-700 hover:text-emerald-800">Browse shop products</Link></p>
    </section>
  </main>;
}
