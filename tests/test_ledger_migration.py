#!/usr/bin/env python3
"""SQLite-only tests for the additive Stream Wallet ledger migration."""
import sqlite3
import unittest
from pathlib import Path

SQL = (Path(__file__).resolve().parents[1] / "migrations" / "0001_ledger_foundation.sql").read_text(encoding="utf-8")

class LedgerMigrationTests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.db.execute("PRAGMA foreign_keys = ON")
        self.db.executescript(SQL)
        self.db.execute("INSERT INTO ledger_accounts(account_id,account_code,account_type,currency) VALUES ('a1','WALLET-001','customer_wallet','EGP')")
        self.db.execute("INSERT INTO ledger_accounts(account_id,account_code,account_type,currency) VALUES ('a2','CLEAR-001','provider_clearing','EGP')")

    def tearDown(self):
        self.db.close()

    def txn(self, txid="t1"):
        self.db.execute("INSERT INTO ledger_transactions(transaction_id,transaction_type,currency,description_code) VALUES (?, 'deposit','EGP','test.deposit')", (txid,))

    def entry(self, eid, txid, account, direction, amount):
        self.db.execute("INSERT INTO ledger_entries(entry_id,transaction_id,account_id,currency,direction,amount_minor) VALUES (?,?,?,'EGP',?,?)", (eid,txid,account,direction,amount))

    def test_balanced_transaction_can_post(self):
        self.txn()
        self.entry("e1","t1","a1","debit",1000)
        self.entry("e2","t1","a2","credit",1000)
        self.db.execute("UPDATE ledger_transactions SET status='posted', posted_at='2026-01-01T00:00:00Z' WHERE transaction_id='t1'")
        self.assertEqual(self.db.execute("SELECT status FROM ledger_transactions WHERE transaction_id='t1'").fetchone()[0], "posted")

    def test_unbalanced_transaction_cannot_post(self):
        self.txn()
        self.entry("e1","t1","a1","debit",1000)
        self.entry("e2","t1","a2","credit",900)
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("UPDATE ledger_transactions SET status='posted' WHERE transaction_id='t1'")

    def test_single_entry_cannot_post(self):
        self.txn()
        self.entry("e1","t1","a1","debit",1000)
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("UPDATE ledger_transactions SET status='posted' WHERE transaction_id='t1'")

    def test_posted_entry_is_immutable(self):
        self.txn()
        self.entry("e1","t1","a1","debit",1000)
        self.entry("e2","t1","a2","credit",1000)
        self.db.execute("UPDATE ledger_transactions SET status='posted' WHERE transaction_id='t1'")
        with self.assertRaises(sqlite3.IntegrityError):
            self.entry("e3","t1","a1","debit",1000)
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("DELETE FROM ledger_entries WHERE entry_id='e1'")

    def test_duplicate_webhook_is_rejected(self):
        row=("wh1","paymob","provider-event-1","hash",1,"verified")
        self.db.execute("INSERT INTO webhook_events(webhook_event_id,provider_id,provider_event_id,payload_hash,signature_verified,processing_status) VALUES (?,?,?,?,?,?)", row)
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("INSERT INTO webhook_events(webhook_event_id,provider_id,provider_event_id,payload_hash,signature_verified,processing_status) VALUES ('wh2','paymob','provider-event-1','hash2',1,'verified')")

    def test_idempotency_key_is_unique_per_actor(self):
        self.db.execute("INSERT INTO idempotency_keys(idempotency_id,actor_id,idempotency_key,request_hash) VALUES ('i1','actor1','key1','hash1')")
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("INSERT INTO idempotency_keys(idempotency_id,actor_id,idempotency_key,request_hash) VALUES ('i2','actor1','key1','hash2')")

if __name__ == "__main__":
    unittest.main(verbosity=2)
