import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api';

export default function PurchaseReturnList() {
    const [returns, setReturns] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => { api.get('/purchase-returns').then(r => setReturns(r.data)).finally(() => setLoading(false)); }, []);

    const fmt = n => '₹' + (n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 });

    const handleDelete = async (id, returnNo) => {
        if (!window.confirm(`Are you sure you want to delete purchase return ${returnNo}? This cannot be undone.`)) return;
        try {
            await api.delete(`/purchase-returns/${id}`);
            setReturns(returns.filter(r => r.id !== id));
        } catch (err) {
            alert(err.response?.data?.error || 'Failed to delete purchase return');
        }
    };

    if (loading) return <div className="loading"><div className="spinner"></div>Loading...</div>;

    return (
        <div>
            <div className="page-header">
                <div><h1>Purchase Returns</h1><p className="subtitle">Debit notes</p></div>
                <Link to="/purchase-returns/new" className="btn btn-primary">+ New Return</Link>
            </div>
            <div className="table-container">
                <table>
                    <thead><tr><th>Return No</th><th>Date</th><th>Original Bill</th><th>Party</th><th>Total</th><th>Actions</th></tr></thead>
                    <tbody>
                        {returns.length === 0 && <tr><td colSpan={6} style={{ textAlign: 'center', padding: 40 }}>No purchase returns yet</td></tr>}
                        {returns.map(r => (
                            <tr key={r.id}>
                                <td style={{ fontWeight: 600, color: 'var(--accent-secondary)' }}>{r.return_no}</td>
                                <td>{r.return_date}</td><td>{r.original_bill}</td>
                                <td>{r.party_name}</td><td style={{ fontWeight: 700 }}>{fmt(r.invoice_total)}</td>
                                <td>
                                    <div style={{ display: 'flex', gap: 6 }}>
                                        <Link to={`/purchase-returns/${r.id}/edit`} className="btn btn-primary btn-sm">Edit</Link>
                                        <button onClick={() => handleDelete(r.id, r.return_no)} className="btn btn-danger btn-sm">Delete</button>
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
