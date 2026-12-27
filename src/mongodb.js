import { MongoClient } from "mongodb";

let client;
let database;
let connecting;

/**
 * Redacts credentials from MongoDB connection URI for safe logging.
 */
export function sanitizeMongoUri(uri) {
  if (!uri) return "";
  return uri.replace(/mongodb(\+srv)?:\/\/([^:]+):([^@]+)@/, "mongodb$1://***:***@");
}

export async function connectToDatabase(overrideDbName) {
  const connectionString =
    process.env.MONGODB_URI ||
    (process.env.NODE_ENV === "test" ? "mongodb://127.0.0.1:27017" : null);

  if (!connectionString) {
    throw new Error("MONGODB_URI is not set. Add it to your .env file or environment variables.");
  }

  const dbName =
    overrideDbName ||
    (process.env.NODE_ENV === "test"
      ? "url_shortener_test"
      : process.env.MONGODB_DB_NAME || "url_shortener");

  const newClient = new MongoClient(connectionString);
  await newClient.connect();
  client = newClient;
  const db = client.db(dbName);

  // Create indexes for query optimization and uniqueness enforcement
  const usersCollection = db.collection("users");
  await usersCollection.createIndexes([
    { key: { email: 1 }, name: "email_1", unique: true },
    { key: { createdAt: -1 }, name: "createdAt_-1" },
  ]);

  const urlsCollection = db.collection("urls");
  await urlsCollection.createIndexes([
    { key: { shortCode: 1 }, name: "shortCode_1", unique: true },
    { key: { userId: 1, createdAt: -1 }, name: "userId_1_createdAt_-1" },
    { key: { createdAt: -1 }, name: "createdAt_-1" },
    { key: { clicks: -1 }, name: "clicks_-1" },
  ]);

  const clicksCollection = db.collection("clicks");
  await clicksCollection.createIndexes([
    { key: { shortCode: 1, clickedAt: -1 }, name: "shortCode_1_clickedAt_-1" },
    { key: { urlId: 1, clickedAt: -1 }, name: "urlId_1_clickedAt_-1" },
  ]);

  database = db;
  console.log(`Connected to MongoDB (${dbName}) and verified indexes`);
}

/**
 * Express middleware: makes sure the database is connected before a route uses it.
 * A normal server connects once at startup, so this passes straight through. On Vercel there is
 * no startup step, so the first request connects and any others arriving meanwhile share it.
 */
export async function ensureDatabase(req, res, next) {
  try {
    if (!database) {
      connecting ??= connectToDatabase().finally(() => {
        connecting = undefined;
      });
      await connecting;
    }
    next();
  } catch (error) {
    console.error("Could not connect to MongoDB:", error.message);
    res.status(503).json({ status: "error", error: "Database is unreachable. Please try again." });
  }
}

export function getDatabase() {
  if (!database) {
    throw new Error("Database is not connected yet.");
  }

  return database;
}

export async function closeDatabaseConnection() {
  if (client) {
    await client.close();
    client = null;
    database = null;
  }
}
