CREATE TABLE `board_items` (
	`id` int AUTO_INCREMENT NOT NULL,
	`mondayItemId` bigint NOT NULL,
	`boardId` bigint NOT NULL,
	`boardName` varchar(128) NOT NULL,
	`itemName` varchar(512),
	`columnValues` json,
	`mondayCreatedAt` varchar(64),
	`mondayUpdatedAt` varchar(64),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `board_items_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `contacts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`fullName` varchar(512),
	`phoneRaw` varchar(64),
	`phoneNormalized` varchar(20),
	`phoneLast9` varchar(9),
	`emailRaw` varchar(320),
	`emailNormalized` varchar(320),
	`buyerStatus` varchar(64),
	`sellerStatus` varchar(64),
	`tags` text,
	`roles` varchar(256),
	`sourceBoard` varchar(128),
	`sourceBoardId` bigint,
	`mondayItemId` bigint,
	`area` varchar(256),
	`assignedAgent` varchar(256),
	`notes` text,
	`extraColumns` json,
	`databricksId` varchar(128),
	`confidenceScore` int,
	`duplicateGroupId` int,
	`mergedIntoId` int,
	`isMerged` boolean DEFAULT false,
	`firstSeenAt` timestamp,
	`lastSeenAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `contacts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `databricks_cache` (
	`id` int AUTO_INCREMENT NOT NULL,
	`queryKey` varchar(256) NOT NULL,
	`resultData` json,
	`rowCount` int DEFAULT 0,
	`cachedAt` timestamp NOT NULL DEFAULT (now()),
	`expiresAt` timestamp,
	CONSTRAINT `databricks_cache_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `sync_logs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`boardId` bigint,
	`boardName` varchar(128),
	`syncType` varchar(32) NOT NULL,
	`status` varchar(32) NOT NULL,
	`itemsProcessed` int DEFAULT 0,
	`itemsCreated` int DEFAULT 0,
	`itemsUpdated` int DEFAULT 0,
	`itemsSkipped` int DEFAULT 0,
	`errorMessage` text,
	`startedAt` timestamp NOT NULL DEFAULT (now()),
	`completedAt` timestamp,
	CONSTRAINT `sync_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `idx_monday_item` ON `board_items` (`mondayItemId`);--> statement-breakpoint
CREATE INDEX `idx_board` ON `board_items` (`boardId`);--> statement-breakpoint
CREATE INDEX `idx_phone` ON `contacts` (`phoneLast9`);--> statement-breakpoint
CREATE INDEX `idx_email` ON `contacts` (`emailNormalized`);--> statement-breakpoint
CREATE INDEX `idx_name` ON `contacts` (`fullName`);--> statement-breakpoint
CREATE INDEX `idx_source` ON `contacts` (`sourceBoard`);--> statement-breakpoint
CREATE INDEX `idx_buyer_status` ON `contacts` (`buyerStatus`);--> statement-breakpoint
CREATE INDEX `idx_merged` ON `contacts` (`isMerged`);--> statement-breakpoint
CREATE INDEX `idx_query_key` ON `databricks_cache` (`queryKey`);