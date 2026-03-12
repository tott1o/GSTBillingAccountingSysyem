import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api';

export default function PurchaseList() {
    const [purchases, setPurchases] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => { api.get('/purchases').then(r => setPurchases(r.data)).finally(() => setLoading(false)); }, []);

    const fmt = n => '₹' + (n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 });

    const handleDelete = async (id, billNo) => {
        if (!window.confirm(`Are you sure you want to delete purchase ${billNo}? This cannot be undone.`)) return;
        try {
            await api.delete(`/purchases/${id}`);
            setPurchases(purchases.filter(p => p.id !== id));
        } catch (err) {
            alert(err.response?.data?.error || 'Failed to delete purchase');
        }
    };

    if (loading) return <div className="loading"><div className="spinner"></div>Loading...</div>;

    return (
        <div>
            <div className="page-header">
                <div><h1>Purchases</h1><p className="subtitle">All purchase bills (Debit side)</p></div>
                <Link to="/purchases/new" className="btn btn-primary">+ New Purchase</Link>
            </div>
            <div className="table-container">
                <table>
                    <thead><tr><th>Bill No</th><th>Date</th><th>Party</th><th>Type</th><th>Taxable</th><th>Tax</th><th>Total</th><th>Actions</th></tr></thead>
                    <tbody>
                        {purchases.length === 0 && <tr><td colSpan={8} style={{ textAlign: 'center', padding: 40 }}>No purchases yet</td></tr>}
                        {purchases.map(p => (
                            <tr key={p.id}>
                                <td style={{ fontWeight: 600, color: 'var(--accent-secondary)' }}>{p.bill_no}</td>
                                <td>{p.bill_date}</td>
                                <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{p.party_name}</td>
                                <td><span className={`badge ${p.purchase_type === 'reg' ? 'badge-success' : 'badge-warning'}`}>{p.purchase_type === 'reg' ? 'REG' : 'UNREG'}</span></td>
                                <td>{fmt(p.total_taxable)}</td>
                                <td>{fmt((p.total_cgst || 0) + (p.total_sgst || 0) + (p.total_igst || 0))}</td>
                                <td style={{ fontWeight: 700, color: 'var(--danger)' }}>{fmt(p.invoice_total)}</td>
                                <td>
                                    <div style={{ display: 'flex', gap: 6 }}>
                                        <Link to={`/purchases/${p.id}`} className="btn btn-secondary btn-sm">View</Link>
                                        <Link to={`/purchases/${p.id}/edit`} className="btn btn-primary btn-sm">Edit</Link>
                                        <button onClick={() => handleDelete(p.id, p.bill_no)} className="btn btn-danger btn-sm">Delete</button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
