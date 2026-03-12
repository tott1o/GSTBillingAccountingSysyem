from flask import Blueprint, request, jsonify, g
from db import query, query_one, get_connection
from decimal import Decimal

returns_bp = Blueprint('returns', __name__, url_prefix='/api')


def _compute_tax(item, is_interstate, gst_rate):
    taxable = float(item['quantity']) * float(item['rate'])
    item['taxable_amount'] = round(taxable, 2)
    rate = float(gst_rate)
    if is_interstate:
        item['igst_rate'] = rate
        item['igst_amount'] = round(taxable * rate / 100, 2)
        item['cgst_rate'] = 0; item['cgst_amount'] = 0
        item['sgst_rate'] = 0; item['sgst_amount'] = 0
    else:
        half = rate / 2
        item['cgst_rate'] = half; item['cgst_amount'] = round(taxable * half / 100, 2)
        item['sgst_rate'] = half; item['sgst_amount'] = round(taxable * half / 100, 2)
        item['igst_rate'] = 0; item['igst_amount'] = 0
    item['amount'] = round(taxable + item.get('cgst_amount',0) + item.get('sgst_amount',0) + item.get('igst_amount',0), 2)
    return item


def _sd(rows):
    if isinstance(rows, list): return [_sd(r) for r in rows]
    if isinstance(rows, dict):
        return {k: (float(v) if isinstance(v, Decimal) else v.isoformat() if hasattr(v, 'isoformat') else v) for k, v in rows.items()}
    return rows


def _next_return_no(cur, company_id, prefix):
    import datetime
    now = datetime.date.today()
    fy = str(now.year % 100) if now.month >= 4 else str((now.year - 1) % 100)
    cur.execute(
        "SELECT last_number FROM invoice_sequence WHERE company_id=%s AND financial_year=%s AND prefix=%s",
        (company_id, fy, prefix)
    )
    row = cur.fetchone()
    if row:
        n = row['last_number'] + 1
        cur.execute("UPDATE invoice_sequence SET last_number=%s WHERE company_id=%s AND financial_year=%s AND prefix=%s",
                    (n, company_id, fy, prefix))
    else:
        n = 1
        cur.execute("INSERT INTO invoice_sequence (company_id, financial_year, prefix, last_number) VALUES (%s,%s,%s,%s)",
                    (company_id, fy, prefix, n))
    return f"{fy}-{prefix}{n:03d}"


# ──────────────────────────── SALES RETURN ────────────────────────────
@returns_bp.route('/sales-returns', methods=['GET'])
def list_sales_returns():
    rows = query(
        """SELECT sr.*, p.name AS party_name, s.invoice_no AS original_invoice
           FROM sales_return sr
           JOIN party p ON p.id = sr.party_id
           JOIN sales s ON s.id = sr.original_sales_id
           WHERE sr.company_id=%s ORDER BY sr.return_date DESC""",
        (g.company_id,)
    )
    return jsonify(_sd(rows))


