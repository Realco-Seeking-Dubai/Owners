ALTER TABLE `deal_participants` MODIFY COLUMN `participantType` enum('client','agent','company','external_payee','collaborator','kickback') NOT NULL DEFAULT 'agent';--> statement-breakpoint
ALTER TABLE `agents` ADD `agentRole` enum('agent','listing_admin','admin','sales_coordinator','collaborator','external_payee','client') DEFAULT 'agent';--> statement-breakpoint
ALTER TABLE `agents` ADD `agentCategory` enum('internal','external') DEFAULT 'internal';--> statement-breakpoint
CREATE INDEX `idx_agent_role` ON `agents` (`agentRole`);--> statement-breakpoint
CREATE INDEX `idx_agent_category` ON `agents` (`agentCategory`);