import mongoose from "mongoose";
const { Schema, model } = mongoose;
export const User = model(
  "User",
  new Schema(
    {
      name: { type: String, required: true, trim: true, maxlength: 80 },
      email: {
        type: String,
        required: true,
        trim: true,
        lowercase: true,
        unique: true,
        match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
      },
      passwordHash: { type: String, required: true, select: false },
      tokenVersion: { type: Number, default: 0 },
    },
    { timestamps: true },
  ),
);
const subtask = new Schema({
  title: { type: String, required: true, trim: true, maxlength: 120 },
  completed: { type: Boolean, default: false },
});
const schema = new Schema(
  {
    owner: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, maxlength: 3000, default: "" },
    priority: {
      type: String,
      enum: ["low", "medium", "high"],
      default: "medium",
    },
    dueDate: { type: Date, default: null },
    category: { type: String, maxlength: 40, default: "Personal" },
    status: {
      type: String,
      enum: ["pending", "completed"],
      default: "pending",
    },
    myDayDate: { type: String, default: null },
    subtasks: [subtask],
    completedAt: { type: Date, default: null },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);
schema.index({ owner: 1, deletedAt: 1, status: 1, dueDate: 1 });
schema.index({ owner: 1, deletedAt: 1, createdAt: -1 });
schema.index({ owner: 1, deletedAt: 1, dueDate: 1 });
schema.index({ deletedAt: 1 }, { expireAfterSeconds: 86400 });
export const Task = model("Task", schema);