@returns_bp.route('/sales-returns', methods=['POST'])
def create_sales_return():
    data = request.get_json()
    cid = g.company_id

    company = query_one("SELECT state_code FROM company WHERE id=%s", (cid,))
    party = query_one("SELECT * FROM party WHERE id=%s AND company_id=%s", (data['party_id'], cid))
    if not party: return jsonify({'error': 'Party not found'}), 404

    is_interstate = company['state_code'] != party.get('state_code', '')

    conn = get_connection()
    try:
        with conn.cursor() as cur:
            return_no = _next_return_no(cur, cid, 'SR')
            items = data.get('items', [])
            tt = tc = ts = ti = 0
            processed = []
            for it in items:
                prod = query_one("SELECT gst_rate FROM product WHERE id=%s", (it['product_id'],))
                it = _compute_tax(it, is_interstate, float(prod['gst_rate']) if prod else 18)
                tt += it['taxable_amount']; tc += it['cgst_amount']; ts += it['sgst_amount']; ti += it['igst_amount']
                processed.append(it)

            total = round(tt + tc + ts + ti, 2)
            cur.execute(
                """INSERT INTO sales_return
                   (company_id, return_no, return_date, original_sales_id, party_id, is_interstate,
                    total_taxable, total_cgst, total_sgst, total_igst, invoice_total, notes)
                   VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)""",
                (cid, return_no, data['return_date'], data['original_sales_id'], data['party_id'],
                 is_interstate, tt, tc, ts, ti, total, data.get('notes', ''))
            )
            sr_id = cur.lastrowid
            for it in processed:
                cur.execute(
                    """INSERT INTO sales_return_item
                       (sales_return_id, product_id, quantity, rate, taxable_amount,
                        cgst_rate, cgst_amount, sgst_rate, sgst_amount, igst_rate, igst_amount, amount)
                       VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)""",
                    (sr_id, it['product_id'], it['quantity'], it['rate'], it['taxable_amount'],
                     it['cgst_rate'], it['cgst_amount'], it['sgst_rate'], it['sgst_amount'],
                     it['igst_rate'], it['igst_amount'], it['amount'])
                )
            if party.get('ledger_id'):
                cur.execute(
                    """INSERT INTO ledger_transaction
                       (company_id, ledger_id, transaction_date, reference_type, reference_id, debit, credit, narration)
                       VALUES (%s,%s,%s,'sales_return',%s,%s,%s,%s)""",
                    (cid, party['ledger_id'], data['return_date'], sr_id, total, 0, f"Sales Return {return_no}")
                )
            conn.commit()
    except Exception as e:
        conn.rollback()
        return jsonify({'error': str(e)}), 500
    finally:
        conn.close()
    return jsonify({'id': sr_id, 'return_no': return_no, 'invoice_total': total}), 201


@returns_bp.route('/sales-returns/<int:sid>', methods=['GET'])
def get_sales_return(sid):
    sr = query_one(
        """SELECT sr.*, p.name AS party_name, p.gstin AS party_gstin,
                  s.invoice_no AS original_invoice
           FROM sales_return sr JOIN party p ON p.id = sr.party_id
           JOIN sales s ON s.id = sr.original_sales_id
           WHERE sr.id=%s AND sr.company_id=%s""", (sid, g.company_id))
    if not sr: return jsonify({'error': 'Not found'}), 404
    items = query(
        """SELECT si.*, pr.name AS product_name, pr.unit, pr.hsn_code
           FROM sales_return_item si JOIN product pr ON pr.id = si.product_id
           WHERE si.sales_return_id=%s""", (sid,))
    result = _sd(sr)
    result['items'] = _sd(items)
    return jsonify(result)


