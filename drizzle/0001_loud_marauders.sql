CREATE TABLE `communities` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(255) NOT NULL,
	`contactCount` int NOT NULL DEFAULT 0,
	`propertyCount` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `communities_id` PRIMARY KEY(`id`),
	CONSTRAINT `communities_name_unique` UNIQUE(`name`)
);
--> statement-breakpoint
CREATE TABLE `contact_communities` (
	`id` int AUTO_INCREMENT NOT NULL,
	`contactId` int NOT NULL,
	`communityName` varchar(255) NOT NULL,
	CONSTRAINT `contact_communities_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `contacts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(500) NOT NULL,
	`allNames` text,
	`mobile` varchar(50) NOT NULL,
	`whatsapp` varchar(50),
	`email` varchar(320),
	`secondaryMobile` varchar(50),
	`country` varchar(255),
	`passportId` varchar(100),
	`uaeId` varchar(100),
	`birthDate` varchar(50),
	`totalProperties` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `contacts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `properties` (
	`id` int AUTO_INCREMENT NOT NULL,
	`contactId` int NOT NULL,
	`community` varchar(255) NOT NULL,
	`subCommunity` varchar(255),
	`unitNumber` varchar(100),
	`villaNumber` varchar(100),
	`buildingName` varchar(255),
	`propertyType` varchar(100),
	`beds` varchar(50),
	`sizeSqm` decimal(12,2),
	`sizeSqft` decimal(12,2),
	`plotSizeSqm` decimal(12,2),
	`transactionDate` varchar(50),
	`transactionValue` decimal(15,2),
	`transactionType` varchar(100),
	`partyType` varchar(50),
	`completionStatus` varchar(100),
	`sourceFile` varchar(255),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `properties_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `zone_assignments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`communityName` varchar(255) NOT NULL,
	`zoneId` varchar(50) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `zone_assignments_id` PRIMARY KEY(`id`),
	CONSTRAINT `zone_assignments_communityName_unique` UNIQUE(`communityName`)
);
--> statement-breakpoint
CREATE INDEX `idx_cc_contactId` ON `contact_communities` (`contactId`);--> statement-breakpoint
CREATE INDEX `idx_cc_communityName` ON `contact_communities` (`communityName`);--> statement-breakpoint
CREATE INDEX `idx_contacts_mobile` ON `contacts` (`mobile`);--> statement-breakpoint
CREATE INDEX `idx_contacts_name` ON `contacts` (`name`);--> statement-breakpoint
CREATE INDEX `idx_contacts_country` ON `contacts` (`country`);--> statement-breakpoint
CREATE INDEX `idx_contacts_totalProperties` ON `contacts` (`totalProperties`);--> statement-breakpoint
CREATE INDEX `idx_properties_contactId` ON `properties` (`contactId`);--> statement-breakpoint
CREATE INDEX `idx_properties_community` ON `properties` (`community`);--> statement-breakpoint
CREATE INDEX `idx_properties_propertyType` ON `properties` (`propertyType`);