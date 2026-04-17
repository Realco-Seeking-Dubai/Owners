CREATE TABLE `agents` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(256) NOT NULL,
	`mondayUserId` varchar(64),
	`totalDeals` int DEFAULT 0,
	`totalSalesVolume` bigint DEFAULT 0,
	`totalEarnings` bigint DEFAULT 0,
	`avgDealSize` bigint DEFAULT 0,
	`isCompany` boolean DEFAULT false,
	`isActive` boolean DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `agents_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `deal_participants` (
	`id` int AUTO_INCREMENT NOT NULL,
	`dealId` int NOT NULL,
	`mondaySubItemId` bigint,
	`participantName` varchar(256),
	`fullPersonName` varchar(256),
	`role` varchar(128),
	`participantType` enum('client','agent','company') NOT NULL DEFAULT 'agent',
	`commissionAmount` bigint,
	`paymentStatus` varchar(64),
	`matchedContactId` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `deal_participants_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `deals` (
	`id` int AUTO_INCREMENT NOT NULL,
	`mondayItemId` bigint NOT NULL,
	`dealName` varchar(512),
	`propertyCode` varchar(256),
	`sellingPrice` bigint,
	`totalCommission` bigint,
	`dealStatus` varchar(128),
	`dealType` varchar(128),
	`transactionMonth` varchar(32),
	`transactionYear` varchar(8),
	`dateTransacted` varchar(32),
	`notes` text,
	`rawColumnValues` json,
	`mondayCreatedAt` varchar(64),
	`mondayUpdatedAt` varchar(64),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `deals_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `idx_agent_name` ON `agents` (`name`);--> statement-breakpoint
CREATE INDEX `idx_participant_deal` ON `deal_participants` (`dealId`);--> statement-breakpoint
CREATE INDEX `idx_participant_name` ON `deal_participants` (`participantName`);--> statement-breakpoint
CREATE INDEX `idx_participant_type` ON `deal_participants` (`participantType`);--> statement-breakpoint
CREATE INDEX `idx_deal_monday` ON `deals` (`mondayItemId`);--> statement-breakpoint
CREATE INDEX `idx_deal_property` ON `deals` (`propertyCode`);--> statement-breakpoint
CREATE INDEX `idx_deal_status` ON `deals` (`dealStatus`);--> statement-breakpoint
CREATE INDEX `idx_deal_year` ON `deals` (`transactionYear`);