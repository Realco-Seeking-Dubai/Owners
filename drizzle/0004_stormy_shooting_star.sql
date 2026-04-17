CREATE TABLE `zone_areas` (
	`id` int AUTO_INCREMENT NOT NULL,
	`zoneId` int NOT NULL,
	`areaName` varchar(256) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `zone_areas_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `zone_master_projects` (
	`id` int AUTO_INCREMENT NOT NULL,
	`zoneId` int NOT NULL,
	`projectName` varchar(256) NOT NULL,
	`areaName` varchar(256),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `zone_master_projects_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `zones` (
	`id` int AUTO_INCREMENT NOT NULL,
	`code` varchar(32) NOT NULL,
	`label` varchar(256) NOT NULL,
	`color` varchar(32) NOT NULL DEFAULT '#6B7280',
	`sortOrder` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `zones_id` PRIMARY KEY(`id`),
	CONSTRAINT `zones_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE INDEX `idx_zone_area_zone` ON `zone_areas` (`zoneId`);--> statement-breakpoint
CREATE INDEX `idx_zone_area_name` ON `zone_areas` (`areaName`);--> statement-breakpoint
CREATE INDEX `idx_zone_mp_zone` ON `zone_master_projects` (`zoneId`);--> statement-breakpoint
CREATE INDEX `idx_zone_mp_name` ON `zone_master_projects` (`projectName`);