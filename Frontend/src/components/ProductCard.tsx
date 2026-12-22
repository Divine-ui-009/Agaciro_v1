import { useState } from 'react';
import type { Product } from '../types/Product';
import api from '../api/axios';
import { useNavigate } from 'react-router-dom';
import { useCart } from '../context/useCart';

const resolveImage = (url: string) => {
  if (!url) return '';
  if (url.startsWith('http')) return url;
  const base = (api.defaults.baseURL || '').replace(/\/api\/?$/, '');
  return base + url;
};

export default function ProductCard({ product }: { product: Product }) {
  const imgSrc = resolveImage(product.imageUrl || '');
  const navigate = useNavigate();
  const cart = useCart();
  const [added, setAdded] = useState(false);
  const [imageError, setImageError] = useState(false);
  const addToCart = () => {
    cart.add({ _id: product._id, name: product.name, description: product.description, category: product.category, price: product.price });
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1200);
  };

  return (
    <div className="mb-3 w-full rounded-lg bg-white p-4 shadow-sm transition hover:shadow-md">
      {imgSrc && !imageError ? <img src={imgSrc} alt={product.name} className="mb-3 h-44 w-full rounded-md object-cover sm:h-48" onError={() => setImageError(true)} /> : <div className="mb-3 flex h-44 w-full items-center justify-center rounded-md bg-gray-200 sm:h-48"><span className="text-gray-500">No image</span></div>}
      <h2 className="text-base font-medium text-gray-800">{product.name}</h2>
      <p className="mt-1 line-clamp-2 text-sm text-gray-600">{product.description}</p>
      <div className="mt-3 flex items-center justify-between"><div className="text-base font-semibold text-gray-800">{product.price} Rwf</div><div className="flex items-center gap-2"><button onClick={() => navigate('/shop')} className="text-sm text-gray-600 hover:text-gray-800">View</button><button onClick={addToCart} aria-label={`Add ${product.name} to cart`} className={`rounded-full px-3 py-1 text-sm ${added ? 'bg-green-600 text-white' : 'bg-indigo-600 text-white'}`}>{added ? 'Added' : 'Add'}</button></div></div>
    </div>
  );
}
