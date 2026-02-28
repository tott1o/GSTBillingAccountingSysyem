import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../../api';

export default function PartyForm() {
    const { id } = useParams();
    const navigate = useNavigate();
    const isEdit = !!id;
    const [groups, setGroups] = useState([]);
    const [form, setForm] = useState({
        name: '', account_group_id: '', opening_debit: 0, opening_credit: 0,
        gstin: '', address: '', pincode: '', pan_no: '', mobile_no: '', email: '', state_code: '',
    });
    const [error, setError] = useState('');

    useEffect(() => {
        api.get('/account-groups').then(r => {
            setGroups(r.data);
            if (!isEdit && r.data.length) setForm(f => ({ ...f, account_group_id: r.data[0].id }));
        });
        if (isEdit) api.get(`/parties/${id}`).then(r => setForm(r.data));
    }, [id]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        try {
            if (isEdit) await api.put(`/parties/${id}`, form);
            else await api.post('/parties', form);
            navigate('/parties');
        } catch (err) { setError(err.response?.data?.error || 'Failed'); }
    };

    const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

    return (
        <div>
            <div className="page-header"><div><h1>{isEdit ? 'Edit' : 'Create'} Party</h1></div></div>
            <div className="card">
                {error && <div style={{ marginBottom: 16, padding: '10px 14px', background: 'var(--danger-bg)', color: 'var(--danger)', borderRadius: 'var(--radius-md)', fontSize: 13 }}>{error}</div>}
                <form onSubmit={handleSubmit}>
                    <div className="form-grid">
                        <div className="form-group"><label>Party Name *</label><input value={form.name} onChange={e => set('name', e.target.value)} required /></div>
                        <div className="form-group"><label>Account Group *</label>
                            <select value={form.account_group_id} onChange={e => set('account_group_id', parseInt(e.target.value))}>
                                {groups.map(g => <option key={g.id} value={g.id}>{g.group_name}</option>)}
                            </select>
                        </div>
                        <div className="form-group"><label>GSTIN</label><input value={form.gstin} onChange={e => set('gstin', e.target.value)} maxLength={15} /></div>
                        <div className="form-group"><label>PAN No</label><input value={form.pan_no} onChange={e => set('pan_no', e.target.value)} maxLength={10} /></div>
                        <div className="form-group"><label>State Code</label><input value={form.state_code} onChange={e => set('state_code', e.target.value)} maxLength={2} placeholder="e.g. 29" /></div>
                        <div className="form-group"><label>Mobile</label><input value={form.mobile_no} onChange={e => set('mobile_no', e.target.value)} /></div>
                        <div className="form-group"><label>Email</label><input value={form.email} onChange={e => set('email', e.target.value)} /></div>
                        <div className="form-group"><label>Pincode</label><input value={form.pincode} onChange={e => set('pincode', e.target.value)} maxLength={6} /></div>
                        <div className="form-group"><label>Opening Debit</label><input type="number" step="0.01" value={form.opening_debit} onChange={e => set('opening_debit', parseFloat(e.target.value) || 0)} /></div>
                        <div className="form-group"><label>Opening Credit</label><input type="number" step="0.01" value={form.opening_credit} onChange={e => set('opening_credit', parseFloat(e.target.value) || 0)} /></div>
                        <div className="form-group" style={{ gridColumn: '1/-1' }}><label>Address</label><textarea value={form.address} onChange={e => set('address', e.target.value)} /></div>
                    </div>
                    <div className="form-actions">
                        <button type="submit" className="btn btn-primary">{isEdit ? 'Update' : 'Create'} Party</button>
                        <button type="button" className="btn btn-secondary" onClick={() => navigate('/parties')}>Cancel</button>
                    </div>
                </form>
            </div>
        </div>
    );
}
