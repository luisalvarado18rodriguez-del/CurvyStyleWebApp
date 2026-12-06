import { getDb, closeDb } from "../db/connection";
import { salesPaymentMethods } from "../db/schema";

async function main(): Promise<void> {
  try {
    await getDb()
      .insert(salesPaymentMethods)
      .values([
        { name: "Efectivo", requiresReference: false, kind: "cash" },
        { name: "Yape/Plin", requiresReference: true, kind: "yape" },
        { name: "POS Niubiz", requiresReference: true, kind: "card" },
      ])
      .onConflictDoNothing({ target: salesPaymentMethods.name });
    console.log("Métodos de pago listos");
  } finally {
    await closeDb();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
