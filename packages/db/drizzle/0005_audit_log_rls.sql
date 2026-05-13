-- Prevent UPDATE and DELETE on audit_logs to enforce immutability.
-- Rows can only be INSERTed, never modified or removed.

ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Allow any authenticated role to insert new rows.
CREATE POLICY audit_logs_insert ON audit_logs
  FOR INSERT
  WITH CHECK (true);

-- Allow any authenticated role to select rows.
CREATE POLICY audit_logs_select ON audit_logs
  FOR SELECT
  USING (true);

-- No UPDATE or DELETE policies are created, so those operations are denied by default.
