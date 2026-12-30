
import express from "express";
import cors from "cors";
import "dotenv/config";
import mongoose from "mongoose";
import { getCheckpointer } from "./config/langgraph-checkpointer.js";
import { recoverChats } from "./services/recoverChats.js";
import Conversation from "./models/conversation.model.js";
import cookieParser from "cookie-parser";
import { connectDB } from "./config/db.js";
import authRouter from "./routes/auth.routes.js";
import agentRouter from "./routes/agent.routes.js";
import agentChatRouter from "./routes/agentChat.routes.js";
import chatRouter from "./routes/chat.routes.js";
import integrationRouter from "./routes/integration.route.js";
import { googleCallback } from "./controllers/integration.controller.js";
import paymentRouter from "./routes/payment.routes.js";


const app = express();
const PORT = process.env.PORT || 8000;

app.use(
  cors({
    origin: (process.env.CLIENT_URL || process.env.FRONTEND_URL || "http://localhost:5173").replace(/\/+$/, ""),
    credentials:true
  })
);
app.get("/health", (_req, res) => {
  const ready = mongoose.connection.readyState === 1;
  res.status(ready ? 200 : 503).json({ ready });
});
app.use(express.json());
app.use(cookieParser());

app.use("/api/auth",authRouter)
app.use("/api/agents", agentRouter);
app.use("/api/agent-chat", agentChatRouter);
app.use("/api/chat", chatRouter);
app.use("/api/integrations", integrationRouter);
// The registered ngrok redirect URI omits the /api prefix.
app.get("/integrations/google/callback", googleCallback);
app.use("/api/payment", paymentRouter);


try {
  const missing = ["JWT_SECRET", "AUTOMATE_MCP_SECRET", "GROQ_API_KEY"]
    .filter(name => !process.env[name]);
  if (missing.length) throw new Error("Missing configuration: " + missing.join(", "));
  await connectDB();
  await Promise.all([getCheckpointer(), Conversation.init()]);
  const recover = () => recoverChats().catch(error => console.error("Chat recovery failed", error.name));
  recover();
  setInterval(recover, 10 * 60 * 1000).unref();
  app.listen(PORT, () => console.log("Orvix API listening on", PORT));
} catch (error) {
  console.error("API startup failed:", error.name, error.code ?? missingConfig(error));
  process.exit(1);
}

function missingConfig(error) {
  return error.message.startsWith("Missing configuration") ? error.message : "Check MongoDB connectivity and configuration.";
}
