CREATE TABLE `recipe_job_meals` (
	`job_id` text NOT NULL,
	`meal` text NOT NULL,
	`position` integer NOT NULL,
	`status` text NOT NULL,
	`recipe_id` text,
	`code` text,
	PRIMARY KEY(`job_id`, `meal`),
	FOREIGN KEY (`job_id`) REFERENCES `recipe_jobs`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `recipe_jobs` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `recipe_jobs_created_idx` ON `recipe_jobs` (`created_at`);