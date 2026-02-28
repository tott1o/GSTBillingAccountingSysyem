from flask import Blueprint, request, jsonify, g
from db import query
from decimal import Decimal

reports_bp = Blueprint('reports', __name__, url_prefix='/api/reports')


def _sd(rows):
    if isinstance(rows, list): return [_sd(r) for r in rows]
    if isinstance(rows, dict):
        return {k: (float(v) if isinstance(v, Decimal) else v.isoformat() if hasattr(v, 'isoformat') else v) for k, v in rows.items()}
    return rows


@reports_bp.route('/sales', methods=['GET'])
def sales_report():
    rows = query("SELECT * FROM vw_sales_report WHERE company_id=%s ORDER BY invoice_date DESC", (g.company_id,))
    return jsonify(_sd(rows))


@reports_bp.route('/purchases', methods=['GET'])
def purchase_report():
    rows = query("SELECT * FROM vw_purchase_report WHERE company_id=%s ORDER BY bill_date DESC", (g.company_id,))
    return jsonify(_sd(rows))


@reports_bp.route('/stock', methods=['GET'])
def stock_report():
    rows = query("SELECT * FROM vw_stock_report WHERE company_id=%s ORDER BY product_name", (g.company_id,))
    return jsonify(_sd(rows))


@reports_bp.route('/daybook', methods=['GET'])
def daybook():
    date_from = request.args.get('from')
    date_to = request.args.get('to')
    sql = "SELECT * FROM vw_day_book WHERE company_id=%s"
    params = [g.company_id]
    if date_from:
        sql += " AND transaction_date >= %s"; params.append(date_from)
    if date_to:
        sql += " AND transaction_date <= %s"; params.append(date_to)
    sql += " ORDER BY transaction_date, ledger_name"
    rows = query(sql, tuple(params))
    return jsonify(_sd(rows))


@reports_bp.route('/gst', methods=['GET'])
def gst_report():
    rows = query("SELECT * FROM vw_gst_report WHERE company_id=%s ORDER BY doc_date DESC", (g.company_id,))
    return jsonify(_sd(rows))


@reports_bp.route('/ledger', methods=['GET'])
def ledger_report():
    rows = query("SELECT * FROM vw_ledger_report WHERE company_id=%s ORDER BY ledger_name", (g.company_id,))
    return jsonify(_sd(rows))


@reports_bp.route('/ledger/<int:lid>', methods=['GET'])
def ledger_detail(lid):
    """Detailed transactions for a specific ledger."""
    rows = query(
        """SELECT lt.*, l.name AS ledger_name
           FROM ledger_transaction lt JOIN ledger l ON l.id = lt.ledger_id
           WHERE lt.ledger_id=%s AND lt.company_id=%s
           ORDER BY lt.transaction_date, lt.id""",
        (lid, g.company_id)
    )
    return jsonify(_sd(rows))
