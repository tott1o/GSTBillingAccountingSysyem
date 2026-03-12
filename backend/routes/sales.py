from flask import Blueprint, request, jsonify, g
from db import query, query_one, get_connection
from decimal import Decimal

sales_bp = Blueprint('sales', __name__, url_prefix='/api')


def _next_invoice_no(cur, company_id):
    """Generate next invoice number like 25-A001."""
    import datetime
    now = datetime.date.today()
    fy = str(now.year % 100) if now.month >= 4 else str((now.year - 1) % 100)

    cur.execute(
        "SELECT last_number FROM invoice_sequence WHERE company_id=%s AND financial_year=%s AND prefix='A'",
        (company_id, fy)
    )
    row = cur.fetchone()
    if row:
        next_num = row['last_number'] + 1
        cur.execute(
            "UPDATE invoice_sequence SET last_number=%s WHERE company_id=%s AND financial_year=%s AND prefix='A'",
            (next_num, company_id, fy)
        )
    else:
        next_num = 1
        cur.execute(
            "INSERT INTO invoice_sequence (company_id, financial_year, prefix, last_number) VALUES (%s,%s,'A',%s)",
            (company_id, fy, next_num)
        )
    return f"{fy}-A{next_num:03d}"


def _compute_tax(item, is_interstate, gst_rate):
    """Compute tax columns for a line item dict."""
    taxable = float(item['quantity']) * float(item['rate'])
    item['taxable_amount'] = round(taxable, 2)
    rate = float(gst_rate)
    if is_interstate:
        item['igst_rate'] = rate
        item['igst_amount'] = round(taxable * rate / 100, 2)
        item['cgst_rate'] = 0
        item['cgst_amount'] = 0
        item['sgst_rate'] = 0
        item['sgst_amount'] = 0
    else:
        half = rate / 2
        item['cgst_rate'] = half
        item['cgst_amount'] = round(taxable * half / 100, 2)
        item['sgst_rate'] = half
        item['sgst_amount'] = round(taxable * half / 100, 2)
        item['igst_rate'] = 0
        item['igst_amount'] = 0
    item['amount'] = round(taxable + item.get('cgst_amount', 0) + item.get('sgst_amount', 0) + item.get('igst_amount', 0), 2)
    return item


def _serialize_decimal(rows):
    """Convert Decimal values to float for JSON serialization."""
    if isinstance(rows, list):
        return [_serialize_decimal(r) for r in rows]
    if isinstance(rows, dict):
        return {k: (float(v) if isinstance(v, Decimal) else
                     v.isoformat() if hasattr(v, 'isoformat') else v)
                for k, v in rows.items()}
    return rows


# ──────────────────────────── LIST SALES ────────────────────────────
@sales_bp.route('/sales', methods=['GET'])
def list_sales():
    rows = query(
        """SELECT s.*, p.name AS party_name, p.gstin AS party_gstin
           FROM sales s JOIN party p ON p.id = s.party_id
           WHERE s.company_id=%s ORDER BY s.invoice_date DESC, s.id DESC""",
        (g.company_id,)
    )
    return jsonify(_serialize_decimal(rows))


