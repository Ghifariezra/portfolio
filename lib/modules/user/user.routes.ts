import type { AppContext } from "@lib/core/context";
import { createFactory } from "hono/factory";
import { UserController } from "./user.controller";

const factory = createFactory<AppContext>();
export const userRoutes = factory.createApp();
const controller = new UserController();

userRoutes.post("/login", controller.login);
userRoutes.put("/", controller.upsertUser);
