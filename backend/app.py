import sys, os
# Ensure the backend dir is on sys.path for imports
sys.path.insert(0, os.path.dirname(__file__))

from flask import Flask, g, request, jsonify
from flask_cors import CORS
import jwt as pyjwt
from config import Config

# ---------- Create app ----------
app = Flask(__name__)
app.config.from_object(Config)
CORS(app, resources={r"/api/*": {"origins": "*"}})

# ---------- Register blueprints ----------
from routes.auth import auth_bp
from routes.masters import masters_bp
from routes.sales import sales_bp
from routes.purchase import purchase_bp
from routes.returns import returns_bp
from routes.voucher import voucher_bp
from routes.inventory import inventory_bp
from routes.reports import reports_bp

app.register_blueprint(auth_bp)
app.register_blueprint(masters_bp)
app.register_blueprint(sales_bp)
app.register_blueprint(purchase_bp)
app.register_blueprint(returns_bp)
app.register_blueprint(voucher_bp)
app.register_blueprint(inventory_bp)
app.register_blueprint(reports_bp)

# ---------- JWT middleware ----------
OPEN_ENDPOINTS = {'/api/auth/register', '/api/auth/login'}

@app.before_request
def authenticate():
    if request.method == 'OPTIONS':
        return
    if request.path in OPEN_ENDPOINTS:
        return
    if not request.path.startswith('/api'):
        return

    auth_header = request.headers.get('Authorization', '')
    if not auth_header.startswith('Bearer '):
        return jsonify({'error': 'Missing or invalid token'}), 401
    token = auth_header.split(' ')[1]
    try:
        payload = pyjwt.decode(token, Config.JWT_SECRET, algorithms=['HS256'])
        g.user_id = payload['user_id']
        g.company_id = payload['company_id']
        g.role = payload['role']
    except pyjwt.ExpiredSignatureError:
        return jsonify({'error': 'Token expired'}), 401
    except pyjwt.InvalidTokenError:
        return jsonify({'error': 'Invalid token'}), 401


# ---------- Health check ----------
@app.route('/api/health')
def health():
    return jsonify({'status': 'ok'})


# ---------- Init routes file for routes package ----------
routes_init = os.path.join(os.path.dirname(__file__), 'routes', '__init__.py')
if not os.path.exists(routes_init):
    with open(routes_init, 'w') as f:
        f.write('')


if __name__ == '__main__':
    app.run(debug=True, port=5000)