# ──────────────────────────── CREATE SALE ────────────────────────────
@sales_bp.route('/sales', methods=['POST'])
def create_sale():
    data = request.get_json()
    company_id = g.company_id

    # Determine interstate
    company = query_one("SELECT state_code FROM company WHERE id=%s", (company_id,))
    party = query_one("SELECT * FROM party WHERE id=%s AND company_id=%s", (data['party_id'], company_id))
    if not party:
        return jsonify({'error': 'Party not found'}), 404

    is_interstate = company['state_code'] != party.get('state_code', '')

    conn = get_connection()
    try:
        with conn.cursor() as cur:
            invoice_no = _next_invoice_no(cur, company_id)

            # Process items
            items = data.get('items', [])
            total_taxable = 0
            total_cgst = 0
            total_sgst = 0
            total_igst = 0

            processed_items = []
            for it in items:
                product = query_one("SELECT gst_rate FROM product WHERE id=%s", (it['product_id'],))
                gst_rate = float(product['gst_rate']) if product else 18
                it = _compute_tax(it, is_interstate, gst_rate)
                total_taxable += it['taxable_amount']
                total_cgst += it['cgst_amount']
                total_sgst += it['sgst_amount']
                total_igst += it['igst_amount']
                processed_items.append(it)

            invoice_total = round(total_taxable + total_cgst + total_sgst + total_igst, 2)

            cur.execute(
                """INSERT INTO sales
                   (company_id, invoice_no, invoice_date, party_id, sale_type, is_interstate,
                    total_taxable, total_cgst, total_sgst, total_igst, invoice_total,
                    eway_bill_no, vehicle_no, notes)
                   VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)""",
                (company_id, invoice_no, data.get('invoice_date'), data['party_id'],
                 data.get('sale_type', 'b2b'), is_interstate,
                 total_taxable, total_cgst, total_sgst, total_igst, invoice_total,
                 data.get('eway_bill_no', ''), data.get('vehicle_no', ''), data.get('notes', ''))
            )
            sales_id = cur.lastrowid

            for it in processed_items:
                cur.execute(
                    """INSERT INTO sales_item
                       (sales_id, product_id, quantity, rate, taxable_amount,
                        cgst_rate, cgst_amount, sgst_rate, sgst_amount,
                        igst_rate, igst_amount, amount)
                       VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)""",
                    (sales_id, it['product_id'], it['quantity'], it['rate'],
                     it['taxable_amount'], it['cgst_rate'], it['cgst_amount'],
                     it['sgst_rate'], it['sgst_amount'], it['igst_rate'],
                     it['igst_amount'], it['amount'])
                )

            # Post ledger transaction (party ledger credited)
            if party.get('ledger_id'):
                cur.execute(
                    """INSERT INTO ledger_transaction
                       (company_id, ledger_id, transaction_date, reference_type, reference_id, debit, credit, narration)
                       VALUES (%s,%s,%s,'sales',%s,%s,%s,%s)""",
                    (company_id, party['ledger_id'], data.get('invoice_date'),
                     sales_id, 0, invoice_total, f"Sales Invoice {invoice_no}")
                )

            conn.commit()
    except Exception as e:
        conn.rollback()
        return jsonify({'error': str(e)}), 500
    finally:
        conn.close()

    return jsonify({'id': sales_id, 'invoice_no': invoice_no, 'invoice_total': invoice_total}), 201


# ──────────────────────────── GET SALE DETAIL ────────────────────────────
@sales_bp.route('/sales/<int:sid>', methods=['GET'])
def get_sale(sid):
    sale = query_one(
        """SELECT s.*, p.name AS party_name, p.gstin AS party_gstin,
                  p.address AS party_address, p.pincode AS party_pincode,
                  p.pan_no AS party_pan, p.mobile_no AS party_mobile,
                  p.email AS party_email, p.state_code AS party_state_code
           FROM sales s JOIN party p ON p.id = s.party_id
           WHERE s.id=%s AND s.company_id=%s""",
        (sid, g.company_id)
    )
    if not sale:
        return jsonify({'error': 'Not found'}), 404

    items = query(
        """SELECT si.*, pr.name AS product_name, pr.unit, pr.hsn_code
           FROM sales_item si JOIN product pr ON pr.id = si.product_id
           WHERE si.sales_id=%s""",
        (sid,)
    )
    company = query_one("SELECT * FROM company WHERE id=%s", (g.company_id,))

    result = _serialize_decimal(sale)
    result['items'] = _serialize_decimal(items)
    result['company'] = _serialize_decimal(company)
    return jsonify(result)


