import { parseArgs } from "util";
import { hashPassword } from "../core/password";
import { db } from "../db/connection";
import { coreService } from "../modules/core/core.service";

const args = parseArgs({
  options: {
    email: { type: "string" },
    name: { type: "string" },
  },
});

async function createAdmin(): Promise<void> {
  const email =
    args.values.email ||
    prompt("Email: ");
  const name =
    args.values.name ||
    prompt("Nombre completo: ");
  const password = Bun.env.ADMIN_PASSWORD || prompt("Contraseña: ");

  if (!email || !name || !password) {
    console.error("Datos incompletos");
    process.exit(1);
  }

  const existing = await coreService.getUserCredentials(db, email);
  if (existing) {
    console.log(`Admin ${email} ya existe (ID: ${existing.id})`);
    process.exit(0);
  }

  const passwordHash = await hashPassword(password);
  const admin = await coreService.createUser(db, {
    email,
    fullName: name,
    passwordHash,
    role: "admin",
  });

  console.log(`Admin creado exitosamente: ${admin.email} (ID: ${admin.id})`);
  process.exit(0);
}

createAdmin().catch((error) => {
  console.error("Error:", error);
  process.exit(1);
});
