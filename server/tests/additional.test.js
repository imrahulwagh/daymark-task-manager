import { afterAll, beforeAll, expect, it } from "vitest";
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import request from "supertest";
import { createApp } from "../src/app";
import { Task, User } from "../src/models";
const origin = "http://localhost:5173";
const app = createApp({
  secret: "test-only-secret-with-at-least-32-characters",
  origin,
});
const headers = { Origin: origin, "X-Daymark-Request": "1" };
const credentials = {
  name: "Test User",
  email: "demo@example.test",
  password: "test-password",
  confirmPassword: "test-password",
};
let db;
beforeAll(async () => {
  db = await MongoMemoryServer.create();
  await mongoose.connect(db.getUri());
  await Promise.all([User.init(), Task.init()]);
}, 120000);
afterAll(async () => {
  await mongoose.disconnect();
  await db?.stop();
});

it("validates account fields and rejects invalid task IDs and task data", async () => {
  const agent = request.agent(app);
  await agent.get("/api/health").expect(200);
  await agent
    .post("/api/auth/register")
    .set(headers)
    .send({ ...credentials, email: "invalid.email" })
    .expect(400);
  await agent
    .post("/api/auth/register")
    .set(headers)
    .send({ ...credentials, password: "short", confirmPassword: "short" })
    .expect(400);
  await agent
    .post("/api/auth/register")
    .set(headers)
    .send(credentials)
    .expect(201);
  await agent.get("/api/tasks/invalid-id").expect(404);
  await agent
    .post("/api/tasks")
    .set(headers)
    .send({ title: "  ", priority: "urgent" })
    .expect(400);
  await agent
    .post("/api/tasks")
    .set(headers)
    .send({ title: "Invalid due date", dueDate: "2026-02-30T13:00:00.000Z" })
    .expect(400);
});

it("returns dashboard counts and respects the Undo deadline", async () => {
  const agent = request.agent(app);
  await agent
    .post("/api/auth/register")
    .set(headers)
    .send({ ...credentials, email: "reports@example.test" })
    .expect(201);
  const active = (
    await agent
      .post("/api/tasks")
      .set(headers)
      .send({
        title: "Late",
        priority: "high",
        dueDate: new Date(Date.now() - 120000).toISOString(),
      })
      .expect(201)
  ).body.task;
  const deleted = (
    await agent
      .post("/api/tasks")
      .set(headers)
      .send({ title: "To be deleted", priority: "medium" })
      .expect(201)
  ).body.task;
  await agent
    .delete("/api/tasks/" + deleted._id)
    .set(headers)
    .expect(200);
  await Task.updateOne(
    { _id: deleted._id },
    { $set: { deletedAt: new Date(Date.now() - 31000) } },
  );
  await agent
    .patch("/api/tasks/" + deleted._id + "/restore")
    .set(headers)
    .expect(404);
  const before = (await agent.get("/api/dashboard/stats").expect(200)).body;
  expect(before).toMatchObject({
    total: 1,
    pending: 1,
    completed: 0,
    overdue: 1,
  });
  expect(before.priority.find((item) => item.name === "high").count).toBe(1);
  await agent
    .patch("/api/tasks/" + active._id + "/complete")
    .set(headers)
    .expect(200);
  const after = (await agent.get("/api/dashboard/stats").expect(200)).body;
  expect(after).toMatchObject({
    total: 1,
    pending: 0,
    completed: 1,
    overdue: 0,
  });
  expect(after.week.at(-1).completed).toBe(1);
});

it("issues and clears a production host-only cookie", async () => {
  const secureApp = createApp({
    secret: "test-only-secret-with-at-least-32-characters",
    origin: "https://daymark.example.test",
    production: true,
  });
  const productionHeaders = {
    ...headers,
    Origin: "https://daymark.example.test",
  };
  const created = await request(secureApp)
    .post("/api/auth/register")
    .set(productionHeaders)
    .send({ ...credentials, email: "secure@example.test" })
    .expect(201);
  const cookie = created.headers["set-cookie"][0];
  expect(cookie).toMatch(/^__Host-daymark=/);
  expect(cookie).toMatch(/Path=\/.*HttpOnly.*Secure.*SameSite=Lax/);
  expect(cookie).not.toMatch(/Domain=/i);
  const signedOut = await request(secureApp)
    .post("/api/auth/logout")
    .set(productionHeaders)
    .set("Cookie", cookie.split(";")[0])
    .expect(204);
  expect(signedOut.headers["set-cookie"][0]).toMatch(
    /^__Host-daymark=; Path=\/;.*Secure/,
  );
});

it("applies local calendar bounds across a daylight saving change", async () => {
  const agent = request.agent(app);
  await agent
    .post("/api/auth/register")
    .set(headers)
    .send({ ...credentials, email: "calendar@example.test" })
    .expect(201);
  for (const [index, dueDate] of [
    "2026-03-08T04:59:59.000Z",
    "2026-03-08T05:00:00.000Z",
    "2026-03-09T03:59:59.000Z",
    "2026-03-09T04:00:00.000Z",
  ].entries()) {
    await agent
      .post("/api/tasks")
      .set(headers)
      .send({ title: "Boundary " + index, dueDate })
      .expect(201);
  }
  const result = await agent
    .get("/api/dashboard/stats")
    .query({ tz: "America/New_York", from: "2026-03-08", to: "2026-03-08" })
    .expect(200);
  expect(result.body.dates).toEqual({ "2026-03-08": 2 });
  await agent.get("/api/dashboard/stats?from=2026-03-08").expect(400);
  await agent
    .get("/api/dashboard/stats?from=2026-03-09&to=2026-03-08")
    .expect(400);
});
