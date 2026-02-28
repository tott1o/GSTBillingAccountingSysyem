from flask import Blueprint, request, jsonify, g
from db import query, query_one, execute, get_connection

masters_bp = Blueprint('masters', __name__, url_prefix='/api')


# ──────────────────────────── Account Groups ────────────────────────────
@masters_bp.route('/account-groups', methods=['GET'])
def get_account_groups():
    rows = query("SELECT * FROM account_group ORDER BY id")
    return jsonify(rows)


# ──────────────────────────── LEDGER CRUD ────────────────────────────
@masters_bp.route('/ledgers', methods=['GET'])
def list_ledgers():
    company_id = g.company_id
    rows = query(
        """SELECT l.*, ag.group_name
           FROM ledger l JOIN account_group ag ON ag.id = l.account_group_id
           WHERE l.company_id=%s ORDER BY l.name""",
        (company_id,)
    )
    for r in rows:
        for k in ('created_at', 'updated_at'):
            if r.get(k): r[k] = r[k].isoformat()
        for k in ('opening_debit', 'opening_credit'):
            if r.get(k) is not None: r[k] = float(r[k])
    return jsonify(rows)


@masters_bp.route('/ledgers', methods=['POST'])
def create_ledger():
    data = request.get_json()
    company_id = g.company_id
    lid = execute(
        """INSERT INTO ledger (company_id, name, account_group_id, opening_debit, opening_credit)
           VALUES (%s,%s,%s,%s,%s)""",
        (company_id, data['name'], data['account_group_id'],
         data.get('opening_debit', 0), data.get('opening_credit', 0))
    )
    return jsonify({'id': lid, 'message': 'Ledger created'}), 201


@masters_bp.route('/ledgers/<int:lid>', methods=['GET'])
def get_ledger(lid):
    row = query_one(
        """SELECT l.*, ag.group_name
           FROM ledger l JOIN account_group ag ON ag.id = l.account_group_id
           WHERE l.id=%s AND l.company_id=%s""",
        (lid, g.company_id)
    )
    if not row:
        return jsonify({'error': 'Not found'}), 404
    for k in ('created_at', 'updated_at'):
        if row.get(k): row[k] = row[k].isoformat()
    for k in ('opening_debit', 'opening_credit'):
        if row.get(k) is not None: row[k] = float(row[k])
    return jsonify(row)


@masters_bp.route('/ledgers/<int:lid>', methods=['PUT'])
def update_ledger(lid):
    data = request.get_json()
    execute(
        """UPDATE ledger SET name=%s, account_group_id=%s, opening_debit=%s, opening_credit=%s
           WHERE id=%s AND company_id=%s""",
        (data['name'], data['account_group_id'],
         data.get('opening_debit', 0), data.get('opening_credit', 0),
         lid, g.company_id)
    )
    return jsonify({'message': 'Ledger updated'})


@masters_bp.route('/ledgers/<int:lid>', methods=['DELETE'])
def delete_ledger(lid):
    execute("DELETE FROM ledger WHERE id=%s AND company_id=%s", (lid, g.company_id))
    return jsonify({'message': 'Ledger deleted'})


# ──────────────────────────── PARTY CRUD ────────────────────────────
@masters_bp.route('/parties', methods=['GET'])
def list_parties():
    company_id = g.company_id
    rows = query(
        """SELECT p.*, ag.group_name
           FROM party p JOIN account_group ag ON ag.id = p.account_group_id
           WHERE p.company_id=%s ORDER BY p.name""",
        (company_id,)
    )
    for r in rows:
        for k in ('created_at', 'updated_at'):
            if r.get(k): r[k] = r[k].isoformat()
        for k in ('opening_debit', 'opening_credit'):
            if r.get(k) is not None: r[k] = float(r[k])
    return jsonify(rows)


@masters_bp.route('/parties', methods=['POST'])
def create_party():
    data = request.get_json()
    company_id = g.company_id

    conn = get_connection()
    try:
        with conn.cursor() as cur:
            # 1. Create ledger for the party
            cur.execute(
                """INSERT INTO ledger (company_id, name, account_group_id, opening_debit, opening_credit)
                   VALUES (%s,%s,%s,%s,%s)""",
                (company_id, data['name'], data['account_group_id'],
                 data.get('opening_debit', 0), data.get('opening_credit', 0))
            )
            ledger_id = cur.lastrowid

            # 2. Create the party with ledger_id
            cur.execute(
                """INSERT INTO party
                   (company_id, name, account_group_id, opening_debit, opening_credit,
                    gstin, address, pincode, pan_no, mobile_no, email, state_code, ledger_id)
                   VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)""",
                (company_id, data['name'], data['account_group_id'],
                 data.get('opening_debit', 0), data.get('opening_credit', 0),
                 data.get('gstin', ''), data.get('address', ''), data.get('pincode', ''),
                 data.get('pan_no', ''), data.get('mobile_no', ''), data.get('email', ''),
                 data.get('state_code', ''), ledger_id)
            )
            party_id = cur.lastrowid
            conn.commit()
    except Exception as e:
        conn.rollback()
        return jsonify({'error': str(e)}), 500
    finally:
        conn.close()

    return jsonify({'id': party_id, 'ledger_id': ledger_id, 'message': 'Party created'}), 201