# ──────────────────────────── UPDATE SALE ────────────────────────────
@sales_bp.route('/sales/<int:sid>', methods=['PUT'])
def update_sale(sid):
    data = request.get_json()
    company_id = g.company_id

    # Verify sale exists
    existing = query_one("SELECT * FROM sales WHERE id=%s AND company_id=%s", (sid, company_id))
    if not existing:
        return jsonify({'error': 'Sale not found'}), 404

    company = query_one("SELECT state_code FROM company WHERE id=%s", (company_id,))
    party = query_one("SELECT * FROM party WHERE id=%s AND company_id=%s", (data['party_id'], company_id))
    if not party:
        return jsonify({'error': 'Party not found'}), 404

    is_interstate = company['state_code'] != party.get('state_code', '')

    conn = get_connection()
    try:
        with conn.cursor() as cur:
            # Process items
            items = data.get('items', [])
            total_taxable = total_cgst = total_sgst = total_igst = 0
            processed_items = []
            for it in items:
                product = query_one("SELECT gst_rate FROM product WHERE id=%s", (it['product_id'],))
                gst_rate = float(product['gst_rate']) if product else 18
                it = _compute_tax(it, is_interstate, gst_rate)
                total_taxable += it['taxable_amount']
                total_cgst += it['cgst_amount']
                total_sgst += it['sgst_amount']
                total_igst += it['igst_amount']
                processed_items.append(it)

            invoice_total = round(total_taxable + total_cgst + total_sgst + total_igst, 2)

            # Update sale header
            cur.execute(
                """UPDATE sales SET party_id=%s, invoice_date=%s, sale_type=%s, is_interstate=%s,
                   total_taxable=%s, total_cgst=%s, total_sgst=%s, total_igst=%s, invoice_total=%s,
                   eway_bill_no=%s, vehicle_no=%s, notes=%s
                   WHERE id=%s AND company_id=%s""",
                (data['party_id'], data.get('invoice_date'), data.get('sale_type', 'b2b'), is_interstate,
                 total_taxable, total_cgst, total_sgst, total_igst, invoice_total,
                 data.get('eway_bill_no', ''), data.get('vehicle_no', ''), data.get('notes', ''),
                 sid, company_id)
            )

            # Delete old items and re-insert
            cur.execute("DELETE FROM sales_item WHERE sales_id=%s", (sid,))
            for it in processed_items:
                cur.execute(
                    """INSERT INTO sales_item
                       (sales_id, product_id, quantity, rate, taxable_amount,
                        cgst_rate, cgst_amount, sgst_rate, sgst_amount,
                        igst_rate, igst_amount, amount)
                       VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)""",
                    (sid, it['product_id'], it['quantity'], it['rate'],
                     it['taxable_amount'], it['cgst_rate'], it['cgst_amount'],
                     it['sgst_rate'], it['sgst_amount'], it['igst_rate'],
                     it['igst_amount'], it['amount'])
                )

            # Update ledger: delete old and re-post
            cur.execute("DELETE FROM ledger_transaction WHERE reference_type='sales' AND reference_id=%s AND company_id=%s",
                        (sid, company_id))
            if party.get('ledger_id'):
                cur.execute(
                    """INSERT INTO ledger_transaction
                       (company_id, ledger_id, transaction_date, reference_type, reference_id, debit, credit, narration)
                       VALUES (%s,%s,%s,'sales',%s,%s,%s,%s)""",
                    (company_id, party['ledger_id'], data.get('invoice_date'),
                     sid, 0, invoice_total, f"Sales Invoice {existing['invoice_no']}")
                )

            conn.commit()
    except Exception as e:
        conn.rollback()
        return jsonify({'error': str(e)}), 500
    finally:
        conn.close()

    return jsonify({'id': sid, 'invoice_no': existing['invoice_no'], 'invoice_total': invoice_total})


# ──────────────────────────── DELETE SALE ────────────────────────────
@sales_bp.route('/sales/<int:sid>', methods=['DELETE'])
def delete_sale(sid):
    company_id = g.company_id
    existing = query_one("SELECT * FROM sales WHERE id=%s AND company_id=%s", (sid, company_id))
    if not existing:
        return jsonify({'error': 'Sale not found'}), 404

    conn = get_connection()
    try:
        with conn.cursor() as cur:
            cur.execute("DELETE FROM sales_item WHERE sales_id=%s", (sid,))
            cur.execute("DELETE FROM ledger_transaction WHERE reference_type='sales' AND reference_id=%s AND company_id=%s",
                        (sid, company_id))
            cur.execute("DELETE FROM sales WHERE id=%s AND company_id=%s", (sid, company_id))
            conn.commit()
    except Exception as e:
        conn.rollback()
        return jsonify({'error': str(e)}), 500
    finally:
        conn.close()

    return jsonify({'message': 'Sale deleted successfully'})
