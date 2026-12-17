import "dotenv/config";
import mongoose from "mongoose";
import { User, Task } from "./models.js";
const email = process.argv[2]?.trim().toLowerCase();
if (process.env.NODE_ENV === "production" || !email || !process.env.MONGO_URI) {
  throw new Error(
    "For local development, run npm run seed -w server -- your-email after creating your account.",
  );
}
const uri = new URL(process.env.MONGO_URI);
if (!["localhost", "127.0.0.1", "[::1]"].includes(uri.hostname))
  throw new Error(
    "Demo data can only be seeded into a local MongoDB instance.",
  );
try {
  await mongoose.connect(uri.href);
  const user = await User.findOne({ email });
  if (!user) throw new Error("Register this account first.");
  const items = [
    [
      "Submit internship assignment",
      1,
      "high",
      "Study",
      "Review the README and include the repository link.",
    ],
    [
      "Prepare for technical interview",
      2,
      "high",
      "Work",
      "Practice describing task ownership and session handling.",
    ],
    [
      "Revise MongoDB aggregation",
      -1,
      "medium",
      "Study",
      "Review grouping and date operations.",
    ],
    [
      "Complete React practice",
      0,
      "medium",
      "Study",
      "Review hooks and state.",
    ],
    ["Pay electricity bill", 4, "low", "Home", "Check this month’s statement."],
    [
      "Review project documentation",
      0,
      "low",
      "Work",
      "Verify the instructions on a clean checkout.",
    ],
  ];
  for (const [title, days, priority, category, description] of items) {
    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + days);
    dueDate.setHours(17, 0, 0, 0);
    await Task.updateOne(
      { title, owner: user.id, deletedAt: null },
      {
        $setOnInsert: {
          title,
          description,
          priority,
          category,
          dueDate,
          owner: user.id,
        },
      },
      { upsert: true },
    );
  }
  console.log("Demo tasks are ready.");
} finally {
  await mongoose.disconnect();
}
