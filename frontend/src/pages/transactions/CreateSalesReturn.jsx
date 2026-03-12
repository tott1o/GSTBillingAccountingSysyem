import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../../api';

export default function CreateSalesReturn() {
    const navigate = useNavigate();
    const { id } = useParams();
    const isEdit = Boolean(id);

    const [sales, setSales] = useState([]);
    const [parties, setParties] = useState([]);
    const [products, setProducts] = useState([]);
    const [form, setForm] = useState({ original_sales_id: '', party_id: '', return_date: new Date().toISOString().slice(0, 10), notes: '' });
    const [items, setItems] = useState([{ product_id: '', quantity: 1, rate: 0 }]);
    const [error, setError] = useState('');
    const [loadingData, setLoadingData] = useState(isEdit);

    useEffect(() => {
        const loadData = async () => {
            const [salesRes, partiesRes, productsRes] = await Promise.all([
                api.get('/sales'),
                api.get('/parties'),
                api.get('/products'),
            ]);
            setSales(salesRes.data);
            setParties(partiesRes.data);
            setProducts(productsRes.data);

            if (isEdit) {
                try {
                    const { data } = await api.get(`/sales-returns/${id}`);
                    setForm({
                        original_sales_id: String(data.original_sales_id),
                        party_id: String(data.party_id),
                        return_date: data.return_date,
                        notes: data.notes || '',
                    });
                    setItems(data.items.map(it => ({
                        product_id: String(it.product_id),
                        quantity: it.quantity,
                        rate: it.rate,
                    })));
                } catch (err) {
                    setError('Failed to load sales return data');
                }
                setLoadingData(false);
            }
        };
        loadData();
    }, [id, isEdit]);

    const setF = (k, v) => setForm(f => ({ ...f, [k]: v }));
    const setItem = (i, k, v) => { const n = [...items]; n[i] = { ...n[i], [k]: v }; setItems(n); };
    const addItem = () => setItems([...items, { product_id: '', quantity: 1, rate: 0 }]);
    const removeItem = (i) => setItems(items.filter((_, idx) => idx !== i));

    const handleSaleSelect = (sid) => {
        setF('original_sales_id', sid);
        const sale = sales.find(s => s.id === parseInt(sid));
        if (sale) setF('party_id', sale.party_id);
    };

    const handleSubmit = async (e) => {
        e.preventDefault(); setError('');
        try {
            const payload = {
                ...form, original_sales_id: parseInt(form.original_sales_id), party_id: parseInt(form.party_id),
                items: items.map(it => ({ product_id: parseInt(it.product_id), quantity: parseFloat(it.quantity), rate: parseFloat(it.rate) })),
            };
            if (isEdit) {
                await api.put(`/sales-returns/${id}`, payload);
            } else {
                await api.post('/sales-returns', payload);
            }
            navigate('/sales-returns');
        } catch (err) { setError(err.response?.data?.error || 'Failed'); }
    };

    if (loadingData) return <div className="loading"><div className="spinner"></div>Loading...</div>;

    return (
        <div>
            <div className="page-header"><div><h1>{isEdit ? 'Edit Sales Return' : 'Create Sales Return'}</h1></div></div>
            <div className="card">
                {error && <div style={{ marginBottom: 16, padding: '10px 14px', background: 'var(--danger-bg)', color: 'var(--danger)', borderRadius: 'var(--radius-md)', fontSize: 13 }}>{error}</div>}
                <form onSubmit={handleSubmit}>
                    <div className="form-grid">
                        <div className="form-group"><label>Original Sale Invoice *</label>
                            <select value={form.original_sales_id} onChange={e => handleSaleSelect(e.target.value)}>
                                <option value="">-- Select --</option>
                                {sales.map(s => <option key={s.id} value={s.id}>{s.invoice_no} - {s.party_name}</option>)}
                            </select>
                        </div>
                        <div className="form-group"><label>Party</label>
                            <select value={form.party_id} onChange={e => setF('party_id', e.target.value)}>
                                <option value="">-- Select --</option>
                                {parties.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                            </select>
                        </div>
                        <div className="form-group"><label>Return Date *</label><input type="date" value={form.return_date} onChange={e => setF('return_date', e.target.value)} required /></div>
                    </div>
                    <div className="items-section">
                        <h3>Return Items</h3>
                        <div className="table-container">
                            <table>
                                <thead><tr><th>#</th><th>Product</th><th>Qty</th><th>Rate</th><th></th></tr></thead>
                                <tbody>
                                    {items.map((it, i) => (
                                        <tr key={i}>
                                            <td>{i + 1}</td>
                                            <td><select value={it.product_id} onChange={e => setItem(i, 'product_id', e.target.value)} style={{ minWidth: 200, padding: '6px 10px', background: 'var(--bg-input)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-sm)', color: 'var(--text-primary)', fontSize: 13 }}>
                                                <option value="">Select</option>{products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                                            </select></td>
                                            <td><input type="number" value={it.quantity} onChange={e => setItem(i, 'quantity', e.target.value)} style={{ width: 70, padding: '6px', background: 'var(--bg-input)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-sm)', color: 'var(--text-primary)' }} /></td>
                                            <td><input type="number" step="0.01" value={it.rate} onChange={e => setItem(i, 'rate', e.target.value)} style={{ width: 100, padding: '6px', background: 'var(--bg-input)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-sm)', color: 'var(--text-primary)' }} /></td>
                                            <td>{items.length > 1 && <button type="button" onClick={() => removeItem(i)} className="btn btn-danger btn-sm btn-icon">✕</button>}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <button type="button" className="add-item-btn" onClick={addItem}>+ Add</button>
                    </div>
                    <div className="form-actions">
                        <button type="submit" className="btn btn-primary">{isEdit ? 'Update Return' : 'Submit Return'}</button>
                        <button type="button" className="btn btn-secondary" onClick={() => navigate('/sales-returns')}>Cancel</button>
                    </div>
                </form>
            </div>
        </div>
    );
}
