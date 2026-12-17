import { Router } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { Task } from "./models.js";
import { HttpError } from "./http-error.js";

const dateKey = z.iso.date();
const priorities = ["low", "medium", "high"];
const statuses = ["pending", "completed"];
const task = z
  .object({
    title: z.string().trim().min(1).max(120),
    description: z.string().trim().max(3000).optional(),
    priority: z.enum(priorities).optional(),
    category: z.string().trim().min(1).max(40).optional(),
    dueDate: z.iso.datetime({ offset: true }).nullable().optional(),
    myDayDate: dateKey.nullable().optional(),
    subtasks: z
      .array(
        z
          .object({
            _id: z
              .string()
              .regex(/^[a-f0-9]{24}$/)
              .optional(),
            title: z.string().trim().min(1).max(120),
            completed: z.boolean(),
          })
          .strict(),
      )
      .max(30)
      .refine((steps) => {
        const ids = steps.flatMap((step) => (step._id ? [step._id] : []));
        return new Set(ids).size === ids.length;
      }, "Subtask IDs must be unique")
      .optional(),
  })
  .strict();
const zone = z
  .string()
  .max(80)
  .refine((value) => {
    try {
      new Intl.DateTimeFormat("en", { timeZone: value });
      return true;
    } catch {
      return false;
    }
  }, "Invalid time zone")
  .default("UTC");
const range = z.object({ tz: zone });
const list = range
  .extend({
    view: z
      .enum(["all", "my-day", "pending", "completed", "overdue", "upcoming"])
      .default("all"),
    q: z.string().trim().max(120).optional(),
    status: z.enum(statuses).optional(),
    priority: z.enum(priorities).optional(),
    category: z.string().trim().max(40).optional(),
    date: dateKey.optional(),
    from: dateKey.optional(),
    to: dateKey.optional(),
    sort: z
      .enum(["smart", "deadline", "priority", "recent", "title"])
      .default("smart"),
    page: z.coerce.number().int().min(1).max(100000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(25),
  })
  .strict();
const priorityScore = { low: 1, medium: 2, high: 3 };
const active = (req) => ({ owner: req.user.id, deletedAt: null });
const formatters = new Map();
function formatter(tz) {
  if (!formatters.has(tz)) {
    if (formatters.size >= 80) formatters.clear();
    formatters.set(
      tz,
      new Intl.DateTimeFormat("sv-SE", {
        timeZone: tz,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }),
    );
  }
  return formatters.get(tz);
}
const day = (instant, tz) => formatter(tz).format(instant);
const shift = (key, days) =>
  new Date(Date.parse(key + "T00:00:00Z") + days * 86400000)
    .toISOString()
    .slice(0, 10);
function dayStart(key, tz) {
  // Find the first instant on or after the local date, including DST transitions.
  const utc = Date.parse(key + "T00:00:00Z");
  let lo = utc - 86400000,
    hi = utc + 86400000;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (day(mid, tz) < key) lo = mid + 1;
    else hi = mid;
  }
  return new Date(lo);
}
const due = (task) => (task.dueDate ? +task.dueDate : Infinity);
const deadline = (a, b) => due(a) - due(b) || 0;
const priority = (a, b) =>
  priorityScore[b.priority] - priorityScore[a.priority];
const recent = (a, b) => +b.createdAt - +a.createdAt;
const orders = {
  smart: (a, b) =>
    (a.status === "completed") - (b.status === "completed") ||
    deadline(a, b) ||
    priority(a, b) ||
    recent(a, b),
  deadline: (a, b) => deadline(a, b) || priority(a, b),
  priority: (a, b) => priority(a, b) || deadline(a, b),
  recent,
  title: (a, b) =>
    a.title.localeCompare(b.title, undefined, { sensitivity: "base" }),
};
const missing = () => new HttpError(404, "Task not found");
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const csvCell = (value) =>
  '"' +
  String(value ?? "")
    .replace(/^(?=[\s\uFEFF]*[=+\-@]|[\t\r\n])/, "'")
    .replaceAll('"', '""') +
  '"';

