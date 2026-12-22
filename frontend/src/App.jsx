import { Navigate, Route, Routes } from "react-router-dom";
import { ProtectedRoute, PublicOnlyRoute } from "./components/layout/RouteGuards.jsx";
import AdminLayout from "./components/layout/AdminLayout.jsx";
import CustomerLayout from "./components/layout/CustomerLayout.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import AdminDashboard from "./pages/admin/AdminDashboard.jsx";
import AdminCustomers from "./pages/admin/AdminCustomers.jsx";
import CustomerRegister from "./pages/customer/CustomerRegister.jsx";
import AdminMenu from "./pages/admin/AdminMenu.jsx";
import AdminPOS from "./pages/admin/AdminPOS.jsx";
import CustomerHome from "./pages/customer/CustomerHome.jsx";
import CustomerKhata from "./pages/customer/CustomerKhata.jsx";
import CustomerMenu from "./pages/customer/CustomerMenu.jsx";
import CustomerOrders from "./pages/customer/CustomerOrders.jsx";
import AdminQR from "./pages/admin/AdminQR.jsx";
import AdminMess from "./pages/admin/AdminMess.jsx";
import AdminTopups from "./pages/admin/AdminTopups.jsx";
import AdminEasypaisa from "./pages/admin/AdminEasypaisa.jsx";
import CustomerQR from "./pages/customer/CustomerQR.jsx";
import CustomerMess from "./pages/customer/CustomerMess.jsx";
import PlaceholderPage from "./components/ui/PlaceholderPage.jsx";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/login" replace />} />

      <Route path="/login" element={<LoginPage />} />
      <Route path="/admin/login" element={<LoginPage initialRole="admin" />} />

      <Route element={<PublicOnlyRoute />}>
        <Route path="/register" element={<CustomerRegister />} />
      </Route>

      <Route element={<ProtectedRoute role="admin" />}>
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="dashboard" element={<AdminDashboard />} />
          <Route path="customers" element={<AdminCustomers key="all" />} />
          <Route path="registrations" element={<AdminCustomers key="pending" defaultFilter="pending" />} />
          <Route path="khata" element={<AdminCustomers key="approved" defaultFilter="approved" />} />
          <Route path="topups" element={<AdminTopups />} />
          <Route path="qr" element={<AdminQR />} />
          <Route path="menu" element={<AdminMenu key="menu" mode="menu" />} />
          <Route path="availability" element={<AdminMenu key="availability" mode="availability" />} />
          <Route path="mess" element={<AdminMess />} />
          <Route path="billing" element={<AdminPOS />} />
          <Route path="easypaisa" element={<AdminEasypaisa />} />
          <Route path="sales" element={<PlaceholderPage title="Sales & Profit" description="Admin-only sales, cost, and profit reports." />} />
          <Route path="expenses" element={<PlaceholderPage title="Expenses" description="Track restaurant operating expenses." />} />
          <Route path="inventory" element={<PlaceholderPage title="Inventory" description="Monitor stock levels and inventory movements." />} />
          <Route path="settings" element={<PlaceholderPage title="Settings" description="Configure restaurant and system settings." />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute role="customer" />}>
        <Route path="/customer" element={<CustomerLayout />}>
          <Route index element={<Navigate to="/customer/home" replace />} />
          <Route path="home" element={<CustomerHome />} />
          <Route path="menu" element={<CustomerMenu />} />
          <Route path="khata" element={<CustomerKhata />} />
          <Route path="qr" element={<CustomerQR />} />
          <Route path="mess" element={<CustomerMess />} />
          <Route path="bills" element={<CustomerOrders />} />
          <Route path="profile" element={<PlaceholderPage title="My Profile" description="Manage your personal details and password." />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}
