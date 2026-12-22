import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';

import Home from './pages/Home';
import Shop from './pages/Shop';
import Contact from './pages/Contact';
import AcceptStaffInvite from './pages/AcceptStaffInvite';
import Login from './pages/Login';
import Register from "./pages/Register";
import AdminDashboard from './pages/admin/AdminDashboard';
import AdminProducts from './pages/admin/AdminProducts';
import AdminStock from './pages/admin/AdminStock';
import AdminStockHistory from './pages/admin/AdminStockHistory';
import AdminUsers from './pages/admin/AdminUsers';
import AdminOrders from './pages/admin/AdminOrders';

import AdminRoute from './components/AdminRoute';
import SuperAdminRoute from './components/SuperAdminRoute';
import ProtectedRoute from './components/ProtectedRoute';
// import Navbar from './components/Navbar';
import Profile from './pages/Profile';
import Cart from './pages/Cart';
import Orders from './pages/Orders';
import CustomerRoute from './components/CustomerRoute';
import { CartProvider } from './context/CartContext';
import PasswordReset from './pages/PasswordReset';


function App() {
  return (
    <AuthProvider>
      <CartProvider>
      <BrowserRouter>
        {/* <Navbar /> */}

        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/shop" element={<Shop />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/cart" element={<Cart />} />
          <Route path="/orders" element={<CustomerRoute><Orders /></CustomerRoute>} />
          <Route path="/accept-invite" element={<AcceptStaffInvite />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/reset-password" element={<PasswordReset />} />
          
          <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />

          <Route path="/admin/dashboard" 
            element={<AdminRoute><AdminDashboard /></AdminRoute>} 
          />
          <Route path="/admin/products"
            element={<AdminRoute><AdminProducts /></AdminRoute>}
          />
          <Route path='/admin/stock'
            element={<AdminRoute><AdminStock /></AdminRoute>}
          />
          <Route path='/admin/stock-history'
            element={<AdminRoute><AdminStockHistory /></AdminRoute>}
          />
          <Route path='/admin/orders'
            element={<AdminRoute><AdminOrders /></AdminRoute>}
          />
          <Route path='/admin/users'
            element={<SuperAdminRoute><AdminUsers /></SuperAdminRoute>}
          />

        </Routes>
      </BrowserRouter>
      </CartProvider>
    </AuthProvider>
  );
}

export default App;
