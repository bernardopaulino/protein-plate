CREATE TABLE `day_logs` (
	`user_id` text NOT NULL,
	`date` text NOT NULL,
	`protein_g` real NOT NULL,
	`target_g` integer NOT NULL,
	`items_json` text NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`user_id`, `date`),
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
