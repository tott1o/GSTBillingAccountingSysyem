import { useState, useEffect } from 'react';
import api from '../../api';

export default function LedgerReport() {
    const [data, setData] = useState([]);
    const [detail, setDetail] = useState(null);
    const [detailRows, setDetailRows] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => { api.get('/reports/ledger').then(r => setData(r.data)).finally(() => setLoading(false)); }, []);

    const fmt = n => '₹' + (n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 });

    const viewDetail = async (ledger) => {
        setDetail(ledger);
        const { data } = await api.get(`/reports/ledger/${ledger.ledger_id}`);
        setDetailRows(data);
    };

    if (loading) return <div className="loading"><div className="spinner"></div>Loading...</div>;

    return (
        <div>
            <div className="page-header"><div><h1>Ledger Report</h1><p className="subtitle">Credits and debits of all ledgers</p></div></div>

            {detail ? (
                <>
                    <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 20 }}>
                        <button className="btn btn-secondary" onClick={() => { setDetail(null); setDetailRows([]) }}>← Back</button>
                        <h2 style={{ fontSize: 20, fontWeight: 700 }}>{detail.ledger_name}</h2>
                        <span className="badge badge-info">{detail.account_group}</span>
                    </div>
                    <div className="stats-grid">
                        <div className="stat-card"><div className="label">Opening Debit</div><div className="value" style={{ fontSize: 20 }}>{fmt(detail.opening_debit)}</div></div>
                        <div className="stat-card"><div className="label">Opening Credit</div><div className="value" style={{ fontSize: 20 }}>{fmt(detail.opening_credit)}</div></div>
                        <div className="stat-card"><div className="label">Total Debit</div><div className="value" style={{ fontSize: 20 }}>{fmt(detail.total_debit)}</div></div>
                        <div className="stat-card"><div className="label">Total Credit</div><div className="value" style={{ fontSize: 20 }}>{fmt(detail.total_credit)}</div></div>
                        <div className="stat-card"><div className="label">Closing Balance</div>
                            <div className="value" style={{ fontSize: 20, color: detail.closing_balance >= 0 ? 'var(--success)' : 'var(--danger)' }}>{fmt(detail.closing_balance)}</div>
                        </div>
                    </div>
                    <div className="table-container">
                        <table>
                            <thead><tr><th>Date</th><th>Type</th><th>Narration</th><th>Debit</th><th>Credit</th></tr></thead>
                            <tbody>
                                {detailRows.length === 0 && <tr><td colSpan={5} style={{ textAlign: 'center', padding: 40 }}>No transactions</td></tr>}
                                {detailRows.map((r, i) => (
                                    <tr key={i}>
                                        <td>{r.transaction_date}</td>
                                        <td><span className="badge badge-info">{(r.reference_type || '').toUpperCase()}</span></td>
                                        <td>{r.narration || '—'}</td>
                                        <td style={{ color: r.debit > 0 ? 'var(--danger)' : 'var(--text-muted)' }}>{r.debit > 0 ? fmt(r.debit) : '—'}</td>
                                        <td style={{ color: r.credit > 0 ? 'var(--success)' : 'var(--text-muted)' }}>{r.credit > 0 ? fmt(r.credit) : '—'}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </>
            ) : (
                <div className="table-container">
                    <table>
                        <thead><tr><th>Ledger</th><th>Group</th><th>Opening Dr</th><th>Opening Cr</th><th>Total Debit</th><th>Total Credit</th><th>Closing</th><th></th></tr></thead>
                        <tbody>
                            {data.length === 0 && <tr><td colSpan={8} style={{ textAlign: 'center', padding: 40 }}>No ledgers</td></tr>}
                            {data.map((r, i) => (
                                <tr key={i}>
                                    <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{r.ledger_name}</td>
                                    <td><span className="badge badge-info">{r.account_group}</span></td>
                                    <td>{fmt(r.opening_debit)}</td><td>{fmt(r.opening_credit)}</td>
                                    <td style={{ color: 'var(--danger)' }}>{fmt(r.total_debit)}</td>
                                    <td style={{ color: 'var(--success)' }}>{fmt(r.total_credit)}</td>
                                    <td style={{ fontWeight: 700, color: r.closing_balance >= 0 ? 'var(--success)' : 'var(--danger)' }}>{fmt(r.closing_balance)}</td>
                                    <td><button className="btn btn-secondary btn-sm" onClick={() => viewDetail(r)}>Details</button></td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}
