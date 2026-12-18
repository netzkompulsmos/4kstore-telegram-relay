
const express = require("express");
const multer = require("multer");
const crypto = require("crypto");

const app = express();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }
});

const PORT = Number(process.env.PORT) || 3000;

console.log("Starting 4K Store Telegram Relay...");
console.log("Node version:", process.version);
console.log("PORT:", PORT);

function authorized(req) {
  const expected = process.env.RELAY_SECRET || "";
  const received = req.headers.authorization || "";

  const expectedBuffer = Buffer.from("Bearer " + expected);
  const receivedBuffer = Buffer.from(received);

  return expected.length >= 32 &&
    expectedBuffer.length === receivedBuffer.length &&
    crypto.timingSafeEqual(expectedBuffer, receivedBuffer);
}

app.get("/", (req, res) => {
  res.json({
    success: true,
    service: "4K Store Telegram Relay"
  });
});

app.get("/health", (req, res) => {
  res.json({ status: "online" });
});

app.post(
  "/send-order",
  upload.single("document"),
  async (req, res) => {
    if (!authorized(req)) {
      return res.status(401).json({ success: false });
    }

    if (!req.file || !req.body.caption) {
      return res.status(400).json({
        success: false,
        message: "Missing receipt or order details"
      });
    }

    const token = process.env.TELEGRAM_BOT_TOKEN;
    const chatId = process.env.TELEGRAM_CHAT_ID;

    if (!token || !chatId) {
      return res.status(500).json({
        success: false,
        message: "Telegram configuration missing"
      });
    }

    try {
      const form = new FormData();

      const blob = new Blob([req.file.buffer], {
        type: req.file.mimetype
      });

      form.append("chat_id", chatId);
      form.append("caption", req.body.caption);
      form.append(
        "document",
        blob,
        req.file.originalname
      );

      const response = await fetch(
        `https://api.telegram.org/bot${token}/sendDocument`,
        {
          method: "POST",
          body: form
        }
      );

      const result = await response.json();

      if (!response.ok || !result.ok) {
        console.error("Telegram API error:", result);

        return res.status(502).json({
          success: false,
          message: "Telegram notification failed"
        });
      }

      return res.json({ success: true });

    } catch (error) {
      console.error("Telegram error:", error.message);

      return res.status(502).json({
        success: false,
        message: "Telegram connection failed"
      });
    }
  }
);

const server = app.listen(PORT, "0.0.0.0", () => {
  console.log("=================================");
  console.log("4K STORE TELEGRAM RELAY ONLINE");
  console.log("Listening on port:", PORT);
  console.log("=================================");
});

server.on("error", (error) => {
  console.error("SERVER START ERROR:", error);
  process.exitCode = 1;
});

process.on("uncaughtException", (error) => {
  console.error("UNCAUGHT EXCEPTION:", error);
});

process.on("unhandledRejection", (reason) => {
  console.error("UNHANDLED REJECTION:", reason);
});
