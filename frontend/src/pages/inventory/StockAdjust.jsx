import { useState, useEffect } from 'react';
import api from '../../api';

export default function StockAdjust() {
    const [adjustments, setAdjustments] = useState([]);
    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [form, setForm] = useState({
        product_id: '', adjustment_type: 'addition', quantity: 0,
        reason: '', adjustment_date: new Date().toISOString().slice(0, 10),
    });
    const [error, setError] = useState('');
    const [showForm, setShowForm] = useState(false);

    const load = () => {
        Promise.all([
            api.get('/stock-adjustments'),
            api.get('/products'),
        ]).then(([a, p]) => { setAdjustments(a.data); setProducts(p.data); }).finally(() => setLoading(false));
    };

    useEffect(load, []);

    const setF = (k, v) => setForm(f => ({ ...f, [k]: v }));

    const handleSubmit = async (e) => {
        e.preventDefault(); setError('');
        try {
            await api.post('/stock-adjustments', { ...form, product_id: parseInt(form.product_id), quantity: parseFloat(form.quantity) });
            setShowForm(false);
            setForm({ product_id: '', adjustment_type: 'addition', quantity: 0, reason: '', adjustment_date: new Date().toISOString().slice(0, 10) });
            load();
        } catch (err) { setError(err.response?.data?.error || 'Failed'); }
    };

    if (loading) return <div className="loading"><div className="spinner"></div>Loading...</div>;

    return (
        <div>
            <div className="page-header">
                <div><h1>Stock Adjustments</h1><p className="subtitle">Addition & deduction of stock</p></div>
                <button className="btn btn-primary" onClick={() => setShowForm(!showForm)}>
                    {showForm ? '✕ Close' : '+ New Adjustment'}
                </button>
            </div>

            {showForm && (
                <div className="card" style={{ marginBottom: 24 }}>
                    {error && <div style={{ marginBottom: 16, padding: '10px 14px', background: 'var(--danger-bg)', color: 'var(--danger)', borderRadius: 'var(--radius-md)', fontSize: 13 }}>{error}</div>}
                    <form onSubmit={handleSubmit}>
                        <div className="form-grid">
                            <div className="form-group"><label>Product *</label>
                                <select value={form.product_id} onChange={e => setF('product_id', e.target.value)}>
                                    <option value="">-- Select --</option>
                                    {products.map(p => <option key={p.id} value={p.id}>{p.name} ({p.unit})</option>)}
                                </select>
                            </div>
                            <div className="form-group"><label>Type *</label>
                                <select value={form.adjustment_type} onChange={e => setF('adjustment_type', e.target.value)}>
                                    <option value="addition">Addition</option><option value="deduction">Deduction</option>
                                </select>
                            </div>
                            <div className="form-group"><label>Quantity *</label><input type="number" step="0.001" value={form.quantity} onChange={e => setF('quantity', e.target.value)} required /></div>
                            <div className="form-group"><label>Date *</label><input type="date" value={form.adjustment_date} onChange={e => setF('adjustment_date', e.target.value)} required /></div>
                            <div className="form-group" style={{ gridColumn: '1/-1' }}><label>Reason</label><textarea value={form.reason} onChange={e => setF('reason', e.target.value)} /></div>
                        </div>
                        <div className="form-actions"><button type="submit" className="btn btn-primary">Submit</button></div>
                    </form>
                </div>
            )}

            <div className="table-container">
                <table>
                    <thead><tr><th>Date</th><th>Product</th><th>Type</th><th>Qty</th><th>Reason</th></tr></thead>
                    <tbody>
                        {adjustments.length === 0 && <tr><td colSpan={5} style={{ textAlign: 'center', padding: 40 }}>No adjustments yet</td></tr>}
                        {adjustments.map(a => (
                            <tr key={a.id}>
                                <td>{a.adjustment_date}</td>
                                <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{a.product_name}</td>
                                <td><span className={`badge ${a.adjustment_type === 'addition' ? 'badge-success' : 'badge-danger'}`}>{a.adjustment_type.toUpperCase()}</span></td>
                                <td style={{ fontWeight: 600 }}>{a.quantity} {a.unit}</td>
                                <td>{a.reason || '—'}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
