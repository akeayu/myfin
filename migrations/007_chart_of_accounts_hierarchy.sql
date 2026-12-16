-- Additive chart-of-accounts hierarchy. Existing IDs and journal references remain stable.
ALTER TABLE accounts ADD COLUMN parent_account_id TEXT REFERENCES accounts(id);
ALTER TABLE accounts ADD COLUMN description TEXT NOT NULL DEFAULT '';
ALTER TABLE accounts ADD COLUMN normal_balance TEXT NOT NULL DEFAULT 'debit' CHECK(normal_balance IN ('debit','credit'));
ALTER TABLE accounts ADD COLUMN is_posting INTEGER NOT NULL DEFAULT 1 CHECK(is_posting IN (0,1));
CREATE INDEX accounts_parent_lookup ON accounts(entity_id,parent_account_id,code);
-- Give each existing workspace a non-posting root for each accounting class.
INSERT INTO accounts(id,entity_id,code,name,account_type,currency,is_active,created_at,parent_account_id,description,normal_balance,is_posting)
SELECT lower(hex(randomblob(16))),e.id,'ASSET-GROUP','Assets · ንብረቶች','asset',e.base_currency,1,CURRENT_TIMESTAMP,NULL,'Top-level grouping account','debit',0 FROM entities e
WHERE NOT EXISTS(SELECT 1 FROM accounts a WHERE a.entity_id=e.id AND a.code='ASSET-GROUP');
INSERT INTO accounts(id,entity_id,code,name,account_type,currency,is_active,created_at,parent_account_id,description,normal_balance,is_posting)
SELECT lower(hex(randomblob(16))),e.id,'LIABILITY-GROUP','Liabilities · ዕዳዎች','liability',e.base_currency,1,CURRENT_TIMESTAMP,NULL,'Top-level grouping account','credit',0 FROM entities e
WHERE NOT EXISTS(SELECT 1 FROM accounts a WHERE a.entity_id=e.id AND a.code='LIABILITY-GROUP');
INSERT INTO accounts(id,entity_id,code,name,account_type,currency,is_active,created_at,parent_account_id,description,normal_balance,is_posting)
SELECT lower(hex(randomblob(16))),e.id,'EQUITY-GROUP','Equity · ካፒታል','equity',e.base_currency,1,CURRENT_TIMESTAMP,NULL,'Top-level grouping account','credit',0 FROM entities e
WHERE NOT EXISTS(SELECT 1 FROM accounts a WHERE a.entity_id=e.id AND a.code='EQUITY-GROUP');
INSERT INTO accounts(id,entity_id,code,name,account_type,currency,is_active,created_at,parent_account_id,description,normal_balance,is_posting)
SELECT lower(hex(randomblob(16))),e.id,'INCOME-GROUP','Income · ገቢ','income',e.base_currency,1,CURRENT_TIMESTAMP,NULL,'Top-level grouping account','credit',0 FROM entities e
WHERE NOT EXISTS(SELECT 1 FROM accounts a WHERE a.entity_id=e.id AND a.code='INCOME-GROUP');
INSERT INTO accounts(id,entity_id,code,name,account_type,currency,is_active,created_at,parent_account_id,description,normal_balance,is_posting)
SELECT lower(hex(randomblob(16))),e.id,'EXPENSE-GROUP','Expenses · ወጪ','expense',e.base_currency,1,CURRENT_TIMESTAMP,NULL,'Top-level grouping account','debit',0 FROM entities e
WHERE NOT EXISTS(SELECT 1 FROM accounts a WHERE a.entity_id=e.id AND a.code='EXPENSE-GROUP');
UPDATE accounts SET normal_balance=CASE WHEN account_type IN ('liability','equity','income') THEN 'credit' ELSE 'debit' END;
UPDATE accounts SET parent_account_id=(SELECT p.id FROM accounts p WHERE p.entity_id=accounts.entity_id AND p.code=CASE accounts.account_type WHEN 'asset' THEN 'ASSET-GROUP' WHEN 'liability' THEN 'LIABILITY-GROUP' WHEN 'equity' THEN 'EQUITY-GROUP' WHEN 'income' THEN 'INCOME-GROUP' ELSE 'EXPENSE-GROUP' END)
WHERE code NOT IN ('ASSET-GROUP','LIABILITY-GROUP','EQUITY-GROUP','INCOME-GROUP','EXPENSE-GROUP') AND parent_account_id IS NULL;

DROP TRIGGER IF EXISTS account_identity_no_update;
CREATE TRIGGER account_core_identity_no_update BEFORE UPDATE OF entity_id,account_type,currency,created_at ON accounts BEGIN SELECT RAISE(ABORT,'account core identity fields are immutable'); END;
CREATE TRIGGER account_type_currency_locked_after_posting BEFORE UPDATE OF account_type,currency ON accounts WHEN EXISTS(SELECT 1 FROM journal_lines WHERE account_id=OLD.id AND entity_id=OLD.entity_id) BEGIN SELECT RAISE(ABORT,'account type and currency cannot change after posted ledger activity'); END;
CREATE TRIGGER account_parent_must_be_valid BEFORE UPDATE OF parent_account_id ON accounts WHEN NEW.parent_account_id IS NOT NULL BEGIN
 SELECT CASE WHEN NEW.parent_account_id=NEW.id THEN RAISE(ABORT,'account cannot parent itself') END;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM accounts p WHERE p.id=NEW.parent_account_id AND p.entity_id=NEW.entity_id AND p.is_active=1 AND p.is_posting=0 AND p.account_type=NEW.account_type) THEN RAISE(ABORT,'invalid parent account') END;
END;
CREATE TRIGGER account_parent_cycle_guard BEFORE UPDATE OF parent_account_id ON accounts WHEN NEW.parent_account_id IS NOT NULL BEGIN
 SELECT CASE WHEN EXISTS(WITH RECURSIVE ancestors(id,parent_account_id) AS (SELECT id,parent_account_id FROM accounts WHERE id=NEW.parent_account_id UNION ALL SELECT a.id,a.parent_account_id FROM accounts a JOIN ancestors x ON a.id=x.parent_account_id WHERE a.parent_account_id IS NOT NULL) SELECT 1 FROM ancestors WHERE id=NEW.id) THEN RAISE(ABORT,'circular account hierarchy is not allowed') END;
END;
CREATE TRIGGER account_grouping_has_no_postings BEFORE UPDATE OF is_posting ON accounts WHEN NEW.is_posting=0 AND EXISTS(SELECT 1 FROM journal_lines WHERE account_id=OLD.id AND entity_id=OLD.entity_id) BEGIN SELECT RAISE(ABORT,'account with posted ledger activity cannot become a grouping account'); END;
CREATE TRIGGER account_parent_cannot_be_posting BEFORE UPDATE OF is_posting ON accounts WHEN NEW.is_posting=1 AND EXISTS(SELECT 1 FROM accounts WHERE parent_account_id=OLD.id AND entity_id=OLD.entity_id) BEGIN SELECT RAISE(ABORT,'account with children cannot become a posting account'); END;
