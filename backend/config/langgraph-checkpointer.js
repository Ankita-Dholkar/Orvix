import mongoose from "mongoose";
import { MongoDBSaver } from "@langchain/langgraph-checkpoint-mongodb";

let initializing;

export function getCheckpointer() {
  if (!initializing) {
    const saver = new MongoDBSaver({ client: mongoose.connection.getClient() });
    initializing = saver.setup().then(() => saver).catch(error => {
      initializing = undefined;
      throw error;
    });
  }
  return initializing;
}
