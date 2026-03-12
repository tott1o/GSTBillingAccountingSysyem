import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../../api';

export default function ProductForm() {
    const { id } = useParams();
    const navigate = useNavigate();
    const isEdit = !!id;
    const [form, setForm] = useState({ name: '', unit: 'nos', gst_rate: 18, hsn_code: '' });
    const [error, setError] = useState('');

    useEffect(() => {
        if (isEdit) api.get(`/products/${id}`).then(r => setForm(r.data));
    }, [id]);

    const handleSubmit = async (e) => {
        e.preventDefault(); setError('');
        try {
            if (isEdit) await api.put(`/products/${id}`, form);
            else await api.post('/products', form);
            navigate('/products');
        } catch (err) { setError(err.response?.data?.error || 'Failed'); }
    };

    const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

    return (
        <div>
            <div className="page-header"><div><h1>{isEdit ? 'Edit' : 'Create'} Product</h1></div></div>
            <div className="card">
                {error && <div style={{ marginBottom: 16, padding: '10px 14px', background: 'var(--danger-bg)', color: 'var(--danger)', borderRadius: 'var(--radius-md)', fontSize: 13 }}>{error}</div>}
                <form onSubmit={handleSubmit}>
                    <div className="form-grid">
                        <div className="form-group"><label>Product Name *</label><input value={form.name} onChange={e => set('name', e.target.value)} required /></div>
                        <div className="form-group"><label>Unit *</label>
                            <select value={form.unit} onChange={e => set('unit', e.target.value)}>
                                <option value="nos">Nos</option><option value="kgs">Kgs</option>
                            </select>
                        </div>
                        <div className="form-group"><label>GST Rate (%) *</label>
                            <select value={form.gst_rate} onChange={e => set('gst_rate', parseFloat(e.target.value))}>
                                <option value={0}>0%</option>
                                <option value={5}>5%</option><option value={12}>12%</option>
                                <option value={18}>18%</option><option value={28}>28%</option>
                            </select>
                        </div>
                        <div className="form-group"><label>HSN Code *</label><input value={form.hsn_code} onChange={e => set('hsn_code', e.target.value)} required /></div>
                    </div>
                    <div className="form-actions">
                        <button type="submit" className="btn btn-primary">{isEdit ? 'Update' : 'Create'} Product</button>
                        <button type="button" className="btn btn-secondary" onClick={() => navigate('/products')}>Cancel</button>
                    </div>
                </form>
            </div>
        </div>
    );
}
