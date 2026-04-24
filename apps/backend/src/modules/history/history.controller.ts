import { Elysia } from "elysia";
import { historyService } from "./history.service";

export const historyController = new Elysia({ prefix: "/history" })
  .get("/movements", async () => {
    return await historyService.getMovements();
  });