export function taskRoutes() {
  const router = Router();
  router.param("id", (req, res, next, id) => {
    if (!mongoose.isObjectIdOrHexString(id)) return next(missing());
    next();
  });
  router.get("/export", async (req, res) => {
    const tasks = await Task.find(active(req)).sort({ createdAt: -1 }).lean();
    const lines = [
      [
        "Title",
        "Description",
        "Priority",
        "Category",
        "Due date (UTC)",
        "Status",
        "Completed at (UTC)",
      ],
      ...tasks.map((t) => [
        t.title,
        t.description,
        t.priority,
        t.category,
        t.dueDate?.toISOString(),
        t.status,
        t.completedAt?.toISOString(),
      ]),
    ];
    res
      .type("text/csv")
      .attachment("daymark-tasks.csv")
      .send(
        "\uFEFF" + lines.map((row) => row.map(csvCell).join(",")).join("\r\n"),
      );
  });
  router.get("/", async (req, res) => {
    const query = list.parse(req.query);
    const now = new Date();
    const today = day(now, query.tz);
    const where = active(req);
    if (query.view === "my-day") where.myDayDate = today;
    if (query.view === "completed") where.status = "completed";
    if (["pending", "overdue", "upcoming"].includes(query.view))
      where.status = "pending";
    const conditions = [];
    if (query.status) conditions.push({ status: query.status });
    if (query.view === "overdue")
      conditions.push({ dueDate: { $lt: now, $ne: null } });
    if (query.view === "upcoming")
      conditions.push({
        dueDate: { $gte: now, $lte: new Date(+now + 7 * 86400000) },
      });
    if (query.date)
      conditions.push({
        dueDate: {
          $gte: dayStart(query.date, query.tz),
          $lt: dayStart(shift(query.date, 1), query.tz),
        },
      });
    if (query.from)
      conditions.push({ dueDate: { $gte: dayStart(query.from, query.tz) } });
    if (query.to)
      conditions.push({
        dueDate: { $lt: dayStart(shift(query.to, 1), query.tz), $ne: null },
      });
    if (conditions.length) where.$and = conditions;
    if (query.category) where.category = query.category;
    if (query.priority) where.priority = query.priority;
    if (query.q) {
      const term = new RegExp(escapeRegex(query.q), "i");
      where.$or = [{ title: term }, { description: term }];
    }
    const [tasks, categories] = await Promise.all([
      Task.find(where).lean(),
      Task.distinct("category", active(req)),
    ]);
    tasks.sort(
      (a, b) =>
        orders[query.sort](a, b) || String(a._id).localeCompare(String(b._id)),
    );
    const offset = (query.page - 1) * query.limit;
    res.json({
      tasks: tasks.slice(offset, offset + query.limit),
      total: tasks.length,
      page: query.page,
      categories: categories.sort(),
    });
  });
  router.post("/", async (req, res) =>
    res.status(201).json({
      task: await Task.create({
        ...task.parse(req.body),
        owner: req.user.id,
      }),
    }),
  );
  router.get("/:id", async (req, res) => {
    const found = await Task.findOne({ ...active(req), _id: req.params.id });
    if (!found) throw missing();
    res.json({ task: found });
  });
  const update = async (
    req,
    res,
    values,
    conditions = {},
    scope = active(req),
  ) => {
    const found = await Task.findOneAndUpdate(
      { ...scope, _id: req.params.id, ...conditions },
      { $set: values },
      { returnDocument: "after", runValidators: true },
    );
    if (!found) throw missing();
    res.json({ task: found });
  };
  router.patch("/:id", async (req, res) =>
    update(req, res, task.partial().parse(req.body)),
  );
  router.delete("/:id", async (req, res) => {
    const found = await Task.findOneAndUpdate(
      { ...active(req), _id: req.params.id },
      { $set: { deletedAt: new Date() } },
      { returnDocument: "after" },
    );
    if (!found) throw missing();
    res.json({ undoUntil: new Date(+found.deletedAt + 30000) });
  });
  router.patch("/:id/restore", async (req, res) =>
    update(
      req,
      res,
      { deletedAt: null },
      { deletedAt: { $gte: new Date(Date.now() - 30000) } },
      { owner: req.user.id },
    ),
  );
  router.patch("/:id/my-day", async (req, res) => {
    const data = range
      .extend({ selected: z.boolean() })
      .strict()
      .parse(req.body);
    await update(req, res, {
      myDayDate: data.selected ? day(new Date(), data.tz) : null,
    });
  });
  router.patch("/:id/complete", async (req, res) => {
    const now = new Date();
    const found = await Task.findOneAndUpdate(
      { ...active(req), _id: req.params.id },
      [
        {
          $set: {
            status: "completed",
            completedAt: { $ifNull: ["$completedAt", now] },
          },
        },
      ],
      { returnDocument: "after", updatePipeline: true },
    );
    if (!found) throw missing();
    res.json({ task: found });
  });
  router.patch("/:id/reopen", async (req, res) =>
    update(req, res, { status: "pending", completedAt: null }),
  );
  return router;
}
export async function dashboard(req, res) {
  const { tz, from, to } = range
    .extend({ from: dateKey.optional(), to: dateKey.optional() })
    .strict()
    .parse(req.query);
  const now = new Date(),
    today = day(now, tz);
  if (from || to) {
    if (!from || !to || from > to)
      throw new HttpError(400, "Provide an ordered from and to date");
    const tasks = await Task.find({
      ...active(req),
      dueDate: { $gte: dayStart(from, tz), $lt: dayStart(shift(to, 1), tz) },
    })
      .select("dueDate -_id")
      .lean();
    const dates = {};
    for (const { dueDate } of tasks) {
      const key = day(dueDate, tz);
      dates[key] = (dates[key] || 0) + 1;
    }
    return res.json({ dates });
  }
  const tasks = await Task.find(active(req)).sort({ dueDate: 1 }).lean();
  const pending = tasks.filter((t) => t.status === "pending");
  const overdue = pending.filter((t) => due(t) < +now);
  const todayTasks = tasks.filter(
    (t) => t.dueDate && day(t.dueDate, tz) === today,
  );
  const completed = tasks.length - pending.length;
  const week = Array.from({ length: 7 }, (_, index) => {
    const date = shift(today, index - 6);
    return {
      date,
      completed: tasks.filter(
        (t) => t.completedAt && day(t.completedAt, tz) === date,
      ).length,
    };
  });
  res.json({
    total: tasks.length,
    pending: pending.length,
    completed,
    overdue: overdue.length,
    week,
    todayTotal: todayTasks.length,
    todayCompleted: todayTasks.filter((t) => t.status === "completed").length,
    todayTasks: todayTasks.slice(0, 8),
    upcoming: pending
      .filter((t) => due(t) >= +now && due(t) <= +now + 7 * 86400000)
      .slice(0, 6),
    high: pending
      .filter((t) => t.priority === "high")
      .sort(orders.smart)
      .slice(0, 6),
    priority: priorities.map((name) => ({
      name,
      count: tasks.filter((t) => t.priority === name).length,
    })),
  });
}
