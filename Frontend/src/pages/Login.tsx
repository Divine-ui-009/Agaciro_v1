import { useEffect, useState } from 'react';
import { useNavigate, useLocation, Link } from "react-router-dom";

import Logo from "../assets/logo.png";
import { useAuth } from '../context/AuthContext';
import { apiErrorMessage } from '../api/errorMessage';

function Login(){
    const navigate = useNavigate();
    const location = useLocation();

    const [ email, setEmail ] = useState('');
    const [ password, setPassword ] = useState("");
    const [ showPassword, setShowPassword ] = useState(false);
    const [ loading, setLoading ] = useState(false);
    const [ error, setError ] = useState("");

    const {user, authReady, login} = useAuth();

    useEffect(() => {
      if (!authReady) return;
      if (user) {
        if (user.role === 'admin') {
          navigate('/admin/dashboard', { replace: true });
        } else {
          const returnTo = (location.state as { returnTo?: string } | null)?.returnTo;
          navigate(returnTo?.startsWith('/') && !returnTo.startsWith('//') ? returnTo : '/shop', { replace: true });
        }
      }
    }, [user, authReady, navigate, location.state]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        if (!email || !password) {
            setError("Please fill in all fields");
            return;
        }

        try {
            setLoading(true);

            const user = await login(email, password);

            if (user.role !== 'admin') {
                const returnTo = (location.state as { returnTo?: string } | null)?.returnTo;
                navigate(returnTo?.startsWith('/') && !returnTo.startsWith('//') ? returnTo : '/shop', { replace: true });
                return;
            }

            navigate("/admin/dashboard", { replace: true });
        }catch (err) {
            setError(apiErrorMessage(err, "Login failed. Try again."));
        } finally {
            setLoading(false);
        }
    };

     return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#f8f5ef] px-4 py-10">
      <div aria-hidden="true" className="pointer-events-none absolute -left-28 -top-28 h-80 w-80 rounded-full bg-emerald-200/50 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-32 -right-24 h-96 w-96 rounded-full bg-sky-200/50 blur-3xl" />
      <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-white/80 bg-white p-6 shadow-xl shadow-slate-900/5 sm:p-9">
        <Link to="/" className="mb-4 inline-flex text-sm font-semibold text-slate-500 transition hover:text-emerald-800">? Home</Link>
        {/* LOGO */}
        <div className="mb-5 flex justify-center">
          <img
            src={Logo}
            alt="Agaciro Ventures"
            className="h-16 w-16 rounded-2xl bg-white object-contain p-2 shadow-sm"
          />
        </div>

        <p className="mb-2 text-center text-[10px] font-bold uppercase tracking-[.18em] text-emerald-700">AGACIRO · SHOP OPERATIONS</p>
        <h1 className="mb-1 text-center text-2xl font-bold tracking-tight">Welcome back</h1>
        <p className="mb-6 text-center text-sm text-slate-500">Sign in to place orders or manage the shop.</p>

        {error && (
          <div className="bg-red-100 text-red-700 text-sm px-4 py-2 rounded mb-4">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="text"
            placeholder="Email or phone number"
            autoComplete="username"
            required
            className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />

          <div className="relative">
            <input
              type={showPassword ? "text" : "password"}
              placeholder="Password"
              required
              className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-4 pr-12 text-sm outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700 focus:outline-none"
            >
              {showPassword ? (
                <svg
                  className="w-5 h-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.878 9.878L3 3m6.878 6.878L21 21"
                  />
                </svg>
              ) : (
                <svg
                  className="w-5 h-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                  />
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                  />
                </svg>
              )}
            </button>
          </div>

          <div className="-mt-1 text-right"><Link to="/reset-password" className="text-sm font-semibold text-emerald-800 hover:underline">Forgot password?</Link></div>

          <button
            disabled={loading || !authReady}
            className="w-full rounded-xl bg-emerald-700 py-3 font-semibold text-white shadow-sm transition hover:bg-emerald-800 disabled:opacity-60"
          >
            {loading ? "Logging in..." : !authReady ? "Loading..." : "Login"}
          </button>
        </form>

        <p className="text-sm text-center text-gray-600 mt-6">
          Don’t have an account?{" "}
          <Link
            to="/register"
            className="text-blue-600 font-semibold"
          >
            Register
          </Link>
        </p>
      </div>
    </div>
  );
}

export default Login;
