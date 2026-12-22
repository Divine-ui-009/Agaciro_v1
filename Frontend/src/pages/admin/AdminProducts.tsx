import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from 'react-router-dom';
import { getProducts, addProduct, updateProduct, deleteProduct } from '../../api/ProductApi';
import { apiErrorMessage } from '../../api/errorMessage';
import type { Product } from '../../types/Product';
import AdminSideNav from '../../components/AdminSideNav';

export default function AdminProducts(){
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [stockFilter, setStockFilter] = useState<'all' | 'low'>(searchParams.get('stock') === 'low' ? 'low' : 'all');
  const [notice, setNotice] = useState('');
  const [formError, setFormError] = useState('');

  const [form, setForm] = useState({
    name: '',
    description: '',
    price: 0,
    category: '',
    stock: 0,
    reorderLevel: 5,
    supplierName: '',
  });

  useEffect(() => {
    getProducts()
      .then((res) => setProducts(res || []))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value, type, checked } = e.target as HTMLInputElement;
    // Keep the last valid numeric value while a field is temporarily cleared;
    // converting an empty input with Number('') would show a misleading zero.
    if (type === 'number' && value === '') return;
    setForm((f) => ({ ...f, [name]: type === 'checkbox' ? checked : (type === 'number' ? Number(value) : value) }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    try {
      if (editingId) {
        // Update existing product
        await updateProduct(editingId, {
          name: form.name,
          description: form.description,
          price: Number(form.price),
          category: form.category,
          stock: Number(form.stock),
          reorderLevel: Number(form.reorderLevel),
        });
      } else {
        // Add new product
        await addProduct({
          name: form.name,
          description: form.description,
          price: Number(form.price),
          category: form.category,
          stock: Number(form.stock),
          supplierName: form.supplierName,
          reorderLevel: Number(form.reorderLevel),
        });
      }
      
      // refresh list
      const updated = await getProducts();
      setProducts(updated || []);
      closeModal();
      setNotice(editingId ? 'Product details updated.' : 'Product and initial stock recorded in activity history.');
      window.setTimeout(() => setNotice(''), 3500);
    } catch (err) {
      console.error('Failed to save product', err);
      setFormError(apiErrorMessage(err, 'Could not save this product. Please check the details and try again.'));
    }
  };

  const openEditModal = (product: Product) => {
    setEditingId(product._id);
    setForm({
      name: product.name,
      description: product.description,
      price: product.price,
      category: product.category,
      stock: product.stock,
      reorderLevel: product.reorderLevel,
      supplierName: '',
    });
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingId(null);
    setForm({ name: '', description: '', price: 0, category: '', stock: 0, reorderLevel: 5, supplierName: '' });
  };

  const handleDelete = async (id: string) => {
    if (window.confirm('Are you sure you want to delete this product?')) {
      try {
        await deleteProduct(id);
        const updated = await getProducts();
        setProducts(updated || []);
        setNotice('Product removed from your inventory.');
        window.setTimeout(() => setNotice(''), 3500);
      } catch (err) {
        console.error('Failed to delete product', err);
        setNotice('Could not delete this product. Please try again.');
      }
    }
  };

  const visibleProducts = products
    .filter(product => [product.name, product.category, product.description].some(value => value?.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())))
    .filter(product => stockFilter === 'all' || product.stock <= product.reorderLevel)
    .sort((a, b) => a.name.localeCompare(b.name));

  const changeStockFilter = (filter: 'all' | 'low') => {
    setStockFilter(filter);
    setSearchParams(filter === 'low' ? { stock: 'low' } : {});
  };

  return (
    <div className="min-h-screen bg-[#f8f5ef] pb-20 text-slate-900 lg:ml-64 lg:pb-0">
      <AdminSideNav active="inventory" />
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 shadow-sm backdrop-blur">
        <div className="mx-auto max-w-7xl px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center space-x-3">
              <button 
                aria-label="Go back to dashboard" 
                onClick={() => navigate('/admin/dashboard')} 
                className="grid h-10 w-10 place-items-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                title="Back to Dashboard"
              >
                ←
              </button>
              <h1 className="text-xl font-bold tracking-tight sm:text-2xl">Product catalog</h1>
            </div>

            <div className="flex gap-2">
              <button 
                onClick={() => setShowModal(true)} 
                className="rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800"
              >
                ＋ Add product
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">
      {notice && <div role="status" className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">{notice}</div>}

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><p className="text-xs font-medium text-slate-500">Products listed</p><p className="mt-2 text-2xl font-bold tabular-nums">{products.length}</p></div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><p className="text-xs font-medium text-slate-500">Need replenishment</p><p className="mt-2 text-2xl font-bold tabular-nums text-amber-700">{products.filter(product => product.stock <= product.reorderLevel).length}</p></div>
        <div className="col-span-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:col-span-1"><p className="text-xs font-medium text-slate-500">Out of stock</p><p className="mt-2 text-2xl font-bold tabular-nums text-rose-700">{products.filter(product => product.stock === 0).length}</p></div>
      </div>

      <section>
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div><h2 className="text-lg font-bold">All products</h2><p className="mt-1 text-xs text-slate-500">Search and manage the items you carry.</p></div>
          <div className="flex flex-col gap-2 sm:items-end">
            <label className="relative block w-full sm:w-72"><span className="sr-only">Search products</span><span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">⌕</span><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search name, category, or details" className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10" /></label>
            <div className="flex gap-2" aria-label="Filter inventory by stock level">
              <button onClick={() => changeStockFilter('all')} className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${stockFilter === 'all' ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'}`}>All items</button>
              <button onClick={() => changeStockFilter('low')} className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${stockFilter === 'low' ? 'bg-amber-100 text-amber-900 ring-1 ring-amber-200' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'}`}>Needs replenishment</button>
            </div>
          </div>
        </div>
        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">Loading your catalog…</div>
        ) : products.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center"><p className="font-semibold">Your catalog is ready for its first item</p><p className="mt-1 text-sm text-slate-500">Add a product to start tracking quantities and prices.</p></div>
        ) : (
          <div className="grid gap-3 lg:grid-cols-2">
            {visibleProducts.map(p => {
              return (
                <div key={p._id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md sm:p-6">
                  <div className="grid grid-cols-1 gap-4">
                    {/* Product Info */}
                    <div className="flex flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between gap-3"><div className="flex min-w-0 items-center gap-3"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-emerald-50 font-bold text-emerald-700">{p.name.slice(0, 1).toUpperCase()}</span><div className="min-w-0"><h3 className="truncate font-bold text-lg">{p.name}</h3><p className="mt-0.5 text-xs text-slate-500">{p.category || 'General inventory'}</p></div></div><StockBadge quantity={p.stock} reorderLevel={p.reorderLevel} /></div>
                        {p.description && <p className="my-4 line-clamp-2 text-sm text-slate-500">{p.description}</p>}
                        <div className="mt-5 grid grid-cols-3 gap-3 rounded-xl bg-slate-50 p-3"><div><p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">Unit price</p><p className="mt-1 font-bold tabular-nums">RWF {new Intl.NumberFormat('en-RW').format(p.price)}</p></div><div><p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">On hand</p><p className="mt-1 font-bold tabular-nums">{p.stock} <span className="text-xs font-medium text-slate-400">units</span></p></div><div><p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">Alert at</p><p className="mt-1 font-bold tabular-nums">{p.reorderLevel} <span className="text-xs font-medium text-slate-400">units</span></p></div></div>
                      </div>

                      {/* Action Buttons */}
                      <div className="mt-4 flex gap-2 border-t border-slate-100 pt-4">
                        <button 
                          onClick={() => openEditModal(p)}
                          className="rounded-lg bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-200"
                        >
                          Edit
                        </button>
                        <button 
                          onClick={() => handleDelete(p._id)}
                          className="rounded-lg px-4 py-2 text-sm font-semibold text-rose-600 transition hover:bg-rose-50"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {!loading && products.length > 0 && visibleProducts.length === 0 && <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">{stockFilter === 'low' ? 'All products are above the low-stock threshold.' : `No products match “${search}”.`}</div>}
      </section>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-3 backdrop-blur-sm sm:p-6">
          <form onSubmit={handleSubmit} className="my-auto max-h-[calc(100dvh-1.5rem)] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:max-h-[calc(100dvh-3rem)] sm:p-7">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold">{editingId ? 'Edit Product' : 'Add Product'}</h2>
              <button type="button" onClick={closeModal} aria-label="Close product form" className="grid h-9 w-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100">×</button>
            </div>

            {formError && <p role="alert" className="mb-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{formError}</p>}

            <label className="block mb-3">
              <span className="text-sm font-medium">Product Name *</span>
              <input name="name" value={form.name} onChange={handleChange} required className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10" />
            </label>

            <label className="block mb-3">
              <span className="text-sm font-medium">Description</span>
              <textarea name="description" value={form.description} onChange={handleChange} className="mt-1 h-20 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10" />
            </label>

            <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label>
                <span className="text-sm font-medium">Price *</span>
                <input name="price" type="number" min="0" step="0.01" value={form.price} onChange={handleChange} required className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10" />
              </label>
              {!editingId ? <label>
                <span className="text-sm font-medium">Initial stock *</span>
                <input name="stock" type="number" min="0" step="1" value={form.stock} onChange={handleChange} required className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10" />
              </label> : <div className="rounded-xl bg-slate-50 p-3 text-sm"><span className="font-medium">Current stock</span><p className="mt-1 text-slate-600">{form.stock} units · update through Stock movement to record the seller or removal reason.</p></div>}
            </div>

            <label className="mb-3 block">
              <span className="text-sm font-medium">Alert when stock reaches *</span>
              <input name="reorderLevel" type="number" min="0" step="1" value={form.reorderLevel} onChange={handleChange} required className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10" />
              <span className="mt-1 block text-xs text-slate-500">Show this product in Needs replenishment at this quantity or below. Set 0 to alert only when out of stock.</span>
            </label>

            {!editingId && form.stock > 0 && <label className="mb-3 block">
              <span className="text-sm font-medium">Seller / supplier for initial stock *</span>
              <input name="supplierName" value={form.supplierName} onChange={handleChange} required className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10" />
            </label>}

            <label className="block mb-3">
              <span className="text-sm font-medium">Category</span>
              <input name="category" value={form.category} onChange={handleChange} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10" />
            </label>


            <div className="mt-5 flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
              <button type="button" onClick={closeModal} className="px-4 py-2 border border-gray-300 rounded hover:bg-gray-50">Cancel</button>
              <button type="submit" className="rounded-xl bg-emerald-700 px-4 py-2.5 font-semibold text-white transition hover:bg-emerald-800">{editingId ? 'Save changes' : 'Create product'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function StockBadge({ quantity, reorderLevel }: { quantity: number; reorderLevel: number }) {
  const state = quantity === 0
    ? { label: 'Out of stock', classes: 'bg-rose-50 text-rose-700' }
    : quantity <= reorderLevel
      ? { label: 'Low stock', classes: 'bg-amber-50 text-amber-800' }
      : { label: 'In stock', classes: 'bg-emerald-50 text-emerald-700' };
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold ${state.classes}`}>{state.label}</span>;
}
