-- Account identity is stable once created; lifecycle changes use is_active only.
CREATE TRIGGER account_identity_no_update
BEFORE UPDATE OF entity_id, code, name, account_type, currency, created_at ON accounts
BEGIN
  SELECT RAISE(ABORT, 'account identity fields are immutable');
END;

CREATE TRIGGER account_no_delete
BEFORE DELETE ON accounts
BEGIN
  SELECT RAISE(ABORT, 'accounts cannot be deleted; deactivate instead');
END;
