import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import mongoose from "mongoose";
import { connectDatabase } from "../../config/database.js";
import "../../models/index.js";
import { Admin } from "../../models/admin.model.js";
import { hashPassword } from "../../utils/admin-crypto.js";

dotenv.config({
  path: path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    "../../../.env",
  ),
});

async function main() {
  const email = (process.env.ADMIN_EMAIL || process.argv[2] || "").trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || process.argv[3] || "";
  const name = (process.env.ADMIN_NAME || process.argv[4] || "Super Admin").trim();

  if (!email || !email.includes("@")) {
    console.error("Usage: tsx src/database/scripts/seed-admin.ts <email> <password> [name]");
    process.exit(1);
  }
  if (password.length < 12) {
    console.error("Error: Admin password must be at least 12 characters long.");
    process.exit(1);
  }

  await connectDatabase();
  const passwordHash = await hashPassword(password);

  const existing = await Admin.findOne({ email, deleted_at: null });
  if (existing) {
    await Admin.updateOne(
      { _id: existing._id },
      { $set: { name, password_hash: passwordHash, role: "super_admin" } },
    );
    console.log(`Updated Super Admin account: ${email}`);
  } else {
    await Admin.create({
      name,
      email,
      password_hash: passwordHash,
      role: "super_admin",
      two_factor_enabled: false,
      deleted_at: null,
    });
    console.log(`Created Super Admin account: ${email}`);
  }

  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error("Failed to seed Super Admin:", err);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
