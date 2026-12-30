import express from "express";
import { chatWithAI, listChats, getChat } from "../controllers/chat.controller.js";
import { protect } from "../middleware/protect.js";


const chatRouter = express.Router();

chatRouter.get("/", protect, listChats);
chatRouter.get("/:threadId", protect, getChat);
chatRouter.post("/", protect, chatWithAI);

export default chatRouter;