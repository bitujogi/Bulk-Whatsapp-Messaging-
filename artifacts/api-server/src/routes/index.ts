import { Router } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import contactsRouter from "./contacts";
import templatesRouter from "./templates";
import campaignsRouter from "./campaigns";
import messagesRouter from "./messages";
import whatsappRouter from "./whatsapp";
import chatRouter from "./chat";
import dashboardRouter from "./dashboard";

const router = Router();

router.use(healthRouter);
router.use("/auth", authRouter);
router.use("/contacts", contactsRouter);
router.use("/templates", templatesRouter);
router.use("/campaigns", campaignsRouter);
router.use("/messages", messagesRouter);
router.use("/whatsapp", whatsappRouter);
router.use("/chat", chatRouter);
router.use("/dashboard", dashboardRouter);

export default router;
