import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import { HumanMessage } from "@langchain/core/messages";
import Agent from "../models/agent.model.js";
import Conversation from "../models/conversation.model.js";
import { getChatGraph } from "../services/chatGraph.service.js";
import { runAgentGraph, resumeAgentGraph } from "../services/agentGraph.service.js";
import { requestedAction, capabilities } from "../services/actions.js";
import { costs, reserveCredits, settleCredits } from "../utils/deductCredits.js";

const validId = id => typeof id === "string" && /^[a-zA-Z0-9_-]{1,100}$/.test(id);
const fail = (res, status, message) => res.status(status).json({ success: false, message });

export async function listChats(req, res) {
  const filter = { userId: req.user._id, "messages.0": { $exists: true } };
  if (req.query.before) {
    const before = new Date(req.query.before);
    if (isNaN(before.getTime())) return fail(res, 400, "Invalid history date.");
    filter.updatedAt = { $lt: before };
  }
  const chats = await Conversation.find(filter)
    .select("threadId agentId agentName title updatedAt -_id").sort({ updatedAt: -1 }).limit(30).lean();
  res.set("Cache-Control", "no-store").json({ chats });
}

export async function getChat(req, res) {
  const { threadId } = req.params;
  if (!validId(threadId)) return fail(res, 400, "Invalid conversation.");
  const chat = await Conversation.findOne({ userId: req.user._id, threadId }).lean();
  if (!chat) return fail(res, 404, "Conversation not found.");
  res.set("Cache-Control", "no-store").json({
    threadId, agentId: chat.agentId, agentName: chat.agentName,
    messages: chat.messages, pending: chat.pending, busy: Boolean(chat.operation),
    remainingCredits: req.user.credits,
  });
}

async function runChat({ message, threadId }) {
  const graph = await getChatGraph();
  const result = await graph.invoke({
    messages: [new HumanMessage(message)],
  }, { configurable: { thread_id: threadId } });
  return { reply: result.messages.at(-1).content };
}

export const chatWithAI = (req, res) => handleTurn(req, res, "chat");
export const chatWithAgent = (req, res) => handleTurn(req, res, "agent");
export const approveEmail = (req, res) => handleTurn(req, res, "action");

async function handleTurn(req, res, mode) {
  const userId = req.user._id;
  const { agentId, threadId = randomUUID(), approved, approvalId } = req.body ?? {};
  const message = typeof req.body?.message === "string" ? req.body.message.trim() : "";
  const decision = mode === "action";
  if (!validId(threadId)) return fail(res, 400, "Invalid conversation.");
  if (decision && (typeof approved !== "boolean" || !validId(approvalId))) {
    return fail(res, 400, "Reopen the conversation to review the current approval.");
  }
  if (!decision && (!message || message.length > 10000)) {
    return fail(res, 400, "Enter a message of up to 10,000 characters.");
  }
  let agent = null;
  if (mode !== "chat") {
    if (!mongoose.isObjectIdOrHexString(agentId)) return fail(res, 400, "Choose an agent.");
    agent = await Agent.findOne({ userId, _id: agentId, isActive: true });
    if (!agent) return fail(res, 404, "Active agent not found.");
  }
  const intent = !decision && requestedAction(message);
  if (intent && !agent?.tools.includes(capabilities[intent])) {
    const name = { send_email: "Send Emails", create_calendar_event: "Schedule Events", publish_instagram_image: "Post on Instagram" }[intent];
    return fail(res, 422, "Select or create an agent with " + name + " enabled. No action was taken.");
  }

  const operation = randomUUID();
  const key = { userId, threadId, agentId: agent?._id ?? null };
  // A unique owner/thread index prevents two concurrent first turns. Matching
  // the preview ID prevents an old tab from approving a newer action.
  let chat;
  try {
    chat = await Conversation.findOneAndUpdate(
      { ...key, operation: null, ...(decision ? { "pending.id": approvalId } : { pending: null }) },
      { $set: { operation }, $setOnInsert: { title: message.slice(0, 72), agentName: agent?.name } },
      { upsert: !decision, returnDocument: "after" }
    );
  } catch (error) {
    if (error.code !== 11000) throw error;
  }
  if (!chat) return fail(res, 409, "Conversation changed or busy. Reopen it before continuing.");

  const lock = { _id: chat._id, operation };
  // The original draft is a paid agent reply. Only reserve the difference
  // when the user approves. Rejection is always available, even at zero.
  const amount = decision ? (approved ? costs.action - costs.agent : 0) : costs[mode];
  let remainingCredits = req.user.credits;
  let result;
  try {
    if (amount && !await reserveCredits(userId, operation, amount)) {
      return fail(res, 402, "You need " + amount + " credits. No action was taken.");
    }
    const args = {
      agent, userId, message,
      threadId: [userId, agent?._id, threadId].filter(Boolean).join(":"),
    };
    try {
      if (decision) {
        result = await resumeAgentGraph({ ...args, approved, preview: chat.pending });
        if (!approved) result = { reply: "Action rejected. Nothing was sent or published." };
      } else {
        result = agent ? await runAgentGraph(args) : await runChat(args);
      }
    } catch (error) {
      console.error("Chat execution failed", { mode, operation, name: error.name, code: error.code, status: error.status });
      result = { failed: true, reply: decision && approved
        ? "Could not confirm the action. Check the connected account before trying again."
        : "Unable to complete the request. Check your agent and integration settings and try again." };
    }

    const pending = result.interrupts?.[0] ?? null;
    const charge = !result.failed && (!decision || (approved && result.completed === true));
    if (amount) remainingCredits = await settleCredits(userId, operation, amount, charge);
    const messages = [];
    if (!decision) {
      const imageUrl = message.match(/\nImage URL: (https:\/\/res\.cloudinary\.com\/\S+)/)?.[1];
      messages.push({ role: "user", content: message, imageUrl });
    }
    const reply = pending?.value?.message ?? result.reply;
    messages.push({ role: "assistant", content: typeof reply === "string" ? reply : JSON.stringify(reply) });
    await Conversation.updateOne(lock, {
      $push: { messages: { $each: messages } },
      $set: { pending, operation: null },
    });
    return res.status(pending ? 202 : 200).json({ success: !result.failed, data: {
      threadId, agentId: agent?._id, agentName: agent?.name, reply,
      model: result.model, requiresApproval: Boolean(pending), interrupts: pending ? [pending] : [],
      failed: Boolean(result.failed), remainingCredits, creditsCharged: charge ? amount : 0,
    } });
  } finally {
    if (!result) await Conversation.updateOne(lock, { $set: { operation: null } });
  }
}
