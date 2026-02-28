import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api';

export default function PartyList() {
    const [parties, setParties] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        api.get('/parties').then(r => setParties(r.data)).finally(() => setLoading(false));
    }, []);

    const handleDelete = async (id) => {
        if (!confirm('Delete this party?')) return;
        await api.delete(`/parties/${id}`);
        setParties(p => p.filter(x => x.id !== id));
    };

    if (loading) return <div className="loading"><div className="spinner"></div>Loading...</div>;

    return (
        <div>
            <div className="page-header">
                <div><h1>Parties</h1><p className="subtitle">Manage your business parties</p></div>
                <Link to="/parties/new" className="btn btn-primary">+ Create Party</Link>
            </div>
            <div className="table-container">
                <table>
                    <thead>
                        <tr>
                            <th>Name</th><th>Group</th><th>GSTIN</th><th>State</th><th>Mobile</th><th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {parties.length === 0 && <tr><td colSpan={6} style={{ textAlign: 'center', padding: 40 }}>No parties yet</td></tr>}
                        {parties.map(p => (
                            <tr key={p.id}>
                                <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{p.name}</td>
                                <td><span className="badge badge-info">{p.group_name}</span></td>
                                <td className="mono">{p.gstin || '—'}</td>
                                <td>{p.state_code || '—'}</td>
                                <td>{p.mobile_no || '—'}</td>
                                <td>
                                    <div style={{ display: 'flex', gap: 8 }}>
                                        <Link to={`/parties/${p.id}/edit`} className="btn btn-secondary btn-sm">Edit</Link>
                                        <button onClick={() => handleDelete(p.id)} className="btn btn-danger btn-sm">Delete</button>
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
