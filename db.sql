-- ============================================================
-- GST BILLING SYSTEM — MySQL Database Schema
-- db.sql
-- ============================================================

-- Drop database if it exists and recreate
DROP DATABASE IF EXISTS gst_billing5;
CREATE DATABASE gst_billing5
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE gst_billing5;


-- ============================================================
-- 1. COMPANY (the business that owns this billing instance)
-- ============================================================
CREATE TABLE company (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    company_name    VARCHAR(200)    NOT NULL,
    gstin           VARCHAR(15)     NOT NULL UNIQUE,
    address         TEXT            NOT NULL,
    pincode         VARCHAR(6)      NOT NULL,
    pan_no          VARCHAR(10)     NOT NULL UNIQUE,
    mobile_no       VARCHAR(15)     NOT NULL,
    email           VARCHAR(100),
    state_code      VARCHAR(2)      NOT NULL,        -- e.g. '29' for Karnataka
    created_at      DATETIME        DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME        DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    CHECK (LENGTH(gstin) = 15),
    CHECK (LENGTH(pan_no) = 10),
    CHECK (LENGTH(pincode) = 6)
);


-- ============================================================
-- 2. USERS (admin / operator login)
-- ============================================================
CREATE TABLE users (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    company_id      INT             NOT NULL,
    username        VARCHAR(50)     NOT NULL,
    password_hash   VARCHAR(255)    NOT NULL,
    role            ENUM('admin','operator') DEFAULT 'operator',
    is_active       BOOLEAN         DEFAULT TRUE,
    created_at      DATETIME        DEFAULT CURRENT_TIMESTAMP,

    UNIQUE (company_id, username),
    FOREIGN KEY (company_id) REFERENCES company(id) ON DELETE CASCADE
);


-- ============================================================
-- 3. ACCOUNT GROUPS (fixed set of groups for ledgers)
-- ============================================================
CREATE TABLE account_group (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    group_name      VARCHAR(50)     NOT NULL UNIQUE
);

-- Seed the seven standard groups
INSERT INTO account_group (group_name) VALUES
    ('Sundry Creditors'),
    ('Sundry Debtors'),
    ('Expense'),
    ('Income'),
    ('Sales'),
    ('Purchase'),
    ('Bank Account');


-- ============================================================
-- 4. LEDGER (general-purpose ledger accounts)
-- ============================================================
CREATE TABLE ledger (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    company_id      INT             NOT NULL,
    name            VARCHAR(200)    NOT NULL,
    account_group_id INT            NOT NULL,
    opening_debit   DECIMAL(15,2)   DEFAULT 0.00,
    opening_credit  DECIMAL(15,2)   DEFAULT 0.00,
    created_at      DATETIME        DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME        DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    UNIQUE (company_id, name),
    FOREIGN KEY (company_id)      REFERENCES company(id) ON DELETE CASCADE,
    FOREIGN KEY (account_group_id) REFERENCES account_group(id)
);


-- ============================================================
-- 5. PARTY (like a ledger but with GST / address info)
--    A corresponding ledger row is auto-created via trigger.
-- ============================================================
CREATE TABLE party (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    company_id      INT             NOT NULL,
    name            VARCHAR(200)    NOT NULL,
    account_group_id INT            NOT NULL,
    opening_debit   DECIMAL(15,2)   DEFAULT 0.00,
    opening_credit  DECIMAL(15,2)   DEFAULT 0.00,
    gstin           VARCHAR(15),
    address         TEXT,
    pincode         VARCHAR(6),
    pan_no          VARCHAR(10),
    mobile_no       VARCHAR(15),
    email           VARCHAR(100),
    state_code      VARCHAR(2),
    ledger_id       INT             NULL,           -- FK to auto-created ledger
    created_at      DATETIME        DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME        DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    UNIQUE (company_id, name),
    FOREIGN KEY (company_id)       REFERENCES company(id) ON DELETE CASCADE,
    FOREIGN KEY (account_group_id) REFERENCES account_group(id),
    FOREIGN KEY (ledger_id)        REFERENCES ledger(id) ON DELETE SET NULL
);


