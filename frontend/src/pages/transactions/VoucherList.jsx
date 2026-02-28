import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api';

export default function VoucherList() {
    const [vouchers, setVouchers] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => { api.get('/vouchers').then(r => setVouchers(r.data)).finally(() => setLoading(false)); }, []);

    const fmt = n => '₹' + (n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 });

    if (loading) return <div className="loading"><div className="spinner"></div>Loading...</div>;

    return (
        <div>
            <div className="page-header">
                <div><h1>Vouchers</h1><p className="subtitle">Receipt and payment voucher entries</p></div>
                <Link to="/vouchers/new" className="btn btn-primary">+ New Voucher</Link>
            </div>
            <div className="table-container">
                <table>
                    <thead><tr><th>Voucher No</th><th>Date</th><th>Type</th><th>Transaction</th><th>Ledger</th><th>Amount</th><th>Narration</th></tr></thead>
                    <tbody>
                        {vouchers.length === 0 && <tr><td colSpan={7} style={{ textAlign: 'center', padding: 40 }}>No vouchers yet</td></tr>}
                        {vouchers.map(v => (
                            <tr key={v.id}>
                                <td style={{ fontWeight: 600, color: 'var(--accent-secondary)' }}>{v.voucher_no}</td>
                                <td>{v.voucher_date}</td>
                                <td><span className={`badge ${v.voucher_type === 'receipt' ? 'badge-success' : 'badge-danger'}`}>{v.voucher_type.toUpperCase()}</span></td>
                                <td><span className="badge badge-info">{v.transaction_type.replace('_', ' ').toUpperCase()}</span></td>
                                <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{v.ledger_name}</td>
                                <td style={{ fontWeight: 700 }}>{fmt(v.amount)}</td>
                                <td style={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis' }}>{v.narration || '—'}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
