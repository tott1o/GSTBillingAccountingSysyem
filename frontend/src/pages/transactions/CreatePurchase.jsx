import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../../api';

export default function CreatePurchase() {
    const navigate = useNavigate();
    const { id } = useParams();
    const isEdit = Boolean(id);

    const [parties, setParties] = useState([]);
    const [products, setProducts] = useState([]);
    const [form, setForm] = useState({
        party_id: '', purchase_type: 'reg', bill_no: '', bill_date: new Date().toISOString().slice(0, 10), notes: '',
    });
    const [items, setItems] = useState([{ product_id: '', quantity: 1, rate: 0 }]);
    const [error, setError] = useState('');
    const [selectedParty, setSelectedParty] = useState(null);
    const [loadingData, setLoadingData] = useState(isEdit);

    useEffect(() => {
        const loadData = async () => {
            const [partiesRes, productsRes] = await Promise.all([
                api.get('/parties'),
                api.get('/products'),
            ]);
            setParties(partiesRes.data);
            setProducts(productsRes.data);

            if (isEdit) {
                try {
                    const { data } = await api.get(`/purchases/${id}`);
                    setForm({
                        party_id: String(data.party_id),
                        purchase_type: data.purchase_type || 'reg',
                        bill_no: data.bill_no || '',
                        bill_date: data.bill_date,
                        notes: data.notes || '',
                    });
                    setItems(data.items.map(it => ({
                        product_id: String(it.product_id),
                        quantity: it.quantity,
                        rate: it.rate,
                    })));
                    const party = partiesRes.data.find(p => p.id === data.party_id);
                    setSelectedParty(party || null);
                } catch (err) {
                    setError('Failed to load purchase data');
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
    const getProduct = (pid) => products.find(x => x.id === parseInt(pid));
    const calcTaxable = (it) => (parseFloat(it.quantity) || 0) * (parseFloat(it.rate) || 0);

    const totals = items.reduce((acc, it) => {
        const t = calcTaxable(it); const g = getProduct(it.product_id)?.gst_rate || 0;
        acc.taxable += t; acc.cgst += t * g / 200; acc.sgst += t * g / 200; return acc;
    }, { taxable: 0, cgst: 0, sgst: 0 });

    const handleSubmit = async (e) => {
        e.preventDefault(); setError('');
        if (!form.party_id) return setError('Select a party');
        if (!form.bill_no) return setError('Enter bill number');
        try {
            const payload = {
                ...form, party_id: parseInt(form.party_id), items: items.map(it => ({
                    product_id: parseInt(it.product_id), quantity: parseFloat(it.quantity), rate: parseFloat(it.rate),
                }))
            };
            if (isEdit) {
                await api.put(`/purchases/${id}`, payload);
                navigate(`/purchases/${id}`);
            } else {
                const { data } = await api.post('/purchases', payload);
                navigate(`/purchases/${data.id}`);
            }
        } catch (err) { setError(err.response?.data?.error || 'Failed'); }
    };

    const fmt = n => '₹' + (n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 });

    if (loadingData) return <div className="loading"><div className="spinner"></div>Loading...</div>;

    return (
        <div>
            <div className="page-header"><div><h1>{isEdit ? 'Edit Purchase' : 'Create Purchase'}</h1><p className="subtitle">{isEdit ? 'Update purchase bill' : 'New purchase bill (Debit side)'}</p></div></div>
            <div className="card">
                {error && <div style={{ marginBottom: 16, padding: '10px 14px', background: 'var(--danger-bg)', color: 'var(--danger)', borderRadius: 'var(--radius-md)', fontSize: 13 }}>{error}</div>}
                <form onSubmit={handleSubmit}>
                    <div className="form-grid">
                        <div className="form-group"><label>Bill No (from party) *</label><input value={form.bill_no} onChange={e => setF('bill_no', e.target.value)} required /></div>
                        <div className="form-group"><label>Bill Date *</label><input type="date" value={form.bill_date} onChange={e => setF('bill_date', e.target.value)} required /></div>
                        <div className="form-group"><label>Select Party *</label>
                            <select value={form.party_id} onChange={e => { setF('party_id', e.target.value); setSelectedParty(parties.find(p => p.id === parseInt(e.target.value))) }}>
                                <option value="">-- Select --</option>
                                {parties.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                            </select>
                        </div>
                        <div className="form-group"><label>Type</label>
                            <select value={form.purchase_type} onChange={e => setF('purchase_type', e.target.value)}>
                                <option value="reg">Registered</option><option value="unreg">Unregistered</option>
                            </select>
                        </div>
                    </div>

                    {selectedParty && (
                        <div style={{ marginTop: 16, padding: 16, background: 'var(--bg-secondary)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)' }}>
                            <div style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 8 }}>Party Details</div>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))', gap: 8, fontSize: 13, color: 'var(--text-secondary)' }}>
                                <div><strong>GSTIN:</strong> {selectedParty.gstin || '—'}</div>
                                <div><strong>State:</strong> {selectedParty.state_code || '—'}</div>
                                <div><strong>Mobile:</strong> {selectedParty.mobile_no || '—'}</div>
                            </div>
                        </div>
                    )}

                    <div className="items-section">
                        <h3>Purchase Items</h3>
                        <div className="table-container">
                            <table>
                                <thead><tr><th>#</th><th>Product</th><th>Unit</th><th>HSN</th><th>GST%</th><th>Qty</th><th>Rate</th><th>Taxable</th><th></th></tr></thead>
                                <tbody>
                                    {items.map((it, i) => {
                                        const prod = getProduct(it.product_id); return (
                                            <tr key={i}>
                                                <td>{i + 1}</td>
                                                <td><select value={it.product_id} onChange={e => setItem(i, 'product_id', e.target.value)} style={{ minWidth: 180, padding: '6px 10px', background: 'var(--bg-input)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-sm)', color: 'var(--text-primary)', fontSize: 13 }}>
                                                    <option value="">Select</option>{products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                                                </select></td>
                                                <td>{prod?.unit || '—'}</td><td>{prod?.hsn_code || '—'}</td><td>{prod ? `${prod.gst_rate}%` : '—'}</td>
                                                <td><input type="number" value={it.quantity} onChange={e => setItem(i, 'quantity', e.target.value)} style={{ width: 70, padding: '6px', background: 'var(--bg-input)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-sm)', color: 'var(--text-primary)', fontSize: 13 }} /></td>
                                                <td><input type="number" step="0.01" value={it.rate} onChange={e => setItem(i, 'rate', e.target.value)} style={{ width: 100, padding: '6px', background: 'var(--bg-input)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-sm)', color: 'var(--text-primary)', fontSize: 13 }} /></td>
                                                <td style={{ fontWeight: 600 }}>{fmt(calcTaxable(it))}</td>
                                                <td>{items.length > 1 && <button type="button" onClick={() => removeItem(i)} className="btn btn-danger btn-sm btn-icon">✕</button>}</td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                        <button type="button" className="add-item-btn" onClick={addItem}>+ Add Item</button>
                        <div className="totals-section">
                            <div className="totals-box">
                                <div className="totals-row"><span>Taxable</span><span>{fmt(totals.taxable)}</span></div>
                                <div className="totals-row"><span>CGST</span><span>{fmt(totals.cgst)}</span></div>
                                <div className="totals-row"><span>SGST</span><span>{fmt(totals.sgst)}</span></div>
                                <div className="totals-row total"><span>Total</span><span>{fmt(totals.taxable + totals.cgst + totals.sgst)}</span></div>
                            </div>
                        </div>
                    </div>
                    <div className="form-actions">
                        <button type="submit" className="btn btn-primary">{isEdit ? 'Update Purchase' : 'Create Purchase'}</button>
                        <button type="button" className="btn btn-secondary" onClick={() => navigate('/purchases')}>Cancel</button>
                    </div>
                </form>
            </div>
        </div>
    );
}
