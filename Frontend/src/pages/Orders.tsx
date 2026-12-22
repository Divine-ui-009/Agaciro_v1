import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { cancelMyOrder, getMyOrders, orderErrorMessage, type Order } from '../api/orderApi';

const money = (amount: number) => new Intl.NumberFormat('en-RW', { style: 'currency', currency: 'RWF', maximumFractionDigits: 0 }).format(amount);
const statusColor: Record<Order['status'], string> = { Pending: 'bg-amber-50 text-amber-800', Processing: 'bg-sky-50 text-sky-800', Completed: 'bg-emerald-50 text-emerald-800', Cancelled: 'bg-slate-100 text-slate-600' };

export default function Orders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [savingId, setSavingId] = useState('');
  const [params] = useSearchParams();
  useEffect(() => { getMyOrders().then(setOrders).catch(() => setError('Your orders could not be loaded. Please refresh and try again.')).finally(() => setLoading(false)); }, []);
  const cancel = async (order: Order) => {
    if (!window.confirm('Cancel this pending order?')) return;
    setSavingId(order._id); setError('');
    try {
      const updated = await cancelMyOrder(order._id);
      setOrders(current => current.map(item => item._id === updated._id ? updated : item));
    } catch (err) { setError(orderErrorMessage(err, 'Could not cancel the order. Please try again.')); }
    finally { setSavingId(''); }
  };

  return <main className="min-h-screen bg-[#f8f5ef] px-4 py-8 text-slate-900 sm:px-6">
    <div className="mx-auto max-w-4xl">
      <Link to="/shop" className="text-sm font-semibold text-emerald-800 hover:underline">Back to shop</Link>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-3xl font-bold tracking-tight">Order history</h1><p className="mt-1 text-sm text-slate-500">Review current and previous orders, their delivery details, and status.</p></div><Link to="/shop" className="rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-800">Create a new order</Link></div>
      {params.get('placed') && <p role="status" className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-900">Your order was submitted and is waiting for shop approval. Stock will be reserved when a manager or admin accepts it.</p>}
      {error && <p role="alert" className="mt-5 rounded-xl bg-rose-50 p-4 text-sm text-rose-800">{error}</p>}
      {loading ? <p className="py-12 text-center text-slate-500">Loading your orders…</p> : !error && orders.length === 0 ? <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-8 text-center"><p className="font-semibold">No orders yet</p><p className="mt-1 text-sm text-slate-500">Your orders will appear here after checkout.</p><Link to="/shop" className="mt-4 inline-block rounded-xl bg-emerald-700 px-4 py-2.5 font-bold text-white">Create your first order</Link></div> : <div className="mt-6 space-y-4">{orders.map(order => <article key={order._id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-bold">Order #{order._id.slice(-8).toUpperCase()}</h2><p className="mt-1 text-xs text-slate-500">Placed {new Date(order.createdAt).toLocaleString()}</p></div><span className={`rounded-full px-3 py-1 text-xs font-bold ${statusColor[order.status]}`}>{order.status}</span></div>
        {order.status === 'Pending' && <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900">Waiting for a manager or admin to approve this order. Stock is not reserved until it is accepted.</p>}
        {order.status === 'Processing' && <p className="mt-3 rounded-xl bg-sky-50 px-3 py-2 text-xs leading-5 text-sky-900">This order has been approved and is being prepared. Its stock has been reserved.</p>}
        <ul className="mt-4 divide-y divide-slate-100">{order.orderItems.map((item, index) => <li key={`${item.product}-${index}`} className="flex justify-between gap-4 py-2 text-sm"><span>{item.name} × {item.quantity}</span><span className="font-semibold">{money(item.price * item.quantity)}</span></li>)}</ul>
        <div className="mt-3 grid gap-2 border-t border-slate-100 pt-3 text-sm sm:grid-cols-2"><p><span className="text-slate-500">Delivery:</span> {order.address}{order.contactPhone ? ` · ${order.contactPhone}` : ''}</p><p><span className="text-slate-500">Payment:</span> {order.paymentMethod} ({order.paymentStatus || 'Unpaid'})</p></div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2"><p className="text-lg font-bold">Total {money(order.totalPrice)}</p>{order.status === 'Pending' && <button disabled={savingId === order._id} onClick={() => void cancel(order)} className="rounded-lg border border-rose-200 px-3 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50">{savingId === order._id ? 'Cancelling…' : 'Cancel order'}</button>}</div>
      </article>)}</div>}
    </div>
  </main>;
}
