import { useState, useEffect } from 'react';
import api from '../../api';

export default function StockReport() {
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => { api.get('/reports/stock').then(r => setData(r.data)).finally(() => setLoading(false)); }, []);

    if (loading) return <div className="loading"><div className="spinner"></div>Loading...</div>;

    return (
        <div>
            <div className="page-header"><div><h1>Stock Report</h1><p className="subtitle">Current stock levels</p></div></div>
            <div className="table-container">
                <table>
                    <thead><tr><th>Product</th><th>Unit</th><th>GST Rate</th><th>HSN Code</th><th>Current Qty</th></tr></thead>
                    <tbody>
                        {data.length === 0 && <tr><td colSpan={5} style={{ textAlign: 'center', padding: 40 }}>No products</td></tr>}
                        {data.map((r, i) => (
                            <tr key={i}>
                                <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{r.product_name}</td>
                                <td><span className="badge badge-info">{r.unit}</span></td>
                                <td><span className="badge badge-success">{r.gst_rate}%</span></td>
                                <td className="mono">{r.hsn_code}</td>
                                <td style={{ fontWeight: 700, fontSize: 16, color: r.current_qty > 0 ? 'var(--success)' : r.current_qty < 0 ? 'var(--danger)' : 'var(--text-muted)' }}>
                                    {r.current_qty} {r.unit}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