# ──────────────────────────── UPDATE SALES RETURN ────────────────────────────
@returns_bp.route('/sales-returns/<int:sid>', methods=['PUT'])
def update_sales_return(sid):
    data = request.get_json()
    cid = g.company_id

    existing = query_one("SELECT * FROM sales_return WHERE id=%s AND company_id=%s", (sid, cid))
    if not existing:
        return jsonify({'error': 'Sales return not found'}), 404

    company = query_one("SELECT state_code FROM company WHERE id=%s", (cid,))
    party = query_one("SELECT * FROM party WHERE id=%s AND company_id=%s", (data['party_id'], cid))
    if not party:
        return jsonify({'error': 'Party not found'}), 404

    is_interstate = company['state_code'] != party.get('state_code', '')

    conn = get_connection()
    try:
        with conn.cursor() as cur:
            items = data.get('items', [])
            tt = tc = ts = ti = 0
            processed = []
            for it in items:
                prod = query_one("SELECT gst_rate FROM product WHERE id=%s", (it['product_id'],))
                it = _compute_tax(it, is_interstate, float(prod['gst_rate']) if prod else 18)
                tt += it['taxable_amount']; tc += it['cgst_amount']; ts += it['sgst_amount']; ti += it['igst_amount']
                processed.append(it)

            total = round(tt + tc + ts + ti, 2)

            cur.execute(
                """UPDATE sales_return SET return_date=%s, original_sales_id=%s, party_id=%s, is_interstate=%s,
                   total_taxable=%s, total_cgst=%s, total_sgst=%s, total_igst=%s, invoice_total=%s, notes=%s
                   WHERE id=%s AND company_id=%s""",
                (data['return_date'], data['original_sales_id'], data['party_id'], is_interstate,
                 tt, tc, ts, ti, total, data.get('notes', ''), sid, cid)
            )

            cur.execute("DELETE FROM sales_return_item WHERE sales_return_id=%s", (sid,))
            for it in processed:
                cur.execute(
                    """INSERT INTO sales_return_item
                       (sales_return_id, product_id, quantity, rate, taxable_amount,
                        cgst_rate, cgst_amount, sgst_rate, sgst_amount, igst_rate, igst_amount, amount)
                       VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)""",
                    (sid, it['product_id'], it['quantity'], it['rate'], it['taxable_amount'],
                     it['cgst_rate'], it['cgst_amount'], it['sgst_rate'], it['sgst_amount'],
                     it['igst_rate'], it['igst_amount'], it['amount'])
                )

            cur.execute("DELETE FROM ledger_transaction WHERE reference_type='sales_return' AND reference_id=%s AND company_id=%s",
                        (sid, cid))
            if party.get('ledger_id'):
                cur.execute(
                    """INSERT INTO ledger_transaction
                       (company_id, ledger_id, transaction_date, reference_type, reference_id, debit, credit, narration)
                       VALUES (%s,%s,%s,'sales_return',%s,%s,%s,%s)""",
                    (cid, party['ledger_id'], data['return_date'], sid, total, 0, f"Sales Return {existing['return_no']}")
                )

            conn.commit()
    except Exception as e:
        conn.rollback()
        return jsonify({'error': str(e)}), 500
    finally:
        conn.close()

    return jsonify({'id': sid, 'return_no': existing['return_no'], 'invoice_total': total})


# ──────────────────────────── DELETE SALES RETURN ────────────────────────────
@returns_bp.route('/sales-returns/<int:sid>', methods=['DELETE'])
def delete_sales_return(sid):
    cid = g.company_id
    existing = query_one("SELECT * FROM sales_return WHERE id=%s AND company_id=%s", (sid, cid))
    if not existing:
        return jsonify({'error': 'Sales return not found'}), 404

    conn = get_connection()
    try:
        with conn.cursor() as cur:
            cur.execute("DELETE FROM sales_return_item WHERE sales_return_id=%s", (sid,))
            cur.execute("DELETE FROM ledger_transaction WHERE reference_type='sales_return' AND reference_id=%s AND company_id=%s",
                        (sid, cid))
            cur.execute("DELETE FROM sales_return WHERE id=%s AND company_id=%s", (sid, cid))
            conn.commit()
    except Exception as e:
        conn.rollback()
        return jsonify({'error': str(e)}), 500
    finally:
        conn.close()

    return jsonify({'message': 'Sales return deleted successfully'})


# ──────────────────────────── PURCHASE RETURN ────────────────────────────
@returns_bp.route('/purchase-returns', methods=['GET'])
def list_purchase_returns():
    rows = query(
        """SELECT pr.*, p.name AS party_name, pu.bill_no AS original_bill
           FROM purchase_return pr
           JOIN party p ON p.id = pr.party_id
           JOIN purchase pu ON pu.id = pr.original_purchase_id
           WHERE pr.company_id=%s ORDER BY pr.return_date DESC""",
        (g.company_id,)
    )
    return jsonify(_sd(rows))


