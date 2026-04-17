/**
 * Database seeder — loads contacts from the processed JSON file into the database.
 * Uses batch INSERT for speed.
 * Run: node seed-db.mjs
 */
import "dotenv/config";
import { createConnection } from "mysql2/promise";
import { readFileSync } from "fs";

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error("DATABASE_URL not set");
  process.exit(1);
}

const url = new URL(DATABASE_URL);
const connOpts = {
  host: url.hostname,
  port: parseInt(url.port || "3306"),
  user: url.username,
  password: url.password,
  database: url.pathname.slice(1),
  ssl: { rejectUnauthorized: true },
  connectTimeout: 30000,
  maxAllowedPacket: 64 * 1024 * 1024,
};

function esc(val) {
  if (val === null || val === undefined || val === "") return null;
  return String(val);
}

async function batchInsert(conn, table, columns, rows, batchSize = 500) {
  if (rows.length === 0) return;
  const placeholders = `(${columns.map(() => "?").join(",")})`;

  for (let i = 0; i < rows.length; i += batchSize) {
    const batch = rows.slice(i, i + batchSize);
    const sql = `INSERT INTO ${table} (${columns.join(",")}) VALUES ${batch.map(() => placeholders).join(",")}`;
    const values = batch.flat();
    await conn.execute(sql, values);
  }
}

async function main() {
  console.log("Loading JSON data...");
  const raw = readFileSync(
    "/home/ubuntu/webdev-static-assets/contacts_db.json",
    "utf-8"
  );
  const db = JSON.parse(raw);

  console.log(
    `Loaded ${db.contacts.length} contacts, ${db.communities.length} communities`
  );

  const conn = await createConnection(connOpts);
  console.log("Connected to database");

  // Clear existing data
  console.log("Clearing existing data...");
  await conn.execute("SET FOREIGN_KEY_CHECKS = 0");
  await conn.execute("TRUNCATE TABLE contact_communities");
  await conn.execute("TRUNCATE TABLE properties");
  await conn.execute("TRUNCATE TABLE contacts");
  await conn.execute("TRUNCATE TABLE communities");
  await conn.execute("SET FOREIGN_KEY_CHECKS = 1");

  // Insert communities
  console.log("Inserting communities...");
  const commRows = db.communities.map(c => [c.name, c.contacts, c.properties]);
  await batchInsert(
    conn,
    "communities",
    ["name", "contactCount", "propertyCount"],
    commRows
  );
  console.log(`  ${db.communities.length} communities inserted`);

  // Prepare contacts in batches
  console.log("Inserting contacts...");
  const CONTACT_BATCH = 500;
  let totalContacts = 0;
  let totalProperties = 0;
  let totalCC = 0;

  for (let i = 0; i < db.contacts.length; i += CONTACT_BATCH) {
    const batch = db.contacts.slice(i, i + CONTACT_BATCH);

    // Build contact rows
    const contactRows = batch.map(c => [
      esc(c.name) || "Unknown",
      c.all_names ? JSON.stringify(c.all_names) : null,
      esc(c.mobile) || "",
      esc(c.whatsapp),
      esc(c.email),
      esc(c.secondary_mobile),
      esc(c.country),
      esc(c.passport_id),
      esc(c.uae_id),
      esc(c.birth_date),
      c.total_properties || 0,
    ]);

    await batchInsert(
      conn,
      "contacts",
      [
        "name",
        "allNames",
        "mobile",
        "whatsapp",
        "email",
        "secondaryMobile",
        "country",
        "passportId",
        "uaeId",
        "birthDate",
        "totalProperties",
      ],
      contactRows
    );

    // Get the IDs of the inserted contacts
    const [idRows] = await conn.query(
      `SELECT id FROM contacts ORDER BY id DESC LIMIT ${batch.length}`
    );
    // Reverse so they match the insertion order
    const ids = idRows.map(r => r.id).reverse();

    // Build property rows
    const propRows = [];
    const ccRows = [];

    batch.forEach((contact, idx) => {
      const contactId = ids[idx];

      // Properties
      if (contact.properties) {
        for (const p of contact.properties) {
          propRows.push([
            contactId,
            esc(p.community) || "",
            esc(p.sub_community),
            esc(p.unit_number),
            esc(p.villa_number),
            esc(p.building_name),
            esc(p.property_type),
            esc(p.beds),
            esc(p.size_sqm),
            esc(p.size_sqft),
            esc(p.plot_size_sqm),
            esc(p.transaction_date),
            esc(p.transaction_value),
            esc(p.transaction_type),
            esc(p.party_type),
            esc(p.completion_status),
            esc(p.source_file),
          ]);
        }
      }

      // Contact-community links
      if (contact.communities) {
        for (const commName of contact.communities) {
          ccRows.push([contactId, commName]);
        }
      }
    });

    if (propRows.length > 0) {
      await batchInsert(
        conn,
        "properties",
        [
          "contactId",
          "community",
          "subCommunity",
          "unitNumber",
          "villaNumber",
          "buildingName",
          "propertyType",
          "beds",
          "sizeSqm",
          "sizeSqft",
          "plotSizeSqm",
          "transactionDate",
          "transactionValue",
          "transactionType",
          "partyType",
          "completionStatus",
          "sourceFile",
        ],
        propRows,
        200
      );
    }

    if (ccRows.length > 0) {
      await batchInsert(
        conn,
        "contact_communities",
        ["contactId", "communityName"],
        ccRows
      );
    }

    totalContacts += batch.length;
    totalProperties += propRows.length;
    totalCC += ccRows.length;

    const pct = Math.min(
      100,
      Math.round((totalContacts / db.contacts.length) * 100)
    );
    process.stdout.write(
      `\r  Progress: ${pct}% — ${totalContacts} contacts, ${totalProperties} properties, ${totalCC} links`
    );
  }

  console.log("\n\nSeeding complete!");
  console.log(`  Contacts: ${totalContacts}`);
  console.log(`  Properties: ${totalProperties}`);
  console.log(`  Community links: ${totalCC}`);
  console.log(`  Communities: ${db.communities.length}`);

  await conn.end();
}

main().catch(err => {
  console.error("Seed failed:", err);
  process.exit(1);
});
