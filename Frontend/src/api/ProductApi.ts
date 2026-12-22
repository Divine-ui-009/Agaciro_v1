import api from './axios';
import type { Product } from '../types/Product';

type ProductInput = Pick<Product, 'name' | 'description' | 'price' | 'category' | 'stock' | 'reorderLevel'> & { supplierName?: string };
type ServerProduct = Partial<Product> & { _id: string; proName?: string; quantity?: number; productImage?: string };
export type ShopCatalogProduct = { _id: string; name: string; description: string; category: string; price: number; available: boolean };

const mapServerProduct = (item: ServerProduct): Product => ({
    _id: item._id,
    name: item.proName || item.name || '',
    description: item.description || '',
    price: item.price ?? 0,
    category: item.category || '',
    stock: item.quantity ?? item.stock ?? 0,
    reorderLevel: item.reorderLevel ?? 5,
    imageUrl: item.productImage || item.imageUrl || '',
    inStock: (item.quantity ?? item.stock ?? 0) > 0,
    createdAt: item.createdAt,
});

export const getProducts = async () => {
  const res = await api.get<ServerProduct[]>("/api/products");
  return (res.data || []).map(mapServerProduct);
};

export const getShopCatalog = async (): Promise<ShopCatalogProduct[]> => {
    const response = await api.get<ShopCatalogProduct[]>('/api/products/catalog');
    return response.data;
};

export const getProductById = async (id: string): Promise<Product> => {
    const res = await api.get(`/api/products/${id}`);
    return mapServerProduct(res.data);
};

export const addProduct = async (product: ProductInput) => {
    return await api.post("/api/products/", { name: product.name, description: product.description, price: product.price, quantity: product.stock, reorderLevel: product.reorderLevel, category: product.category, supplierName: product.supplierName });
};

export const updateProduct = async (
    id: string, 
    product: Partial<ProductInput>
) => {
    return await api.put(`/api/products/${id}`, { name: product.name, description: product.description, price: product.price, category: product.category, reorderLevel: product.reorderLevel });
}

export const deleteProduct = async (id: string) => {
    return await api.delete(`/api/products/${id}`);
}
