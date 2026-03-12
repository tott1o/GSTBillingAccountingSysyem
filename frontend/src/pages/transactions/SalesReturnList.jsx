import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api';

export default function SalesReturnList() {
    const [returns, setReturns] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => { api.get('/sales-returns').then(r => setReturns(r.data)).finally(() => setLoading(false)); }, []);

    const fmt = n => '₹' + (n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 });

    const handleDelete = async (id, returnNo) => {
        if (!window.confirm(`Are you sure you want to delete sales return ${returnNo}? This cannot be undone.`)) return;
        try {
            await api.delete(`/sales-returns/${id}`);
            setReturns(returns.filter(r => r.id !== id));
        } catch (err) {
            alert(err.response?.data?.error || 'Failed to delete sales return');
        }
    };

    if (loading) return <div className="loading"><div className="spinner"></div>Loading...</div>;

    return (
        <div>
            <div className="page-header">
                <div><h1>Sales Returns</h1><p className="subtitle">Credit notes</p></div>
                <Link to="/sales-returns/new" className="btn btn-primary">+ New Return</Link>
            </div>
            <div className="table-container">
                <table>
                    <thead><tr><th>Return No</th><th>Date</th><th>Original Invoice</th><th>Party</th><th>Total</th><th>Actions</th></tr></thead>
                    <tbody>
                        {returns.length === 0 && <tr><td colSpan={6} style={{ textAlign: 'center', padding: 40 }}>No sales returns yet</td></tr>}
                        {returns.map(r => (
                            <tr key={r.id}>
                                <td style={{ fontWeight: 600, color: 'var(--accent-secondary)' }}>{r.return_no}</td>
                                <td>{r.return_date}</td>
                                <td>{r.original_invoice}</td>
                                <td>{r.party_name}</td>
                                <td style={{ fontWeight: 700 }}>{fmt(r.invoice_total)}</td>
                                <td>
                                    <div style={{ display: 'flex', gap: 6 }}>
                                        <Link to={`/sales-returns/${r.id}/edit`} className="btn btn-primary btn-sm">Edit</Link>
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
