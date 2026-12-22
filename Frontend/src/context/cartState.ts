import { createContext } from 'react';
export type CartProduct = { _id: string; name: string; description: string; category: string; price: number; available?: boolean };
export type CartItem = CartProduct & { quantity: number };
export type CartContextValue = { items: CartItem[]; count: number; total: number; add: (product: CartProduct, quantity?: number) => void; updateProduct: (product: CartProduct) => void; setQuantity: (id: string, quantity: number) => void; remove: (id: string) => void; clear: () => void };
export const CartContext = createContext<CartContextValue | null>(null);
export const loadCart = (): CartItem[] => {
  try {
    const value = JSON.parse(localStorage.getItem('agaciro-cart') || '[]');
    return Array.isArray(value) ? value.filter(item => item && typeof item._id === 'string' && Number.isInteger(item.quantity) && item.quantity > 0) : [];
  } catch { return []; }
};
