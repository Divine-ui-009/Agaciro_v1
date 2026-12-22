import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import AdminSideNav from '../../components/AdminSideNav';
import { apiErrorMessage } from '../../api/errorMessage';

type ManagedUser = { _id: string; id: string; userName: string; email: string; phone?: string; role: 'admin' | 'customer'; isSuperAdmin: boolean; staffStatus: 'none' | 'invited' | 'active' | 'revoked'; staffInviteExpiresAt?: string; createdAt: string };

export default function AdminUsers() {
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try { const response = await api.get('/api/auth/users'); setUsers(response.data); setError(''); }
    catch (err) { setError(apiErrorMessage(err, 'Could not load users.')); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void loadUsers(); }, [loadUsers]);

  const invite = async (person: ManagedUser) => {
    setSaving(true); setMessage(''); setError('');
    try {
      const response = await api.post('/api/auth/users/invite-stock-manager', { email: person.email });
      setMessage(response.data.message || `Invitation sent to ${person.email}.`);
      await loadUsers();
    } catch (err) { setError(apiErrorMessage(err, 'Could not create the staff invitation.')); }
    finally { setSaving(false); }
  };

  const revoke = async (person: ManagedUser) => {
    if (!window.confirm(`Revoke stock access for ${person.userName}? Their current session will end.`)) return;
    setSaving(true); setMessage(''); setError('');
    try {
      await api.put(`/api/auth/users/${person.id || person._id}/role`, { role: 'customer' });
      setMessage(`${person.userName}'s stock access was revoked.`);
      await loadUsers();
    } catch (err) { setError(apiErrorMessage(err, 'Could not revoke this account.')); }
    finally { setSaving(false); }
  };

  const badge = (person: ManagedUser) => person.isSuperAdmin ? 'Super admin' : person.role === 'admin' ? 'Stock manager' : person.staffStatus === 'invited' ? 'Invitation pending' : person.staffStatus === 'revoked' ? 'Access revoked' : 'Customer';

  return <div className="min-h-screen bg-[#f8f5ef] pb-20 text-slate-900 lg:ml-64 lg:pb-0">
    <AdminSideNav active="users" />
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 shadow-sm backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <div><p className="text-[10px] font-bold uppercase tracking-[.16em] text-emerald-700">Access control</p><h1 className="text-xl font-bold tracking-tight sm:text-2xl">Users & roles</h1></div>
        <button onClick={() => navigate('/admin/stock-history')} className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">Activity history</button>
      </div>
    </header>
    <main className="mx-auto max-w-7xl space-y-5 p-4 sm:p-6 lg:p-8">
      <section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm leading-6 text-emerald-950 sm:p-5">
        Invite trusted staff from their registered customer account. The email link asks them to verify their current password and set a new strong one; stock access starts only after acceptance. Customers and people with pending invitations can browse shop products, but never see stock quantities.
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 text-sm leading-6 text-slate-600 shadow-sm sm:p-5">
        <h2 className="font-semibold text-slate-900">Invite a registered customer</h2>
        <p className="mt-1">Staff must first create a customer account. Send their invitation from the account list below. We email a one-time acceptance link to the registered address; the person verifies their current password and then chooses a new strong password. Invitation links expire after 24 hours.</p>
      </section>

      {(message || error) && <div role="status" className={`rounded-xl p-3 text-sm ${error ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-800'}`}>{error || message}</div>}

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-4 py-4 sm:px-5"><h2 className="font-semibold">Accounts</h2><p className="mt-1 text-sm text-slate-500">Registered customers can browse products. Only invited staff who accept can access inventory.</p></div>
        {loading ? <p className="p-8 text-center text-slate-500">Loading users…</p> : users.length === 0 ? <p className="p-8 text-center text-slate-500">No accounts yet.</p> : <div className="divide-y divide-slate-100">
          {users.map(person => <article key={person.id || person._id} className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold">{person.userName}</h3><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">{badge(person)}</span></div>
              <p className="mt-1 break-all text-sm text-slate-500">{person.email}</p>
              <p className="mt-1 text-xs text-slate-400">Joined {new Date(person.createdAt).toLocaleDateString()}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {person.role === 'admin' && <button onClick={() => navigate(`/admin/stock-history?userId=${person.id || person._id}`)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">View stock activity</button>}
              {!person.isSuperAdmin && person.role !== 'admin' && <button disabled={saving} onClick={() => void invite(person)} className="rounded-lg border border-emerald-200 px-3 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-50 disabled:opacity-50">{person.staffStatus === 'invited' ? 'Resend invitation email' : 'Invite as stock manager'}</button>}
              {!person.isSuperAdmin && person.role === 'admin' && <button disabled={saving} onClick={() => void revoke(person)} className="rounded-lg border border-rose-200 px-3 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50">Revoke access</button>}
            </div>
          </article>)}
        </div>}
      </section>
    </main>
  </div>;
}
