-- Add position column to issues for within-column kanban ordering.
-- Default 0 so all existing issues get a valid position.

ALTER TABLE "issues" ADD COLUMN IF NOT EXISTS "position" integer NOT NULL DEFAULT 0;
