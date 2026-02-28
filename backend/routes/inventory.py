from flask import Blueprint, request, jsonify, g
from db import query, execute
from decimal import Decimal

inventory_bp = Blueprint('inventory', __name__, url_prefix='/api')


def _sd(rows):
    if isinstance(rows, list): return [_sd(r) for r in rows]
    if isinstance(rows, dict):
        return {k: (float(v) if isinstance(v, Decimal) else v.isoformat() if hasattr(v, 'isoformat') else v) for k, v in rows.items()}
    return rows


@inventory_bp.route('/stock-adjustments', methods=['GET'])
def list_adjustments():
    rows = query(
        """SELECT sa.*, p.name AS product_name, p.unit
           FROM stock_adjustment sa JOIN product p ON p.id = sa.product_id
           WHERE sa.company_id=%s ORDER BY sa.adjustment_date DESC""",
        (g.company_id,)
    )
    return jsonify(_sd(rows))


@inventory_bp.route('/stock-adjustments', methods=['POST'])
def create_adjustment():
    data = request.get_json()
    aid = execute(
        """INSERT INTO stock_adjustment
           (company_id, product_id, adjustment_type, quantity, reason, adjustment_date)
           VALUES (%s,%s,%s,%s,%s,%s)""",
        (g.company_id, data['product_id'], data['adjustment_type'],
         data['quantity'], data.get('reason', ''), data['adjustment_date'])
    )
    return jsonify({'id': aid, 'message': 'Stock adjustment created'}), 201