-- ============================================================
-- 6. PRODUCT
-- ============================================================
CREATE TABLE product (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    company_id      INT             NOT NULL,
    name            VARCHAR(200)    NOT NULL,
    unit            ENUM('kgs','nos') NOT NULL DEFAULT 'nos',
    gst_rate        DECIMAL(5,2)    NOT NULL,        -- 5.00, 12.00, 18.00, 28.00
    hsn_code        VARCHAR(8)      NOT NULL,
    created_at      DATETIME        DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME        DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    UNIQUE (company_id, name),
    FOREIGN KEY (company_id) REFERENCES company(id) ON DELETE CASCADE,
    CHECK (gst_rate IN (0.00, 5.00, 12.00, 18.00, 28.00))
);


-- ============================================================
-- 7. FINANCIAL YEAR SEQUENCE TRACKER
--    Keeps the latest invoice counter per company per year.
-- ============================================================
CREATE TABLE invoice_sequence (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    company_id      INT             NOT NULL,
    financial_year  VARCHAR(5)      NOT NULL,        -- e.g. '25' for 2025-26
    prefix          VARCHAR(10)     DEFAULT 'A',
    last_number     INT             DEFAULT 0,

    UNIQUE (company_id, financial_year, prefix),
    FOREIGN KEY (company_id) REFERENCES company(id) ON DELETE CASCADE
);


-- ============================================================
-- 8. SALES (credit side — party ledger credited)
-- ============================================================
CREATE TABLE sales (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    company_id      INT             NOT NULL,
    invoice_no      VARCHAR(30)     NOT NULL,         -- e.g. 25-A001
    invoice_date    DATE            NOT NULL,
    party_id        INT             NOT NULL,
    sale_type       ENUM('b2b','b2c') NOT NULL DEFAULT 'b2b',
    is_interstate   BOOLEAN         NOT NULL DEFAULT FALSE,

    -- totals (sum of items)
    total_taxable   DECIMAL(15,2)   DEFAULT 0.00,
    total_cgst      DECIMAL(15,2)   DEFAULT 0.00,
    total_sgst      DECIMAL(15,2)   DEFAULT 0.00,
    total_igst      DECIMAL(15,2)   DEFAULT 0.00,
    invoice_total   DECIMAL(15,2)   DEFAULT 0.00,

    eway_bill_no    VARCHAR(30),
    vehicle_no      VARCHAR(20),
    notes           TEXT,
    created_at      DATETIME        DEFAULT CURRENT_TIMESTAMP,

    UNIQUE (company_id, invoice_no),
    FOREIGN KEY (company_id) REFERENCES company(id) ON DELETE CASCADE,
    FOREIGN KEY (party_id)   REFERENCES party(id)
);

CREATE TABLE sales_item (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    sales_id        INT             NOT NULL,
    product_id      INT             NOT NULL,
    quantity        DECIMAL(12,3)   NOT NULL,
    rate            DECIMAL(15,2)   NOT NULL,
    taxable_amount  DECIMAL(15,2)   NOT NULL,         -- qty × rate
    cgst_rate       DECIMAL(5,2)    DEFAULT 0.00,
    cgst_amount     DECIMAL(15,2)   DEFAULT 0.00,
    sgst_rate       DECIMAL(5,2)    DEFAULT 0.00,
    sgst_amount     DECIMAL(15,2)   DEFAULT 0.00,
    igst_rate       DECIMAL(5,2)    DEFAULT 0.00,
    igst_amount     DECIMAL(15,2)   DEFAULT 0.00,
    amount          DECIMAL(15,2)   NOT NULL,         -- taxable + tax

    FOREIGN KEY (sales_id)   REFERENCES sales(id)  ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES product(id)
);


