import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { fetchDashboardStats, fetchStockHistory } from '../../api/adminApi';
import type { DashboardStats, StockHistoryItem } from '../../api/adminApi';
import AdminSideNav from '../../components/AdminSideNav';

const AdminDashboard = () => {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [activity, setActivity] = useState<StockHistoryItem[]>([]);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    Promise.all([fetchDashboardStats(), fetchStockHistory()])
      .then(([dashboard, history]) => {
        setStats(dashboard);
        setActivity(history.slice(0, 6));
      })
      .catch(() => setError('Could not load inventory overview. Check your connection and refresh.'));
  }, []);

  return (
    <div className="min-h-screen bg-[#f8f5ef] text-slate-900">
      <AdminSideNav active="overview" />

      <main className="min-h-screen pb-20 lg:ml-64 lg:pb-0">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur sm:px-8 lg:px-10">
          <div className="flex items-center gap-3 lg:hidden">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-700 font-bold text-white">A</div>
            <span className="font-bold tracking-tight">AGACIRO</span>
          </div>
          <div className="hidden text-sm text-slate-500 lg:block">Workspace <span className="mx-2 text-slate-300">/</span><span className="font-medium text-slate-800">Overview</span></div>
          <button onClick={() => navigate('/')} className="ml-auto rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100">Home</button>
        </header>

        <div className="mx-auto max-w-7xl px-4 py-7 sm:px-8 sm:py-9 lg:px-10">
          <div className="mb-8 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
            <div><p className="mb-2 text-xs font-bold uppercase tracking-[.16em] text-emerald-700">{new Intl.DateTimeFormat('en', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date())}</p><h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Inventory overview</h1><p className="mt-2 text-sm text-slate-500">A clear view of what’s on your shelves today.</p></div>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => navigate('/admin/stock-history')} className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-slate-300">View activity</button>
              <button onClick={() => navigate('/admin/stock')} className="rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800">＋ Record stock</button>
            </div>
          </div>

          {error && <div className="mb-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{error}</div>}

          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Metric label="Products tracked" value={stats?.totalProducts ?? '—'} note="Unique items in your catalog" tone="green" icon="▤" />
            <Metric label="Low stock" value={stats?.lowStock ?? '—'} note="At or below each product’s alert level" tone="amber" icon="⌁" />
            <Metric label="Units on hand" value={stats ? new Intl.NumberFormat().format(stats.totalUnits) : '—'} note="Across all products" tone="blue" icon="▦" />
            <Metric label="Out of stock" value={stats?.outOfStock ?? '—'} note="Items needing replenishment" tone="rose" icon="!" />
          </section>

          <section className="mt-7 grid gap-5 xl:grid-cols-[1.55fr_1fr]">
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
                <div><h2 className="font-bold">Latest stock activity</h2><p className="mt-1 text-xs text-slate-500">Recent changes recorded by your team</p></div>
                <button onClick={() => navigate('/admin/stock-history')} className="text-sm font-semibold text-emerald-700 hover:text-emerald-900">See all <span aria-hidden="true">→</span></button>
              </div>
              {activity.length ? <div className="divide-y divide-slate-100">{activity.map(item => <div key={item._id} className="flex items-center gap-3 px-5 py-4 sm:px-6">
                <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl text-sm font-bold ${item.quantityChanged > 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>{item.quantityChanged > 0 ? '＋' : '−'}</div>
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{item.productName}</p><p className="mt-1 truncate text-xs text-slate-500">{item.action === 'restock' ? `From ${item.supplierName || 'supplier not recorded'}` : item.reason}</p></div>
                <div className="shrink-0 text-right"><p className={`text-sm font-bold tabular-nums ${item.quantityChanged > 0 ? 'text-emerald-700' : 'text-slate-700'}`}>{item.quantityChanged > 0 ? '+' : ''}{item.quantityChanged}</p><p className="mt-1 text-[11px] text-slate-400">{new Date(item.createdAt).toLocaleDateString()}</p></div>
              </div>)}</div> : <div className="px-6 py-12 text-center"><div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-slate-100 text-slate-500">◷</div><p className="text-sm font-semibold">Your activity will show here</p><p className="mt-1 text-xs text-slate-500">Record a stock movement to get started.</p></div>}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-5"><p className="text-xs font-bold uppercase tracking-[.14em] text-slate-400">Shortcuts</p><h2 className="mt-1 text-lg font-bold">Keep things moving</h2></div>
              <div className="space-y-3">
                <Shortcut icon="＋" title="Receive a delivery" detail="Add units and record the supplier" onClick={() => navigate('/admin/stock')} />
                <Shortcut icon="▤" title="Add a product" detail="Create an item in your catalog" onClick={() => navigate('/admin/products')} />
                <Shortcut icon="□" title="Manage customer orders" detail="Review requests, delivery details, and payments" onClick={() => navigate('/admin/orders')} />
                <Shortcut icon="!" title="Review low stock" detail={`${stats ? stats.lowStock + stats.outOfStock : '...'} items need replenishment`} onClick={() => navigate('/admin/products?stock=low')} />
              </div>
              <div className="mt-6 rounded-xl bg-amber-50 p-4"><p className="text-sm font-semibold text-amber-900">Low stock watch</p><p className="mt-1 text-xs leading-5 text-amber-800">{stats ? `${stats.lowStock} item${stats.lowStock === 1 ? '' : 's'} at or below its configured alert level.` : 'Loading your stock levels…'}</p></div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
};

function Metric({ label, value, note, tone, icon }: { label: string; value: string | number; note: string; tone: 'green' | 'amber' | 'blue' | 'rose'; icon: string }) {
  const colors = { green: 'bg-emerald-50 text-emerald-700', amber: 'bg-amber-50 text-amber-700', blue: 'bg-sky-50 text-sky-700', rose: 'bg-rose-50 text-rose-700' };
  return <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md"><div className="flex items-start justify-between"><p className="text-sm font-medium text-slate-500">{label}</p><span className={`grid h-9 w-9 place-items-center rounded-xl text-sm font-bold ${colors[tone]}`}>{icon}</span></div><p className="mt-4 text-3xl font-bold tracking-tight tabular-nums">{value}</p><p className="mt-1 text-xs text-slate-500">{note}</p></div>;
}

function Shortcut({ icon, title, detail, onClick }: { icon: string; title: string; detail: string; onClick: () => void }) {
  return <button onClick={onClick} className="group flex w-full items-center gap-3 rounded-xl border border-slate-200 p-3 text-left transition hover:border-emerald-200 hover:bg-emerald-50/60"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-lg text-slate-600 transition group-hover:bg-white group-hover:text-emerald-700">{icon}</span><span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-slate-800">{title}</span><span className="mt-0.5 block text-xs text-slate-500">{detail}</span></span><span className="text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-emerald-700">→</span></button>;
}

export default AdminDashboard;
