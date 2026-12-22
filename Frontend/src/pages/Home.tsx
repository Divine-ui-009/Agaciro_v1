import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import ShopFront from "../assets/agaciro.jpeg";
import { useAuth } from "../context/AuthContext";

export default function Home() {
  const navigate = useNavigate();
  const { user, authReady, logout } = useAuth();
  const [logoutError, setLogoutError] = useState('');

  useEffect(() => {
    if (authReady && user?.role === 'admin') navigate('/admin/dashboard', { replace: true });
  }, [authReady, user, navigate]);

  return (
    <div className="min-h-screen bg-white flex flex-col"> 
      {/* HERO SECTION */}
      <section className="relative isolate flex min-h-[72vh] w-full items-center justify-center overflow-hidden px-5 py-16 text-center sm:min-h-[78vh]">
          <img src={ShopFront} alt="Outside of the Agaciro Ventures shop" className="absolute inset-0 -z-20 h-full w-full object-cover object-center" />
          <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-br from-slate-950/85 via-slate-900/65 to-emerald-950/55" />
          <div className="max-w-2xl">
            <span className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-semibold tracking-wide text-white backdrop-blur"><span className="h-1.5 w-1.5 rounded-full bg-emerald-300" /> AGACIRO VENTURES · KIGALI</span>
            <h1 className="text-balance text-4xl font-bold leading-tight tracking-tight text-white sm:text-5xl md:text-6xl">A better view of what’s in stock.</h1>
            <p className="mx-auto mt-5 max-w-xl text-base leading-7 text-white/80 sm:text-lg">Browse Agaciro products, place a delivery order, and follow it from your account. Our team can manage inventory and customer orders in one place.</p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              {user?.role === 'admin' ? <button onClick={() => navigate('/admin/dashboard')} className="inline-flex min-h-12 items-center justify-center rounded-xl bg-emerald-500 px-6 py-3 text-sm font-bold text-slate-950">Open inventory dashboard</button> : <Link to="/shop" className="inline-flex min-h-12 items-center justify-center rounded-xl bg-emerald-500 px-6 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-950/20 hover:bg-emerald-400">Browse shop products</Link>}
              {!user && <button onClick={() => navigate('/login')} className="inline-flex min-h-12 items-center justify-center rounded-xl border border-white/40 bg-white/10 px-6 py-3 text-sm font-bold text-white backdrop-blur hover:bg-white/20">Sign in</button>}
              {user?.role === 'customer' && <>
                <Link to="/orders" className="inline-flex min-h-12 items-center justify-center rounded-xl border border-white/40 bg-white/10 px-5 py-3 text-sm font-bold text-white backdrop-blur hover:bg-white/20">My orders</Link>
                <Link to="/profile" className="inline-flex min-h-12 items-center justify-center rounded-xl border border-white/40 bg-white/10 px-5 py-3 text-sm font-bold text-white backdrop-blur hover:bg-white/20">My profile</Link>
                <button onClick={() => void logout().then(() => navigate('/', { replace: true })).catch(() => setLogoutError('Could not confirm sign out. Check your connection and try again.'))} className="inline-flex min-h-12 items-center justify-center rounded-xl border border-white/40 bg-white/10 px-5 py-3 text-sm font-bold text-white backdrop-blur hover:bg-white/20">Sign out</button>
              </>}
            </div>
            {logoutError && <p role="alert" className="mx-auto mt-3 max-w-lg rounded-xl bg-rose-950/70 p-3 text-sm text-white">{logoutError}</p>}
            {user?.role === 'customer' && <div role="status" className="mx-auto mt-5 max-w-lg rounded-2xl border border-white/20 bg-slate-950/50 p-4 text-left text-sm leading-6 text-white backdrop-blur"><p className="font-semibold">Welcome back, {user.name}</p><p className="text-white/80">Browse products, place a delivery order, and check its status from your account.</p></div>}
          </div>
      </section>

      {/* CONTACT SECTION */}
      <section className="bg-white px-5 py-12 sm:py-16">
        <p className="text-center text-xs font-bold uppercase tracking-[.16em] text-emerald-700">Visit or get in touch</p>
        <h2 className="mt-2 text-center text-2xl font-bold tracking-tight text-slate-900">We’re here to help your business</h2>
        <div className="mx-auto max-w-5xl">
          <div className="mx-auto mt-8 grid max-w-5xl gap-3 text-sm text-slate-700 sm:grid-cols-3">
            <div className="flex flex-col gap-2 rounded-2xl border border-slate-200 p-5">
              <span className="font-semibold">📞 Phone:</span>
              <a href="tel:+250785120615" className="font-semibold text-slate-800">
                +250 785 120 615
              </a>
            </div>
            <div className="flex flex-col gap-2 rounded-2xl border border-slate-200 p-5">
              <span className="font-semibold">✉ Email:</span>
              <a
                href="mailto:agaciroventures@gmail.com"
                className="break-words font-semibold text-slate-800"
              >
                agaciroventures@gmail.com
              </a>
            </div>
            <div className="flex flex-col gap-2 rounded-2xl border border-slate-200 p-5">
              <span className="font-semibold">📍 Address:</span>
              <span title="Nyarugenge, Kigali">Nyarugenge, Kigali, Rwanda</span>
            </div>
          </div>
        </div>
      </section>


      {/* FOOTER */}
      <footer className="mt-auto bg-gray-900 px-4 py-6 text-center">
        <p className="text-gray-400 text-xs sm:text-sm">
          © {new Date().getFullYear()} Agaciro Ventures Ltd.
        </p>
      </footer>

    </div>
  );
}
