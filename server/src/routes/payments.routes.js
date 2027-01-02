const express = require("express");
const stripe = require("../../config/stripe");
const requireAuth = require("../../middleware/requireAuth");
const { activatePremium } = require("./stripeWebhook.routes");

const router = express.Router();

router.get("/config", (req, res) => {
  res.send({
    publishableKey: process.env.STRIPE_PUBLISHABLE_KEY,
  });
});

router.post("/create-payment-intent", async (req, res) => {
  const { userId } = req.body;

  if (!userId) {
    return res.status(400).json({ error: "Brak userId w żądaniu" });
  }

  try {
    const paymentIntent = await stripe.paymentIntents.create({
      currency: "pln",
      amount: 3999,
      payment_method_types: ["card", "blik", "p24"],
      metadata: {
        userId,
      },
    });
    res.send({ clientSecret: paymentIntent.client_secret });
  } catch (error) {
    return res.status(400).send({
      error: {
        message: error.message,
      },
    });
  }
});

router.post("/confirm-payment", requireAuth, async (req, res) => {
  const { paymentIntentId } = req.body;

  if (!paymentIntentId) {
    return res.status(400).json({ error: "Brak paymentIntentId w żądaniu" });
  }

  try {
    const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);

    if (paymentIntent.status !== "succeeded") {
      return res.status(400).json({ error: "Płatność nie została zakończona" });
    }

    if (paymentIntent.metadata?.userId !== req.user.id) {
      return res.status(403).json({ error: "Brak dostępu do tej płatności" });
    }

    await activatePremium(paymentIntent);
    res.json({ success: true });
  } catch (error) {
    console.error("confirm-payment error:", error.message);
    res.status(500).json({ error: "Błąd potwierdzania płatności" });
  }
});

module.exports = { router };