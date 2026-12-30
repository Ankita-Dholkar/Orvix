import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:net";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHmac, randomUUID } from "node:crypto";
import mongoose from "mongoose";
import { ChatGroq } from "@langchain/groq";
import { AIMessage } from "@langchain/core/messages";
import User from "../models/user.model.js";
import Agent from "../models/agent.model.js";
import Conversation from "../models/conversation.model.js";
import { getMCPTools, closeMCPAdapter } from "../mcp/langgraph-mcp.js";
import { requestedAction, confirmedAction } from "../services/actions.js";

test("intent and provider confirmation", () => {
  assert.equal(requestedAction("send an email to demo@example.com"), "send_email");
  assert.equal(requestedAction("do not send an email to demo@example.com"), undefined);
  assert.equal(confirmedAction({ name: "send_email", content: '{"success":true}' }), false);
  assert.equal(confirmedAction({ name: "create_calendar_event", content: '{"success":true,"event":{"id":"1"}}' }), true);
});

test("chat, approval and credits with isolated MongoDB and simulated providers", { timeout: 120000 }, async t => {
  const portFinder = createServer().listen(0, "127.0.0.1");
  await once(portFinder, "listening");
  const { port } = portFinder.address();
  portFinder.close();
  const dir = await mkdtemp(join(tmpdir(), "orvix-test-"));
  const db = spawn("mongod", ["--dbpath", dir, "--port", String(port), "--bind_ip", "127.0.0.1"], {
    windowsHide: true, stdio: "ignore",
  });
  await once(db, "spawn");
  t.after(async () => {
    await closeMCPAdapter();
    await mongoose.disconnect();
    if (db.exitCode === null && !db.signalCode) {
      const closed = once(db, "exit");
      db.kill();
      await closed;
    }
    await rm(dir, { recursive: true, force: true });
  });
  Object.assign(process.env, {
    MONGODB_URI: "mongodb://127.0.0.1:" + port + "/orvixTest",
    AUTOMATE_MCP_SECRET: randomUUID(), GROQ_API_KEY: "test",
    RAZORPAY_KEY_ID: "test", RAZORPAY_KEY_SECRET: randomUUID(),
    GOOGLE_CLIENT_ID: "", GOOGLE_CLIENT_SECRET: "", INSTAGRAM_ACCESS_TOKEN: "",
  });
  await mongoose.connect(process.env.MONGODB_URI);
  await Conversation.init();
  const { chatWithAI, chatWithAgent, approveEmail, listChats, getChat } = await import("../controllers/chat.controller.js");
  const user = await User.create({ firebaseUid: "test", name: "Test", email: "demo@example.com" });
  const agent = await Agent.create({ name: "Mail", instructions: "Test", userId: user.id, tools: ["gmail.send"] });
  const call = async (fn, body, owner = user) => {
    const res = {
      code: 200, status(code) { this.code = code; return this; },
      set() { return this; }, json(payload) { this.payload = payload; return this; },
    };
    await fn({ user: await User.findById(owner.id), body, query: {}, params: body }, res);
    return { code: res.code, ...res.payload };
  };
  let sends = 0, calls = 0, outcome = "success";
  const tools = await getMCPTools();
  const email = tools.find(tool => tool.name === "automate_send_email");
  t.mock.method(email, "invoke", async () => {
    sends++;
    if (outcome === "failure") throw new Error("Simulated Gmail failure");
    return JSON.stringify({ success: true, messageId: "test-id" });
  });
  t.mock.method(ChatGroq.prototype, "_generate", async (messages, opts) => {
    calls++;
    const tool = opts.tool_choice;
    const message = tool && outcome !== "text"
      ? new AIMessage({ content: "", tool_calls: [{ name: "send_email", id: randomUUID(),
          args: { to: "demo@example.com", subject: "Demo", body: "Hello" } }] })
      : new AIMessage("Simulated reply");
    return { generations: [{ text: message.content, message }] };
  });
  const normal = await call(chatWithAI, { message: "Hello" });
  assert.equal(normal.data.remainingCredits, 95);
  const chat = { agentId: agent.id, threadId: randomUUID() };
  assert.equal((await call(chatWithAgent, { ...chat, message: "Hello" })).data.remainingCredits, 85);
  const request = { ...chat, message: "Send an email to demo@example.com saying Hello" };
  assert.equal((await call(chatWithAI, request)).code, 422);
  const preview = await call(chatWithAgent, request);
  assert.equal(preview.code, 202);
  assert.equal(preview.data.remainingCredits, 75);
  assert.equal(sends, 0);
  const restored = await call(getChat, chat);
  assert.equal(restored.messages.length, 4);
  assert.equal(restored.pending.value.email.body, "Hello");
  assert.equal((await call(listChats, {})).chats.length, 2);
  const other = await User.create({ firebaseUid: "other", name: "Other", email: "other@example.com" });
  assert.equal((await call(getChat, chat, other)).code, 404);
  assert.equal((await call(listChats, {}, other)).chats.length, 0);
  const decision = { ...chat, approvalId: restored.pending.id, approved: false };
  assert.equal((await call(approveEmail, decision)).data.remainingCredits, 75);
  assert.equal(sends, 0);
  assert.equal((await call(approveEmail, decision)).code, 409);
  const next = await call(chatWithAgent, request);
  const approve = { ...chat, approved: true, approvalId: next.data.interrupts[0].id };
  await User.updateOne({ _id: user.id }, { credits: 4 });
  assert.equal((await call(approveEmail, approve)).code, 402);
  assert.equal(sends, 0);
  assert.equal((await call(getChat, chat)).pending.id, approve.approvalId);
  await User.updateOne({ _id: user.id }, { credits: 65 });
  const results = await Promise.all([call(approveEmail, approve), call(approveEmail, approve)]);
  assert.deepEqual(results.map(r => r.code).sort(), [200, 409]);
  assert.equal(sends, 1);
  assert.equal((await User.findById(user.id)).credits, 60);
  outcome = "failure";
  const retry = await call(chatWithAgent, request);
  const failed = await call(approveEmail, { ...approve, approvalId: retry.data.interrupts[0].id });
  assert.equal(failed.data.remainingCredits, 50);
  assert.equal(failed.data.failed, true);
  outcome = "text";
  const fallback = await call(chatWithAgent, request);
  assert.equal(fallback.code, 202);
  assert.equal(fallback.data.interrupts[0].value.email.body, "Hello");
  assert.equal(fallback.data.remainingCredits, 40);
  await call(approveEmail, { ...decision, approvalId: fallback.data.interrupts[0].id });
  const noTool = await call(chatWithAgent, { ...chat, message: "Send an email to demo@example.com about our meeting" });
  assert.equal(noTool.data.failed, true);
  assert.equal(noTool.data.remainingCredits, 40);
  const previous = calls;
  await User.updateOne({ _id: user.id }, { credits: 0 });
  assert.equal((await call(chatWithAI, { message: "Hello" })).code, 402);
  assert.equal(calls, previous);

  const { recoverChats } = await import("../services/recoverChats.js");
  const { reserveCredits } = await import("../utils/deductCredits.js");
  const operation = randomUUID();
  await reserveCredits(other.id, operation, 5);
  await Conversation.collection.insertOne({
    userId: other._id, threadId: randomUUID(), operation, messages: [], updatedAt: new Date(0),
  });
  await recoverChats();
  await recoverChats();
  assert.equal((await User.findById(other.id)).credits, 100);
  assert.equal((await Conversation.findOne({ userId: other.id })).operation, null);

  const { default: Payment } = await import("../models/payment.model.js");
  const { default: razorpay } = await import("../config/razorpay.js");
  const { verify } = await import("../controllers/payment.controller.js");
  await Payment.create({ userId: user.id, plan: "pro", credits: 500, amount: 29900, razorpayOrderId: "order_test" });
  t.mock.method(razorpay.payments, "fetch", async () => ({
    order_id: "order_test", amount: 29900, currency: "INR", status: "captured",
  }));
  const payment = {
    razorpay_order_id: "order_test", razorpay_payment_id: "pay_test",
    razorpay_signature: createHmac("sha256", process.env.RAZORPAY_KEY_SECRET).update("order_test|pay_test").digest("hex"),
  };
  const purchases = await Promise.all([call(verify, payment), call(verify, payment)]);
  assert.deepEqual(purchases.map(r => r.code), [200, 200]);
  assert.equal((await User.findById(user.id)).credits, 500);
  assert.equal((await Payment.findOne({ razorpayOrderId: "order_test" })).status, "paid");
});
