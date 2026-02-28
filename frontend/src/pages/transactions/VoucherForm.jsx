import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api';

export default function VoucherForm() {
    const navigate = useNavigate();
    const [ledgers, setLedgers] = useState([]);
    const [form, setForm] = useState({
        voucher_no: '', voucher_date: new Date().toISOString().slice(0, 10),
        voucher_type: 'receipt', transaction_type: 'cash_in_hand',
        ledger_id: '', amount: 0, narration: '',
    });
    const [error, setError] = useState('');

    useEffect(() => { api.get('/ledgers').then(r => setLedgers(r.data)); }, []);

    const setF = (k, v) => setForm(f => ({ ...f, [k]: v }));

    const handleSubmit = async (e) => {
        e.preventDefault(); setError('');
        try {
            await api.post('/vouchers', { ...form, ledger_id: parseInt(form.ledger_id), amount: parseFloat(form.amount) });
            navigate('/vouchers');
        } catch (err) { setError(err.response?.data?.error || 'Failed'); }
    };

    return (
        <div>
            <div className="page-header"><div><h1>Create Voucher</h1><p className="subtitle">Receipt / Payment entry</p></div></div>
            <div className="card">
                {error && <div style={{ marginBottom: 16, padding: '10px 14px', background: 'var(--danger-bg)', color: 'var(--danger)', borderRadius: 'var(--radius-md)', fontSize: 13 }}>{error}</div>}
                <form onSubmit={handleSubmit}>
                    <div className="form-grid">
                        <div className="form-group"><label>Voucher No *</label><input value={form.voucher_no} onChange={e => setF('voucher_no', e.target.value)} required /></div>
                        <div className="form-group"><label>Voucher Date *</label><input type="date" value={form.voucher_date} onChange={e => setF('voucher_date', e.target.value)} required /></div>
                        <div className="form-group"><label>Voucher Type *</label>
                            <select value={form.voucher_type} onChange={e => setF('voucher_type', e.target.value)}>
                                <option value="receipt">Receipt (Credit)</option><option value="payment">Payment (Debit)</option>
                            </select>
                        </div>
                        <div className="form-group"><label>Transaction Type *</label>
                            <select value={form.transaction_type} onChange={e => setF('transaction_type', e.target.value)}>
                                <option value="cash_in_hand">Cash in Hand</option><option value="cash_in_bank">Cash in Bank</option>
                            </select>
                        </div>
                        <div className="form-group"><label>Select Ledger (Party) *</label>
                            <select value={form.ledger_id} onChange={e => setF('ledger_id', e.target.value)}>
                                <option value="">-- Select --</option>
                                {ledgers.map(l => <option key={l.id} value={l.id}>{l.name} ({l.group_name})</option>)}
                            </select>
                        </div>
                        <div className="form-group"><label>Amount *</label><input type="number" step="0.01" value={form.amount} onChange={e => setF('amount', e.target.value)} required /></div>
                        <div className="form-group" style={{ gridColumn: '1/-1' }}><label>Narration</label><textarea value={form.narration} onChange={e => setF('narration', e.target.value)} /></div>
                    </div>
                    <div className="form-actions">
                        <button type="submit" className="btn btn-primary">Create Voucher</button>
                        <button type="button" className="btn btn-secondary" onClick={() => navigate('/vouchers')}>Cancel</button>
                    </div>
                </form>
            </div>
        </div>
    );
}
