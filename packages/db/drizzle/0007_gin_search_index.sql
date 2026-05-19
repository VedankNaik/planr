-- GIN index on issues.search_vector for full-text search performance.
-- Drizzle 0.45.x does not support custom index methods on custom types,
-- so this index is created via manual migration instead of the schema file.

CREATE INDEX IF NOT EXISTS "issues_search_vector_idx"
  ON "issues" USING gin ("search_vector");
