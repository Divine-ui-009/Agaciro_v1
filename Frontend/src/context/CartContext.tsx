import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { CartContext, loadCart } from './cartState';
import type { CartContextValue } from './cartState';

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState(loadCart);
  useEffect(() => { localStorage.setItem('agaciro-cart', JSON.stringify(items)); }, [items]);
  const value = useMemo<CartContextValue>(() => ({
    items,
    count: items.length,
    total: items.reduce((sum, item) => sum + item.price * item.quantity, 0),
    add: (product, quantity = 1) => setItems(current => {
      const found = current.find(item => item._id === product._id);
      return found ? current.map(item => item._id === product._id ? { ...item, quantity: Math.min(item.quantity + quantity, 10000) } : item) : [...current, { ...product, quantity: Math.max(1, Math.min(quantity, 10000)) }];
    }),
    updateProduct: product => setItems(current => current.map(item => item._id === product._id ? { ...item, ...product } : item)),
    setQuantity: (id, quantity) => setItems(current => current.map(item => item._id === id ? { ...item, quantity: Math.max(1, Math.min(10000, quantity)) } : item)),
    remove: id => setItems(current => current.filter(item => item._id !== id)),
    clear: () => setItems([]),
  }), [items]);
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
