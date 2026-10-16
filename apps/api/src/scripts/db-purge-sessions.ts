import { purgeExpiredSessions } from "../core/session";
import { closeDb, db } from "../db/connection";

purgeExpiredSessions(db)
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(closeDb);
