import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../api';

export default function PurchaseDetail() {
    const { id } = useParams();
    const navigate = useNavigate();
    const [purchase, setPurchase] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        api.get(`/purchases/${id}`).then(r => setPurchase(r.data)).catch(() => navigate('/purchases')).finally(() => setLoading(false));
    }, [id]);

    if (loading) return <div className="loading"><div className="spinner"></div>Loading...</div>;
    if (!purchase) return null;

    const fmt = n => '₹' + (n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 });
    const c = purchase.company || {};

    return (
        <div>
            <div className="page-header no-print">
                <div><h1>Purchase Bill</h1></div>
                <div style={{ display: 'flex', gap: 8 }}>
                    <button className="btn btn-primary" onClick={() => window.print()}>Print</button>
                    <button className="btn btn-secondary" onClick={() => navigate('/purchases')}>Back</button>
                </div>
            </div>
            <div className="invoice-container">
                <div className="invoice-header">
                    <div className="company"><h2>{c.company_name}</h2><p>GSTIN: {c.gstin}</p><p>{c.address}</p></div>
                    <div className="invoice-meta">
                        <h3>PURCHASE BILL</h3>
                        <p><strong>Bill No:</strong> {purchase.bill_no}</p>
                        <p><strong>Date:</strong> {purchase.bill_date}</p>
                        <p><strong>Type:</strong> {purchase.purchase_type === 'reg' ? 'Registered' : 'Unregistered'}</p>
                    </div>
                </div>
                <div className="invoice-parties">
                    <div className="section">
                        <h4>Supplier (Party)</h4>
                        <p><strong>{purchase.party_name}</strong></p>
                        <p>GSTIN: {purchase.party_gstin || '—'}</p>
                        <p>{purchase.party_address}</p>
                    </div>
                </div>
                <table>
                    <thead><tr><th>#</th><th>Product</th><th>HSN</th><th>Qty</th><th>Rate</th><th>Taxable</th>
                        {purchase.is_interstate ? <th>IGST</th> : <><th>CGST</th><th>SGST</th></>}<th>Amount</th></tr></thead>
                    <tbody>
                        {(purchase.items || []).map((it, i) => (
                            <tr key={i}>
                                <td>{i + 1}</td><td>{it.product_name}</td><td>{it.hsn_code}</td>
                                <td>{it.quantity}</td><td>{fmt(it.rate)}</td><td>{fmt(it.taxable_amount)}</td>
                                {purchase.is_interstate ? <td>{it.igst_rate}% = {fmt(it.igst_amount)}</td>
                                    : <><td>{it.cgst_rate}% = {fmt(it.cgst_amount)}</td><td>{it.sgst_rate}% = {fmt(it.sgst_amount)}</td></>}
                                <td style={{ fontWeight: 700 }}>{fmt(it.amount)}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
                <div className="invoice-footer">
                    <div></div>
                    <div className="totals">
                        <div className="row"><span>Taxable</span><span>{fmt(purchase.total_taxable)}</span></div>
                        {purchase.is_interstate ? <div className="row"><span>IGST</span><span>{fmt(purchase.total_igst)}</span></div>
                            : <><div className="row"><span>CGST</span><span>{fmt(purchase.total_cgst)}</span></div>
                                <div className="row"><span>SGST</span><span>{fmt(purchase.total_sgst)}</span></div></>}
                        <div className="row grand"><span>Total</span><span>{fmt(purchase.invoice_total)}</span></div>
                    </div>
                </div>
            </div>
        </div>
    );
}
