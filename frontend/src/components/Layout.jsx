import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Layout() {
    const { company, logout } = useAuth();
    const navigate = useNavigate();

    const handleLogout = () => {
        logout();
        navigate('/login');
    };

    return (
        <div className="app-layout">
            <aside className="sidebar">
                <div className="sidebar-header">
                    <h2>GST Billing</h2>
                    <div className="company-name">{company?.company_name || 'Company'}</div>
                </div>

                <nav className="sidebar-nav">
                    <div className="nav-section">
                        <div className="nav-section-title">Dashboard</div>
                        <NavLink to="/" end className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                            Dashboard
                        </NavLink>
                    </div>

                    <div className="nav-section">
                        <div className="nav-section-title">Masters</div>
                        <NavLink to="/ledgers" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                            Ledgers
                        </NavLink>
                        <NavLink to="/parties" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                            Parties
                        </NavLink>
                        <NavLink to="/products" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                            Products
                        </NavLink>
                    </div>

                    <div className="nav-section">
                        <div className="nav-section-title">Transactions</div>
                        <NavLink to="/sales" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                            Sales
                        </NavLink>
                        <NavLink to="/purchases" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                            Purchases
                        </NavLink>
                        <NavLink to="/sales-returns" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                            Sales Returns
                        </NavLink>
                        <NavLink to="/purchase-returns" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                            Purchase Returns
                        </NavLink>
                        <NavLink to="/vouchers" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                            Vouchers
                        </NavLink>
                    </div>

                    <div className="nav-section">
                        <div className="nav-section-title">Inventory</div>
                        <NavLink to="/stock-adjustments" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                            Stock Adjust
                        </NavLink>
                    </div>

                    <div className="nav-section">
                        <div className="nav-section-title">Reports</div>
                        <NavLink to="/reports/sales" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                            Sales Report
                        </NavLink>
                        <NavLink to="/reports/purchases" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                            Purchase Report
                        </NavLink>
                        <NavLink to="/reports/stock" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                            Stock Report
                        </NavLink>
                        <NavLink to="/reports/daybook" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                            Day Book
                        </NavLink>
                        <NavLink to="/reports/gst" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                            GST Report
                        </NavLink>
                        <NavLink to="/reports/ledger" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                            Ledger Report
                        </NavLink>
                    </div>
                </nav>

                <div className="sidebar-footer">
                    <button className="logout-btn" onClick={handleLogout}>Logout</button>
                </div>
            </aside>

            <main className="main-content">
                <Outlet />
            </main>
        </div>
    );
}
