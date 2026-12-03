ALTER TABLE `day_plans` ADD `revision` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
-- A write may only move the revision forward by one: a write based on an older revision aborts the whole batch
CREATE TRIGGER `day_plans_revision_guard` BEFORE UPDATE OF `revision` ON `day_plans` WHEN NEW.`revision` <> OLD.`revision` + 1 BEGIN SELECT RAISE(ABORT, 'day_revision_conflict'); END;
