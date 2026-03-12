from flask import Blueprint, request, jsonify, g
from db import query, query_one, get_connection
from decimal import Decimal

purchase_bp = Blueprint('purchase', __name__, url_prefix='/api')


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
        item['cgst_rate'] = half
        item['cgst_amount'] = round(taxable * half / 100, 2)
        item['sgst_rate'] = half
        item['sgst_amount'] = round(taxable * half / 100, 2)
        item['igst_rate'] = 0; item['igst_amount'] = 0
    item['amount'] = round(taxable + item.get('cgst_amount', 0) + item.get('sgst_amount', 0) + item.get('igst_amount', 0), 2)
    return item


def _sd(rows):
    if isinstance(rows, list):
        return [_sd(r) for r in rows]
    if isinstance(rows, dict):
        return {k: (float(v) if isinstance(v, Decimal) else
                     v.isoformat() if hasattr(v, 'isoformat') else v)
                for k, v in rows.items()}
    return rows


@purchase_bp.route('/purchases', methods=['GET'])
def list_purchases():
    rows = query(
        """SELECT pu.*, p.name AS party_name, p.gstin AS party_gstin
           FROM purchase pu JOIN party p ON p.id = pu.party_id
           WHERE pu.company_id=%s ORDER BY pu.bill_date DESC, pu.id DESC""",
        (g.company_id,)
    )
    return jsonify(_sd(rows))


@purchase_bp.route('/purchases', methods=['POST'])
def create_purchase():
    data = request.get_json()
    company_id = g.company_id

    company = query_one("SELECT state_code FROM company WHERE id=%s", (company_id,))
    party = query_one("SELECT * FROM party WHERE id=%s AND company_id=%s", (data['party_id'], company_id))
    if not party:
        return jsonify({'error': 'Party not found'}), 404

    is_interstate = company['state_code'] != party.get('state_code', '')

    conn = get_connection()
    try:
        with conn.cursor() as cur:
            items = data.get('items', [])
            total_taxable = total_cgst = total_sgst = total_igst = 0
            processed = []
            for it in items:
                product = query_one("SELECT gst_rate FROM product WHERE id=%s", (it['product_id'],))
                gst_rate = float(product['gst_rate']) if product else 18
                it = _compute_tax(it, is_interstate, gst_rate)
                total_taxable += it['taxable_amount']
                total_cgst += it['cgst_amount']
                total_sgst += it['sgst_amount']
                total_igst += it['igst_amount']
                processed.append(it)

            invoice_total = round(total_taxable + total_cgst + total_sgst + total_igst, 2)

            cur.execute(
                """INSERT INTO purchase
                   (company_id, bill_no, bill_date, party_id, purchase_type, is_interstate,
                    total_taxable, total_cgst, total_sgst, total_igst, invoice_total, notes)
                   VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)""",
                (company_id, data['bill_no'], data['bill_date'], data['party_id'],
                 data.get('purchase_type', 'reg'), is_interstate,
                 total_taxable, total_cgst, total_sgst, total_igst, invoice_total,
                 data.get('notes', ''))
            )
            purchase_id = cur.lastrowid

            for it in processed:
                cur.execute(
                    """INSERT INTO purchase_item
                       (purchase_id, product_id, quantity, rate, taxable_amount,
                        cgst_rate, cgst_amount, sgst_rate, sgst_amount,
                        igst_rate, igst_amount, amount)
                       VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)""",
                    (purchase_id, it['product_id'], it['quantity'], it['rate'],
                     it['taxable_amount'], it['cgst_rate'], it['cgst_amount'],
                     it['sgst_rate'], it['sgst_amount'], it['igst_rate'],
                     it['igst_amount'], it['amount'])
                )

            # Ledger posting (party ledger credited)
            if party.get('ledger_id'):
                cur.execute(
                    """INSERT INTO ledger_transaction
                       (company_id, ledger_id, transaction_date, reference_type, reference_id, debit, credit, narration)
                       VALUES (%s,%s,%s,'purchase',%s,%s,%s,%s)""",
                    (company_id, party['ledger_id'], data['bill_date'],
                     purchase_id, invoice_total, 0, f"Purchase Bill {data['bill_no']}")
                )

            conn.commit()
    except Exception as e:
        conn.rollback()
        return jsonify({'error': str(e)}), 500
    finally:
        conn.close()

    return jsonify({'id': purchase_id, 'invoice_total': invoice_total}), 201


@purchase_bp.route('/purchases/<int:pid>', methods=['GET'])
def get_purchase(pid):
    pu = query_one(
        """SELECT pu.*, p.name AS party_name, p.gstin AS party_gstin,
                  p.address AS party_address, p.pincode AS party_pincode,
                  p.pan_no AS party_pan, p.mobile_no AS party_mobile,
                  p.email AS party_email, p.state_code AS party_state_code
           FROM purchase pu JOIN party p ON p.id = pu.party_id
           WHERE pu.id=%s AND pu.company_id=%s""",
        (pid, g.company_id)
    )
    if not pu:
        return jsonify({'error': 'Not found'}), 404
    items = query(
        """SELECT pi.*, pr.name AS product_name, pr.unit, pr.hsn_code
           FROM purchase_item pi JOIN product pr ON pr.id = pi.product_id
           WHERE pi.purchase_id=%s""",
        (pid,)
    )
    company = query_one("SELECT * FROM company WHERE id=%s", (g.company_id,))
    result = _sd(pu)
    result['items'] = _sd(items)
    result['company'] = _sd(company)
    return jsonify(result)