@returns_bp.route('/purchase-returns', methods=['POST'])
def create_purchase_return():
    data = request.get_json()
    cid = g.company_id

    company = query_one("SELECT state_code FROM company WHERE id=%s", (cid,))
    party = query_one("SELECT * FROM party WHERE id=%s AND company_id=%s", (data['party_id'], cid))
    if not party: return jsonify({'error': 'Party not found'}), 404

    is_interstate = company['state_code'] != party.get('state_code', '')

    conn = get_connection()
    try:
        with conn.cursor() as cur:
            return_no = _next_return_no(cur, cid, 'PR')
            items = data.get('items', [])
            tt = tc = ts = ti = 0
            processed = []
            for it in items:
                prod = query_one("SELECT gst_rate FROM product WHERE id=%s", (it['product_id'],))
                it = _compute_tax(it, is_interstate, float(prod['gst_rate']) if prod else 18)
                tt += it['taxable_amount']; tc += it['cgst_amount']; ts += it['sgst_amount']; ti += it['igst_amount']
                processed.append(it)

            total = round(tt + tc + ts + ti, 2)
            cur.execute(
                """INSERT INTO purchase_return
                   (company_id, return_no, return_date, original_purchase_id, party_id, is_interstate,
                    total_taxable, total_cgst, total_sgst, total_igst, invoice_total, notes)
                   VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)""",
                (cid, return_no, data['return_date'], data['original_purchase_id'], data['party_id'],
                 is_interstate, tt, tc, ts, ti, total, data.get('notes', ''))
            )
            pr_id = cur.lastrowid
            for it in processed:
                cur.execute(
                    """INSERT INTO purchase_return_item
                       (purchase_return_id, product_id, quantity, rate, taxable_amount,
                        cgst_rate, cgst_amount, sgst_rate, sgst_amount, igst_rate, igst_amount, amount)
                       VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)""",
                    (pr_id, it['product_id'], it['quantity'], it['rate'], it['taxable_amount'],
                     it['cgst_rate'], it['cgst_amount'], it['sgst_rate'], it['sgst_amount'],
                     it['igst_rate'], it['igst_amount'], it['amount'])
                )
            if party.get('ledger_id'):
                cur.execute(
                    """INSERT INTO ledger_transaction
                       (company_id, ledger_id, transaction_date, reference_type, reference_id, debit, credit, narration)
                       VALUES (%s,%s,%s,'purchase_return',%s,%s,%s,%s)""",
                    (cid, party['ledger_id'], data['return_date'], pr_id, 0, total, f"Purchase Return {return_no}")
                )
            conn.commit()
    except Exception as e:
        conn.rollback()
        return jsonify({'error': str(e)}), 500
    finally:
        conn.close()
    return jsonify({'id': pr_id, 'return_no': return_no, 'invoice_total': total}), 201


@returns_bp.route('/purchase-returns/<int:pid>', methods=['GET'])
def get_purchase_return(pid):
    pr = query_one(
        """SELECT pr.*, p.name AS party_name, p.gstin AS party_gstin,
                  pu.bill_no AS original_bill
           FROM purchase_return pr JOIN party p ON p.id = pr.party_id
           JOIN purchase pu ON pu.id = pr.original_purchase_id
           WHERE pr.id=%s AND pr.company_id=%s""", (pid, g.company_id))
    if not pr: return jsonify({'error': 'Not found'}), 404
    items = query(
        """SELECT pi.*, pr2.name AS product_name, pr2.unit, pr2.hsn_code
           FROM purchase_return_item pi JOIN product pr2 ON pr2.id = pi.product_id
           WHERE pi.purchase_return_id=%s""", (pid,))
    result = _sd(pr)
    result['items'] = _sd(items)
    return jsonify(result)


