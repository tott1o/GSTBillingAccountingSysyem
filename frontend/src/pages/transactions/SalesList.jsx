import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api';

export default function SalesList() {
    const [sales, setSales] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => { api.get('/sales').then(r => setSales(r.data)).finally(() => setLoading(false)); }, []);

    const fmt = n => '₹' + (n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 });

    const handleDelete = async (id, invoiceNo) => {
        if (!window.confirm(`Are you sure you want to delete sale ${invoiceNo}? This cannot be undone.`)) return;
        try {
            await api.delete(`/sales/${id}`);
            setSales(sales.filter(s => s.id !== id));
        } catch (err) {
            alert(err.response?.data?.error || 'Failed to delete sale');
        }
    };

    if (loading) return <div className="loading"><div className="spinner"></div>Loading...</div>;

    return (
        <div>
            <div className="page-header">
                <div><h1>Sales</h1><p className="subtitle">All sales invoices (Credit side)</p></div>
                <Link to="/sales/new" className="btn btn-primary">+ New Sale</Link>
            </div>
            <div className="table-container">
                <table>
                    <thead><tr><th>Invoice No</th><th>Date</th><th>Party</th><th>Type</th><th>Taxable</th><th>Tax</th><th>Total</th><th>Actions</th></tr></thead>
                    <tbody>
                        {sales.length === 0 && <tr><td colSpan={8} style={{ textAlign: 'center', padding: 40 }}>No sales yet</td></tr>}
                        {sales.map(s => (
                            <tr key={s.id}>
                                <td style={{ fontWeight: 600, color: 'var(--accent-secondary)' }}>{s.invoice_no}</td>
                                <td>{s.invoice_date}</td>
                                <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{s.party_name}</td>
                                <td><span className={`badge ${s.sale_type === 'b2b' ? 'badge-info' : 'badge-warning'}`}>{s.sale_type.toUpperCase()}</span></td>
                                <td>{fmt(s.total_taxable)}</td>
                                <td>{fmt((s.total_cgst || 0) + (s.total_sgst || 0) + (s.total_igst || 0))}</td>
                                <td style={{ fontWeight: 700, color: 'var(--success)' }}>{fmt(s.invoice_total)}</td>
                                <td>
                                    <div style={{ display: 'flex', gap: 6 }}>
                                        <Link to={`/sales/${s.id}`} className="btn btn-secondary btn-sm">View</Link>
                                        <Link to={`/sales/${s.id}/edit`} className="btn btn-primary btn-sm">Edit</Link>
                                        <button onClick={() => handleDelete(s.id, s.invoice_no)} className="btn btn-danger btn-sm">Delete</button>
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