@masters_bp.route('/parties/<int:pid>', methods=['GET'])
def get_party(pid):
    row = query_one(
        """SELECT p.*, ag.group_name
           FROM party p JOIN account_group ag ON ag.id = p.account_group_id
           WHERE p.id=%s AND p.company_id=%s""",
        (pid, g.company_id)
    )
    if not row:
        return jsonify({'error': 'Not found'}), 404
    for k in ('created_at', 'updated_at'):
        if row.get(k): row[k] = row[k].isoformat()
    for k in ('opening_debit', 'opening_credit'):
        if row.get(k) is not None: row[k] = float(row[k])
    return jsonify(row)


@masters_bp.route('/parties/<int:pid>', methods=['PUT'])
def update_party(pid):
    data = request.get_json()
    execute(
        """UPDATE party SET name=%s, account_group_id=%s, opening_debit=%s, opening_credit=%s,
           gstin=%s, address=%s, pincode=%s, pan_no=%s, mobile_no=%s, email=%s, state_code=%s
           WHERE id=%s AND company_id=%s""",
        (data['name'], data['account_group_id'],
         data.get('opening_debit', 0), data.get('opening_credit', 0),
         data.get('gstin', ''), data.get('address', ''), data.get('pincode', ''),
         data.get('pan_no', ''), data.get('mobile_no', ''), data.get('email', ''),
         data.get('state_code', ''), pid, g.company_id)
    )
    return jsonify({'message': 'Party updated'})


@masters_bp.route('/parties/<int:pid>', methods=['DELETE'])
def delete_party(pid):
    # Also delete the auto-created ledger
    party = query_one("SELECT ledger_id FROM party WHERE id=%s AND company_id=%s", (pid, g.company_id))
    if party and party.get('ledger_id'):
        execute("DELETE FROM ledger WHERE id=%s", (party['ledger_id'],))
    execute("DELETE FROM party WHERE id=%s AND company_id=%s", (pid, g.company_id))
    return jsonify({'message': 'Party deleted'})


# ──────────────────────────── PRODUCT CRUD ────────────────────────────
@masters_bp.route('/products', methods=['GET'])
def list_products():
    rows = query(
        "SELECT * FROM product WHERE company_id=%s ORDER BY name",
        (g.company_id,)
    )
    for r in rows:
        for k in ('created_at', 'updated_at'):
            if r.get(k): r[k] = r[k].isoformat()
        if r.get('gst_rate') is not None: r['gst_rate'] = float(r['gst_rate'])
    return jsonify(rows)


@masters_bp.route('/products', methods=['POST'])
def create_product():
    data = request.get_json()
    pid = execute(
        """INSERT INTO product (company_id, name, unit, gst_rate, hsn_code)
           VALUES (%s,%s,%s,%s,%s)""",
        (g.company_id, data['name'], data.get('unit', 'nos'),
         data['gst_rate'], data['hsn_code'])
    )
    return jsonify({'id': pid, 'message': 'Product created'}), 201


@masters_bp.route('/products/<int:pid>', methods=['GET'])
def get_product(pid):
    row = query_one("SELECT * FROM product WHERE id=%s AND company_id=%s", (pid, g.company_id))
    if not row:
        return jsonify({'error': 'Not found'}), 404
    for k in ('created_at', 'updated_at'):
        if row.get(k): row[k] = row[k].isoformat()
    if row.get('gst_rate') is not None: row['gst_rate'] = float(row['gst_rate'])
    return jsonify(row)


@masters_bp.route('/products/<int:pid>', methods=['PUT'])
def update_product(pid):
    data = request.get_json()
    execute(
        """UPDATE product SET name=%s, unit=%s, gst_rate=%s, hsn_code=%s
           WHERE id=%s AND company_id=%s""",
        (data['name'], data.get('unit', 'nos'), data['gst_rate'], data['hsn_code'],
         pid, g.company_id)
    )
    return jsonify({'message': 'Product updated'})


@masters_bp.route('/products/<int:pid>', methods=['DELETE'])
def delete_product(pid):
    execute("DELETE FROM product WHERE id=%s AND company_id=%s", (pid, g.company_id))
    return jsonify({'message': 'Product deleted'})
