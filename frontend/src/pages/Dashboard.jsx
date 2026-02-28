import { useState, useEffect } from 'react';
import api from '../api';

export default function Dashboard() {
    const [stats, setStats] = useState({ sales: 0, purchases: 0, parties: 0, products: 0 });

    useEffect(() => {
        Promise.all([
            api.get('/sales').catch(() => ({ data: [] })),
            api.get('/purchases').catch(() => ({ data: [] })),
            api.get('/parties').catch(() => ({ data: [] })),
            api.get('/products').catch(() => ({ data: [] })),
        ]).then(([s, p, pa, pr]) => {
            setStats({
                sales: s.data.length,
                purchases: p.data.length,
                parties: pa.data.length,
                products: pr.data.length,
                totalSales: s.data.reduce((a, b) => a + (b.invoice_total || 0), 0),
                totalPurchases: p.data.reduce((a, b) => a + (b.invoice_total || 0), 0),
            });
        });
    }, []);

    const fmt = (n) => '₹' + (n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 });

    return (
        <div>
            <div className="page-header">
                <div>
                    <h1>Dashboard</h1>
                    <p className="subtitle">Overview of your GST billing system</p>
                </div>
            </div>

            <div className="stats-grid">
                <div className="stat-card">
                    <div className="label">Total Sales</div>
                    <div className="value">{stats.sales}</div>
                </div>
                <div className="stat-card">
                    <div className="label">Sales Amount</div>
                    <div className="value" style={{ fontSize: 22 }}>{fmt(stats.totalSales)}</div>
                </div>
                <div className="stat-card">
                    <div className="label">Total Purchases</div>
                    <div className="value">{stats.purchases}</div>
                </div>
                <div className="stat-card">
                    <div className="label">Purchase Amount</div>
                    <div className="value" style={{ fontSize: 22 }}>{fmt(stats.totalPurchases)}</div>
                </div>
                <div className="stat-card">
                    <div className="label">Parties</div>
                    <div className="value">{stats.parties}</div>
                </div>
                <div className="stat-card">
                    <div className="label">Products</div>
                    <div className="value">{stats.products}</div>
                </div>
            </div>
        </div>
    );
}
