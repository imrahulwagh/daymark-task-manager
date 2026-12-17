import { existsSync, readFileSync, writeFileSync, copyFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
if (!existsSync("server/.env")) {
  const example = readFileSync("server/.env.example", "utf8").replace(
    "JWT_SECRET=",
    "JWT_SECRET=" + randomBytes(48).toString("hex"),
  );
  writeFileSync("server/.env", example, { flag: "wx" });
  console.log("Created server/.env with a unique local JWT secret.");
}
if (!existsSync("client/.env"))
  copyFileSync("client/.env.example", "client/.env");
console.log(
  "Use npm run dev with a running MongoDB instance, or npm run demo for a temporary database.",
);
