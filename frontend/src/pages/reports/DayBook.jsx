import { useState, useEffect } from 'react';
import api from '../../api';

export default function DayBook() {
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(true);
    const [dateFrom, setDateFrom] = useState('');
    const [dateTo, setDateTo] = useState('');

    const load = () => {
        setLoading(true);
        let url = '/reports/daybook';
        const params = new URLSearchParams();
        if (dateFrom) params.set('from', dateFrom);
        if (dateTo) params.set('to', dateTo);
        if (params.toString()) url += '?' + params.toString();
        api.get(url).then(r => setData(r.data)).finally(() => setLoading(false));
    };

    useEffect(load, []);

    const fmt = n => '₹' + (n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 });
    const totalDebit = data.reduce((a, b) => a + (b.debit || 0), 0);
    const totalCredit = data.reduce((a, b) => a + (b.credit || 0), 0);

    return (
        <div>
            <div className="page-header"><div><h1>Day Book</h1><p className="subtitle">All transactions chronologically</p></div></div>

            <div className="card" style={{ marginBottom: 24 }}>
                <div style={{ display: 'flex', gap: 16, alignItems: 'flex-end' }}>
                    <div className="form-group"><label>From</label><input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} /></div>
                    <div className="form-group"><label>To</label><input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} /></div>
                    <button className="btn btn-primary" onClick={load} style={{ height: 42 }}>Filter</button>
                </div>
            </div>

            <div className="stats-grid">
                <div className="stat-card"><div className="label">Total Debit</div><div className="value" style={{ fontSize: 22 }}>{fmt(totalDebit)}</div></div>
                <div className="stat-card"><div className="label">Total Credit</div><div className="value" style={{ fontSize: 22 }}>{fmt(totalCredit)}</div></div>
                <div className="stat-card"><div className="label">Entries</div><div className="value">{data.length}</div></div>
            </div>

            {loading ? <div className="loading"><div className="spinner"></div>Loading...</div> : (
                <div className="table-container">
                    <table>
                        <thead><tr><th>Date</th><th>Type</th><th>Ledger</th><th>Narration</th><th>Debit</th><th>Credit</th></tr></thead>
                        <tbody>
                            {data.length === 0 && <tr><td colSpan={6} style={{ textAlign: 'center', padding: 40 }}>No entries</td></tr>}
                            {data.map((r, i) => (
                                <tr key={i}>
                                    <td>{r.transaction_date}</td>
                                    <td><span className="badge badge-info">{(r.reference_type || '').toUpperCase()}</span></td>
                                    <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{r.ledger_name}</td>
                                    <td>{r.narration || '—'}</td>
                                    <td style={{ color: r.debit > 0 ? 'var(--danger)' : 'var(--text-muted)' }}>{r.debit > 0 ? fmt(r.debit) : '—'}</td>
                                    <td style={{ color: r.credit > 0 ? 'var(--success)' : 'var(--text-muted)' }}>{r.credit > 0 ? fmt(r.credit) : '—'}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}
