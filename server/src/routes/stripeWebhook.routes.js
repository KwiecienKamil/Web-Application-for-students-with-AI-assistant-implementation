const express = require("express");
const db = require("../../config/mysql");
const stripe = require("../../config/stripe");

const router = express.Router();

const activatePremium = async (paymentIntent) => {
  const userId = paymentIntent.metadata?.userId;

  if (!userId) {
    throw new Error(`Brak userId w metadata płatności ${paymentIntent.id}`);
  }

  const [users] = await db
    .promise()
    .query("SELECT id FROM users WHERE supabase_id = ?", [userId]);

  if (users.length === 0) {
    throw new Error(`Użytkownik nie znaleziony: ${userId}`);
  }

  const [updateResult] = await db
    .promise()
    .query("UPDATE users SET is_premium = 1 WHERE supabase_id = ?", [userId]);

  if (updateResult.affectedRows === 0) {
    throw new Error(`Nie zaktualizowano is_premium dla użytkownika ${userId}`);
  }

  const [existingPayments] = await db
    .promise()
    .query("SELECT id FROM payments WHERE stripe_pi_id = ?", [
      paymentIntent.id,
    ]);

  if (existingPayments.length === 0) {
    try {
      await db.promise().query(
        `INSERT INTO payments (stripe_pi_id, user_id, amount, status)
         VALUES (?, ?, ?, ?)`,
        [
          paymentIntent.id,
          userId,
          paymentIntent.amount,
          paymentIntent.status || "succeeded",
        ],
      );
    } catch (err) {
      console.error("Nie udało się zapisać płatności:", err.message);
    }
  }
};

router.post(
  "/webhook",
  express.raw({ type: "application/json" }),
  async (req, res) => {
    const sig = req.headers["stripe-signature"];
    let event;

    try {
      event = stripe.webhooks.constructEvent(
        req.body,
        sig,
        process.env.STRIPE_WEBHOOK_SECRET,
      );
    } catch (err) {
      console.error("Webhook signature error:", err.message);
      return res.status(400).send("Webhook error");
    }

    if (event.type === "payment_intent.succeeded") {
      try {
        await activatePremium(event.data.object);
      } catch (err) {
        console.error("Webhook handler error:", err.message);
        return res.status(500).send("Webhook handler error");
      }
    }

    res.json({ received: true });
  },
);

module.exports = { router, activatePremium };