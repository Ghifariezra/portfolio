import type { AppContext } from "@lib/core/context";
import { createFactory } from "hono/factory";
import { BatchJobController } from "./batch_job.controller";

const factory = createFactory<AppContext>();
export const batchJobRoutes = factory.createApp();
const controller = new BatchJobController();

batchJobRoutes.put("/", controller.upsertBatchJob);
batchJobRoutes.delete("/:id", controller.deleteBatchJob);
