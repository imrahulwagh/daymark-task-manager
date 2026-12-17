import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { z } from "zod";
import { User } from "./models.js";
import { taskRoutes, dashboard } from "./tasks.js";

import { HttpError } from "./http-error.js";
const name = z.string().trim().min(2).max(80);
const email = z
  .string()
  .trim()
  .max(254)
  .email()
  .transform((value) => value.toLowerCase());
const current = z
  .string()
  .min(1)
  .refine(
    (value) => Buffer.byteLength(value) <= 72,
    "Password must be at most 72 bytes",
  );
const password = current.refine(
  (value) => value.length >= 8,
  "Use at least 8 characters",
);
const login = z.object({ email, password: current }).strict();
const register = z
  .object({ name, email, password, confirmPassword: z.string() })
  .strict()
  .refine(
    (data) => data.password === data.confirmPassword,
    "Passwords must match",
  );
const profile = z
  .object({ name, email, currentPassword: current.optional() })
  .strict();
const passwordChange = z
  .object({ currentPassword: current, password, confirmPassword: z.string() })
  .strict()
  .refine(
    (data) => data.password === data.confirmPassword,
    "Passwords must match",
  );
const publicUser = ({ id, name, email, createdAt }) => ({
  id,
  name,
  email,
  createdAt,
});

export function createApp({
  secret,
  origin = "http://localhost:5173",
  production = false,
  trustProxy = 0,
}) {
  if (!secret || secret.length < 32)
    throw new Error("JWT_SECRET must contain at least 32 characters");
  const app = express();
  const cookie = production ? "__Host-daymark" : "daymark";
  const lifetime = 8 * 60 * 60;
  const cookieOptions = {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: production,
  };
  const issue = (res, user) =>
    res.cookie(
      cookie,
      jwt.sign({ version: user.tokenVersion }, secret, {
        subject: user.id,
        expiresIn: lifetime,
        algorithm: "HS256",
      }),
      { ...cookieOptions, maxAge: lifetime * 1000 },
    );
  app.set("trust proxy", trustProxy);
  app.use(
    helmet(),
    cors({ origin, credentials: true }),
    cookieParser(),
    express.json({ limit: "48kb" }),
  );
  app.use("/api", (req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (
      !["GET", "HEAD", "OPTIONS"].includes(req.method) &&
      (req.get("Origin") !== origin || req.get("X-Daymark-Request") !== "1")
    ) {
      throw new HttpError(
        403,
        "Request origin or verification header is invalid",
      );
    }
    next();
  });
  const authenticate = async (req, res, next) => {
    let claims;
    try {
      claims = jwt.verify(req.cookies[cookie], secret, {
        algorithms: ["HS256"],
      });
    } catch {
      throw new HttpError(401, "Sign in to continue");
    }
    if (!mongoose.isValidObjectId(claims.sub))
      throw new HttpError(401, "Sign in to continue");
    const user = await User.findById(claims.sub);
    if (!user || user.tokenVersion !== claims.version)
      throw new HttpError(401, "Session expired. Sign in to continue");
    const expectedAccount = req.get("X-Daymark-Account");
    if (expectedAccount !== undefined && expectedAccount !== user.id)
      throw new HttpError(
        401,
        "The account changed in another tab. Sign in again.",
      );
    req.user = user;
    next();
  };
  const limit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 50,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many attempts. Try again later" },
  });
  app.get("/api/health", (req, res) =>
    res.status(mongoose.connection.readyState === 1 ? 200 : 503).json({
      status: mongoose.connection.readyState === 1 ? "ok" : "unavailable",
    }),
  );
  app.post("/api/auth/register", limit, async (req, res) => {
    const data = register.parse(req.body);
    const user = await User.create({
      name: data.name,
      email: data.email,
      passwordHash: await bcrypt.hash(data.password, 12),
    });
    issue(res, user);
    res.status(201).json({ user: publicUser(user) });
  });
  app.post("/api/auth/login", limit, async (req, res) => {
    const data = login.parse(req.body);
    const user = await User.findOne({ email: data.email }).select(
      "+passwordHash",
    );
    if (!user || !(await bcrypt.compare(data.password, user.passwordHash)))
      throw new HttpError(401, "Email or password is incorrect");
    issue(res, user);
    res.json({ user: publicUser(user) });
  });
  app.post("/api/auth/logout", authenticate, async (req, res) => {
    await User.updateOne(
      { _id: req.user.id, tokenVersion: req.user.tokenVersion },
      { $inc: { tokenVersion: 1 } },
    );
    res.clearCookie(cookie, cookieOptions).status(204).end();
  });
  const account = (req, res) => res.json({ user: publicUser(req.user) });
  app.get("/api/auth/me", authenticate, account);
  app.get("/api/users/profile", authenticate, account);
  const verifyPassword = async (req, value) => {
    const user = await User.findOne({
      _id: req.user.id,
      tokenVersion: req.user.tokenVersion,
    }).select("+passwordHash");
    if (!user || !value || !(await bcrypt.compare(value, user.passwordHash)))
      throw new HttpError(400, "Current password is incorrect");
  };
  app.patch("/api/users/profile", authenticate, limit, async (req, res) => {
    const data = profile.parse(req.body);
    if (data.email !== req.user.email)
      await verifyPassword(req, data.currentPassword);
    const user = await User.findOneAndUpdate(
      {
        _id: req.user.id,
        tokenVersion: req.user.tokenVersion,
        email: req.user.email,
      },
      { $set: { name: data.name, email: data.email } },
      { returnDocument: "after", runValidators: true },
    );
    if (!user)
      throw new HttpError(
        409,
        "Account details changed. Refresh and try again.",
      );
    res.json({ user: publicUser(user) });
  });
  app.patch("/api/users/password", authenticate, limit, async (req, res) => {
    const data = passwordChange.parse(req.body);
    await verifyPassword(req, data.currentPassword);
    const user = await User.findOneAndUpdate(
      { _id: req.user.id, tokenVersion: req.user.tokenVersion },
      {
        $set: { passwordHash: await bcrypt.hash(data.password, 12) },
        $inc: { tokenVersion: 1 },
      },
      { returnDocument: "after" },
    );
    if (!user) throw new HttpError(401, "Session expired");
    issue(res, user);
    res.status(204).end();
  });
  app.use("/api/tasks", authenticate, taskRoutes());
  app.get("/api/dashboard/stats", authenticate, dashboard);
  app.use((req, res) => res.status(404).json({ error: "Endpoint not found" }));
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    if (error instanceof z.ZodError)
      return res.status(400).json({
        error: error.issues
          .map((issue) =>
            [issue.path.join("."), issue.message].filter(Boolean).join(" · "),
          )
          .join("; "),
      });
    if (error.code === 11000)
      return res
        .status(409)
        .json({ error: "That email is already registered" });
    const status =
      error.status ?? (error.name === "ValidationError" ? 400 : 500);
    if (status >= 500) console.error("API request failed", error.name);
    res.status(status).json({
      error:
        status >= 500
          ? "Something went wrong. Please try again"
          : error.message,
    });
  });
  return app;
}
