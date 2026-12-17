import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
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
const pw = "testing-pass-2026";
const account = (tag) => ({
  name: tag + " Account",
  email: tag + "@example.test",
  password: pw,
  confirmPassword: pw,
});
const register = (agent, tag) =>
  agent.post("/api/auth/register").set(headers).send(account(tag));
const add = (agent, body) =>
  agent
    .post("/api/tasks")
    .set(headers)
    .send({ title: "Private task", ...body });
let db;
beforeAll(async () => {
  db = await MongoMemoryServer.create();
  await mongoose.connect(db.getUri());
  await Promise.all([User.init(), Task.init()]);
}, 120000);
beforeEach(async () => {
  await Promise.all([User.deleteMany({}), Task.deleteMany({})]);
});
afterAll(async () => {
  await mongoose.disconnect();
  await db?.stop();
});
describe("account and task API", () => {
  it("registers, protects the cookie, restores a session and rejects duplicate email", async () => {
    const agent = request.agent(app);
    const created = await register(agent, "alice").expect(201);
    expect(created.headers["set-cookie"][0]).toMatch(/HttpOnly.*SameSite=Lax/);
    expect(created.body.user).not.toHaveProperty("passwordHash");
    await agent.get("/api/auth/me").expect(200);
    await register(request.agent(app), "ALICE").expect(409);
  });
  it("rejects bad login and invalidates an existing cookie on logout", async () => {
    const agent = request.agent(app);
    const registered = await register(agent, "alice");
    await request(app)
      .post("/api/auth/login")
      .set(headers)
      .send({ email: account("alice").email, password: "wrong" })
      .expect(401);
    await agent
      .post("/api/auth/login")
      .set(headers)
      .send({ email: account("alice").email, password: pw })
      .expect(200);
    await agent.post("/api/auth/logout").set(headers).expect(204);
    await request(app)
      .get("/api/auth/me")
      .set("Cookie", registered.headers["set-cookie"][0].split(";")[0])
      .expect(401);
  });
  it("requires a session and verifies the mutation origin and request header", async () => {
    await request(app).get("/api/tasks").expect(401);
    await request(app)
      .post("/api/auth/register")
      .set("Origin", origin)
      .send(account("alice"))
      .expect(403);
    await request(app)
      .post("/api/auth/register")
      .set({ ...headers, Origin: "https://another.example" })
      .send(account("alice"))
      .expect(403);
  });
  it("filters, searches, sorts and paginates tasks", async () => {
    const agent = request.agent(app);
    await register(agent, "alice");
    await add(agent, {
      title: "Alpha",
      description: "Read [draft]",
      category: "Work",
      priority: "high",
    }).expect(201);
    await add(agent, {
      title: "Beta",
      category: "Study",
      priority: "low",
    }).expect(201);
    const result = await agent
      .get("/api/tasks")
      .query({
        q: "[draft]",
        category: "Work",
        priority: "high",
        status: "pending",
        limit: 1,
      })
      .expect(200);
    expect(result.body.tasks.map((task) => task.title)).toEqual(["Alpha"]);
    const ordered = await agent
      .get("/api/tasks")
      .query({ sort: "title", limit: 1, page: 2 })
      .expect(200);
    expect(ordered.body.tasks[0].title).toBe("Beta");
  });
  it("supports edit, completion, reopening, deletion and restoration", async () => {
    const agent = request.agent(app);
    await register(agent, "alice");
    const created = (await add(agent, {}).expect(201)).body.task;
    const url = "/api/tasks/" + created._id;
    await agent
      .patch(url)
      .set(headers)
      .send({
        title: "Updated",
        subtasks: [{ title: "Step", completed: true }],
      })
      .expect(200);
    const completed = (
      await agent
        .patch(url + "/complete")
        .set(headers)
        .expect(200)
    ).body.task;
    expect(completed.completedAt).toBeTruthy();
    const reopened = (
      await agent
        .patch(url + "/reopen")
        .set(headers)
        .expect(200)
    ).body.task;
    expect(reopened.completedAt).toBeNull();
    await agent.delete(url).set(headers).expect(200);
    await agent.get(url).expect(404);
    await agent
      .patch(url + "/restore")
      .set(headers)
      .expect(200);
    expect(
      (await agent.get(url).expect(200)).body.task.subtasks[0].completed,
    ).toBe(true);
  });
  it("computes overdue, upcoming, local calendar and My Day views", async () => {
    const agent = request.agent(app);
    await register(agent, "alice");
    const late = (
      await add(agent, {
        title: "Late",
        dueDate: new Date(Date.now() - 60000).toISOString(),
      })
    ).body.task;
    const future = (
      await add(agent, {
        title: "Future",
        dueDate: new Date(Date.now() + 86400000).toISOString(),
      })
    ).body.task;
    await agent
      .patch("/api/tasks/" + future._id + "/my-day")
      .set(headers)
      .send({ selected: true, tz: "UTC" })
      .expect(200);
    expect((await agent.get("/api/tasks?view=overdue")).body.tasks[0]._id).toBe(
      late._id,
    );
    expect(
      (await agent.get("/api/tasks?view=upcoming")).body.tasks[0]._id,
    ).toBe(future._id);
    expect((await agent.get("/api/tasks?view=my-day")).body.tasks[0]._id).toBe(
      future._id,
    );
    expect(
      (
        await agent.get("/api/tasks?date=" + future.dueDate.slice(0, 10))
      ).body.tasks.some((task) => task._id === future._id),
    ).toBe(true);
    await agent.patch("/api/tasks/" + late._id + "/complete").set(headers);
    expect((await agent.get("/api/tasks?view=overdue")).body.total).toBe(0);
  });
  it("denies another account access through every task action, reports and export", async () => {
    const alice = request.agent(app),
      bob = request.agent(app);
    const owner = (await register(alice, "alice")).body.user.id;
    await register(bob, "bob");
    await add(bob, { owner }).expect(400);
    const task = (
      await add(alice, {
        title: "Keep strictly private",
        dueDate: "2026-12-16T14:00:00.000Z",
      })
    ).body.task;
    const url = "/api/tasks/" + task._id;
    await bob.get(url).expect(404);
    await bob.get("/api/tasks").set("X-Daymark-Account", owner).expect(401);
    await bob
      .post("/api/tasks")
      .set(headers)
      .set("X-Daymark-Account", owner)
      .send({ title: "Task from stale tab" })
      .expect(401);
    await bob
      .post("/api/auth/logout")
      .set(headers)
      .set("X-Daymark-Account", owner)
      .expect(401);
    await bob.get("/api/auth/me").expect(200);
    await bob.patch(url).set(headers).send({ title: "Changed" }).expect(404);
    await bob
      .patch(url)
      .set(headers)
      .send({ subtasks: [{ title: "Unauthorized step", completed: true }] })
      .expect(404);
    expect((await bob.get("/api/tasks")).body.total).toBe(0);
    await alice
      .patch(url)
      .set(headers)
      .send({ owner: "507f1f77bcf86cd799439011" })
      .expect(400);
    for (const action of ["complete", "reopen", "my-day", "restore"]) {
      await bob
        .patch(url + "/" + action)
        .set(headers)
        .send(action === "my-day" ? { selected: true, tz: "UTC" } : {})
        .expect(404);
    }
    await bob.delete(url).set(headers).expect(404);
    expect((await bob.get("/api/tasks?q=private")).body.total).toBe(0);
    expect((await bob.get("/api/dashboard/stats")).body.total).toBe(0);
    expect(
      (await bob.get("/api/dashboard/stats?from=2026-12-01&to=2026-12-31")).body
        .dates,
    ).toEqual({});
    expect((await bob.get("/api/tasks/export")).text).not.toContain(
      "Keep strictly private",
    );
    expect((await alice.get(url).expect(200)).body.task).toEqual(task);
    await alice.delete(url).set(headers).expect(200);
    await bob
      .patch(url + "/restore")
      .set(headers)
      .expect(404);
  });
  it("escapes spreadsheet formulas and omits deleted rows", async () => {
    const agent = request.agent(app);
    await register(agent, "alice");
    await add(agent, { title: "=SUM(2,3)", description: 'Hello "World"' });
    const removed = (await add(agent, { title: "Removed for export" })).body
      .task;
    await agent.delete("/api/tasks/" + removed._id).set(headers);
    const response = await agent.get("/api/tasks/export").expect(200);
    expect(response.text).toContain("'=SUM(2,3)");
    expect(response.text).toContain('Hello ""World""');
    expect(response.text).not.toContain("Removed for export");
  });
  it("verifies profile email changes and rotates sessions on password change", async () => {
    const agent = request.agent(app),
      other = request.agent(app);
    await register(agent, "alice");
    await other
      .post("/api/auth/login")
      .set(headers)
      .send({ email: account("alice").email, password: pw })
      .expect(200);
    const edit = { name: "Updated Alice", email: "new@example.test" };
    await agent.patch("/api/users/profile").set(headers).send(edit).expect(400);
    await agent
      .patch("/api/users/profile")
      .set(headers)
      .send({ ...edit, currentPassword: pw })
      .expect(200);
    await agent
      .patch("/api/users/password")
      .set(headers)
      .send({
        currentPassword: pw,
        password: "new-password-12",
        confirmPassword: "new-password-12",
      })
      .expect(204);
    await other.get("/api/auth/me").expect(401);
    expect(
      (await agent.get("/api/users/profile").expect(200)).body.user.email,
    ).toBe(edit.email);
  });
});
