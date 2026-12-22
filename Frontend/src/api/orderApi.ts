import api from './axios';
import axios from 'axios';

export type OrderStatus = 'Pending' | 'Processing' | 'Completed' | 'Cancelled';
export type PaymentStatus = 'Unpaid' | 'Paid';
export type OrderItem = { product: string; name: string; price: number; quantity: number };
export type Order = {
  _id: string;
  user: string | { _id: string; userName: string; email: string; phone?: string };
  orderItems: OrderItem[];
  address: string;
  contactPhone?: string;
  paymentMethod: 'Mobile money' | 'Cash on delivery' | 'Bank payment';
  paymentStatus: PaymentStatus;
  totalPrice: number;
  status: OrderStatus;
  createdAt: string;
};
export function orderErrorMessage(error: unknown, fallback: string) {
  return axios.isAxiosError<{ message?: string }>(error) ? error.response?.data?.message || fallback : fallback;
}
export async function placeOrder(orderItems: Array<{ productId: string; quantity: number }>, address: string, contactPhone: string, paymentMethod: Order['paymentMethod']) {
  const response = await api.post('/api/orders', { orderItems, address, contactPhone, paymentMethod });
  return response.data.order as Order;
}
export async function getMyOrders() {
  const response = await api.get<Order[]>('/api/orders/myorders');
  return response.data;
}
export async function getAllOrders() {
  const response = await api.get<Order[]>('/api/orders');
  return response.data;
}
export async function setOrderStatus(id: string, status: OrderStatus) {
  const response = await api.put(`/api/orders/${id}/status`, { status });
  return response.data.order as Order;
}
export async function setPaymentStatus(id: string, paymentStatus: PaymentStatus) {
  const response = await api.put(`/api/orders/${id}/payment`, { paymentStatus });
  return response.data.order as Order;
}
export async function cancelMyOrder(id: string) {
  const response = await api.put(`/api/orders/${id}/cancel`);
  return response.data.order as Order;
}
