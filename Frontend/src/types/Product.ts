export interface Product {
    _id: string;
    name: string;
    description: string;
    price: number;
    category: string;
    stock: number;
    reorderLevel: number;
    inStock: boolean;
    imageUrl?: string;
    createdAt?: string;
}
