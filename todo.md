# Database Upgrade Tasks

## Phase 1: Upgrade to full-stack

- [x] Run webdev_add_feature for web-db-user
- [x] Review the upgrade README and diffs

## Phase 2: Database schema

- [x] Create contacts table
- [x] Create properties table (linked to contacts)
- [x] Create communities table
- [x] Create zone_assignments table
- [x] Create migration script

## Phase 3: API endpoints

- [x] GET /api/contacts — search, filter, paginate, sort
- [x] GET /api/contacts/:id — single contact with properties
- [x] GET /api/communities — list all communities
- [x] GET /api/dashboard — analytics stats
- [x] GET /api/zones — zone assignments
- [x] POST /api/zones — assign community to zone
- [x] DELETE /api/zones/:community — unassign

## Phase 4: Frontend update

- [x] Replace JSON fetch with API calls
- [x] Update useContactsStore to use API
- [x] Update useZoneStore to use API

## Phase 5: Seed database

- [x] Create seed script from contacts_db.json
- [x] Run seed and verify data
- [x] Test all features end-to-end

## Phase 6: New file batch processing

- [x] Process 30+ new files with proper community names
- [x] Merge contacts by mobile number with existing DB
- [x] Insert new contacts, properties, communities into DB
- [x] Fix dashboard stats to use server-side numbers
- [x] Update tests for new community count
- [x] All 14 tests passing

## Phase 7: Zone Pages & Missing Data

- [x] Check for missing data from uploaded files (all 35 communities present, all files processed)
- [x] Create ZonePage component with community cards
- [x] Add drill-down from community to individual contacts
- [x] Add routing for /zone/:zoneId pages
- [x] Update navigation to link to zone pages
- [x] Zone page shows all assigned communities with contact counts
- [x] Clicking a community shows its contacts inline with full detail panel
- [x] Test zone pages end-to-end

## Phase 8: Contact Editing, Notes & Tags

- [x] Create contact_notes table in schema
- [x] Create contact_tags table in schema
- [x] Run migration (pnpm db:push)
- [x] Add API endpoints: update contact, CRUD notes, CRUD tags
- [x] Update ContactDetail with inline edit mode for contact fields
- [x] Add notes section with add/edit/delete
- [x] Add tags section with add/remove and color picker
- [x] Write vitest tests for new endpoints (26 tests passing)
- [x] Test end-to-end and save checkpoint

## Phase 9: Community Management & Buyer/Seller Stats

- [x] Add Buyer/Seller counts per community to API
- [x] Build Community Management page with list of all communities
- [x] Add community rename functionality
- [x] Add community merge functionality (merge similar names/data)
- [x] Add inline zone editing on Zone Map page
- [x] Show Total Buyers and Total Sellers per Area/Community
- [x] Add routing for /communities management page
- [x] Write tests and save checkpoint (26 tests passing)

## Phase 10: Import 6 New Excel Files

- [x] Analyze Furjan.2024xlsx(1).xlsx structure (54,340 rows, Al Furjan transactions)
- [x] Analyze murooj1-2-west(1).xlsx structure (3,041 rows, Murooj Al Furjan transactions)
- [x] Analyze JebelAli-(1).xlsx structure (2,396 rows, Jebel Ali transactions)
- [x] Analyze ARanches3ElieSaab&Caya-1.xlsx structure (504 rows, Caya + Elie Saab owners)
- [x] Analyze DAMACSUNCITY2025.xlsx structure (697 rows, Damac Sun City owners)
- [x] Analyze DamacLagoons.xlsx structure (6,686 rows, Damac Lagoons owners)
- [x] Build import script with deduplication against existing DB
- [x] Run import: +42,204 new contacts, +67,664 properties, 3 new communities
- [x] Update tests (26 passing) and save checkpoint

## Bug Fixes

- [x] Fix duplicate key error: cleaned 4,340 duplicate contact_communities rows + deduplicate in code
- [x] Fix nested button error: changed nested <button> to <span> in ContactDetail tags and <div> in ZoneWizard
