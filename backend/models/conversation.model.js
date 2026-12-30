import mongoose from "mongoose";

const message = new mongoose.Schema({
  role: { type: String, enum: ["user", "assistant"], required: true },
  content: String,
  imageUrl: String,
}, { _id: false });

const conversation = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, required: true },
  threadId: { type: String, required: true },
  agentId: { type: mongoose.Schema.Types.ObjectId, default: null },
  agentName: String,
  title: String,
  messages: [message],
  pending: { type: mongoose.Schema.Types.Mixed, default: null },
  operation: { type: String, default: null },
}, { timestamps: true });

conversation.index({ userId: 1, threadId: 1 }, { unique: true });
conversation.index({ userId: 1, updatedAt: -1 });
conversation.index({ operation: 1, updatedAt: 1 }, { partialFilterExpression: { operation: { $type: "string" } } });
export default mongoose.model("Conversation", conversation);
