import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api';

export default function LedgerList() {
    const [ledgers, setLedgers] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        api.get('/ledgers').then(r => setLedgers(r.data)).finally(() => setLoading(false));
    }, []);

    const handleDelete = async (id) => {
        if (!confirm('Delete this ledger?')) return;
        await api.delete(`/ledgers/${id}`);
        setLedgers(l => l.filter(x => x.id !== id));
    };

    if (loading) return <div className="loading"><div className="spinner"></div>Loading...</div>;

    return (
        <div>
            <div className="page-header">
                <div><h1>Ledgers</h1><p className="subtitle">Manage your ledger accounts</p></div>
                <Link to="/ledgers/new" className="btn btn-primary">+ Create Ledger</Link>
            </div>
            <div className="table-container">
                <table>
                    <thead>
                        <tr>
                            <th>Name</th><th>Account Group</th><th>Opening Debit</th><th>Opening Credit</th><th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {ledgers.length === 0 && <tr><td colSpan={5} style={{ textAlign: 'center', padding: 40 }}>No ledgers yet</td></tr>}
                        {ledgers.map(l => (
                            <tr key={l.id}>
                                <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{l.name}</td>
                                <td><span className="badge badge-info">{l.group_name}</span></td>
                                <td>₹{(l.opening_debit || 0).toFixed(2)}</td>
                                <td>₹{(l.opening_credit || 0).toFixed(2)}</td>
                                <td>
                                    <div style={{ display: 'flex', gap: 8 }}>
                                        <Link to={`/ledgers/${l.id}/edit`} className="btn btn-secondary btn-sm">Edit</Link>
                                        <button onClick={() => handleDelete(l.id)} className="btn btn-danger btn-sm">Delete</button>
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
