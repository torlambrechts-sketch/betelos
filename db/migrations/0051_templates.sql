CREATE TABLE `template_items` (
	`id` text PRIMARY KEY NOT NULL,
	`org_id` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`created_by` text,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`template_id` text NOT NULL,
	`parent_id` text,
	`level` text NOT NULL,
	`sort` integer DEFAULT 0 NOT NULL,
	`title` text NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`format` text,
	`direction` text,
	`unit` text DEFAULT '' NOT NULL,
	`target` real,
	FOREIGN KEY (`org_id`) REFERENCES `orgs`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`template_id`) REFERENCES `templates`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`parent_id`) REFERENCES `template_items`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `template_items_template` ON `template_items` (`template_id`);--> statement-breakpoint
CREATE TABLE `template_uses` (
	`id` text PRIMARY KEY NOT NULL,
	`org_id` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`created_by` text,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`template_id` text NOT NULL,
	`person_id` text,
	`object_type` text NOT NULL,
	`object_id` text NOT NULL,
	`values` text DEFAULT '{}' NOT NULL,
	FOREIGN KEY (`org_id`) REFERENCES `orgs`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`template_id`) REFERENCES `templates`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`person_id`) REFERENCES `people`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `template_uses_template` ON `template_uses` (`template_id`);--> statement-breakpoint
CREATE INDEX `template_uses_person` ON `template_uses` (`org_id`,`person_id`);--> statement-breakpoint
CREATE TABLE `templates` (
	`id` text PRIMARY KEY NOT NULL,
	`org_id` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`created_by` text,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`level` text DEFAULT 'objective' NOT NULL,
	`name` text NOT NULL,
	`fn` text DEFAULT '' NOT NULL,
	`priority` text DEFAULT '' NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`fields` text DEFAULT '[]' NOT NULL,
	`status` text DEFAULT 'draft' NOT NULL,
	`source` text DEFAULT 'company' NOT NULL,
	`owner_id` text,
	`co_author_ids` text DEFAULT '[]' NOT NULL,
	`created_from_type` text,
	`created_from_id` text,
	FOREIGN KEY (`org_id`) REFERENCES `orgs`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`owner_id`) REFERENCES `people`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `templates_org_level` ON `templates` (`org_id`,`level`);--> statement-breakpoint
