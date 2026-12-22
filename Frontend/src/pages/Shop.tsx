import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getShopCatalog } from '../api/ProductApi';
import type { ShopCatalogProduct } from '../api/ProductApi';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/useCart';

const money = (amount: number) => new Intl.NumberFormat('en-RW', { style: 'currency', currency: 'RWF', maximumFractionDigits: 0 }).format(amount);

export default function Shop() {
  const [products, setProducts] = useState<ShopCatalogProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<ShopCatalogProduct | null>(null);
  const [quantity, setQuantity] = useState('');
  const [quantityError, setQuantityError] = useState('');
  const [cartNotice, setCartNotice] = useState('');
  const [search, setSearch] = useState('');
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const cart = useCart();
  const normalizedSearch = search.trim().toLocaleLowerCase();
  const visibleProducts = products.filter(product =>
    [product.name, product.category, product.description]
      .some(value => value?.toLocaleLowerCase().includes(normalizedSearch))
  );

  useEffect(() => {
    getShopCatalog()
      .then(setProducts)
      .catch(() => setError('The product catalog could not be loaded. Please try again.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!drawerOpen && !selectedProduct) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { setDrawerOpen(false); setSelectedProduct(null); }
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [drawerOpen, selectedProduct]);

  const openQuantityModal = (product: ShopCatalogProduct) => {
    if (!user) {
      navigate('/login', { state: { returnTo: '/shop' } });
      return;
    }
    setQuantity('');
    setQuantityError('');
    setSelectedProduct(product);
  };
  const addSelectedProduct = (event: React.FormEvent) => {
    event.preventDefault();
    const confirmedQuantity = Number(quantity);
    if (!quantity.trim() || !Number.isInteger(confirmedQuantity) || confirmedQuantity < 1 || confirmedQuantity > 10000) {
      setQuantityError('Enter a valid quantity before adding this product.');
      return;
    }
    if (!selectedProduct) return;
    cart.add(selectedProduct, confirmedQuantity);
    setCartNotice(`${confirmedQuantity} ? ${selectedProduct.name} added to your cart.`);
    setSelectedProduct(null);
    window.setTimeout(() => setCartNotice(''), 3500);
  };
  const signOut = async () => {
    setDrawerOpen(false);
    try { await logout(); }
    catch { setError('Could not confirm sign out. Check your connection and try again.'); }
  };

  return <main className="min-h-screen bg-[#f8f5ef] text-slate-900">
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
        <Link to="/shop" className="font-bold tracking-tight text-slate-900">AGACIRO <span className="font-medium text-slate-500">Shop</span></Link>
        <nav aria-label="Shop navigation" className="hidden items-center gap-1 text-sm md:flex">
          {user?.role === 'customer' && <><Link to="/orders" className="rounded-lg px-3 py-2 font-semibold text-slate-600 hover:bg-slate-100">My orders</Link><Link to="/profile" className="rounded-lg px-3 py-2 font-semibold text-slate-600 hover:bg-slate-100">My profile</Link></>}
          {user?.role === 'admin' && <><Link to="/admin/dashboard" className="rounded-lg px-3 py-2 font-semibold text-slate-600 hover:bg-slate-100">Inventory</Link><Link to="/profile" className="rounded-lg px-3 py-2 font-semibold text-slate-600 hover:bg-slate-100">Account</Link></>}
          <Link to="/contact" className="rounded-lg px-3 py-2 font-semibold text-slate-600 hover:bg-slate-100">Contact us</Link>
          <Link to="/cart" className="rounded-lg bg-emerald-700 px-3 py-2 font-semibold text-white transition duration-200 hover:-translate-y-0.5 hover:bg-emerald-800 hover:shadow-md focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-600/20">Cart ({cart.count})</Link>
          {user ? <button onClick={() => void signOut()} className="rounded-lg px-3 py-2 font-semibold text-slate-600 hover:bg-slate-100">Sign out</button> : <><Link to="/login" className="rounded-lg px-3 py-2 font-semibold text-slate-600 hover:bg-slate-100">Sign in</Link><Link to="/register" className="rounded-lg px-3 py-2 font-semibold text-emerald-800 hover:bg-emerald-50">Register</Link></>}
        </nav>
        <div className="flex items-center gap-2 md:hidden">
          <Link to="/cart" className="rounded-lg bg-emerald-700 px-3 py-2 text-sm font-bold text-white">Cart ({cart.count})</Link>
          <button aria-label="Open shop menu" aria-expanded={drawerOpen} aria-controls="shop-mobile-drawer" onClick={() => setDrawerOpen(true)} className="grid h-10 w-10 place-items-center rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50">
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
          </button>
        </div>
      </div>
    </header>

    {drawerOpen && <div className="shop-overlay fixed inset-0 z-50 md:hidden">
      <button aria-label="Close shop menu" onClick={() => setDrawerOpen(false)} className="shop-backdrop absolute inset-0 h-full w-full bg-slate-950/50" />
      <aside id="shop-mobile-drawer" role="dialog" aria-modal="true" aria-labelledby="shop-menu-title" className="shop-drawer absolute inset-y-0 right-0 flex w-[min(88vw,380px)] flex-col border-l border-slate-200 bg-white p-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4"><div><p className="font-bold tracking-tight">AGACIRO</p><p id="shop-menu-title" className="text-xs text-slate-500">Shop menu</p></div><button aria-label="Close shop menu" onClick={() => setDrawerOpen(false)} className="grid h-10 w-10 place-items-center rounded-xl text-xl text-slate-500 hover:bg-slate-100">×</button></div>
        {user && <div className="mt-5 rounded-xl bg-emerald-50 p-4"><p className="text-xs font-semibold uppercase tracking-wide text-emerald-800">Signed in</p><p className="mt-1 truncate font-bold text-slate-900">{user.name}</p><p className="truncate text-sm text-slate-600">{user.email}</p></div>}
        <nav aria-label="Mobile shop menu" className="mt-4 flex flex-col gap-1">
          <Link onClick={() => setDrawerOpen(false)} to="/shop" className="rounded-xl px-4 py-3 font-semibold hover:bg-slate-50">Shop products</Link>
          <Link onClick={() => setDrawerOpen(false)} to="/contact" className="rounded-xl px-4 py-3 font-semibold hover:bg-slate-50">Contact us</Link>
          <Link onClick={() => setDrawerOpen(false)} to="/cart" className="rounded-xl px-4 py-3 font-semibold hover:bg-slate-50">Cart <span className="ml-1 text-emerald-800">({cart.count})</span></Link>
          {user?.role === 'customer' && <><Link onClick={() => setDrawerOpen(false)} to="/orders" className="rounded-xl px-4 py-3 font-semibold hover:bg-slate-50">My orders and history</Link><Link onClick={() => setDrawerOpen(false)} to="/profile" className="rounded-xl px-4 py-3 font-semibold hover:bg-slate-50">My profile</Link></>}
          {user?.role === 'admin' && <><Link onClick={() => setDrawerOpen(false)} to="/admin/dashboard" className="rounded-xl px-4 py-3 font-semibold hover:bg-slate-50">Inventory dashboard</Link><Link onClick={() => setDrawerOpen(false)} to="/profile" className="rounded-xl px-4 py-3 font-semibold hover:bg-slate-50">Account profile</Link></>}
          {!user && <><Link onClick={() => setDrawerOpen(false)} to="/login" className="rounded-xl px-4 py-3 font-semibold hover:bg-slate-50">Sign in</Link><Link onClick={() => setDrawerOpen(false)} to="/register" className="rounded-xl px-4 py-3 font-semibold text-emerald-800 hover:bg-emerald-50">Create customer account</Link></>}
        </nav>
        {user && <button onClick={() => void signOut()} className="mt-auto rounded-xl border border-rose-200 px-4 py-3 text-left font-semibold text-rose-700 hover:bg-rose-50">Sign out</button>}
      </aside>
    </div>}

    <section className="shop-content mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <p className="text-xs font-bold uppercase tracking-[.16em] text-emerald-700">Agaciro Ventures · Kigali</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Order from the shop</h1>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600">Choose your products and quantities, then place a delivery order. We’ll contact you to confirm availability, delivery, and payment.</p>
      {!user && <p className="mt-4 rounded-xl border border-emerald-100 bg-emerald-50 p-4 text-sm text-emerald-900">You can browse without an account. <Link className="font-bold underline" to="/register">Create a customer account</Link> or <Link className="font-bold underline" to="/login">sign in</Link> to place an order.</p>}
      {error && <p role="alert" className="mt-6 rounded-xl bg-rose-50 p-4 text-sm text-rose-700">{error}</p>}
      {cartNotice && <p role="status" className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-semibold text-emerald-900">{cartNotice} <Link to="/cart" className="ml-2 underline">View cart</Link></p>}
      {!loading && !error && products.length > 0 && <div className="mt-7">
        <label htmlFor="shop-search" className="mb-2 block text-sm font-semibold text-slate-800">Find a product</label>
        <div className="relative">
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400"><circle cx="10.8" cy="10.8" r="6.8"/><path strokeLinecap="round" d="m16 16 4.5 4.5"/></svg>
          <input id="shop-search" type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search products, categories, or details" autoComplete="off" className="w-full rounded-2xl border border-slate-200 bg-white py-3.5 pl-12 pr-12 text-sm shadow-sm outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10" />
          {search && <button type="button" onClick={() => setSearch('')} aria-label="Clear product search" className="absolute right-3 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700">×</button>}
        </div>
        <p className="mt-2 text-xs text-slate-500" aria-live="polite">{visibleProducts.length} {visibleProducts.length === 1 ? 'product' : 'products'}{normalizedSearch ? ' found' : ' available'}</p>
      </div>}
      {loading ? <p className="py-12 text-center text-slate-500">Loading products…</p> : !error && products.length === 0 ? <p className="mt-8 rounded-2xl border border-slate-200 bg-white p-8 text-center text-slate-500">There are no products to display yet.</p> : !error && visibleProducts.length === 0 ? <p className="mt-4 rounded-2xl border border-slate-200 bg-white p-8 text-center text-slate-600">No products match “{search.trim()}”. Try another name or category.</p> : !error && <div className="mt-3 divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {visibleProducts.map(product => <article key={product._id} className="shop-card flex flex-col gap-3 px-4 py-4 transition duration-200 hover:bg-emerald-50/40 sm:flex-row sm:items-center sm:gap-5 sm:px-5">
          <span aria-hidden="true" className="hidden h-11 w-11 shrink-0 place-items-center rounded-xl bg-emerald-50 text-lg font-bold text-emerald-800 sm:grid">{product.name.trim().charAt(0).toUpperCase()}</span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">{product.category && <span className="text-[10px] font-bold uppercase tracking-[.13em] text-emerald-700">{product.category}</span>}<h2 className="font-semibold text-slate-900">{product.name}</h2></div>
            {product.description && <p className="mt-1 line-clamp-2 text-sm leading-5 text-slate-600">{product.description}</p>}
          </div>
          <div className="flex items-center justify-between gap-4 sm:justify-end">
            <p className="shrink-0 font-bold text-slate-900">{money(product.price)}</p>
            <button disabled={!product.available || user?.role === 'admin'} onClick={() => openQuantityModal(product)} className="min-h-10 shrink-0 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-bold text-white transition duration-200 hover:-translate-y-0.5 hover:bg-emerald-800 hover:shadow-md focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-600/20 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none">{!product.available ? 'Unavailable' : user?.role === 'admin' ? 'Customer account required' : 'Add to cart'}</button>
          </div>
        </article>)}
      </div>}
    </section>

    {selectedProduct && <div className="shop-overlay fixed inset-0 z-[60] grid place-items-center bg-slate-950/55 p-4 backdrop-blur-[2px]" onMouseDown={event => { if (event.target === event.currentTarget) setSelectedProduct(null); }}>
      <form role="dialog" aria-modal="true" aria-labelledby="quantity-dialog-title" onSubmit={addSelectedProduct} className="shop-dialog w-full max-w-sm rounded-2xl border border-white/70 bg-white p-5 shadow-2xl shadow-slate-950/20 sm:p-6">
        <div className="flex items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-wide text-emerald-700">Add to cart</p><h2 id="quantity-dialog-title" className="mt-1 text-xl font-bold">{selectedProduct.name}</h2><p className="mt-1 text-sm text-slate-500">{money(selectedProduct.price)} each</p></div><button type="button" aria-label="Close quantity dialog" onClick={() => setSelectedProduct(null)} className="grid h-9 w-9 place-items-center rounded-lg text-xl text-slate-500 hover:bg-slate-100">×</button></div>
        <label className="mt-5 block text-sm font-semibold">Quantity<input autoFocus type="number" inputMode="numeric" min="1" max="10000" step="1" value={quantity} aria-invalid={!!quantityError} aria-describedby={quantityError ? 'quantity-error' : undefined} onChange={event => { setQuantity(event.target.value); setQuantityError(''); }} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-3 text-base outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10" /></label>
        {quantityError && <p id="quantity-error" role="alert" className="mt-2 text-sm font-medium text-rose-700">{quantityError}</p>}
        <p className="mt-3 flex justify-between rounded-xl bg-slate-50 p-3 text-sm"><span className="text-slate-600">Subtotal</span><span className="font-bold">{quantity.trim() && Number.isInteger(Number(quantity)) && Number(quantity) > 0 ? money(selectedProduct.price * Number(quantity)) : '—'}</span></p>
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><button type="button" onClick={() => setSelectedProduct(null)} className="rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50">Cancel</button><button className="rounded-xl bg-emerald-700 px-4 py-3 text-sm font-bold text-white hover:bg-emerald-800">Add to cart</button></div>
      </form>
    </div>}
  </main>;
}
