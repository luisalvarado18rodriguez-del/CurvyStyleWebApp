import { parseArgs } from "util";
import { hashPassword } from "../core/password";
import { db, type DB } from "../db/connection";
import { coreService } from "../modules/core/core.service";

type AdminInput = { email: string; fullName: string; password: string };

export async function createAdmin(
  database: DB,
  input: AdminInput,
): Promise<{ created: boolean; id: number; email: string }> {
  const existing = await coreService.getUserCredentials(database, input.email);
  if (existing)
    return { created: false, id: existing.id, email: existing.email };

  const passwordHash = await hashPassword(input.password);
  const admin = await coreService.createUser(database, {
    email: input.email,
    fullName: input.fullName,
    passwordHash,
    role: "admin",
  });
  return { created: true, id: admin.id, email: admin.email };
}

async function main(): Promise<void> {
  const args = parseArgs({
    options: {
      email: { type: "string" },
      name: { type: "string" },
    },
  });
  const email = args.values.email || prompt("Email: ");
  const name = args.values.name || prompt("Nombre completo: ");
  const password = Bun.env.ADMIN_PASSWORD || prompt("Contraseña: ");

  if (!email || !name || !password) {
    console.error("Datos incompletos");
    process.exit(1);
  }

  const result = await createAdmin(db, {
    email,
    fullName: name,
    password,
  });
  if (result.created)
    console.log(
      `Admin creado exitosamente: ${result.email} (ID: ${result.id})`,
    );
  else console.log(`Admin ${email} ya existe (ID: ${result.id})`);
  process.exit(0);
}

if (import.meta.main) {
  main().catch((error) => {
    console.error("Error:", error);
    process.exit(1);
  });
}
