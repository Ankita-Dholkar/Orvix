import User from "../models/user.model.js";

export const costs = { chat: 5, agent: 10, action: 15 };

// A reservation reduces spendable credit before the graph runs. The operation
// ID makes both settlement and release safe to retry.
export async function reserveCredits(userId, operation, amount) {
  const key = "reservations." + operation;
  return User.findOneAndUpdate(
    { _id: userId, credits: { $gte: amount }, [key]: { $exists: false } },
    { $inc: { credits: -amount }, $set: { [key]: amount } },
    { returnDocument: "after" }
  );
}

export async function settleCredits(userId, operation, amount, charge) {
  const key = "reservations." + operation;
  const user = await User.findOneAndUpdate(
    { _id: userId, [key]: amount },
    { $unset: { [key]: 1 }, $inc: { credits: charge ? 0 : amount } },
    { returnDocument: "after" }
  );
  return (user ?? await User.findById(userId)).credits;
}
