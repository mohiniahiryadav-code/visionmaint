import { getDb, seedDatabase } from "./db";

const force = process.argv.includes("--force");
const db = getDb();
if (force && db) {
  seedDatabase(db, true);
}
console.log("GlassOps AI SQLite database initialized and seeded.");
