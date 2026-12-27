import request from "supertest";
import app from "../src/app.js";
import { closeDatabaseConnection, getDatabase } from "../src/mongodb.js";

// On Vercel nothing connects at startup, so these tests never call connectToDatabase().
describe("Running without a startup step", () => {
  afterEach(async () => {
    await closeDatabaseConnection();
  });

  it("connects on the first request, even when several arrive together", async () => {
    expect(() => getDatabase()).toThrow();
    const responses = await Promise.all(Array.from({ length: 10 }, () => request(app).get("/health/db")));
    expect(responses.map((res) => res.status)).toEqual(Array(10).fill(200));
  });

  it("answers 503 when the database is unreachable, then recovers", async () => {
    const uri = process.env.MONGODB_URI;
    process.env.MONGODB_URI = "mongodb://127.0.0.1:1/?serverSelectionTimeoutMS=200";
    try {
      const res = await request(app).get("/some-code");
      expect(res.status).toBe(503);
    } finally {
      if (uri === undefined) delete process.env.MONGODB_URI;
      else process.env.MONGODB_URI = uri;
    }
    expect((await request(app).get("/health/db")).status).toBe(200);
  });

  it("sends /api-docs to /api-docs/ so the page finds its files", async () => {
    const res = await request(app).get("/api-docs");
    expect(res.status).toBe(301);
    expect(res.headers.location).toBe("/api-docs/");
    expect((await request(app).get("/api-docs/")).status).toBe(200);
    expect((await request(app).get("/api-docs/swagger-ui.css")).headers["content-type"]).toMatch("text/css");
  });
});
