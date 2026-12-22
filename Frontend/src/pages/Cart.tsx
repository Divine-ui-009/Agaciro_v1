import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../context/useCart';
import { useAuth } from '../context/AuthContext';
import { orderErrorMessage, placeOrder } from '../api/orderApi';
import { getShopCatalog } from '../api/ProductApi';

const money = (amount: number) => new Intl.NumberFormat('en-RW', { style: 'currency', currency: 'RWF', maximumFractionDigits: 0 }).format(amount);

export default function Cart() {
  const cart = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [address, setAddress] = useState('');
  const [contactPhone, setContactPhone] = useState(user?.phone || '');
  const [paymentMethod, setPaymentMethod] = useState<'Mobile money' | 'Cash on delivery' | 'Bank payment'>('Cash on delivery');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [quantityDrafts, setQuantityDrafts] = useState<Record<string, string>>({});
  const [quantityErrors, setQuantityErrors] = useState<Record<string, string>>({});
  const [pickerOpen, setPickerOpen] = useState(false);
  const [authPromptOpen, setAuthPromptOpen] = useState(false);
  const [catalog, setCatalog] = useState<Awaited<ReturnType<typeof getShopCatalog>>>([]);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [catalogError, setCatalogError] = useState('');
  const [catalogSearch, setCatalogSearch] = useState('');
  const [addedProduct, setAddedProduct] = useState('');
  const [additionalQuantities, setAdditionalQuantities] = useState<Record<string, string>>({});
  const [additionalQuantityErrors, setAdditionalQuantityErrors] = useState<Record<string, string>>({});
  const filteredCatalog = useMemo(() => {
    const query = catalogSearch.trim().toLocaleLowerCase();
    return catalog.filter(product => product.available && [product.name, product.category, product.description].some(value => value?.toLocaleLowerCase().includes(query)));
  }, [catalog, catalogSearch]);

  useEffect(() => {
    if (!pickerOpen && !authPromptOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') { setPickerOpen(false); setAuthPromptOpen(false); } };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [pickerOpen, authPromptOpen]);

  const openProductPicker = async () => {
    setPickerOpen(true);
    setCatalogSearch('');
    setAddedProduct('');
    if (catalog.length) return;
    setCatalogLoading(true);
    setCatalogError('');
    try { setCatalog(await getShopCatalog()); }
    catch { setCatalogError('Could not load products. Please try again.'); }
    finally { setCatalogLoading(false); }
  };

  const addCatalogProduct = (product: (typeof catalog)[number]) => {
    if (!user) { setPickerOpen(false); setAuthPromptOpen(true); return; }
    cart.add(product, 1);
    setAddedProduct(product.name);
  };

  const addMoreOfProduct = (product: (typeof catalog)[number]) => {
    const rawQuantity = additionalQuantities[product._id] || '';
    const quantity = Number(rawQuantity);
    if (!rawQuantity.trim() || !Number.isInteger(quantity) || quantity < 1 || quantity > 10000) {
      setAdditionalQuantityErrors(current => ({ ...current, [product._id]: 'Enter a valid quantity to add.' }));
      return;
    }
    cart.add(product, quantity);
    setAdditionalQuantities(current => ({ ...current, [product._id]: '' }));
    setAdditionalQuantityErrors(current => ({ ...current, [product._id]: '' }));
    setAddedProduct(`${quantity} × ${product.name}`);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!user) { setAuthPromptOpen(true); return; }
    const invalidQuantity = cart.items.find(item => { const draft = quantityDrafts[item._id]; return draft === '' || (draft !== undefined && (!Number.isInteger(Number(draft)) || Number(draft) < 1)); });
    if (invalidQuantity) { setQuantityErrors(current => ({ ...current, [invalidQuantity._id]: 'Enter a valid quantity before placing your order.' })); setError('Please enter a valid quantity for every product before placing your order.'); return; }
    setLoading(true); setError('');
    try {
      const currentProducts = await getShopCatalog();
      const currentById = new Map(currentProducts.map(product => [product._id, product]));
      let priceChanged = false;
      for (const item of cart.items) {
        const current = currentById.get(item._id);
        if (!current || !current.available) {
          setError(`${item.name} is no longer available. Remove it from your cart to continue.`);
          return;
        }
        if (current.price !== item.price) priceChanged = true;
        cart.updateProduct(current);
      }
      if (priceChanged) {
        setError('One or more prices changed. We updated your cart; review the new total and place the order again.');
        return;
      }
      await placeOrder(cart.items.map(item => ({ productId: item._id, quantity: item.quantity })), address, contactPhone, paymentMethod);
      cart.clear();
      navigate('/orders?placed=1');
    } catch (err) {
      setError(orderErrorMessage(err, 'Could not place your order. Please try again.'));
    } finally { setLoading(false); }
  };

  return <main className="min-h-screen bg-[#f8f5ef] px-4 py-8 text-slate-900 sm:px-6">
    <div className="mx-auto max-w-4xl">
      <Link to="/shop" className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-800 transition hover:text-emerald-950 hover:underline"><span aria-hidden="true">←</span> Back to shop</Link>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold tracking-tight">Your cart</h1>
        <button type="button" onClick={() => void openProductPicker()} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-white px-4 py-2 text-sm font-bold text-emerald-800 shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-300 hover:bg-emerald-50 hover:shadow-md focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-600/15"><span aria-hidden="true" className="text-lg leading-none">+</span> Add more products</button>
      </div>
      {!cart.items.length ? <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-8 text-center"><p className="font-semibold">Your cart is empty</p><Link to="/shop" className="mt-3 inline-block font-bold text-emerald-700">Browse products</Link></div> : <div className="mt-6 grid gap-6 lg:grid-cols-[1.2fr_.8fr]">
        <section className="space-y-3" aria-label="Cart items">
          {cart.items.map(item => <article key={item._id} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4">
            <div className="min-w-0"><h2 className="truncate font-semibold">{item.name}</h2><p className="mt-1 text-sm text-slate-500">{money(item.price)} each</p></div>
            <div className="flex items-center gap-3"><label className="text-xs text-slate-500">Qty <input type="number" min="1" max="10000" value={quantityDrafts[item._id] ?? String(item.quantity)} aria-invalid={!!quantityErrors[item._id]} onChange={event => { const value = event.target.value; setQuantityDrafts(current => ({ ...current, [item._id]: value })); setQuantityErrors(current => ({ ...current, [item._id]: value === '' ? 'Enter a quantity to continue.' : '' })); if (value !== '' && Number.isInteger(Number(value)) && Number(value) >= 1 && Number(value) <= 10000) cart.setQuantity(item._id, Number(value)); }} className="ml-1 w-20 rounded-lg border border-slate-300 px-2 py-2 text-sm text-slate-900" /></label>{quantityErrors[item._id] && <span role="alert" className="text-xs text-rose-700">{quantityErrors[item._id]}</span>}<span className="w-28 text-right font-bold">{money(item.price * item.quantity)}</span><button onClick={() => cart.remove(item._id)} className="rounded-lg px-2 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50">Remove</button></div>
          </article>)}
          <p className="text-xs leading-5 text-slate-500">Your order is sent to the shop for approval. Stock is checked and reserved after a manager or admin accepts it.</p>
        </section>
        <form onSubmit={submit} className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-bold">Delivery and payment</h2>
          <div className="mt-4 flex items-center justify-between border-b border-slate-100 pb-4"><span className="text-sm text-slate-600">Order total</span><span className="text-xl font-bold">{money(cart.total)}</span></div>
          {!user && <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Sign in or create a customer account to place this order. Your cart will stay on this device.</p>}
          {error && <p role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
          <label className="mt-4 block text-sm font-semibold">Delivery address<textarea required minLength={5} maxLength={500} value={address} onChange={event => setAddress(event.target.value)} placeholder="Street, district, city, and useful directions" className="mt-1 min-h-24 w-full rounded-xl border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-emerald-600" /></label>
          <label className="mt-4 block text-sm font-semibold">Phone for delivery updates<input required type="tel" value={contactPhone} onChange={event => setContactPhone(event.target.value)} placeholder="+250…" className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-emerald-600" /></label>
          <label className="mt-4 block text-sm font-semibold">Payment method<select value={paymentMethod} onChange={event => setPaymentMethod(event.target.value as typeof paymentMethod)} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 font-normal"><option>Cash on delivery</option><option>Mobile money</option><option>Bank payment</option></select></label>
          <p className="mt-2 text-xs leading-5 text-slate-500">Payment is arranged with the shop. This site does not collect payment details.</p>
          <button disabled={loading || !cart.items.length} className="mt-5 min-h-12 w-full rounded-xl bg-emerald-700 px-4 py-3 font-bold text-white hover:bg-emerald-800 disabled:opacity-50">{loading ? 'Placing order…' : user ? 'Place order' : 'Sign in to place order'}</button>
          {!user && <Link to="/register" className="mt-3 block text-center text-sm font-semibold text-emerald-800 hover:underline">Create a customer account</Link>}
        </form>
      </div>}
    </div>
    {pickerOpen && <div className="shop-overlay fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/55 p-3 backdrop-blur-[2px] sm:p-6" onMouseDown={event => { if (event.target === event.currentTarget) setPickerOpen(false); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="cart-product-picker-title" className="shop-dialog flex max-h-[min(88vh,760px)] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/70 bg-white shadow-2xl shadow-slate-950/20">
        <header className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4 sm:px-6"><div><p className="text-xs font-bold uppercase tracking-[.14em] text-emerald-700">Your order</p><h2 id="cart-product-picker-title" className="mt-1 text-xl font-bold">Add products</h2><p className="mt-1 text-sm text-slate-500">Search the catalog or browse available products below.</p></div><button type="button" aria-label="Close product picker" onClick={() => setPickerOpen(false)} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-xl text-slate-500 transition hover:bg-slate-100">×</button></header>
        <div className="border-b border-slate-100 px-5 py-4 sm:px-6"><label htmlFor="cart-product-search" className="sr-only">Search products</label><input id="cart-product-search" type="search" autoFocus value={catalogSearch} onChange={event => setCatalogSearch(event.target.value)} placeholder="Search by product or category" className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10" />{addedProduct && <p role="status" className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800">{addedProduct} added to your cart.</p>}</div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {catalogLoading ? <p className="p-8 text-center text-sm text-slate-500">Loading products...</p> : catalogError ? <div className="p-6 text-center"><p role="alert" className="text-sm text-rose-700">{catalogError}</p><button type="button" onClick={() => { setCatalog([]); void openProductPicker(); }} className="mt-3 text-sm font-semibold text-emerald-800 hover:underline">Try again</button></div> : filteredCatalog.length === 0 ? <p className="p-8 text-center text-sm text-slate-500">{catalogSearch ? 'No available products match your search.' : 'No available products right now.'}</p> : <ul className="divide-y divide-slate-100">
            {filteredCatalog.map(product => {
              const inCart = cart.items.find(item => item._id === product._id);
              return <li key={product._id} className="flex flex-wrap items-center gap-3 px-5 py-3.5 transition hover:bg-slate-50 sm:flex-nowrap sm:gap-4 sm:px-6">
                <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-50 font-bold text-emerald-800">{product.name.trim().charAt(0).toUpperCase()}</span>
                <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-x-2"><h3 className="truncate text-sm font-semibold text-slate-900">{product.name}</h3>{product.category && <span className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{product.category}</span>}</div>{product.description && <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">{product.description}</p>}</div>
                <span className="shrink-0 text-sm font-bold text-slate-800">{money(product.price)}</span>
                {inCart ? <div className="flex w-full items-center justify-end gap-2 sm:w-auto">
                  <label className="sr-only" htmlFor={`add-more-${product._id}`}>Quantity to add for {product.name}</label>
                  <input id={`add-more-${product._id}`} type="number" min="1" max="10000" value={additionalQuantities[product._id] ?? ''} aria-invalid={!!additionalQuantityErrors[product._id]} onChange={event => { setAdditionalQuantities(current => ({ ...current, [product._id]: event.target.value })); setAdditionalQuantityErrors(current => ({ ...current, [product._id]: '' })); }} placeholder="Qty" className="h-9 w-16 rounded-lg border border-slate-200 px-2 text-center text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/10" />
                  <button type="button" onClick={() => addMoreOfProduct(product)} className="min-h-9 shrink-0 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white transition hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-600/20">Add more</button>
                  {additionalQuantityErrors[product._id] && <span role="alert" className="text-xs text-rose-700">{additionalQuantityErrors[product._id]}</span>}
                </div> : <button type="button" onClick={() => addCatalogProduct(product)} className="min-h-9 shrink-0 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white transition hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-600/20">Add</button>}
              </li>;
            })}
          </ul>}
        </div>
        <footer className="flex items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/70 px-5 py-3.5 sm:px-6"><p className="text-sm text-slate-600">Cart total <span className="font-bold text-slate-900">{money(cart.total)}</span></p><button type="button" onClick={() => setPickerOpen(false)} className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100">Done</button></footer>
      </section>
    </div>}
    {authPromptOpen && <div className="shop-overlay fixed inset-0 z-[80] grid place-items-center bg-slate-950/55 p-4 backdrop-blur-[2px]" onMouseDown={event => { if (event.target === event.currentTarget) setAuthPromptOpen(false); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="cart-signin-title" className="shop-dialog w-full max-w-md rounded-3xl border border-white/70 bg-white p-6 shadow-2xl shadow-slate-950/20 sm:p-8">
        <div className="grid h-12 w-12 place-items-center rounded-2xl bg-emerald-50 text-emerald-800"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-6 w-6"><path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2Zm12-11V7a6 6 0 0 0-12 0v4"/></svg></div>
        <h2 id="cart-signin-title" className="mt-5 text-2xl font-bold tracking-tight text-slate-950">Sign in to place your order</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">Sign in or create a customer account to continue. The products in your cart will be waiting for you.</p>
        <div className="mt-6 grid gap-2 sm:grid-cols-2"><button type="button" onClick={() => navigate('/login', { state: { returnTo: '/cart' } })} className="min-h-11 rounded-xl bg-emerald-700 px-4 py-3 text-sm font-bold text-white transition hover:bg-emerald-800">Sign in</button><button type="button" onClick={() => navigate('/register')} className="min-h-11 rounded-xl border border-slate-200 px-4 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50">Create account</button></div>
        <div className="mt-3 flex items-center justify-between gap-3"><button type="button" onClick={() => setAuthPromptOpen(false)} className="rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-500 transition hover:bg-slate-50 hover:text-slate-700">Keep shopping</button><Link to="/" onClick={() => setAuthPromptOpen(false)} className="rounded-xl px-3 py-2.5 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-50">Go to homepage</Link></div>
      </section>
    </div>}
  </main>;
}
