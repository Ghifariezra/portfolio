import type { AppContext } from "@lib/core/context";
import { createFactory } from "hono/factory";
import { MessageController } from "./message.controller";

const factory = createFactory<AppContext>();
export const messageRoutes = factory.createApp();
const controller = new MessageController();

messageRoutes.put("/", controller.upsertMessage);
messageRoutes.delete("/:id", controller.deleteMessage);
