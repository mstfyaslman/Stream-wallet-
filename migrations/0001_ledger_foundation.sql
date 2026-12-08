-- Stream Wallet ledger foundation (D1/SQLite compatible)
-- Additive migration only. Not connected to a live database by this file.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS ledger_accounts (
  account_id TEXT PRIMARY KEY,
  account_code TEXT NOT NULL UNIQUE,
  account_type TEXT NOT NULL CHECK (account_type IN ('customer_wallet','provider_clearing','bank_settlement','fee_revenue','suspense','refunds')),
  currency TEXT NOT NULL CHECK (length(currency) = 3),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','frozen','closed')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE (account_id, currency)
);

CREATE TABLE IF NOT EXISTS ledger_transactions (
  transaction_id TEXT PRIMARY KEY,
  external_reference TEXT,
  transaction_type TEXT NOT NULL CHECK (transaction_type IN ('deposit','withdrawal','transfer','fee','refund','reversal','settlement','adjustment')),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','posted','void')),
  currency TEXT NOT NULL CHECK (length(currency) = 3),
  description_code TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  posted_at TEXT,
  UNIQUE (transaction_id, currency)
);

CREATE TABLE IF NOT EXISTS ledger_entries (
  entry_id TEXT PRIMARY KEY,
  transaction_id TEXT NOT NULL,
  account_id TEXT NOT NULL,
  currency TEXT NOT NULL CHECK (length(currency) = 3),
  direction TEXT NOT NULL CHECK (direction IN ('debit','credit')),
  amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  FOREIGN KEY (transaction_id, currency) REFERENCES ledger_transactions(transaction_id, currency),
  FOREIGN KEY (account_id, currency) REFERENCES ledger_accounts(account_id, currency)
);

CREATE TABLE IF NOT EXISTS idempotency_keys (
  idempotency_id TEXT PRIMARY KEY,
  actor_id TEXT NOT NULL,
  idempotency_key TEXT NOT NULL,
  request_hash TEXT NOT NULL,
  response_code INTEGER,
  response_body TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  expires_at TEXT,
  UNIQUE (actor_id, idempotency_key)
);

CREATE TABLE IF NOT EXISTS webhook_events (
  webhook_event_id TEXT PRIMARY KEY,
  provider_id TEXT NOT NULL,
  provider_event_id TEXT NOT NULL,
  payload_hash TEXT NOT NULL,
  signature_verified INTEGER NOT NULL DEFAULT 0 CHECK (signature_verified IN (0,1)),
  processing_status TEXT NOT NULL DEFAULT 'received' CHECK (processing_status IN ('received','verified','processed','rejected','quarantined')),
  received_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  processed_at TEXT,
  UNIQUE (provider_id, provider_event_id)
);

CREATE TABLE IF NOT EXISTS audit_log (
  audit_id TEXT PRIMARY KEY,
  actor_type TEXT NOT NULL CHECK (actor_type IN ('customer','staff','system','provider')),
  actor_reference TEXT,
  action_code TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_reference TEXT,
  outcome TEXT NOT NULL CHECK (outcome IN ('success','denied','failure')),
  correlation_id TEXT,
  details_json TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS reconciliation_batches (
  batch_id TEXT PRIMARY KEY,
  provider_id TEXT NOT NULL,
  currency TEXT NOT NULL CHECK (length(currency) = 3),
  period_start TEXT NOT NULL,
  period_end TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','matched','mismatch','reviewed','closed')),
  source_reference TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CHECK (period_end >= period_start)
);

CREATE INDEX IF NOT EXISTS idx_ledger_entries_transaction ON ledger_entries(transaction_id);
CREATE INDEX IF NOT EXISTS idx_ledger_entries_account_created ON ledger_entries(account_id, created_at);
CREATE INDEX IF NOT EXISTS idx_ledger_transactions_status_created ON ledger_transactions(status, created_at);
CREATE INDEX IF NOT EXISTS idx_webhook_events_status_received ON webhook_events(processing_status, received_at);
CREATE INDEX IF NOT EXISTS idx_audit_log_target_created ON audit_log(target_type, target_reference, created_at);
CREATE INDEX IF NOT EXISTS idx_reconciliation_status ON reconciliation_batches(status, created_at);

-- A transaction can be posted only when it has at least two entries and balances.
CREATE TRIGGER IF NOT EXISTS trg_ledger_post_requires_balance
BEFORE UPDATE OF status ON ledger_transactions
WHEN NEW.status = 'posted' AND OLD.status <> 'posted'
BEGIN
  SELECT CASE
    WHEN (SELECT COUNT(*) FROM ledger_entries WHERE transaction_id = NEW.transaction_id) < 2
    THEN RAISE(ABORT, 'ledger_transaction_requires_two_entries')
  END;
  SELECT CASE
    WHEN (SELECT COALESCE(SUM(CASE WHEN direction='debit' THEN amount_minor ELSE 0 END),0)
          FROM ledger_entries WHERE transaction_id = NEW.transaction_id)
       <> (SELECT COALESCE(SUM(CASE WHEN direction='credit' THEN amount_minor ELSE 0 END),0)
          FROM ledger_entries WHERE transaction_id = NEW.transaction_id)
    THEN RAISE(ABORT, 'ledger_transaction_not_balanced')
  END;
  SELECT CASE
    WHEN (SELECT COALESCE(SUM(amount_minor),0) FROM ledger_entries WHERE transaction_id = NEW.transaction_id) = 0
    THEN RAISE(ABORT, 'ledger_transaction_amount_zero')
  END;
END;

-- Posted ledger entries are immutable; corrections must use a new reversal transaction.
CREATE TRIGGER IF NOT EXISTS trg_no_insert_into_posted_transaction
BEFORE INSERT ON ledger_entries
WHEN (SELECT status FROM ledger_transactions WHERE transaction_id = NEW.transaction_id) = 'posted'
BEGIN
  SELECT RAISE(ABORT, 'posted_ledger_transaction_is_immutable');
END;

CREATE TRIGGER IF NOT EXISTS trg_no_update_posted_entry
BEFORE UPDATE ON ledger_entries
WHEN (SELECT status FROM ledger_transactions WHERE transaction_id = OLD.transaction_id) = 'posted'
BEGIN
  SELECT RAISE(ABORT, 'posted_ledger_entry_is_immutable');
END;

CREATE TRIGGER IF NOT EXISTS trg_no_delete_posted_entry
BEFORE DELETE ON ledger_entries
WHEN (SELECT status FROM ledger_transactions WHERE transaction_id = OLD.transaction_id) = 'posted'
BEGIN
  SELECT RAISE(ABORT, 'posted_ledger_entry_is_immutable');
END;

CREATE TRIGGER IF NOT EXISTS trg_no_reopen_posted_transaction
BEFORE UPDATE OF status ON ledger_transactions
WHEN OLD.status = 'posted' AND NEW.status <> 'posted'
BEGIN
  SELECT RAISE(ABORT, 'posted_ledger_transaction_cannot_be_reopened');
END;
