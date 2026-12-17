import "dotenv/config";
import mongoose from "mongoose";
import { once } from "node:events";
import { createApp } from "./app.js";
import { User, Task } from "./models.js";
import { runtimeConfig } from "./runtime-config.js";

const demo = process.argv.includes("--demo");
let instance;
let failure;
try {
  const { mongoUri, port, ...config } = runtimeConfig(process.env, { demo });
  const app = createApp(config);

  if (demo) {
    failure =
      "Could not start temporary MongoDB. Check the MongoDB binary download.";
    const { MongoMemoryServer } = await import("mongodb-memory-server");
    instance = await MongoMemoryServer.create();
  }
  failure =
    "MongoDB startup failed. Check connectivity, permissions, and database settings.";
  await mongoose.connect(instance?.getUri() || mongoUri, {
    serverSelectionTimeoutMS: 8000,
    ...(config.production && { dbName: "daymark" }),
  });
  await Promise.all([User.init(), Task.init()]);

  failure =
    "Could not bind the HTTP listener. Check PORT and whether it is in use.";
  const server = app.listen(port, config.production ? "0.0.0.0" : undefined);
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
  // Driver and URI errors can include connection details. Report the failed startup stage instead.
  console.error(failure || error.message);
  await mongoose.disconnect();
  await instance?.stop();
  process.exitCode = 1;
}
