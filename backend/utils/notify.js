import Notification from "../models/Notification.js";

// Creates a notification unless an identical one already exists.
// Nobody is notified about their own actions.
export async function notifyOnce({ recipient, sender, type, post }) {
  if (String(recipient) === String(sender)) return;

  const existing = await Notification.findOne({
    recipient,
    sender,
    type,
    post: post || null,
  });

  if (!existing) {
    await Notification.create({ recipient, sender, type, post: post || null });
  }
}
