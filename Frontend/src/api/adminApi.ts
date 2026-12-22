import axios from './axios';

export interface DashboardStats {
    totalProducts: number;
    lowStock: number;
    totalUnits: number;
    outOfStock: number;
}

export interface StockHistoryItem {
    _id: string;
    product: {
        _id: string;
        proName: string;
    };
    productName: string;
    action: 'restock' | 'sale' | 'adjustment' | 'deletion' | 'order';
    quantityChanged: number;
    previousQuantity: number;
    newQuantity: number;
    reason: string;
    supplierName?: string;
    buyerName?: string;
    changedBy: {
        _id: string;
        userName: string;
        email: string;
    };
    createdAt: string;
}

interface StockUpdateResult { message: string; product: { quantity: number }; quantityChanged: number; operation: 'add' | 'reduce' }
interface BulkRemoveResult { message: string; successCount: number; errorCount: number; errors: Array<{ productId: string; error: string }> }

export const fetchDashboardStats = async (): Promise<DashboardStats> => {
    const productsRes = await axios.get('/api/products');
    const products = productsRes.data || [];

    return {
        totalProducts: products.length,
        lowStock: products.filter((product: { quantity: number; reorderLevel?: number }) => product.quantity > 0 && product.quantity <= (product.reorderLevel ?? 5)).length,
        totalUnits: products.reduce((sum: number, product: { quantity: number }) => sum + (product.quantity || 0), 0),
        outOfStock: products.filter((product: { quantity: number }) => product.quantity === 0).length,
    };
};

export const fetchStockHistory = async (
    startDate?: string,
    endDate?: string,
    productId?: string,
    action?: string
): Promise<StockHistoryItem[]> => {
    let query = '/api/stock/history?';
    
    if (startDate) {
        query += `startDate=${startDate}&`;
    }
    if (endDate) {
        query += `endDate=${endDate}&`;
    }
    if (productId) {
        query += `productId=${productId}&`;
    }
    if (action) {
        query += `action=${action}`;
    }

    const response = await axios.get(query);
    return response.data;
};

export const updateProductStock = async (
    productId: string,
    operation: 'add' | 'reduce',
    quantity: number,
    reason?: string,
    supplierName?: string,
    reasonType?: string,
    buyerName?: string
): Promise<StockUpdateResult> => {
    const response = await axios.post<StockUpdateResult>('/api/stock/update', {
        productId,
        operation,
        quantity,
        reason,
        supplierName,
        reasonType,
        buyerName,
    });
    return response.data;
};

export const bulkRemoveStock = async (
    items: Array<{ productId: string; quantity: number; reason?: string; reasonType: string; buyerName?: string }>
): Promise<BulkRemoveResult> => {
    const response = await axios.post<BulkRemoveResult>('/api/stock/bulk-remove', { items });
    return response.data;
};