# ──────────────────────────── UPDATE PURCHASE RETURN ────────────────────────────
@returns_bp.route('/purchase-returns/<int:pid>', methods=['PUT'])
def update_purchase_return(pid):
    data = request.get_json()
    cid = g.company_id

    existing = query_one("SELECT * FROM purchase_return WHERE id=%s AND company_id=%s", (pid, cid))
    if not existing:
        return jsonify({'error': 'Purchase return not found'}), 404

    company = query_one("SELECT state_code FROM company WHERE id=%s", (cid,))
    party = query_one("SELECT * FROM party WHERE id=%s AND company_id=%s", (data['party_id'], cid))
    if not party:
        return jsonify({'error': 'Party not found'}), 404

    is_interstate = company['state_code'] != party.get('state_code', '')

    conn = get_connection()
    try:
        with conn.cursor() as cur:
            items = data.get('items', [])
            tt = tc = ts = ti = 0
            processed = []
            for it in items:
                prod = query_one("SELECT gst_rate FROM product WHERE id=%s", (it['product_id'],))
                it = _compute_tax(it, is_interstate, float(prod['gst_rate']) if prod else 18)
                tt += it['taxable_amount']; tc += it['cgst_amount']; ts += it['sgst_amount']; ti += it['igst_amount']
                processed.append(it)

            total = round(tt + tc + ts + ti, 2)

            cur.execute(
                """UPDATE purchase_return SET return_date=%s, original_purchase_id=%s, party_id=%s, is_interstate=%s,
                   total_taxable=%s, total_cgst=%s, total_sgst=%s, total_igst=%s, invoice_total=%s, notes=%s
                   WHERE id=%s AND company_id=%s""",
                (data['return_date'], data['original_purchase_id'], data['party_id'], is_interstate,
                 tt, tc, ts, ti, total, data.get('notes', ''), pid, cid)
            )

            cur.execute("DELETE FROM purchase_return_item WHERE purchase_return_id=%s", (pid,))
            for it in processed:
                cur.execute(
                    """INSERT INTO purchase_return_item
                       (purchase_return_id, product_id, quantity, rate, taxable_amount,
                        cgst_rate, cgst_amount, sgst_rate, sgst_amount, igst_rate, igst_amount, amount)
                       VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)""",
                    (pid, it['product_id'], it['quantity'], it['rate'], it['taxable_amount'],
                     it['cgst_rate'], it['cgst_amount'], it['sgst_rate'], it['sgst_amount'],
                     it['igst_rate'], it['igst_amount'], it['amount'])
                )

            cur.execute("DELETE FROM ledger_transaction WHERE reference_type='purchase_return' AND reference_id=%s AND company_id=%s",
                        (pid, cid))
            if party.get('ledger_id'):
                cur.execute(
                    """INSERT INTO ledger_transaction
                       (company_id, ledger_id, transaction_date, reference_type, reference_id, debit, credit, narration)
                       VALUES (%s,%s,%s,'purchase_return',%s,%s,%s,%s)""",
                    (cid, party['ledger_id'], data['return_date'], pid, 0, total, f"Purchase Return {existing['return_no']}")
                )

            conn.commit()
    except Exception as e:
        conn.rollback()
        return jsonify({'error': str(e)}), 500
    finally:
        conn.close()

    return jsonify({'id': pid, 'return_no': existing['return_no'], 'invoice_total': total})


# ──────────────────────────── DELETE PURCHASE RETURN ────────────────────────────
@returns_bp.route('/purchase-returns/<int:pid>', methods=['DELETE'])
def delete_purchase_return(pid):
    cid = g.company_id
    existing = query_one("SELECT * FROM purchase_return WHERE id=%s AND company_id=%s", (pid, cid))
    if not existing:
        return jsonify({'error': 'Purchase return not found'}), 404

    conn = get_connection()
    try:
        with conn.cursor() as cur:
            cur.execute("DELETE FROM purchase_return_item WHERE purchase_return_id=%s", (pid,))
            cur.execute("DELETE FROM ledger_transaction WHERE reference_type='purchase_return' AND reference_id=%s AND company_id=%s",
                        (pid, cid))
            cur.execute("DELETE FROM purchase_return WHERE id=%s AND company_id=%s", (pid, cid))
            conn.commit()
    except Exception as e:
        conn.rollback()
        return jsonify({'error': str(e)}), 500
    finally:
        conn.close()

    return jsonify({'message': 'Purchase return deleted successfully'})
