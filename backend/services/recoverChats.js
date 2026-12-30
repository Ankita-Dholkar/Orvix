import Conversation from "../models/conversation.model.js";
import User from "../models/user.model.js";
import { settleCredits } from "../utils/deductCredits.js";

// Render may stop the process between a reservation and its settlement.
// Never resubmit a provider request whose outcome is unknown.
export async function recoverChats() {
  const cutoff = new Date(Date.now() - 60 * 60 * 1000);
  const stalled = Conversation.find({ operation: { $type: "string" }, updatedAt: { $lt: cutoff } })
    .select("userId operation").lean().cursor();
  for await (const chat of stalled) {
    const { _id, operation, userId } = chat;
    const user = await User.findById(userId).select("+reservations");
    const amount = user?.reservations?.get(operation);
    if (amount) await settleCredits(userId, operation, amount, false);
    await Conversation.updateOne({ _id, operation }, {
      $set: { operation: null, pending: null },
      $push: { messages: {
        role: "assistant",
        content: "Processing was interrupted. Check the connected account before repeating any external action.",
      } },
    });
  }
}
