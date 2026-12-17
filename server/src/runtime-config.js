import { randomBytes } from "node:crypto";

export function runtimeConfig(env, { demo = false } = {}) {
  const production = env.NODE_ENV === "production";
  if (production && demo) throw new Error("Demo mode is development only");

  const origin = env.APP_ORIGIN || (production ? "" : "http://localhost:5173");
  if (production) {
    const parsed = URL.parse(origin);
    if (parsed?.protocol !== "https:" || parsed.origin !== origin)
      throw new Error("Set APP_ORIGIN to the exact frontend HTTPS origin");
  }

  const mongoUri = env.MONGO_URI;
  if (!demo && !/^mongodb(?:\+srv)?:\/\/\S+$/.test(mongoUri ?? ""))
    throw new Error("Set MONGO_URI to a MongoDB connection string");

  const secret =
    env.JWT_SECRET || (demo ? randomBytes(48).toString("hex") : "");
  if (secret.trim().length < 32)
    throw new Error("Set JWT_SECRET to at least 32 characters");

  const port = Number(env.PORT || 5000);
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error("Set PORT to an integer between 1 and 65535");
  const trustProxy = Number(env.TRUST_PROXY || 0);
  if (!Number.isInteger(trustProxy) || trustProxy < 0)
    throw new Error("Set TRUST_PROXY to a non-negative proxy hop count");

  return { production, origin, mongoUri, secret, port, trustProxy };
}
