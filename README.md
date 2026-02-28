# GST Billing System

This is a comprehensive GST Billing System with a React frontend and a Flask backend.

## Prerequisites
- **Node.js**: v18 or higher (for the frontend)
- **Python**: v3.8 or higher (for the backend)
- **MySQL**: Server running locally or remotely

## Database Setup

1. Open your MySQL client (e.g., MySQL Workbench, phpMyAdmin, or command line).
2. Create a new database named `gst_billing5`.
   ```sql
   CREATE DATABASE gst_billing5;
   ```
3. Import the provided schema file `db.sql` into the newly created database.
   ```bash
   mysql -u root -p gst_billing5 < db.sql
   ```
4. The backend uses a `.env` file for credentials. See the **Backend Setup** instructions below for configuration.

## Backend Setup (Flask API)

1. Navigate to the `backend` directory from the root folder:
   ```bash
   cd backend
   ```
2. Create a virtual environment (recommended):
   ```bash
   python -m venv venv
   ```
3. Activate the virtual environment:
   - On **Windows**: `venv\Scripts\activate`
   - On **macOS/Linux**: `source venv/bin/activate`
4. Install the required Python packages (Flask, PyMySQL, PyJWT, bcrypt, flask-cors, python-dotenv):
   ```bash
   pip install -r requirements.txt
   ```
5. Create a `.env` file in the `backend` directory. 

6. Open the newly created `backend/.env` file and update the variables (especially the `DB_*` variables) to match your local database setup:
   ```env
   SECRET_KEY=your_secret_key_here
   JWT_SECRET=your_jwt_secret_here
   DB_HOST=localhost
   DB_PORT=3306
   DB_USER=root
   DB_PASSWORD=your_db_password
   DB_NAME=gst_billing5
   ```
7. Start the Flask development server:
   ```bash
   python app.py
   ```
   The API should now be accessible at `http://localhost:5000`.

## Frontend Setup (React / Vite)

1. Open a new terminal window and navigate to the `frontend` directory:
   ```bash
   cd frontend
   ```
2. Install the necessary Node.js dependencies via NPM:
   ```bash
   npm install
   ```
3. Start the Vite development server:
   ```bash
   npm run dev
   ```
4. Open the shown local URL (usually `http://localhost:5173`) in your web browser.

## Features Profile
- **Company Management**: Sign up as a new business, login, and robust JWT-based session security.
- **Masters**: Manage robust details for ledgers, products, and parties.
- **Transactions**: Streamlined accounting entry forms for Sales, Purchases, and specialized Vouchers.
- **Reporting**: Immediate and dynamic stock, ledger, and tax reporting based on transactional logic.