-- ============================================================
-- 9. PURCHASE (debit side — party ledger credited)
-- ============================================================
CREATE TABLE purchase (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    company_id      INT             NOT NULL,
    bill_no         VARCHAR(50)     NOT NULL,         -- entered manually (party's invoice no)
    bill_date       DATE            NOT NULL,
    party_id        INT             NOT NULL,
    purchase_type   ENUM('reg','unreg') NOT NULL DEFAULT 'reg',
    is_interstate   BOOLEAN         NOT NULL DEFAULT FALSE,

    total_taxable   DECIMAL(15,2)   DEFAULT 0.00,
    total_cgst      DECIMAL(15,2)   DEFAULT 0.00,
    total_sgst      DECIMAL(15,2)   DEFAULT 0.00,
    total_igst      DECIMAL(15,2)   DEFAULT 0.00,
    invoice_total   DECIMAL(15,2)   DEFAULT 0.00,

    notes           TEXT,
    created_at      DATETIME        DEFAULT CURRENT_TIMESTAMP,

    UNIQUE (company_id, bill_no),
    FOREIGN KEY (company_id) REFERENCES company(id) ON DELETE CASCADE,
    FOREIGN KEY (party_id)   REFERENCES party(id)
);

CREATE TABLE purchase_item (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    purchase_id     INT             NOT NULL,
    product_id      INT             NOT NULL,
    quantity        DECIMAL(12,3)   NOT NULL,
    rate            DECIMAL(15,2)   NOT NULL,
    taxable_amount  DECIMAL(15,2)   NOT NULL,
    cgst_rate       DECIMAL(5,2)    DEFAULT 0.00,
    cgst_amount     DECIMAL(15,2)   DEFAULT 0.00,
    sgst_rate       DECIMAL(5,2)    DEFAULT 0.00,
    sgst_amount     DECIMAL(15,2)   DEFAULT 0.00,
    igst_rate       DECIMAL(5,2)    DEFAULT 0.00,
    igst_amount     DECIMAL(15,2)   DEFAULT 0.00,
    amount          DECIMAL(15,2)   NOT NULL,

    FOREIGN KEY (purchase_id) REFERENCES purchase(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id)  REFERENCES product(id)
);


-- ============================================================
-- 10. SALES RETURN (credit note)
-- ============================================================
CREATE TABLE sales_return (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    company_id      INT             NOT NULL,
    return_no       VARCHAR(30)     NOT NULL,         -- auto-generated
    return_date     DATE            NOT NULL,
    original_sales_id INT           NOT NULL,         -- FK to original sale
    party_id        INT             NOT NULL,
    is_interstate   BOOLEAN         NOT NULL DEFAULT FALSE,

    total_taxable   DECIMAL(15,2)   DEFAULT 0.00,
    total_cgst      DECIMAL(15,2)   DEFAULT 0.00,
    total_sgst      DECIMAL(15,2)   DEFAULT 0.00,
    total_igst      DECIMAL(15,2)   DEFAULT 0.00,
    invoice_total   DECIMAL(15,2)   DEFAULT 0.00,

    notes           TEXT,
    created_at      DATETIME        DEFAULT CURRENT_TIMESTAMP,

    UNIQUE (company_id, return_no),
    FOREIGN KEY (company_id)       REFERENCES company(id)  ON DELETE CASCADE,
    FOREIGN KEY (original_sales_id) REFERENCES sales(id),
    FOREIGN KEY (party_id)         REFERENCES party(id)
);

CREATE TABLE sales_return_item (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    sales_return_id INT             NOT NULL,
    product_id      INT             NOT NULL,
    quantity        DECIMAL(12,3)   NOT NULL,
    rate            DECIMAL(15,2)   NOT NULL,
    taxable_amount  DECIMAL(15,2)   NOT NULL,
    cgst_rate       DECIMAL(5,2)    DEFAULT 0.00,
    cgst_amount     DECIMAL(15,2)   DEFAULT 0.00,
    sgst_rate       DECIMAL(5,2)    DEFAULT 0.00,
    sgst_amount     DECIMAL(15,2)   DEFAULT 0.00,
    igst_rate       DECIMAL(5,2)    DEFAULT 0.00,
    igst_amount     DECIMAL(15,2)   DEFAULT 0.00,
    amount          DECIMAL(15,2)   NOT NULL,

    FOREIGN KEY (sales_return_id) REFERENCES sales_return(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id)      REFERENCES product(id)
);


-- ============================================================
-- 11. PURCHASE RETURN (debit note)
-- ============================================================
CREATE TABLE purchase_return (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    company_id      INT             NOT NULL,
    return_no       VARCHAR(30)     NOT NULL,
    return_date     DATE            NOT NULL,
    original_purchase_id INT        NOT NULL,
    party_id        INT             NOT NULL,
    is_interstate   BOOLEAN         NOT NULL DEFAULT FALSE,

    total_taxable   DECIMAL(15,2)   DEFAULT 0.00,
    total_cgst      DECIMAL(15,2)   DEFAULT 0.00,
    total_sgst      DECIMAL(15,2)   DEFAULT 0.00,
    total_igst      DECIMAL(15,2)   DEFAULT 0.00,
    invoice_total   DECIMAL(15,2)   DEFAULT 0.00,

    notes           TEXT,
    created_at      DATETIME        DEFAULT CURRENT_TIMESTAMP,

    UNIQUE (company_id, return_no),
    FOREIGN KEY (company_id)          REFERENCES company(id)   ON DELETE CASCADE,
    FOREIGN KEY (original_purchase_id) REFERENCES purchase(id),
    FOREIGN KEY (party_id)            REFERENCES party(id)
);

CREATE TABLE purchase_return_item (
    id                  INT AUTO_INCREMENT PRIMARY KEY,
    purchase_return_id  INT             NOT NULL,
    product_id          INT             NOT NULL,
    quantity            DECIMAL(12,3)   NOT NULL,
    rate                DECIMAL(15,2)   NOT NULL,
    taxable_amount      DECIMAL(15,2)   NOT NULL,
    cgst_rate           DECIMAL(5,2)    DEFAULT 0.00,
    cgst_amount         DECIMAL(15,2)   DEFAULT 0.00,
    sgst_rate           DECIMAL(5,2)    DEFAULT 0.00,
    sgst_amount         DECIMAL(15,2)   DEFAULT 0.00,
    igst_rate           DECIMAL(5,2)    DEFAULT 0.00,
    igst_amount         DECIMAL(15,2)   DEFAULT 0.00,
    amount              DECIMAL(15,2)   NOT NULL,

    FOREIGN KEY (purchase_return_id) REFERENCES purchase_return(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id)         REFERENCES product(id)
);


-- ============================================================
-- 12. VOUCHER ENTRY
-- ============================================================
CREATE TABLE voucher (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    company_id      INT             NOT NULL,
    voucher_no      VARCHAR(30)     NOT NULL,
    voucher_date    DATE            NOT NULL,
    voucher_type    ENUM('receipt','payment') NOT NULL,       -- receipt = credit, payment = debit
    transaction_type ENUM('cash_in_hand','cash_in_bank') NOT NULL,
    ledger_id       INT             NOT NULL,                  -- party / ledger involved
    amount          DECIMAL(15,2)   NOT NULL,
    narration       TEXT,
    created_at      DATETIME        DEFAULT CURRENT_TIMESTAMP,

    UNIQUE (company_id, voucher_no),
    FOREIGN KEY (company_id) REFERENCES company(id) ON DELETE CASCADE,
    FOREIGN KEY (ledger_id)  REFERENCES ledger(id)
);


-- ============================================================
-- 13. STOCK ADJUSTMENT
-- ============================================================
CREATE TABLE stock_adjustment (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    company_id      INT             NOT NULL,
    product_id      INT             NOT NULL,
    adjustment_type ENUM('addition','deduction') NOT NULL,
    quantity        DECIMAL(12,3)   NOT NULL,
    reason          TEXT,
    adjustment_date DATE            NOT NULL,
    created_at      DATETIME        DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (company_id) REFERENCES company(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES product(id)
);


-- ============================================================
-- 14. LEDGER TRANSACTIONS (central ledger-posting table)
--     Every sale, purchase, return, voucher posts debit/credit
--     rows here for accurate ledger & day-book reports.
-- ============================================================
CREATE TABLE ledger_transaction (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    company_id      INT             NOT NULL,
    ledger_id       INT             NOT NULL,
    transaction_date DATE           NOT NULL,
    
    -- what generated this posting
    reference_type  ENUM('sales','purchase','sales_return','purchase_return','voucher') NOT NULL,
    reference_id    INT             NOT NULL,         -- PK of the source table

    debit           DECIMAL(15,2)   DEFAULT 0.00,
    credit          DECIMAL(15,2)   DEFAULT 0.00,
    narration       VARCHAR(255),
    created_at      DATETIME        DEFAULT CURRENT_TIMESTAMP,

    INDEX idx_lt_company_date (company_id, transaction_date),
    INDEX idx_lt_ledger       (ledger_id),
    FOREIGN KEY (company_id) REFERENCES company(id) ON DELETE CASCADE,
    FOREIGN KEY (ledger_id)  REFERENCES ledger(id)
);


-- ============================================================
-- 15. TRIGGERS
-- ============================================================

-- 15a. Auto-create a ledger when a party is inserted
DELIMITER $$
CREATE TRIGGER trg_party_after_insert
AFTER INSERT ON party
FOR EACH ROW
BEGIN
    INSERT INTO ledger (company_id, name, account_group_id, opening_debit, opening_credit)
    VALUES (NEW.company_id, NEW.name, NEW.account_group_id, NEW.opening_debit, NEW.opening_credit);

    UPDATE party SET ledger_id = LAST_INSERT_ID() WHERE id = NEW.id;
END$$
DELIMITER ;


-- ============================================================
-- 16. VIEWS FOR REPORTS
-- ============================================================

-- 16a. STOCK REPORT  (current qty = purchased − sold ± adjustments ± returns)
CREATE VIEW vw_stock_report AS
SELECT
    p.id            AS product_id,
    p.company_id,
    p.name          AS product_name,
    p.unit,
    p.gst_rate,
    p.hsn_code,
    COALESCE(purch.qty, 0)
      - COALESCE(sold.qty, 0)
      + COALESCE(adj_add.qty, 0)
      - COALESCE(adj_ded.qty, 0)
      + COALESCE(pret.qty, 0)      -- purchase returns reduce stock that was purchased
      - COALESCE(sret.qty, 0)       -- actually: sales returns ADD stock back
                                     -- correction below
      AS current_qty
FROM product p
LEFT JOIN (
    SELECT pi2.product_id, SUM(pi2.quantity) AS qty
    FROM purchase_item pi2
    JOIN purchase pu ON pu.id = pi2.purchase_id
    GROUP BY pi2.product_id
) purch ON purch.product_id = p.id
LEFT JOIN (
    SELECT si.product_id, SUM(si.quantity) AS qty
    FROM sales_item si
    JOIN sales s ON s.id = si.sales_id
    GROUP BY si.product_id
) sold ON sold.product_id = p.id
LEFT JOIN (
    SELECT sa.product_id, SUM(sa.quantity) AS qty
    FROM stock_adjustment sa WHERE sa.adjustment_type = 'addition'
    GROUP BY sa.product_id
) adj_add ON adj_add.product_id = p.id
LEFT JOIN (
    SELECT sa.product_id, SUM(sa.quantity) AS qty
    FROM stock_adjustment sa WHERE sa.adjustment_type = 'deduction'
    GROUP BY sa.product_id
) adj_ded ON adj_ded.product_id = p.id
LEFT JOIN (
    SELECT sri.product_id, SUM(sri.quantity) AS qty
    FROM sales_return_item sri
    GROUP BY sri.product_id
) sret ON sret.product_id = p.id
LEFT JOIN (
    SELECT pri.product_id, SUM(pri.quantity) AS qty
    FROM purchase_return_item pri
    GROUP BY pri.product_id
) pret ON pret.product_id = p.id;

-- NOTE on stock formula:
-- current_qty = purchased - sold + additions - deductions + sales_returns - purchase_returns
-- (sales returns bring stock back in; purchase returns send stock back out)
-- The view above has a sign issue; here is the corrected alias-based version:

DROP VIEW IF EXISTS vw_stock_report;
CREATE VIEW vw_stock_report AS
SELECT
    p.id            AS product_id,
    p.company_id,
    p.name          AS product_name,
    p.unit,
    p.gst_rate,
    p.hsn_code,
    (
        COALESCE(purch.qty, 0)
      - COALESCE(sold.qty, 0)
      + COALESCE(adj_add.qty, 0)
      - COALESCE(adj_ded.qty, 0)
      + COALESCE(sret.qty, 0)       -- sales returns ADD stock back
      - COALESCE(pret.qty, 0)       -- purchase returns REMOVE stock
    ) AS current_qty
FROM product p
LEFT JOIN (
    SELECT pi2.product_id, SUM(pi2.quantity) AS qty
    FROM purchase_item pi2 GROUP BY pi2.product_id
) purch ON purch.product_id = p.id
LEFT JOIN (
    SELECT si.product_id, SUM(si.quantity) AS qty
    FROM sales_item si GROUP BY si.product_id
) sold ON sold.product_id = p.id
LEFT JOIN (
    SELECT sa.product_id, SUM(sa.quantity) AS qty
    FROM stock_adjustment sa WHERE sa.adjustment_type = 'addition'
    GROUP BY sa.product_id
) adj_add ON adj_add.product_id = p.id
LEFT JOIN (
    SELECT sa.product_id, SUM(sa.quantity) AS qty
    FROM stock_adjustment sa WHERE sa.adjustment_type = 'deduction'
    GROUP BY sa.product_id
) adj_ded ON adj_ded.product_id = p.id
LEFT JOIN (
    SELECT sri.product_id, SUM(sri.quantity) AS qty
    FROM sales_return_item sri GROUP BY sri.product_id
) sret ON sret.product_id = p.id
LEFT JOIN (
    SELECT pri.product_id, SUM(pri.quantity) AS qty
    FROM purchase_return_item pri GROUP BY pri.product_id
) pret ON pret.product_id = p.id;


-- 16b. SALES REPORT (credit)
CREATE VIEW vw_sales_report AS
SELECT
    s.id,
    s.company_id,
    s.invoice_no,
    s.invoice_date,
    p.name          AS party_name,
    p.gstin         AS party_gstin,
    s.sale_type,
    s.total_taxable,
    s.total_cgst,
    s.total_sgst,
    s.total_igst,
    s.invoice_total,
    s.eway_bill_no,
    s.vehicle_no
FROM sales s
JOIN party p ON p.id = s.party_id;


-- 16c. PURCHASE REPORT (debit)
CREATE VIEW vw_purchase_report AS
SELECT
    pu.id,
    pu.company_id,
    pu.bill_no,
    pu.bill_date,
    p.name          AS party_name,
    p.gstin         AS party_gstin,
    pu.purchase_type,
    pu.total_taxable,
    pu.total_cgst,
    pu.total_sgst,
    pu.total_igst,
    pu.invoice_total
FROM purchase pu
JOIN party p ON p.id = pu.party_id;


-- 16d. DAY BOOK (all transactions in chronological order)
CREATE VIEW vw_day_book AS
SELECT
    lt.transaction_date,
    lt.reference_type,
    lt.reference_id,
    l.name          AS ledger_name,
    lt.debit,
    lt.credit,
    lt.narration,
    lt.company_id
FROM ledger_transaction lt
JOIN ledger l ON l.id = lt.ledger_id
ORDER BY lt.transaction_date, lt.id;


-- 16e. LEDGER REPORT (per-party / per-ledger debits & credits)
CREATE VIEW vw_ledger_report AS
SELECT
    l.id            AS ledger_id,
    l.company_id,
    l.name          AS ledger_name,
    ag.group_name   AS account_group,
    l.opening_debit,
    l.opening_credit,
    COALESCE(SUM(lt.debit), 0)  AS total_debit,
    COALESCE(SUM(lt.credit), 0) AS total_credit,
    (l.opening_debit  + COALESCE(SUM(lt.debit), 0))
  - (l.opening_credit + COALESCE(SUM(lt.credit), 0)) AS closing_balance
FROM ledger l
JOIN account_group ag ON ag.id = l.account_group_id
LEFT JOIN ledger_transaction lt ON lt.ledger_id = l.id
GROUP BY l.id, l.company_id, l.name, ag.group_name, l.opening_debit, l.opening_credit;


-- 16f. GST REPORT (tax summary grouped by HSN and rate)
CREATE VIEW vw_gst_report AS
-- Sales GST
SELECT
    s.company_id,
    'SALES'         AS transaction_type,
    s.invoice_date  AS doc_date,
    s.invoice_no    AS doc_no,
    p.name          AS party_name,
    p.gstin         AS party_gstin,
    pr.hsn_code,
    si.cgst_rate,
    si.sgst_rate,
    si.igst_rate,
    SUM(si.taxable_amount) AS taxable_value,
    SUM(si.cgst_amount)    AS cgst,
    SUM(si.sgst_amount)    AS sgst,
    SUM(si.igst_amount)    AS igst,
    SUM(si.amount)         AS total
FROM sales s
JOIN party p        ON p.id  = s.party_id
JOIN sales_item si  ON si.sales_id = s.id
JOIN product pr     ON pr.id = si.product_id
GROUP BY s.company_id, s.invoice_date, s.invoice_no,
         p.name, p.gstin, pr.hsn_code,
         si.cgst_rate, si.sgst_rate, si.igst_rate

UNION ALL

-- Purchase GST
SELECT
    pu.company_id,
    'PURCHASE'      AS transaction_type,
    pu.bill_date    AS doc_date,
    pu.bill_no      AS doc_no,
    p.name          AS party_name,
    p.gstin         AS party_gstin,
    pr.hsn_code,
    pi2.cgst_rate,
    pi2.sgst_rate,
    pi2.igst_rate,
    SUM(pi2.taxable_amount) AS taxable_value,
    SUM(pi2.cgst_amount)    AS cgst,
    SUM(pi2.sgst_amount)    AS sgst,
    SUM(pi2.igst_amount)    AS igst,
    SUM(pi2.amount)         AS total
FROM purchase pu
JOIN party p           ON p.id  = pu.party_id
JOIN purchase_item pi2 ON pi2.purchase_id = pu.id
JOIN product pr        ON pr.id = pi2.product_id
GROUP BY pu.company_id, pu.bill_date, pu.bill_no,
         p.name, p.gstin, pr.hsn_code,
         pi2.cgst_rate, pi2.sgst_rate, pi2.igst_rate;


-- ============================================================
-- 17. USEFUL INDEXES
-- ============================================================
CREATE INDEX idx_sales_date       ON sales(invoice_date);
CREATE INDEX idx_purchase_date    ON purchase(bill_date);
CREATE INDEX idx_voucher_date     ON voucher(voucher_date);
CREATE INDEX idx_sales_party      ON sales(party_id);
CREATE INDEX idx_purchase_party   ON purchase(party_id);
CREATE INDEX idx_product_company  ON product(company_id);
CREATE INDEX idx_ledger_company   ON ledger(company_id);
CREATE INDEX idx_party_company    ON party(company_id);


-- ============================================================
-- END OF SCHEMA
-- ============================================================
