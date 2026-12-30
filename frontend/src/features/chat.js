import api from "@/api";

export const sendMessageApi = async ({ message, threadId }) =>
  (await api.post("/api/chat", { message, threadId })).data.data;

export const agentChat = async ({ message, threadId, agentId }) =>
  (await api.post("/api/agent-chat", { message, threadId, agentId })).data.data;

export const approveEmailApi = async ({ agentId, threadId, approved, approvalId }) =>
  (await api.post("/api/agent-chat/approve-email", { agentId, threadId, approved, approvalId })).data.data;

export const listChats = async before =>
  (await api.get("/api/chat", { params: { before } })).data.chats;

export const getChat = async threadId =>
  (await api.get("/api/chat/" + encodeURIComponent(threadId))).data;
