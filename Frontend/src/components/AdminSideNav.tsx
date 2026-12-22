import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

type Section = 'overview' | 'inventory' | 'orders' | 'stock' | 'history' | 'users';

const links: { section: Section; label: string; short: string; path: string; icon: string }[] = [
  { section: 'overview', label: 'Overview', short: 'Home', path: '/admin/dashboard', icon: 'M3 10.5 12 3l9 7.5M5.5 9v11h13V9M9 20v-6h6v6' },
  { section: 'inventory', label: 'Inventory', short: 'Items', path: '/admin/products', icon: 'M4 5.5 12 2l8 3.5v13L12 22l-8-3.5zM4 5.5l8 4 8-4M12 9.5V22' },
  { section: 'orders', label: 'Customer orders', short: 'Orders', path: '/admin/orders', icon: 'M3 4h18v16H3zM7 8h10M7 12h10M7 16h6' },
  { section: 'stock', label: 'Stock movement', short: 'Stock', path: '/admin/stock', icon: 'M7 7h13m0 0-4-4m4 4-4 4M17 17H4m0 0 4-4m-4 4 4 4' },
  { section: 'history', label: 'Activity history', short: 'History', path: '/admin/stock-history', icon: 'M12 8v4l3 2m6-2a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z' },
  { section: 'users', label: 'Users & roles', short: 'Users', path: '/admin/users', icon: 'M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m6-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm7-3h6m-3-3v6' },
];

export default function AdminSideNav({ active }: { active: Section }) {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [logoutError, setLogoutError] = useState('');
  const visibleLinks = links.filter(link => link.section !== 'users' || user?.isSuperAdmin);
  const handleLogout = async () => {
    setLogoutError('');
    try { await logout(); navigate('/login', { replace: true }); }
    catch { setLogoutError('Could not sign out. Check your connection and try again.'); }
  };

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200 bg-white px-5 py-6 lg:flex">
        <div className="flex items-center gap-3 px-2">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-700 text-lg font-bold text-white">A</div>
          <div><p className="font-bold tracking-tight">AGACIRO</p><p className="text-xs text-slate-500">Shop operations</p></div>
        </div>
        <p className="mb-3 mt-10 px-3 text-[10px] font-bold uppercase tracking-[.18em] text-slate-400">Workspace</p>
        <nav aria-label="Main navigation" className="space-y-1">
          {visibleLinks.map(link => <button key={link.section} aria-current={active === link.section ? 'page' : undefined} onClick={() => navigate(link.path)} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition ${active === link.section ? 'bg-emerald-50 font-semibold text-emerald-800' : 'font-medium text-slate-600 hover:bg-slate-50'}`}>
            <Icon path={link.icon} className={active === link.section ? 'text-emerald-700' : 'text-slate-400'} />{link.label}
          </button>)}
        </nav>
        <div className="mt-auto rounded-2xl bg-slate-900 p-4 text-white">
          <p className="text-sm font-semibold">Need a stock update?</p>
          <p className="mt-1 text-xs leading-5 text-slate-300">Record a delivery or correct quantities in seconds.</p>
          <button onClick={() => navigate('/admin/stock')} className="mt-4 w-full rounded-lg bg-emerald-500 px-3 py-2 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400">Update stock <span aria-hidden="true">&gt;</span></button>
        </div>
        <div className="mt-3 flex items-center justify-between gap-2 px-2 text-xs">
          <button onClick={() => navigate('/profile')} className="truncate font-semibold text-slate-600 hover:text-emerald-800">{user?.name} · Account</button>
          <button onClick={() => void handleLogout()} className="shrink-0 font-semibold text-rose-700 hover:underline">Sign out</button>
        </div>
        {logoutError && <p role="alert" className="mt-2 px-2 text-xs text-rose-700">{logoutError}</p>}
      </aside>

      <nav aria-label="Main navigation" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-[repeat(auto-fit,minmax(0,1fr))] border-t border-slate-200 bg-white/95 px-2 pb-[env(safe-area-inset-bottom)] pt-2 shadow-[0_-8px_24px_rgba(15,23,42,0.06)] backdrop-blur lg:hidden">
        {visibleLinks.map(link => <button key={link.section} aria-current={active === link.section ? 'page' : undefined} onClick={() => navigate(link.path)} className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg text-[10px] font-semibold ${active === link.section ? 'text-emerald-800' : 'text-slate-500'}`}>
          <Icon path={link.icon} className={active === link.section ? 'text-emerald-700' : 'text-slate-400'} />{link.short}
        </button>)}
        <button onClick={() => navigate('/profile')} className="flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg text-[10px] font-semibold text-slate-500"><Icon path="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-8 9a8 8 0 0 1 16 0" className="text-slate-400" />Account</button>
        <button onClick={() => void handleLogout()} className="flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg text-[10px] font-semibold text-rose-700"><Icon path="M10 17l5-5-5-5M15 12H3m9-7h6a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-6" className="text-rose-700" />Sign out</button>
      </nav>
      {logoutError && <p role="alert" className="fixed bottom-16 left-3 right-3 z-40 rounded-xl bg-rose-50 p-3 text-center text-xs text-rose-800 lg:hidden">{logoutError}</p>}
    </>
  );
}

function Icon({ path, className }: { path: string; className: string }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={`h-5 w-5 shrink-0 ${className}`}><path d={path} /></svg>;
}
