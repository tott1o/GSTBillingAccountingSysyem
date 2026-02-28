import { useState, useEffect } from 'react';
import api from '../../api';

export default function GSTReport() {
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => { api.get('/reports/gst').then(r => setData(r.data)).finally(() => setLoading(false)); }, []);

    const fmt = n => '₹' + (n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 });
    const totalTax = data.reduce((a, b) => a + (b.cgst || 0) + (b.sgst || 0) + (b.igst || 0), 0);

    if (loading) return <div className="loading"><div className="spinner"></div>Loading...</div>;

    return (
        <div>
            <div className="page-header"><div><h1>GST Report</h1><p className="subtitle">Tax summary by HSN and rate</p></div></div>
            <div className="stats-grid">
                <div className="stat-card"><div className="label">Total Tax Collected/Paid</div><div className="value" style={{ fontSize: 22 }}>{fmt(totalTax)}</div></div>
                <div className="stat-card"><div className="label">Entries</div><div className="value">{data.length}</div></div>
            </div>
            <div className="table-container">
                <table>
                    <thead><tr><th>Type</th><th>Doc No</th><th>Date</th><th>Party</th><th>GSTIN</th><th>HSN</th><th>Taxable</th><th>CGST</th><th>SGST</th><th>IGST</th><th>Total</th></tr></thead>
                    <tbody>
                        {data.length === 0 && <tr><td colSpan={11} style={{ textAlign: 'center', padding: 40 }}>No data</td></tr>}
                        {data.map((r, i) => (
                            <tr key={i}>
                                <td><span className={`badge ${r.transaction_type === 'SALES' ? 'badge-success' : 'badge-warning'}`}>{r.transaction_type}</span></td>
                                <td style={{ fontWeight: 600 }}>{r.doc_no}</td><td>{r.doc_date}</td>
                                <td>{r.party_name}</td><td className="mono">{r.party_gstin || '—'}</td>
                                <td className="mono">{r.hsn_code}</td>
                                <td>{fmt(r.taxable_value)}</td><td>{fmt(r.cgst)}</td><td>{fmt(r.sgst)}</td><td>{fmt(r.igst)}</td>
                                <td style={{ fontWeight: 700 }}>{fmt(r.total)}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
