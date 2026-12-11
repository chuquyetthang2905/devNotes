-- Multi-user isolation: add user_id to folders, notes, tags and update FTS5 index + triggers
ALTER TABLE `folders` ADD COLUMN `user_id` text REFERENCES `users`(`id`) ON DELETE cascade;
--> statement-breakpoint
UPDATE `folders`
SET `user_id` = (SELECT `id` FROM `users` ORDER BY `created_at` ASC LIMIT 1)
WHERE `user_id` IS NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `folders_user_id_idx` ON `folders` (`user_id`);
--> statement-breakpoint
ALTER TABLE `notes` ADD COLUMN `user_id` text REFERENCES `users`(`id`) ON DELETE cascade;
--> statement-breakpoint
UPDATE `notes`
SET `user_id` = (SELECT `id` FROM `users` ORDER BY `created_at` ASC LIMIT 1)
WHERE `user_id` IS NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `notes_user_id_idx` ON `notes` (`user_id`);
--> statement-breakpoint
ALTER TABLE `tags` ADD COLUMN `user_id` text REFERENCES `users`(`id`) ON DELETE cascade;
--> statement-breakpoint
UPDATE `tags`
SET `user_id` = (SELECT `id` FROM `users` ORDER BY `created_at` ASC LIMIT 1)
WHERE `user_id` IS NULL;
--> statement-breakpoint
DROP INDEX IF EXISTS `tags_name_unique`;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `tags_user_id_idx` ON `tags` (`user_id`);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `tags_user_name_unique` ON `tags` (`user_id`, `name`);
--> statement-breakpoint
DROP TRIGGER IF EXISTS `notes_ai`;
--> statement-breakpoint
DROP TRIGGER IF EXISTS `notes_au`;
--> statement-breakpoint
DROP TRIGGER IF EXISTS `notes_ad`;
--> statement-breakpoint
DROP TABLE IF EXISTS `notes_fts`;
--> statement-breakpoint
CREATE VIRTUAL TABLE IF NOT EXISTS `notes_fts` USING fts5(
  note_id UNINDEXED,
  user_id UNINDEXED,
  title,
  content_text,
  tokenize = 'unicode61 remove_diacritics 2'
);
--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS `notes_ai` AFTER INSERT ON `notes`
WHEN NEW.deleted_at IS NULL
BEGIN
  INSERT INTO `notes_fts`(note_id, user_id, title, content_text)
  VALUES (NEW.id, NEW.user_id, NEW.title, NEW.content_text);
END;
--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS `notes_au` AFTER UPDATE ON `notes`
BEGIN
  DELETE FROM `notes_fts` WHERE note_id = OLD.id;
  INSERT INTO `notes_fts`(note_id, user_id, title, content_text)
  SELECT NEW.id, NEW.user_id, NEW.title, NEW.content_text
  WHERE NEW.deleted_at IS NULL;
END;
--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS `notes_ad` AFTER DELETE ON `notes`
BEGIN
  DELETE FROM `notes_fts` WHERE note_id = OLD.id;
END;
--> statement-breakpoint
INSERT INTO `notes_fts`(note_id, user_id, title, content_text)
SELECT `id`, `user_id`, `title`, `content_text`
FROM `notes`
WHERE `deleted_at` IS NULL AND `user_id` IS NOT NULL;
