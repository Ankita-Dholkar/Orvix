import dotenv from "dotenv"
dotenv.config()
import { SystemMessage } from "@langchain/core/messages";
import { ChatGroq } from "@langchain/groq";
import {
  StateGraph,
  MessagesAnnotation,
  START,
  END,
} from "@langchain/langgraph";

import { getCheckpointer } from "../config/langgraph-checkpointer.js";

const model = new ChatGroq({
  model: "openai/gpt-oss-120b",
  apiKey: process.env.GROQ_API_KEY,
});

const chatNode = async (state) => {
  const response = await model.invoke([
    new SystemMessage("This is general chat. You cannot take external actions. Direct users to select an agent for Gmail, calendar or Instagram tasks. Never claim you performed a task."),
    ...state.messages,
  ]);

  return {
    messages: [response],
  };
};

const builder = new StateGraph(MessagesAnnotation)
  .addNode("chat", chatNode)
  .addEdge(START, "chat")
  .addEdge("chat", END);

let chatGraphPromise;

export const getChatGraph = async () => {
  if (!chatGraphPromise) {
    chatGraphPromise = (async () => {
      const checkpointer = await getCheckpointer();

      return builder.compile({
        checkpointer,
      });
    })().catch((error) => {
      chatGraphPromise = undefined;
      throw error;
    });
  }

  return chatGraphPromise;
};
