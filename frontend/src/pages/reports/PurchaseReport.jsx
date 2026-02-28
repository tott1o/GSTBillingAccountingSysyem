import { useState, useEffect } from 'react';
import api from '../../api';

export default function PurchaseReport() {
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => { api.get('/reports/purchases').then(r => setData(r.data)).finally(() => setLoading(false)); }, []);

    const fmt = n => '₹' + (n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 });
    const total = data.reduce((a, b) => a + (b.invoice_total || 0), 0);

    if (loading) return <div className="loading"><div className="spinner"></div>Loading...</div>;

    return (
        <div>
            <div className="page-header"><div><h1>Purchase Report</h1><p className="subtitle">All purchases (Debit side)</p></div></div>
            <div className="stats-grid">
                <div className="stat-card"><div className="label">Total Bills</div><div className="value">{data.length}</div></div>
                <div className="stat-card"><div className="label">Total Amount</div><div className="value" style={{ fontSize: 22 }}>{fmt(total)}</div></div>
            </div>
            <div className="table-container">
                <table>
                    <thead><tr><th>Bill No</th><th>Date</th><th>Party</th><th>GSTIN</th><th>Type</th><th>Taxable</th><th>CGST</th><th>SGST</th><th>IGST</th><th>Total</th></tr></thead>
                    <tbody>
                        {data.map((r, i) => (
                            <tr key={i}>
                                <td style={{ fontWeight: 600, color: 'var(--accent-secondary)' }}>{r.bill_no}</td>
                                <td>{r.bill_date}</td><td>{r.party_name}</td><td className="mono">{r.party_gstin || '—'}</td>
                                <td><span className="badge badge-info">{(r.purchase_type || '').toUpperCase()}</span></td>
                                <td>{fmt(r.total_taxable)}</td><td>{fmt(r.total_cgst)}</td><td>{fmt(r.total_sgst)}</td><td>{fmt(r.total_igst)}</td>
                                <td style={{ fontWeight: 700, color: 'var(--danger)' }}>{fmt(r.invoice_total)}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