# ──────────────────────────── UPDATE PURCHASE ────────────────────────────
@purchase_bp.route('/purchases/<int:pid>', methods=['PUT'])
def update_purchase(pid):
    data = request.get_json()
    company_id = g.company_id

    existing = query_one("SELECT * FROM purchase WHERE id=%s AND company_id=%s", (pid, company_id))
    if not existing:
        return jsonify({'error': 'Purchase not found'}), 404

    company = query_one("SELECT state_code FROM company WHERE id=%s", (company_id,))
    party = query_one("SELECT * FROM party WHERE id=%s AND company_id=%s", (data['party_id'], company_id))
    if not party:
        return jsonify({'error': 'Party not found'}), 404

    is_interstate = company['state_code'] != party.get('state_code', '')

    conn = get_connection()
    try:
        with conn.cursor() as cur:
            items = data.get('items', [])
            total_taxable = total_cgst = total_sgst = total_igst = 0
            processed = []
            for it in items:
                product = query_one("SELECT gst_rate FROM product WHERE id=%s", (it['product_id'],))
                gst_rate = float(product['gst_rate']) if product else 18
                it = _compute_tax(it, is_interstate, gst_rate)
                total_taxable += it['taxable_amount']
                total_cgst += it['cgst_amount']
                total_sgst += it['sgst_amount']
                total_igst += it['igst_amount']
                processed.append(it)

            invoice_total = round(total_taxable + total_cgst + total_sgst + total_igst, 2)

            cur.execute(
                """UPDATE purchase SET bill_no=%s, bill_date=%s, party_id=%s, purchase_type=%s, is_interstate=%s,
                   total_taxable=%s, total_cgst=%s, total_sgst=%s, total_igst=%s, invoice_total=%s, notes=%s
                   WHERE id=%s AND company_id=%s""",
                (data['bill_no'], data['bill_date'], data['party_id'],
                 data.get('purchase_type', 'reg'), is_interstate,
                 total_taxable, total_cgst, total_sgst, total_igst, invoice_total,
                 data.get('notes', ''), pid, company_id)
            )

            cur.execute("DELETE FROM purchase_item WHERE purchase_id=%s", (pid,))
            for it in processed:
                cur.execute(
                    """INSERT INTO purchase_item
                       (purchase_id, product_id, quantity, rate, taxable_amount,
                        cgst_rate, cgst_amount, sgst_rate, sgst_amount,
                        igst_rate, igst_amount, amount)
                       VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)""",
                    (pid, it['product_id'], it['quantity'], it['rate'],
                     it['taxable_amount'], it['cgst_rate'], it['cgst_amount'],
                     it['sgst_rate'], it['sgst_amount'], it['igst_rate'],
                     it['igst_amount'], it['amount'])
                )

            cur.execute("DELETE FROM ledger_transaction WHERE reference_type='purchase' AND reference_id=%s AND company_id=%s",
                        (pid, company_id))
            if party.get('ledger_id'):
                cur.execute(
                    """INSERT INTO ledger_transaction
                       (company_id, ledger_id, transaction_date, reference_type, reference_id, debit, credit, narration)
                       VALUES (%s,%s,%s,'purchase',%s,%s,%s,%s)""",
                    (company_id, party['ledger_id'], data['bill_date'],
                     pid, invoice_total, 0, f"Purchase Bill {data['bill_no']}")
                )

            conn.commit()
    except Exception as e:
        conn.rollback()
        return jsonify({'error': str(e)}), 500
    finally:
        conn.close()

    return jsonify({'id': pid, 'invoice_total': invoice_total})


# ──────────────────────────── DELETE PURCHASE ────────────────────────────
@purchase_bp.route('/purchases/<int:pid>', methods=['DELETE'])
def delete_purchase(pid):
    company_id = g.company_id
    existing = query_one("SELECT * FROM purchase WHERE id=%s AND company_id=%s", (pid, company_id))
    if not existing:
        return jsonify({'error': 'Purchase not found'}), 404

    conn = get_connection()
    try:
        with conn.cursor() as cur:
            cur.execute("DELETE FROM purchase_item WHERE purchase_id=%s", (pid,))
            cur.execute("DELETE FROM ledger_transaction WHERE reference_type='purchase' AND reference_id=%s AND company_id=%s",
                        (pid, company_id))
            cur.execute("DELETE FROM purchase WHERE id=%s AND company_id=%s", (pid, company_id))
            conn.commit()
    except Exception as e:
        conn.rollback()
        return jsonify({'error': str(e)}), 500
    finally:
        conn.close()

    return jsonify({'message': 'Purchase deleted successfully'})
