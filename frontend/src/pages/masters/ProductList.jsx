import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api';

export default function ProductList() {
    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        api.get('/products').then(r => setProducts(r.data)).finally(() => setLoading(false));
    }, []);

    const handleDelete = async (id) => {
        if (!confirm('Delete this product?')) return;
        await api.delete(`/products/${id}`);
        setProducts(p => p.filter(x => x.id !== id));
    };

    if (loading) return <div className="loading"><div className="spinner"></div>Loading...</div>;

    return (
        <div>
            <div className="page-header">
                <div><h1>Products</h1><p className="subtitle">Manage your product catalog</p></div>
                <Link to="/products/new" className="btn btn-primary">+ Create Product</Link>
            </div>
            <div className="table-container">
                <table>
                    <thead><tr><th>Name</th><th>Unit</th><th>GST Rate</th><th>HSN Code</th><th>Actions</th></tr></thead>
                    <tbody>
                        {products.length === 0 && <tr><td colSpan={5} style={{ textAlign: 'center', padding: 40 }}>No products yet</td></tr>}
                        {products.map(p => (
                            <tr key={p.id}>
                                <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{p.name}</td>
                                <td><span className="badge badge-info">{p.unit}</span></td>
                                <td><span className="badge badge-success">{p.gst_rate}%</span></td>
                                <td className="mono">{p.hsn_code}</td>
                                <td>
                                    <div style={{ display: 'flex', gap: 8 }}>
                                        <Link to={`/products/${p.id}/edit`} className="btn btn-secondary btn-sm">Edit</Link>
                                        <button onClick={() => handleDelete(p.id)} className="btn btn-danger btn-sm">Delete</button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
