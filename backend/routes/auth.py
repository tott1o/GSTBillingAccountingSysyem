from flask import Blueprint, request, jsonify
import bcrypt
import jwt
import datetime
from config import Config
from db import query_one, execute, get_connection

auth_bp = Blueprint('auth', __name__, url_prefix='/api/auth')


def generate_token(user_id, company_id, role):
    payload = {
        'user_id': user_id,
        'company_id': company_id,
        'role': role,
        'exp': datetime.datetime.utcnow() + datetime.timedelta(hours=Config.JWT_EXPIRY_HOURS),
    }
    return jwt.encode(payload, Config.JWT_SECRET, algorithm='HS256')


@auth_bp.route('/register', methods=['POST'])
def register():
    """Register a new company + admin user."""
    data = request.get_json()
    required = ['company_name', 'gstin', 'address', 'pincode', 'pan_no',
                 'mobile_no', 'state_code', 'username', 'password']
    for f in required:
        if not data.get(f):
            return jsonify({'error': f'{f} is required'}), 400

    # Check duplicates
    if query_one("SELECT id FROM company WHERE gstin=%s", (data['gstin'],)):
        return jsonify({'error': 'Company with this GSTIN already exists'}), 409
    if query_one("SELECT id FROM company WHERE pan_no=%s", (data['pan_no'],)):
        return jsonify({'error': 'Company with this PAN number already exists'}), 409
    if query_one("SELECT id FROM users WHERE username=%s", (data['username'],)):
        return jsonify({'error': 'Username is already taken. Please choose another.'}), 409

    hashed = bcrypt.hashpw(data['password'].encode(), bcrypt.gensalt()).decode()

    conn = get_connection()
    try:
        with conn.cursor() as cur:
            cur.execute(
                """INSERT INTO company
                   (company_name, gstin, address, pincode, pan_no, mobile_no, email, state_code)
                   VALUES (%s,%s,%s,%s,%s,%s,%s,%s)""",
                (data['company_name'], data['gstin'], data['address'],
                 data['pincode'], data['pan_no'], data['mobile_no'],
                 data.get('email', ''), data['state_code'])
            )
            company_id = cur.lastrowid

            cur.execute(
                """INSERT INTO users (company_id, username, password_hash, role)
                   VALUES (%s,%s,%s,'admin')""",
                (company_id, data['username'], hashed)
            )
            user_id = cur.lastrowid
            conn.commit()
    except Exception as e:
        conn.rollback()
        return jsonify({'error': str(e)}), 500
    finally:
        conn.close()

    token = generate_token(user_id, company_id, 'admin')
    company = query_one("SELECT * FROM company WHERE id=%s", (company_id,))
    # Convert datetime fields to string
    for k in ('created_at', 'updated_at'):
        if company.get(k):
            company[k] = company[k].isoformat()

    return jsonify({'token': token, 'company': company, 'user_id': user_id}), 201


@auth_bp.route('/login', methods=['POST'])
def login():
    data = request.get_json()
    if not data.get('username') or not data.get('password'):
        return jsonify({'error': 'username and password are required'}), 400

    user = query_one(
        "SELECT * FROM users WHERE username=%s AND is_active=1",
        (data['username'],)
    )
    if not user or not bcrypt.checkpw(data['password'].encode(), user['password_hash'].encode()):
        return jsonify({'error': 'Invalid credentials'}), 401

    company = query_one("SELECT * FROM company WHERE id=%s", (user['company_id'],))
    for k in ('created_at', 'updated_at'):
        if company.get(k):
            company[k] = company[k].isoformat()

    token = generate_token(user['id'], user['company_id'], user['role'])
    return jsonify({
        'token': token,
        'company': company,
        'user_id': user['id'],
        'role': user['role'],
    })


@auth_bp.route('/me', methods=['GET'])
def me():
    """Return current user + company info from token."""
    from app import token_required
    # This is handled via the decorator in protected routes.
    # For /me, we manually decode.
    auth_header = request.headers.get('Authorization', '')
    if not auth_header.startswith('Bearer '):
        return jsonify({'error': 'Missing token'}), 401
    try:
        payload = jwt.decode(auth_header.split(' ')[1], Config.JWT_SECRET, algorithms=['HS256'])
    except jwt.ExpiredSignatureError:
        return jsonify({'error': 'Token expired'}), 401
    except jwt.InvalidTokenError:
        return jsonify({'error': 'Invalid token'}), 401

    company = query_one("SELECT * FROM company WHERE id=%s", (payload['company_id'],))
    for k in ('created_at', 'updated_at'):
        if company.get(k):
            company[k] = company[k].isoformat()
    return jsonify({'company': company, 'user_id': payload['user_id'], 'role': payload['role']})
