import { getDb, closeDb } from "../db/connection";
import { salesPaymentMethods } from "../db/schema";
import {
  catalogService,
  type CatalogKind,
} from "../modules/inventory/catalog.service";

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
    // Starting catalogues; admins manage them from Inventario. Existing
    // names are left alone, so the seed can run again safely.
    const defaults: Record<CatalogKind, string[]> = {
      categories: [
        "Vestidos",
        "Pantalones",
        "Faldas",
        "Blusas",
        "Tops",
        "Casacas",
        "Accesorios",
      ],
      origins: ["Nacional", "Importado"],
    };
    for (const [kind, names] of Object.entries(defaults) as [
      CatalogKind,
      string[],
    ][]) {
      const existing = await catalogService.list(getDb(), kind, true);
      const taken = new Set(existing.map((row) => row.name.toLowerCase()));
      for (const name of names)
        if (!taken.has(name.toLowerCase()))
          await catalogService.create(getDb(), kind, name);
    }
    console.log("Categorías y procedencias listas");
  } finally {
    await closeDb();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
