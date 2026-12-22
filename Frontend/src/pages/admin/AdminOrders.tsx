import { useEffect, useMemo, useState } from 'react';
import AdminSideNav from '../../components/AdminSideNav';
import { getAllOrders, orderErrorMessage, setOrderStatus, setPaymentStatus, type Order, type OrderStatus } from '../../api/orderApi';

const money = (amount: number) => new Intl.NumberFormat('en-RW', { style: 'currency', currency: 'RWF', maximumFractionDigits: 0 }).format(amount);
const csvCell = (value: unknown) => {
  let text = String(value ?? '');
  if (/^[\s]*[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
};

export default function AdminOrders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [status, setStatus] = useState('All');
  const [period, setPeriod] = useState('month');
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [refresh, setRefresh] = useState(0);
  useEffect(() => { getAllOrders().then(setOrders).catch((e) => setError(orderErrorMessage(e, 'Could not load orders.'))); }, [refresh]);
  const filtered = useMemo(() => {
    const now = new Date();
    const start = period === 'month' ? new Date(now.getFullYear(), now.getMonth(), 1) : period === 'lastMonth' ? new Date(now.getFullYear(), now.getMonth() - 1, 1) : period === 'week' ? new Date(Date.now() - 7 * 86400000) : null;
    const end = period === 'lastMonth' ? new Date(now.getFullYear(), now.getMonth(), 1) : null;
    const needle = query.toLowerCase().trim();
    return orders.filter((o) => {
      const date = new Date(o.createdAt);
      const statusOk = status === 'All' || o.status === status;
      const dateOk = !start || (date >= start && (!end || date < end));
      const user = typeof o.user === 'string' ? '' : `${o.user.userName} ${o.user.email}`;
      const text = `${o._id} ${user}`.toLowerCase();
      return statusOk && dateOk && (!needle || text.includes(needle));
    });
  }, [orders, status, period, query]);
  const setState = async (order: Order, next: OrderStatus) => {
    setBusy(order._id); setError('');
    try { await setOrderStatus(order._id, next); setRefresh((n) => n + 1); } catch (e) { setError(orderErrorMessage(e, 'Could not update order.')); } finally { setBusy(''); }
  };
  const paid = async (order: Order) => {
    setBusy(order._id); setError('');
    try { await setPaymentStatus(order._id, 'Paid'); setRefresh((n) => n + 1); } catch (e) { setError(orderErrorMessage(e, 'Could not update payment.')); } finally { setBusy(''); }
  };
  const exportCsv = () => {
    const rows = [['Order', 'Date', 'Customer', 'Email', 'Status', 'Payment', 'Total'], ...filtered.map((o) => [o._id, new Date(o.createdAt).toISOString(), typeof o.user === 'string' ? '' : o.user.userName, typeof o.user === 'string' ? '' : o.user.email, o.status, o.paymentStatus, o.totalPrice])];
    const blob = new Blob([rows.map((row) => row.map(csvCell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const link = document.createElement('a'); link.href = URL.createObjectURL(blob); link.download = 'orders-report.csv'; link.click(); URL.revokeObjectURL(link.href);
  };
  return <div className="min-h-screen bg-slate-50 md:flex"><AdminSideNav active="orders" /><main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3"><div><p className="text-sm text-slate-500">Management</p><h1 className="text-2xl font-bold text-slate-900">Orders & reports</h1><p className="mt-1 text-sm text-slate-600">Pending orders older than 24 hours are flagged for review.</p></div><button onClick={exportCsv} className="rounded-lg bg-emerald-800 px-4 py-2 text-sm font-semibold text-white">Export filtered CSV</button></div>
    {error && <p role="alert" className="mb-4 rounded-lg bg-rose-50 p-3 text-rose-800">{error}</p>}
    <section className="mb-5 grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-3"><label className="text-sm font-medium">Period<select value={period} onChange={(e) => setPeriod(e.target.value)} className="mt-1 block w-full rounded-lg border p-2"><option value="month">This month</option><option value="lastMonth">Last month</option><option value="week">Last 7 days</option><option value="all">All history</option></select></label><label className="text-sm font-medium">Order status<select value={status} onChange={(e) => setStatus(e.target.value)} className="mt-1 block w-full rounded-lg border p-2">{['All', 'Pending', 'Processing', 'Completed', 'Cancelled'].map((s) => <option key={s}>{s}</option>)}</select></label><label className="text-sm font-medium">Search customer or order<input value={query} onChange={(e) => setQuery(e.target.value)} className="mt-1 block w-full rounded-lg border p-2" placeholder="Name, email, order ID" /></label></section>
    <div className="space-y-3">{filtered.map((o) => { const overdue = o.status === 'Pending' && Date.now() - new Date(o.createdAt).getTime() > 86400000; const customer = typeof o.user === 'string' ? null : o.user; return <article key={o._id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"><div className="flex flex-wrap justify-between gap-3"><div><h2 className="font-semibold">Order {o._id.slice(-8)} {overdue && <span className="ml-2 rounded bg-amber-100 px-2 py-1 text-xs text-amber-900">Pending over 24h</span>}</h2><p className="text-sm text-slate-600">{customer?.userName || 'Customer'} · {customer?.email || ''} · {new Date(o.createdAt).toLocaleString()}</p><p className="mt-1 text-sm">{o.status} · Payment: {o.paymentStatus} · <strong>{money(o.totalPrice)}</strong></p></div><div className="flex flex-wrap items-center gap-2">{o.status === 'Pending' && <button disabled={!!busy} onClick={() => void setState(o, 'Processing')} className="rounded-lg bg-emerald-800 px-3 py-2 text-sm text-white">Approve & reserve stock</button>}{o.status === 'Processing' && <button disabled={!!busy} onClick={() => void setState(o, 'Completed')} className="rounded-lg bg-emerald-800 px-3 py-2 text-sm text-white">Mark delivered</button>}{['Pending', 'Processing'].includes(o.status) && <button disabled={!!busy} onClick={() => void setState(o, 'Cancelled')} className="rounded-lg border border-rose-300 px-3 py-2 text-sm text-rose-800">{o.status === 'Pending' ? 'Decline' : 'Cancel and restock'}</button>}{o.paymentStatus !== 'Paid' && o.status !== 'Cancelled' && <button disabled={!!busy} onClick={() => void paid(o)} className="rounded-lg border px-3 py-2 text-sm">Record payment</button>}{busy === o._id && <span className="text-xs">Saving…</span>}</div></div></article>; })}{!filtered.length && <p className="rounded-xl bg-white p-6 text-center text-slate-600">No orders match these filters.</p>}</div>
  </main></div>;
}
