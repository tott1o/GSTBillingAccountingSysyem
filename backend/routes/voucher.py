from flask import Blueprint, request, jsonify, g
from db import query, query_one, execute, get_connection
from decimal import Decimal

voucher_bp = Blueprint('voucher', __name__, url_prefix='/api')


def _sd(rows):
    if isinstance(rows, list): return [_sd(r) for r in rows]
    if isinstance(rows, dict):
        return {k: (float(v) if isinstance(v, Decimal) else v.isoformat() if hasattr(v, 'isoformat') else v) for k, v in rows.items()}
    return rows


@voucher_bp.route('/vouchers', methods=['GET'])
def list_vouchers():
    rows = query(
        """SELECT v.*, l.name AS ledger_name
           FROM voucher v JOIN ledger l ON l.id = v.ledger_id
           WHERE v.company_id=%s ORDER BY v.voucher_date DESC, v.id DESC""",
        (g.company_id,)
    )
    return jsonify(_sd(rows))


@voucher_bp.route('/vouchers', methods=['POST'])
def create_voucher():
    data = request.get_json()
    cid = g.company_id

    conn = get_connection()
    try:
        with conn.cursor() as cur:
            cur.execute(
                """INSERT INTO voucher
                   (company_id, voucher_no, voucher_date, voucher_type, transaction_type,
                    ledger_id, amount, narration)
                   VALUES (%s,%s,%s,%s,%s,%s,%s,%s)""",
                (cid, data['voucher_no'], data['voucher_date'], data['voucher_type'],
                 data['transaction_type'], data['ledger_id'], data['amount'],
                 data.get('narration', ''))
            )
            vid = cur.lastrowid

            # Ledger posting
            amt = float(data['amount'])
            if data['voucher_type'] == 'receipt':
                # Receipt: credit to company, debit to party ledger
                debit = amt; credit = 0
            else:
                # Payment: debit to company, credit to party ledger
                debit = 0; credit = amt

            cur.execute(
                """INSERT INTO ledger_transaction
                   (company_id, ledger_id, transaction_date, reference_type, reference_id, debit, credit, narration)
                   VALUES (%s,%s,%s,'voucher',%s,%s,%s,%s)""",
                (cid, data['ledger_id'], data['voucher_date'], vid, debit, credit,
                 data.get('narration', f"Voucher {data['voucher_no']}"))
            )
            conn.commit()
    except Exception as e:
        conn.rollback()
        return jsonify({'error': str(e)}), 500
    finally:
        conn.close()

    return jsonify({'id': vid, 'message': 'Voucher created'}), 201


@voucher_bp.route('/vouchers/<int:vid>', methods=['GET'])
def get_voucher(vid):
    row = query_one(
        """SELECT v.*, l.name AS ledger_name
           FROM voucher v JOIN ledger l ON l.id = v.ledger_id
           WHERE v.id=%s AND v.company_id=%s""",
        (vid, g.company_id)
    )
    if not row: return jsonify({'error': 'Not found'}), 404
    return jsonify(_sd(row))
