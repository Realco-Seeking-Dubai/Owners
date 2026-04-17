CREATE TABLE `agent_merges` (
	`id` int AUTO_INCREMENT NOT NULL,
	`primaryAgentId` int NOT NULL,
	`primaryAgentName` varchar(256) NOT NULL,
	`mergedAgentId` int NOT NULL,
	`mergedAgentName` varchar(256) NOT NULL,
	`dealsMoved` int DEFAULT 0,
	`mergedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `agent_merges_id` PRIMARY KEY(`id`)
);