ALTER TABLE `initiatives` ADD `template_id` text;--> statement-breakpoint
ALTER TABLE `key_results` ADD `template_id` text;--> statement-breakpoint
ALTER TABLE `tasks` ADD `template_id` text;--> statement-breakpoint
INSERT INTO templates (id, org_id, level, name, fn, priority, status, source) SELECT o.id || ':altely:sales-pipeline', o.id, 'objective', 'Build a predictable sales pipeline', 'sales', 'revenue', 'published', 'altely' FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title) SELECT o.id || ':altely:sales-pipeline' || ':o', o.id, o.id || ':altely:sales-pipeline', NULL, 'objective', 0, 'Build a predictable sales pipeline' FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title, format, direction, target) SELECT o.id || ':altely:sales-pipeline' || ':k0', o.id, o.id || ':altely:sales-pipeline', o.id || ':altely:sales-pipeline' || ':o', 'kr', 0, 'Qualified pipeline created', 'currency', 'increase', 2000000 FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title, format, direction, target) SELECT o.id || ':altely:sales-pipeline' || ':k1', o.id, o.id || ':altely:sales-pipeline', o.id || ':altely:sales-pipeline' || ':o', 'kr', 1, 'Win rate on qualified deals', 'percent', 'increase', 30 FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title, format, direction, target) SELECT o.id || ':altely:sales-pipeline' || ':k2', o.id, o.id || ':altely:sales-pipeline', o.id || ':altely:sales-pipeline' || ':o', 'kr', 2, 'Deals with a mutual close plan', 'percent', 'increase', 80 FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title) SELECT o.id || ':altely:sales-pipeline' || ':i0', o.id, o.id || ':altely:sales-pipeline', o.id || ':altely:sales-pipeline' || ':k0', 'initiative', 0, 'Weekly pipeline review' FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title) SELECT o.id || ':altely:sales-pipeline' || ':i1', o.id, o.id || ':altely:sales-pipeline', o.id || ':altely:sales-pipeline' || ':k1', 'initiative', 1, 'Close plan template in the CRM' FROM orgs o;
--> statement-breakpoint
INSERT INTO templates (id, org_id, level, name, fn, priority, status, source) SELECT o.id || ':altely:sales-new-market', o.id, 'objective', 'Win our first customers in a new market', 'sales', 'market', 'published', 'altely' FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title) SELECT o.id || ':altely:sales-new-market' || ':o', o.id, o.id || ':altely:sales-new-market', NULL, 'objective', 0, 'Win our first customers in a new market' FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title, format, direction, target) SELECT o.id || ':altely:sales-new-market' || ':k0', o.id, o.id || ':altely:sales-new-market', o.id || ':altely:sales-new-market' || ':o', 'kr', 0, 'Signed customers in the market', 'count', 'increase', 5 FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title, format, direction, target) SELECT o.id || ':altely:sales-new-market' || ':k1', o.id, o.id || ':altely:sales-new-market', o.id || ':altely:sales-new-market' || ':o', 'kr', 1, 'Partners signed', 'count', 'increase', 3 FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title, format, direction, target) SELECT o.id || ':altely:sales-new-market' || ':k2', o.id, o.id || ':altely:sales-new-market', o.id || ':altely:sales-new-market' || ':o', 'kr', 2, 'Qualified pipeline in the market', 'currency', 'increase', 1000000 FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title) SELECT o.id || ':altely:sales-new-market' || ':i0', o.id, o.id || ':altely:sales-new-market', o.id || ':altely:sales-new-market' || ':k0', 'initiative', 0, 'Local partner programme' FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title) SELECT o.id || ':altely:sales-new-market' || ':i1', o.id, o.id || ':altely:sales-new-market', o.id || ':altely:sales-new-market' || ':k1', 'initiative', 1, 'Localised pitch deck and pricing' FROM orgs o;
--> statement-breakpoint
INSERT INTO templates (id, org_id, level, name, fn, priority, status, source) SELECT o.id || ':altely:product-activation', o.id, 'objective', 'Make new customers successful in their first week', 'product', 'retention', 'published', 'altely' FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title) SELECT o.id || ':altely:product-activation' || ':o', o.id, o.id || ':altely:product-activation', NULL, 'objective', 0, 'Make new customers successful in their first week' FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title, format, direction, target) SELECT o.id || ':altely:product-activation' || ':k0', o.id, o.id || ':altely:product-activation', o.id || ':altely:product-activation' || ':o', 'kr', 0, 'New accounts activated within 7 days', 'percent', 'increase', 70 FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title, format, direction, target) SELECT o.id || ':altely:product-activation' || ':k1', o.id, o.id || ':altely:product-activation', o.id || ':altely:product-activation' || ':o', 'kr', 1, 'Median time to first value', 'minutes', 'decrease', 30 FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title, format, direction, target) SELECT o.id || ':altely:product-activation' || ':k2', o.id, o.id || ':altely:product-activation', o.id || ':altely:product-activation' || ':o', 'kr', 2, 'Onboarding steps completed without support', 'percent', 'increase', 85 FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title) SELECT o.id || ':altely:product-activation' || ':i0', o.id, o.id || ':altely:product-activation', o.id || ':altely:product-activation' || ':k0', 'initiative', 0, 'Guided setup checklist' FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title) SELECT o.id || ':altely:product-activation' || ':i1', o.id, o.id || ':altely:product-activation', o.id || ':altely:product-activation' || ':k1', 'initiative', 1, 'In-app tips for the first three tasks' FROM orgs o;
--> statement-breakpoint
INSERT INTO templates (id, org_id, level, name, fn, priority, status, source) SELECT o.id || ':altely:product-discovery', o.id, 'objective', 'Ship what customers value most', 'product', '', 'published', 'altely' FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title) SELECT o.id || ':altely:product-discovery' || ':o', o.id, o.id || ':altely:product-discovery', NULL, 'objective', 0, 'Ship what customers value most' FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title, format, direction, target) SELECT o.id || ':altely:product-discovery' || ':k0', o.id, o.id || ':altely:product-discovery', o.id || ':altely:product-discovery' || ':o', 'kr', 0, 'Customer interviews held', 'count', 'increase', 30 FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title, format, direction, target) SELECT o.id || ':altely:product-discovery' || ':k1', o.id, o.id || ':altely:product-discovery', o.id || ':altely:product-discovery' || ':o', 'kr', 1, 'Shipped features used weekly by 20% of accounts', 'count', 'increase', 3 FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title, format, direction, target) SELECT o.id || ':altely:product-discovery' || ':k2', o.id, o.id || ':altely:product-discovery', o.id || ':altely:product-discovery' || ':o', 'kr', 2, 'Features retired that nobody used', 'count', 'increase', 2 FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title) SELECT o.id || ':altely:product-discovery' || ':i0', o.id, o.id || ':altely:product-discovery', o.id || ':altely:product-discovery' || ':k0', 'initiative', 0, 'Monthly customer council' FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title) SELECT o.id || ':altely:product-discovery' || ':i1', o.id, o.id || ':altely:product-discovery', o.id || ':altely:product-discovery' || ':k1', 'initiative', 1, 'Usage tracking per feature' FROM orgs o;
--> statement-breakpoint
INSERT INTO templates (id, org_id, level, name, fn, priority, status, source) SELECT o.id || ':altely:eng-reliability', o.id, 'objective', 'A platform customers can rely on', 'engineering', 'retention', 'published', 'altely' FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title) SELECT o.id || ':altely:eng-reliability' || ':o', o.id, o.id || ':altely:eng-reliability', NULL, 'objective', 0, 'A platform customers can rely on' FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title, format, direction, target) SELECT o.id || ':altely:eng-reliability' || ':k0', o.id, o.id || ':altely:eng-reliability', o.id || ':altely:eng-reliability' || ':o', 'kr', 0, 'Monthly uptime', 'percent', 'increase', 99.9 FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title, format, direction, target) SELECT o.id || ':altely:eng-reliability' || ':k1', o.id, o.id || ':altely:eng-reliability', o.id || ':altely:eng-reliability' || ':o', 'kr', 1, 'Median time to restore service', 'minutes', 'decrease', 30 FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title, format, direction, target) SELECT o.id || ':altely:eng-reliability' || ':k2', o.id, o.id || ':altely:eng-reliability', o.id || ':altely:eng-reliability' || ':o', 'kr', 2, 'Incidents with a post-mortem within 5 days', 'percent', 'increase', 100 FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title) SELECT o.id || ':altely:eng-reliability' || ':i0', o.id, o.id || ':altely:eng-reliability', o.id || ':altely:eng-reliability' || ':k0', 'initiative', 0, 'On-call runbooks' FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title) SELECT o.id || ':altely:eng-reliability' || ':i1', o.id, o.id || ':altely:eng-reliability', o.id || ':altely:eng-reliability' || ':k1', 'initiative', 1, 'Error budget policy' FROM orgs o;
--> statement-breakpoint
INSERT INTO templates (id, org_id, level, name, fn, priority, status, source) SELECT o.id || ':altely:eng-speed', o.id, 'objective', 'Ship small changes safely every day', 'engineering', '', 'published', 'altely' FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title) SELECT o.id || ':altely:eng-speed' || ':o', o.id, o.id || ':altely:eng-speed', NULL, 'objective', 0, 'Ship small changes safely every day' FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title, format, direction, target) SELECT o.id || ':altely:eng-speed' || ':k0', o.id, o.id || ':altely:eng-speed', o.id || ':altely:eng-speed' || ':o', 'kr', 0, 'Deploys per week', 'count', 'increase', 25 FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title, format, direction, target) SELECT o.id || ':altely:eng-speed' || ':k1', o.id, o.id || ':altely:eng-speed', o.id || ':altely:eng-speed' || ':o', 'kr', 1, 'Change failure rate', 'percent', 'decrease', 10 FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title, format, direction, target) SELECT o.id || ':altely:eng-speed' || ':k2', o.id, o.id || ':altely:eng-speed', o.id || ':altely:eng-speed' || ':o', 'kr', 2, 'Median lead time from merge to production', 'minutes', 'decrease', 60 FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title) SELECT o.id || ':altely:eng-speed' || ':i0', o.id, o.id || ':altely:eng-speed', o.id || ':altely:eng-speed' || ':k0', 'initiative', 0, 'Trunk-based development' FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title) SELECT o.id || ':altely:eng-speed' || ':i1', o.id, o.id || ':altely:eng-speed', o.id || ':altely:eng-speed' || ':k1', 'initiative', 1, 'Automated release pipeline' FROM orgs o;
--> statement-breakpoint
INSERT INTO templates (id, org_id, level, name, fn, priority, status, source) SELECT o.id || ':altely:cs-retention', o.id, 'objective', 'Keep and grow our customers', 'success', 'retention', 'published', 'altely' FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title) SELECT o.id || ':altely:cs-retention' || ':o', o.id, o.id || ':altely:cs-retention', NULL, 'objective', 0, 'Keep and grow our customers' FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title, format, direction, target) SELECT o.id || ':altely:cs-retention' || ':k0', o.id, o.id || ':altely:cs-retention', o.id || ':altely:cs-retention' || ':o', 'kr', 0, 'Gross revenue retention', 'percent', 'increase', 95 FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title, format, direction, target) SELECT o.id || ':altely:cs-retention' || ':k1', o.id, o.id || ':altely:cs-retention', o.id || ':altely:cs-retention' || ':o', 'kr', 1, 'Net revenue retention', 'percent', 'increase', 110 FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title, format, direction, target) SELECT o.id || ':altely:cs-retention' || ':k2', o.id, o.id || ':altely:cs-retention', o.id || ':altely:cs-retention' || ':o', 'kr', 2, 'Accounts with a success plan', 'percent', 'increase', 90 FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title, format, direction, target) SELECT o.id || ':altely:cs-retention' || ':k3', o.id, o.id || ':altely:cs-retention', o.id || ':altely:cs-retention' || ':o', 'kr', 3, 'Customer satisfaction score', 'percent', 'increase', 90 FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title) SELECT o.id || ':altely:cs-retention' || ':i0', o.id, o.id || ':altely:cs-retention', o.id || ':altely:cs-retention' || ':k0', 'initiative', 0, 'Quarterly business reviews' FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title) SELECT o.id || ':altely:cs-retention' || ':i1', o.id, o.id || ':altely:cs-retention', o.id || ':altely:cs-retention' || ':k1', 'initiative', 1, 'Health score alerts' FROM orgs o;
--> statement-breakpoint
INSERT INTO templates (id, org_id, level, name, fn, priority, status, source) SELECT o.id || ':altely:people-hiring', o.id, 'objective', 'Hire and keep the people we need', 'people', '', 'published', 'altely' FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title) SELECT o.id || ':altely:people-hiring' || ':o', o.id, o.id || ':altely:people-hiring', NULL, 'objective', 0, 'Hire and keep the people we need' FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title, format, direction, target) SELECT o.id || ':altely:people-hiring' || ':k0', o.id, o.id || ':altely:people-hiring', o.id || ':altely:people-hiring' || ':o', 'kr', 0, 'Hiring plan filled', 'percent', 'increase', 100 FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title, format, direction, target) SELECT o.id || ':altely:people-hiring' || ':k1', o.id, o.id || ':altely:people-hiring', o.id || ':altely:people-hiring' || ':o', 'kr', 1, 'Regretted attrition', 'percent', 'decrease', 5 FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title, format, direction, target) SELECT o.id || ':altely:people-hiring' || ':k2', o.id, o.id || ':altely:people-hiring', o.id || ':altely:people-hiring' || ':o', 'kr', 2, 'New hires productive within 60 days', 'percent', 'increase', 80 FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title) SELECT o.id || ':altely:people-hiring' || ':i0', o.id, o.id || ':altely:people-hiring', o.id || ':altely:people-hiring' || ':k0', 'initiative', 0, 'Structured interviews' FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title) SELECT o.id || ':altely:people-hiring' || ':i1', o.id, o.id || ':altely:people-hiring', o.id || ':altely:people-hiring' || ':k1', 'initiative', 1, '30-60-90 onboarding plan' FROM orgs o;
--> statement-breakpoint
INSERT INTO templates (id, org_id, level, name, fn, priority, status, source) SELECT o.id || ':altely:finance-margin', o.id, 'objective', 'Grow with healthy margins', 'finance', 'revenue', 'published', 'altely' FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title) SELECT o.id || ':altely:finance-margin' || ':o', o.id, o.id || ':altely:finance-margin', NULL, 'objective', 0, 'Grow with healthy margins' FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title, format, direction, target) SELECT o.id || ':altely:finance-margin' || ':k0', o.id, o.id || ':altely:finance-margin', o.id || ':altely:finance-margin' || ':o', 'kr', 0, 'Gross margin', 'percent', 'increase', 60 FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title, format, direction, target) SELECT o.id || ':altely:finance-margin' || ':k1', o.id, o.id || ':altely:finance-margin', o.id || ':altely:finance-margin' || ':o', 'kr', 1, 'Days sales outstanding', 'count', 'decrease', 40 FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title, format, direction, target) SELECT o.id || ':altely:finance-margin' || ':k2', o.id, o.id || ':altely:finance-margin', o.id || ':altely:finance-margin' || ':o', 'kr', 2, 'Forecast accuracy', 'percent', 'increase', 95 FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title) SELECT o.id || ':altely:finance-margin' || ':i0', o.id, o.id || ':altely:finance-margin', o.id || ':altely:finance-margin' || ':k0', 'initiative', 0, 'Monthly margin review per product' FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title) SELECT o.id || ':altely:finance-margin' || ':i1', o.id, o.id || ':altely:finance-margin', o.id || ':altely:finance-margin' || ':k1', 'initiative', 1, 'Automated dunning' FROM orgs o;
--> statement-breakpoint
INSERT INTO templates (id, org_id, level, name, fn, priority, status, source) SELECT o.id || ':altely:ops-iso', o.id, 'objective', 'Certify against ISO 27001', 'operations', 'certification', 'published', 'altely' FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title) SELECT o.id || ':altely:ops-iso' || ':o', o.id, o.id || ':altely:ops-iso', NULL, 'objective', 0, 'Certify against ISO 27001' FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title, format, direction, target) SELECT o.id || ':altely:ops-iso' || ':k0', o.id, o.id || ':altely:ops-iso', o.id || ':altely:ops-iso' || ':o', 'kr', 0, 'Controls implemented', 'percent', 'increase', 100 FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title, format, direction, target) SELECT o.id || ':altely:ops-iso' || ':k1', o.id, o.id || ':altely:ops-iso', o.id || ':altely:ops-iso' || ':o', 'kr', 1, 'Open major findings', 'count', 'decrease', 0 FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title, format, direction, target) SELECT o.id || ':altely:ops-iso' || ':k2', o.id, o.id || ':altely:ops-iso', o.id || ':altely:ops-iso' || ':o', 'kr', 2, 'Staff trained on security policies', 'percent', 'increase', 100 FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title) SELECT o.id || ':altely:ops-iso' || ':i0', o.id, o.id || ':altely:ops-iso', o.id || ':altely:ops-iso' || ':k0', 'initiative', 0, 'Gap assessment' FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title) SELECT o.id || ':altely:ops-iso' || ':i1', o.id, o.id || ':altely:ops-iso', o.id || ':altely:ops-iso' || ':k1', 'initiative', 1, 'Internal audit' FROM orgs o;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title) SELECT o.id || ':altely:ops-iso' || ':i2', o.id, o.id || ':altely:ops-iso', o.id || ':altely:ops-iso' || ':k2', 'initiative', 2, 'Certification audit booked' FROM orgs o;
--> statement-breakpoint
UPDATE objectives SET template_id = org_id || ':altely:' || template_id WHERE template_id IN ('sales-pipeline', 'sales-new-market', 'product-activation', 'product-discovery', 'eng-reliability', 'eng-speed', 'cs-retention', 'people-hiring', 'finance-margin', 'ops-iso');
--> statement-breakpoint
INSERT INTO templates (id, org_id, created_at, created_by, level, name, fn, status, source, owner_id) SELECT id, org_id, created_at, created_by, 'objective', title, 'ours', CASE WHEN published THEN 'published' ELSE 'draft' END, 'company', owner_id FROM org_templates;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title) SELECT id || ':o', org_id, id, NULL, 'objective', 0, title FROM org_templates;
--> statement-breakpoint
INSERT INTO template_items (id, org_id, template_id, parent_id, level, sort, title, format, direction, target) SELECT t.id || ':k' || j.key, t.org_id, t.id, t.id || ':o', 'kr', j.key, json_extract(j.value, '$.title'), json_extract(j.value, '$.format'), coalesce(json_extract(j.value, '$.direction'), 'increase'), json_extract(j.value, '$.target') FROM org_templates t, json_each(t.krs) j;
--> statement-breakpoint
UPDATE objectives SET template_id = substr(template_id, 5) WHERE template_id LIKE 'org:%';
