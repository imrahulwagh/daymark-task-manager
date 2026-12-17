import "dotenv/config";
import mongoose from "mongoose";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { createApp } from "./app.js";
import { User, Task } from "./models.js";
const production = process.env.NODE_ENV === "production";
const demo = process.argv.includes("--demo");
let instance;
try {
  if (demo && production) throw new Error("Demo mode is development only");
  if (production && !process.env.APP_ORIGIN?.startsWith("https://"))
    throw new Error("Set APP_ORIGIN to the frontend HTTPS origin");
  if (demo) {
    const { MongoMemoryServer } = await import("mongodb-memory-server");
    instance = await MongoMemoryServer.create();
  }
  const app = createApp({
    secret:
      process.env.JWT_SECRET ||
      (demo ? randomBytes(48).toString("hex") : undefined),
    origin: process.env.APP_ORIGIN,
    production,
    trustProxy: Number(process.env.TRUST_PROXY || 0),
  });
  await mongoose.connect(instance?.getUri() || process.env.MONGO_URI, {
    serverSelectionTimeoutMS: 8000,
  });
  await Promise.all([User.init(), Task.init()]);
  const port = Number(process.env.PORT || 5000);
  const server = app.listen(port);
  await once(server, "listening");
  console.log(
    `Daymark API listening on port ${port}${demo ? " (temporary demo database)" : ""}`,
  );
  for (const signal of ["SIGTERM", "SIGINT"])
    process.once(signal, () =>
      server.close(async () => {
        await mongoose.disconnect();
        await instance?.stop();
      }),
    );
} catch (error) {
  console.error(error.message);
  await mongoose.disconnect();
  await instance?.stop();
  process.exitCode = 1;
}
