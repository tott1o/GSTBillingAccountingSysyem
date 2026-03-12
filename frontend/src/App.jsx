import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';

import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';

import LedgerList from './pages/masters/LedgerList';
import LedgerForm from './pages/masters/LedgerForm';
import PartyList from './pages/masters/PartyList';
import PartyForm from './pages/masters/PartyForm';
import ProductList from './pages/masters/ProductList';
import ProductForm from './pages/masters/ProductForm';

import SalesList from './pages/transactions/SalesList';
import CreateSale from './pages/transactions/CreateSale';
import SaleDetail from './pages/transactions/SaleDetail';
import PurchaseList from './pages/transactions/PurchaseList';
import CreatePurchase from './pages/transactions/CreatePurchase';
import PurchaseDetail from './pages/transactions/PurchaseDetail';
import SalesReturnList from './pages/transactions/SalesReturnList';
import CreateSalesReturn from './pages/transactions/CreateSalesReturn';
import PurchaseReturnList from './pages/transactions/PurchaseReturnList';
import CreatePurchaseReturn from './pages/transactions/CreatePurchaseReturn';
import VoucherList from './pages/transactions/VoucherList';
import VoucherForm from './pages/transactions/VoucherForm';

import StockAdjust from './pages/inventory/StockAdjust';

import SalesReport from './pages/reports/SalesReport';
import PurchaseReport from './pages/reports/PurchaseReport';
import StockReport from './pages/reports/StockReport';
import DayBook from './pages/reports/DayBook';
import GSTReport from './pages/reports/GSTReport';
import LedgerReport from './pages/reports/LedgerReport';

export default function App() {
    return (
        <AuthProvider>
            <BrowserRouter>
                <Routes>
                    {/* Public */}
                    <Route path="/login" element={<Login />} />
                    <Route path="/register" element={<Register />} />

                    {/* Protected */}
                    <Route path="/" element={<ProtectedRoute><Layout /></ProtectedRoute>}>
                        <Route index element={<Dashboard />} />

                        {/* Masters */}
                        <Route path="ledgers" element={<LedgerList />} />
                        <Route path="ledgers/new" element={<LedgerForm />} />
                        <Route path="ledgers/:id/edit" element={<LedgerForm />} />
                        <Route path="parties" element={<PartyList />} />
                        <Route path="parties/new" element={<PartyForm />} />
                        <Route path="parties/:id/edit" element={<PartyForm />} />
                        <Route path="products" element={<ProductList />} />
                        <Route path="products/new" element={<ProductForm />} />
                        <Route path="products/:id/edit" element={<ProductForm />} />

                        {/* Transactions */}
                        <Route path="sales" element={<SalesList />} />
                        <Route path="sales/new" element={<CreateSale />} />
                        <Route path="sales/:id" element={<SaleDetail />} />
                        <Route path="sales/:id/edit" element={<CreateSale />} />
                        <Route path="purchases" element={<PurchaseList />} />
                        <Route path="purchases/new" element={<CreatePurchase />} />
                        <Route path="purchases/:id" element={<PurchaseDetail />} />
                        <Route path="purchases/:id/edit" element={<CreatePurchase />} />
                        <Route path="sales-returns" element={<SalesReturnList />} />
                        <Route path="sales-returns/new" element={<CreateSalesReturn />} />
                        <Route path="sales-returns/:id/edit" element={<CreateSalesReturn />} />
                        <Route path="purchase-returns" element={<PurchaseReturnList />} />
                        <Route path="purchase-returns/new" element={<CreatePurchaseReturn />} />
                        <Route path="purchase-returns/:id/edit" element={<CreatePurchaseReturn />} />
                        <Route path="vouchers" element={<VoucherList />} />
                        <Route path="vouchers/new" element={<VoucherForm />} />

                        {/* Inventory */}
                        <Route path="stock-adjustments" element={<StockAdjust />} />

                        {/* Reports */}
                        <Route path="reports/sales" element={<SalesReport />} />
                        <Route path="reports/purchases" element={<PurchaseReport />} />
                        <Route path="reports/stock" element={<StockReport />} />
                        <Route path="reports/daybook" element={<DayBook />} />
                        <Route path="reports/gst" element={<GSTReport />} />
                        <Route path="reports/ledger" element={<LedgerReport />} />
                    </Route>
                </Routes>
            </BrowserRouter>
        </AuthProvider>
    );
}
