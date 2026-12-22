import { useState, useEffect } from 'react';
import axios from '../../api/axios';
import { useNavigate } from 'react-router-dom';
import AdminSideNav from '../../components/AdminSideNav';
import { apiErrorMessage } from '../../api/errorMessage';

interface Product {
  _id: string;
  proName: string;
  quantity: number;
  price: number;
}

interface BulkItem {
  productId: string;
  productName: string;
  quantity: number;
  reason: string;
}

type RemovalReason = 'sale' | 'damage' | 'expiry' | 'internal_use' | 'correction' | 'other';

const removalReasonOptions: { value: RemovalReason; label: string }[] = [
  { value: 'sale', label: 'Sale' },
  { value: 'damage', label: 'Damaged goods' },
  { value: 'expiry', label: 'Expired goods' },
  { value: 'internal_use', label: 'Internal use' },
  { value: 'correction', label: 'Stock correction' },
  { value: 'other', label: 'Other' },
];

const AdminStock = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [activeTab, setActiveTab] = useState<'single' | 'bulk'>('single');
  
  // Single product management
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [showProductList, setShowProductList] = useState(false);
  const [operation, setOperation] = useState<'add' | 'reduce'>('add');
  const [quantity, setQuantity] = useState('');
  const [reason, setReason] = useState('');
  const [supplierName, setSupplierName] = useState('');
  const [reductionReason, setReductionReason] = useState<RemovalReason | ''>('');
  const [buyerName, setBuyerName] = useState('');
  
  // Bulk removal
  const [bulkItems, setBulkItems] = useState<BulkItem[]>([]);
  const [bulkProductSearch, setBulkProductSearch] = useState('');
  const [bulkShowList, setBulkShowList] = useState(false);
  const [bulkQuantity, setBulkQuantity] = useState('');
  const [bulkReason, setBulkReason] = useState('');
  const [bulkReductionReason, setBulkReductionReason] = useState<RemovalReason | ''>('');
  const [bulkBuyerName, setBulkBuyerName] = useState('');
  const [bulkErrors, setBulkErrors] = useState<Record<string, string>>({});
  
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    fetchProducts();
  }, []);

  const fetchProducts = async () => {
    try {
      const response = await axios.get('/api/products');
      setProducts(response.data);
    } catch (err) {
      setError('Failed to load products');
      console.error(err);
    }
  };

  // SINGLE PRODUCT MANAGEMENT
  const handleProductSelect = (product: Product) => {
    setSelectedProduct(product);
    setSearchInput(product.proName);
    setShowProductList(false);
    setQuantity('');
    setReason('');
    setSupplierName('');
    setBuyerName('');
    setMessage('');
    setError('');
  };

  const filteredProducts = products.filter(p =>
    p.proName.toLowerCase().includes(searchInput.toLowerCase())
  );

  const handleUpdateStock = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');

    if (!selectedProduct) {
      setError('Please select a product');
      return;
    }

    if (!quantity || isNaN(Number(quantity)) || Number(quantity) <= 0 || !Number.isInteger(Number(quantity))) {
      setError('Enter a whole number greater than zero');
      return;
    }

    if (operation === 'add') {
      if (!supplierName.trim()) {
        setError('Supplier name is required when adding stock');
        return;
      }
    } else {
      if (!reductionReason) {
        setError('Choose a reason for removing stock');
        return;
      }
      if (reductionReason === 'sale' && !buyerName.trim()) {
        setError('Buyer name is required for a sale');
        return;
      }
      if (selectedProduct.quantity < Number(quantity)) {
        setError(
          `Cannot reduce by ${quantity}. Current stock is only ${selectedProduct.quantity} units`
        );
        return;
      }
    }

    setLoading(true);

    try {
      const response = await axios.post('/api/stock/update', {
        productId: selectedProduct._id,
        operation,
        quantity: Number(quantity),
        reason: reason.trim() || undefined,
        supplierName: supplierName.trim() || undefined,
        reasonType: operation === 'reduce' ? reductionReason : undefined,
        buyerName: operation === 'reduce' && reductionReason === 'sale' ? buyerName.trim() || undefined : undefined,
      });

      setMessage(response.data.message);
      
      setProducts(
        products.map(p => 
          p._id === selectedProduct._id 
            ? { ...p, quantity: response.data.product.quantity }
            : p
        )
      );

      setSelectedProduct({
        ...selectedProduct,
        quantity: response.data.product.quantity
      });

      setQuantity('');
      setReason('');
      setSupplierName('');
      setBuyerName('');
      
      setTimeout(() => setMessage(''), 3000);
    } catch (err) {
      setError(apiErrorMessage(err, 'Failed to update stock'));
    } finally {
      setLoading(false);
    }
  };

  // BULK REMOVAL MANAGEMENT
  const handleAddBulkItem = (product: Product) => {
    if (!bulkQuantity || isNaN(Number(bulkQuantity)) || Number(bulkQuantity) <= 0 || !Number.isInteger(Number(bulkQuantity))) {
      setError('Enter a whole number greater than zero');
      return;
    }

    if (product.quantity < Number(bulkQuantity)) {
      setError(
        `Cannot reduce by ${bulkQuantity}. Current stock is only ${product.quantity} units`
      );
      return;
    }

    const newBulkItem: BulkItem = {
      productId: product._id,
      productName: product.proName,
      quantity: Number(bulkQuantity),
      reason: bulkReason.trim()
    };

    // Check if item already exists, if so update it
    const existingIndex = bulkItems.findIndex(item => item.productId === product._id);
    if (existingIndex > -1) {
      const updatedItems = [...bulkItems];
      updatedItems[existingIndex] = newBulkItem;
      setBulkItems(updatedItems);
    } else {
      setBulkItems([...bulkItems, newBulkItem]);
    }

    setBulkErrors(current => {
      const next = { ...current };
      delete next[product._id];
      return next;
    });

    setBulkProductSearch('');
    setBulkQuantity('');
    setBulkReason('');
    setBulkShowList(false);
    setError('');
  };

  const handleRemoveBulkItem = (productId: string) => {
    setBulkItems(bulkItems.filter(item => item.productId !== productId));
    setBulkErrors(current => {
      const next = { ...current };
      delete next[productId];
      return next;
    });
  };

  const handleSubmitBulkRemoval = async () => {
    setError('');
    setMessage('');

    if (bulkItems.length === 0) {
      setError('Please add at least one item');
      return;
    }
    if (!bulkReductionReason) {
      setError('Choose a reason for removing stock');
      return;
    }
    if (bulkReductionReason === 'sale' && !bulkBuyerName.trim()) {
      setError('Enter the buyer name for this sale batch');
      return;
    }

    setLoading(true);

    try {
      const response = await axios.post('/api/stock/bulk-remove', {
        items: bulkItems.map(item => ({
          ...item,
          reasonType: bulkReductionReason,
          buyerName: bulkReductionReason === 'sale' ? bulkBuyerName.trim() || undefined : undefined,
        }))
      });

      setMessage(response.data.successCount > 0 ? `Removed stock from ${response.data.successCount} product${response.data.successCount === 1 ? '' : 's'}.` : '');
      if (response.data.errorCount > 0) {
        setError(`${response.data.errorCount} item${response.data.errorCount === 1 ? '' : 's'} could not be removed. Check the remaining items and retry.`);
      }
      
      await fetchProducts();
      const failedIds = new Set<string>((response.data.errors || []).map((item: { productId: string }) => item.productId));
      setBulkErrors(Object.fromEntries((response.data.errors || []).map((item: { productId: string; error: string }) => [item.productId, item.error])));
      setBulkItems(items => items.filter(item => failedIds.has(item.productId)));
      setBulkProductSearch('');
      setBulkReason('');
      if (response.data.errorCount === 0) setBulkBuyerName('');
      
      setTimeout(() => setMessage(''), 3000);
    } catch (err) {
      setError(apiErrorMessage(err, 'Failed to process bulk removal'));
    } finally {
      setLoading(false);
    }
  };

  const filteredBulkProducts = products.filter(p =>
    p.proName.toLowerCase().includes(bulkProductSearch.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-[#f8f5ef] pb-20 text-slate-900 lg:ml-64 lg:pb-0">
      <AdminSideNav active="stock" />
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 shadow-sm backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
          <div><p className="text-[10px] font-bold uppercase tracking-[.16em] text-emerald-700">Inventory operations</p><h1 className="text-xl font-bold tracking-tight sm:text-2xl">Stock movement</h1></div>
          <button 
            onClick={() => navigate('/admin/dashboard')}
            className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
          >
            Back
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">
        {/* Tab Navigation */}
        <div className="mb-6 flex gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
          <button
            onClick={() => setActiveTab('single')}
            className={`flex-1 px-4 py-2 rounded-lg font-medium transition text-sm md:text-base ${
              activeTab === 'single'
                ? 'bg-emerald-700 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            Single Product
          </button>
          <button
            onClick={() => setActiveTab('bulk')}
            className={`flex-1 px-4 py-2 rounded-lg font-medium transition text-sm md:text-base ${
              activeTab === 'bulk'
                ? 'bg-rose-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            Bulk Remove
          </button>
        </div>

        {/* Messages */}
        {message && (
          <div role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-800">
            {message}
          </div>
        )}

        {error && (
          <div role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm font-medium text-rose-700">
            {error}
          </div>
        )}

        {/* SINGLE PRODUCT TAB */}
        {activeTab === 'single' && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
              <div className="mb-5"><p className="text-xs font-bold uppercase tracking-[.14em] text-emerald-700">Single item</p><h2 className="mt-1 text-lg font-bold sm:text-xl">Update stock quantity</h2><p className="mt-1 text-sm text-slate-500">Receive a delivery or correct an item’s on-hand count.</p></div>

              <form onSubmit={handleUpdateStock} className="space-y-4">
                {/* Product Selection */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Select Product
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={searchInput}
                      onChange={(e) => {
                        setSearchInput(e.target.value);
                        setShowProductList(true);
                      }}
                      onFocus={() => setShowProductList(true)}
                      placeholder="Search product..."
                      className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
                    />
                    {showProductList && (
                      <div className="absolute left-0 right-0 top-full z-20 mt-1 max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl">
                        {filteredProducts.map(product => (
                          <button
                            key={product._id}
                            type="button"
                            onClick={() => handleProductSelect(product)}
                            className="w-full border-b px-4 py-3 text-left transition last:border-b-0 hover:bg-emerald-50"
                          >
                            <div className="font-medium text-sm">{product.proName}</div>
                            <div className="text-xs text-gray-600">Stock: {product.quantity}</div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {selectedProduct && (
                  <>
                    {/* Current Quantity */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Current Quantity
                      </label>
                      <input
                        type="number"
                        value={selectedProduct.quantity}
                        disabled
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 font-semibold text-slate-600"
                      />
                    </div>

                    {/* Operation Selection */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Operation
                      </label>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <label className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition ${operation === 'add' ? 'border-emerald-300 bg-emerald-50/70' : 'border-slate-200 hover:bg-slate-50'}`}>
                          <input
                            type="radio"
                            name="operation"
                            value="add"
                            checked={operation === 'add'}
                            onChange={(e) => {
                              setOperation(e.target.value as 'add' | 'reduce');
                              setQuantity('');
                              setReason('');
                              setSupplierName('');
                              setBuyerName('');
                              setError('');
                            }}
                            className="h-4 w-4 accent-emerald-700"
                          />
                          <span className="text-sm font-semibold text-slate-800">
                            Receive stock
                          </span>
                        </label>
                        <label className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition ${operation === 'reduce' ? 'border-rose-300 bg-rose-50/70' : 'border-slate-200 hover:bg-slate-50'}`}>
                          <input
                            type="radio"
                            name="operation"
                            value="reduce"
                            checked={operation === 'reduce'}
                            onChange={(e) => {
                              setOperation(e.target.value as 'add' | 'reduce');
                              setQuantity('');
                              setReason('');
                              setSupplierName('');
                              setBuyerName('');
                              setError('');
                            }}
                            className="h-4 w-4 accent-rose-600"
                          />
                          <span className="text-sm font-semibold text-slate-800">
                            Remove stock
                          </span>
                        </label>
                      </div>
                    </div>

                    {/* Quantity Input */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Quantity to {operation === 'add' ? 'Add' : 'Remove'}
                      </label>
                      <input
                        type="number"
                        value={quantity}
                        onChange={(e) => setQuantity(e.target.value)}
                        min="1"
                        step="1"
                        className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
                        placeholder="Enter quantity"
                      />
                    </div>

                    {/* Preview */}
                    {quantity && !isNaN(Number(quantity)) && (
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                        <p className="text-sm text-gray-600">
                          <span className="font-medium">New Stock:</span>{' '}
                        <span className={`text-lg font-bold ${operation === 'reduce' && Number(quantity) > selectedProduct.quantity ? 'text-rose-700' : 'text-slate-900'}`}>
                            {operation === 'add'
                              ? selectedProduct.quantity + Number(quantity)
                              : selectedProduct.quantity - Number(quantity)}
                          </span>{' '}
                          units
                        </p>
                      {operation === 'reduce' && Number(quantity) > selectedProduct.quantity && <p className="mt-1 text-xs font-medium text-rose-700">This is more than the available stock.</p>}
                      </div>
                    )}

                    {/* Conditional Fields */}
                    {operation === 'add' ? (
                      <>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Supplier / Seller <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={supplierName}
                          onChange={(e) => setSupplierName(e.target.value)}
                          required
                          className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
                          placeholder="Who supplied these items?"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Notes (Optional)
                        </label>
                        <textarea
                          value={reason}
                          onChange={(e) => setReason(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
                          placeholder="Invoice number or other notes"
                          rows={2}
                        />
                      </div>
                      </>
                    ) : (
                      <>
                        <div>
                          <label className="mb-2 block text-sm font-medium text-slate-700">Reason for removing stock</label>
                          <select required value={reductionReason} onChange={e => { const nextReason = e.target.value as RemovalReason | ''; setReductionReason(nextReason); if (nextReason !== 'sale') setBuyerName(''); }} className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-rose-500 focus:ring-4 focus:ring-rose-500/10">
                            <option value="" disabled>Choose a reason</option>
                            {removalReasonOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
                          </select>
                        </div>
                        {reductionReason === 'sale' && <div>
                          <label className="mb-2 block text-sm font-medium text-slate-700">Buyer name <span className="text-rose-600">*</span></label>
                          <input type="text" required value={buyerName} onChange={e => setBuyerName(e.target.value)} className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-rose-500 focus:ring-4 focus:ring-rose-500/10" placeholder="Enter the buyer name" />
                        </div>}
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Notes (Optional)
                          </label>
                          <textarea
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
                            placeholder="Any additional notes"
                            rows={2}
                          />
                        </div>
                      </>
                    )}

                    {/* Buttons */}
                    <div className="flex gap-3 pt-4">
                      <button
                        type="submit"
                        disabled={loading}
                        className={`flex-1 px-6 py-3 text-white rounded-lg transition font-medium disabled:opacity-50 text-sm md:text-base ${
                          operation === 'add'
                            ? 'bg-emerald-700 hover:bg-emerald-800'
                            : 'bg-rose-600 hover:bg-rose-700'
                        }`}
                      >
                        {loading ? 'Updating...' : `${operation === 'add' ? 'Add Stock' : 'Remove Stock'}`}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedProduct(null);
                          setSearchInput('');
                          setQuantity('');
                          setReason('');
                          setSupplierName('');
                          setBuyerName('');
                          setError('');
                        }}
                        className="flex-1 rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 md:text-base"
                      >
                        Clear
                      </button>
                    </div>
                  </>
                )}
              </form>
            </div>
          </div>
        )}

        {/* BULK REMOVE TAB */}
        {activeTab === 'bulk' && (
          <div className="space-y-4">
            {/* Add Items Section */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
              <div className="mb-5"><p className="text-xs font-bold uppercase tracking-[.14em] text-rose-700">Bulk removal</p><h2 className="mt-1 text-lg font-bold sm:text-xl">Build a removal list</h2><p className="mt-1 text-sm text-slate-500">Add multiple products, review their quantities, then record the changes together.</p></div>

              <div className="mb-5 grid gap-3 sm:grid-cols-2">
                <label className="block text-sm font-medium text-slate-700">Reason for this removal
                  <select required value={bulkReductionReason} onChange={e => { const nextReason = e.target.value as RemovalReason | ''; setBulkReductionReason(nextReason); if (nextReason !== 'sale') setBulkBuyerName(''); }} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm font-normal outline-none transition focus:border-rose-500 focus:ring-4 focus:ring-rose-500/10">
                    <option value="" disabled>Choose a reason</option>
                    {removalReasonOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
                  </select>
                </label>
                {bulkReductionReason === 'sale' && <label className="block text-sm font-medium text-slate-700">Buyer name <span className="text-rose-600">*</span>
                  <input type="text" required value={bulkBuyerName} onChange={e => setBulkBuyerName(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm font-normal outline-none transition focus:border-rose-500 focus:ring-4 focus:ring-rose-500/10" placeholder="Buyer for all items in this batch" />
                </label>}
              </div>

              <form onSubmit={(e) => {
                e.preventDefault();
                const product = filteredBulkProducts[0];
                if (product) {
                  handleAddBulkItem(product);
                }
              }} className="space-y-4">
                {/* Product Selection */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Search Product
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={bulkProductSearch}
                      onChange={(e) => {
                        setBulkProductSearch(e.target.value);
                        setBulkShowList(true);
                      }}
                      onFocus={() => setBulkShowList(true)}
                      placeholder="Search product..."
                      className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-rose-500 focus:ring-4 focus:ring-rose-500/10"
                    />
                    {bulkShowList && (
                      <div className="absolute left-0 right-0 top-full z-20 mt-1 max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl">
                        {filteredBulkProducts.length > 0 ? (
                          filteredBulkProducts.map(product => (
                            <button
                              key={product._id}
                              type="button"
                              onClick={() => {
                                setBulkProductSearch(product.proName);
                                setBulkShowList(false);
                              }}
                              className="w-full border-b px-4 py-3 text-left text-sm transition last:border-b-0 hover:bg-rose-50"
                            >
                              <div className="font-medium">{product.proName}</div>
                              <div className="text-xs text-gray-600">Stock: {product.quantity}</div>
                            </button>
                          ))
                        ) : (
                          <div className="px-4 py-2 text-sm text-gray-600">No products found</div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Quantity Input */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Quantity to Remove
                  </label>
                  <input
                    type="number"
                    value={bulkQuantity}
                    onChange={(e) => setBulkQuantity(e.target.value)}
                    min="1"
                    step="1"
                    className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-rose-500 focus:ring-4 focus:ring-rose-500/10"
                    placeholder="Enter quantity"
                  />
                </div>

                {/* Notes */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Notes (Optional)
                  </label>
                  <textarea
                    value={bulkReason}
                    onChange={(e) => setBulkReason(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-rose-500 focus:ring-4 focus:ring-rose-500/10"
                    placeholder="Any notes for this item"
                    rows={2}
                  />
                </div>

                {/* Add Button */}
                <button
                  type="button"
                  onClick={() => {
                    const product = filteredBulkProducts.find(p =>
                      p.proName.toLowerCase() === bulkProductSearch.toLowerCase()
                    );
                    if (product) {
                      handleAddBulkItem(product);
                    } else {
                      setError('Please select a valid product from the list');
                    }
                  }}
                  className="w-full rounded-xl border border-rose-200 bg-rose-50 px-6 py-3 text-sm font-semibold text-rose-700 transition hover:bg-rose-100 md:text-base"
                >
                  + Add Item
                </button>
              </form>
            </div>

            {/* Items List */}
            {bulkItems.length > 0 && (
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
                <h2 className="text-lg md:text-xl font-semibold mb-4">
                  Items to Remove ({bulkItems.length})
                </h2>

                <div className="space-y-2">
                  {bulkItems.map((item) => (
                    <div
                      key={item.productId}
                      className="flex items-start justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 p-3"
                    >
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm md:text-base">{item.productName}</p>
                        <p className="text-xs md:text-sm text-gray-600">
                          Qty: <span className="font-semibold">{item.quantity}</span>
                        </p>
                        {item.reason && (
                          <p className="text-xs text-gray-500 mt-1">{item.reason}</p>
                        )}
                        {bulkErrors[item.productId] && <p className="mt-1 text-xs font-medium text-rose-700">{bulkErrors[item.productId]}</p>}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveBulkItem(item.productId)}
                        className="shrink-0 rounded-lg px-3 py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-50"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>

                {/* Submit Button */}
                <button
                  onClick={handleSubmitBulkRemoval}
                  disabled={loading}
                  className="mt-6 w-full rounded-xl bg-rose-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-rose-700 disabled:opacity-50 md:text-base"
                >
                  {loading ? 'Processing...' : `Remove All (${bulkItems.length} items)`}
                </button>
              </div>
            )}
          </div>
        )}

        {/* Quick Navigation */}
        <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
          <h2 className="text-lg font-semibold mb-4">Quick Navigation</h2>
          <button 
            onClick={() => navigate('/admin/stock-history')}
            className="w-full rounded-xl bg-emerald-700 px-6 py-3 text-sm font-semibold text-white transition hover:bg-emerald-800 md:w-auto md:text-base"
          >
            View Stock History
          </button>
        </div>
      </div>
    </div>
  );
};

export default AdminStock;
