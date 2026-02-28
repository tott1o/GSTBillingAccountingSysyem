import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../api';

const numberToWords = (num) => {
    if (num === 0) return 'Zero';
    const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
        'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
    const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
    const scales = ['', 'Thousand', 'Lakh', 'Crore'];

    const convert = (n) => {
        if (n === 0) return '';
        if (n < 20) return ones[n] + ' ';
        if (n < 100) return tens[Math.floor(n / 10)] + ' ' + ones[n % 10] + ' ';
        return ones[Math.floor(n / 100)] + ' Hundred ' + convert(n % 100);
    };

    const intPart = Math.floor(num);
    const paise = Math.round((num - intPart) * 100);

    if (intPart === 0) return `${paise} Paise Only`;

    let str = '';
    let n = intPart;
    let i = 0;
    // Indian numbering: last 3 digits, then groups of 2
    const chunk = n % 1000; n = Math.floor(n / 1000);
    if (chunk) str = convert(chunk) + scales[i] + ' ';
    i++;
    while (n > 0) {
        const c = n % 100; n = Math.floor(n / 100);
        if (c) str = convert(c) + scales[i] + ' ' + str;
        i++;
    }
    str = str.trim() + ' Rupees';
    if (paise) str += ` and ${convert(paise).trim()} Paise`;
    return str + ' Only';
};

export default function SaleDetail() {
    const { id } = useParams();
    const navigate = useNavigate();
    const [sale, setSale] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        api.get(`/sales/${id}`).then(r => setSale(r.data)).catch(() => navigate('/sales')).finally(() => setLoading(false));
    }, [id]);

    if (loading) return <div className="loading"><div className="spinner"></div>Loading...</div>;
    if (!sale) return null;

    const fmt = n => '₹' + (n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 });
    const c = sale.company || {};

    return (
        <div>
            <div className="page-header no-print">
                <div><h1>Tax Invoice</h1></div>
                <div style={{ display: 'flex', gap: 8 }}>
                    <button className="btn btn-primary" onClick={() => window.print()}>Print Invoice</button>
                    <button className="btn btn-secondary" onClick={() => navigate('/sales')}>Back</button>
                </div>
            </div>

            <div className="invoice-container">
                <div className="invoice-header">
                    <div className="company">
                        <h2>{c.company_name}</h2>
                        <p>{c.address}</p>
                        <p>GSTIN: {c.gstin} | PAN: {c.pan_no}</p>
                        <p>Ph: {c.mobile_no} | Email: {c.email}</p>
                        <p>State Code: {c.state_code} | Pincode: {c.pincode}</p>
                    </div>
                    <div className="invoice-meta">
                        <h3>TAX INVOICE</h3>
                        <p><strong>Invoice No:</strong> {sale.invoice_no}</p>
                        <p><strong>Date:</strong> {sale.invoice_date}</p>
                        <p><strong>Type:</strong> {sale.sale_type?.toUpperCase()}</p>
                        {sale.eway_bill_no && <p><strong>E-Way Bill:</strong> {sale.eway_bill_no}</p>}
                        {sale.vehicle_no && <p><strong>Vehicle:</strong> {sale.vehicle_no}</p>}
                    </div>
                </div>

                <div className="invoice-parties">
                    <div className="section">
                        <h4>Bill To</h4>
                        <p><strong>{sale.party_name}</strong></p>
                        <p>{sale.party_address}</p>
                        <p>GSTIN: {sale.party_gstin || '—'}</p>
                        <p>State Code: {sale.party_state_code || '—'} | Pin: {sale.party_pincode || '—'}</p>
                        <p>Ph: {sale.party_mobile || '—'}</p>
                    </div>
                </div>

                <table>
                    <thead>
                        <tr>
                            <th>#</th><th>Product</th><th>HSN</th><th>Unit</th><th>Qty</th><th>Rate</th>
                            <th>Taxable</th>
                            {sale.is_interstate ? <th>IGST</th> : <><th>CGST</th><th>SGST</th></>}
                            <th>Amount</th>
                        </tr>
                    </thead>
                    <tbody>
                        {(sale.items || []).map((it, i) => (
                            <tr key={i}>
                                <td>{i + 1}</td>
                                <td>{it.product_name}</td>
                                <td>{it.hsn_code}</td>
                                <td>{it.unit}</td>
                                <td>{it.quantity}</td>
                                <td>{fmt(it.rate)}</td>
                                <td>{fmt(it.taxable_amount)}</td>
                                {sale.is_interstate ? (
                                    <td>{it.igst_rate}% = {fmt(it.igst_amount)}</td>
                                ) : (
                                    <><td>{it.cgst_rate}% = {fmt(it.cgst_amount)}</td><td>{it.sgst_rate}% = {fmt(it.sgst_amount)}</td></>
                                )}
                                <td style={{ fontWeight: 700 }}>{fmt(it.amount)}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>

                <div className="invoice-footer">
                    <div className="amount-words">
                        <p style={{ fontSize: 11, color: '#888', textTransform: 'uppercase', marginBottom: 4 }}>Amount in Words</p>
                        <p style={{ fontWeight: 600, fontStyle: 'italic' }}>{numberToWords(sale.invoice_total || 0)}</p>
                    </div>
                    <div className="totals">
                        <div className="row"><span>Taxable Amount</span><span>{fmt(sale.total_taxable)}</span></div>
                        {sale.is_interstate ? (
                            <div className="row"><span>IGST</span><span>{fmt(sale.total_igst)}</span></div>
                        ) : (
                            <>
                                <div className="row"><span>CGST</span><span>{fmt(sale.total_cgst)}</span></div>
                                <div className="row"><span>SGST</span><span>{fmt(sale.total_sgst)}</span></div>
                            </>
                        )}
                        <div className="row grand"><span>Total</span><span>{fmt(sale.invoice_total)}</span></div>
                    </div>
                </div>
            </div>
        </div>
    );
}
