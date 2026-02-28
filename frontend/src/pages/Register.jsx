import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../api';

export default function Register() {
    const [form, setForm] = useState({
        company_name: '', gstin: '', address: '', pincode: '',
        pan_no: '', mobile_no: '', email: '', state_code: '',
        username: '', password: '',
    });
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const { login } = useAuth();
    const navigate = useNavigate();

    const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);
        try {
            const { data } = await api.post('/auth/register', form);
            login(data.token, data.company, { id: data.user_id, role: 'admin' });
            navigate('/');
        } catch (err) {
            setError(err.response?.data?.error || 'Registration failed');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="auth-page">
            <div className="auth-card" style={{ maxWidth: 560 }}>
                <h1>Create Company</h1>
                <p className="subtitle">Register your business for GST Billing</p>
                {error && <div className="error">{error}</div>}
                <form onSubmit={handleSubmit}>
                    <div className="form-grid">
                        <div className="form-group">
                            <label>Company Name *</label>
                            <input value={form.company_name} onChange={e => set('company_name', e.target.value)} required />
                        </div>
                        <div className="form-group">
                            <label>GSTIN (15 chars) *</label>
                            <input value={form.gstin} onChange={e => set('gstin', e.target.value)} maxLength={15} required />
                        </div>
                        <div className="form-group">
                            <label>PAN No (10 chars) *</label>
                            <input value={form.pan_no} onChange={e => set('pan_no', e.target.value)} maxLength={10} required />
                        </div>
                        <div className="form-group">
                            <label>State Code *</label>
                            <input value={form.state_code} onChange={e => set('state_code', e.target.value)} maxLength={2} required placeholder="e.g. 29" />
                        </div>
                        <div className="form-group">
                            <label>Mobile *</label>
                            <input value={form.mobile_no} onChange={e => set('mobile_no', e.target.value)} required />
                        </div>
                        <div className="form-group">
                            <label>Email</label>
                            <input type="email" value={form.email} onChange={e => set('email', e.target.value)} />
                        </div>
                        <div className="form-group">
                            <label>Pincode *</label>
                            <input value={form.pincode} onChange={e => set('pincode', e.target.value)} maxLength={6} required />
                        </div>
                        <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                            <label>Address *</label>
                            <textarea value={form.address} onChange={e => set('address', e.target.value)} required />
                        </div>
                    </div>
                    <hr style={{ border: 'none', borderTop: '1px solid var(--border-color)', margin: '24px 0' }} />
                    <div className="form-grid">
                        <div className="form-group">
                            <label>Username *</label>
                            <input value={form.username} onChange={e => set('username', e.target.value)} required />
                        </div>
                        <div className="form-group">
                            <label>Password *</label>
                            <input type="password" value={form.password} onChange={e => set('password', e.target.value)} required />
                        </div>
                    </div>
                    <button type="submit" className="btn btn-primary" disabled={loading} style={{ marginTop: 24 }}>
                        {loading ? 'Creating...' : 'Register Company'}
                    </button>
                </form>
                <Link to="/login" className="link">Already have an account? Sign In</Link>
            </div>
        </div>
    );
}
