import "dotenv/config";
import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import { connectDB } from "./config/db.js";
import productsRouter from "./routes/products.js";

const app = express();
const PORT = process.env.PORT || 5000;

const allowedOrigins = (
  process.env.CLIENT_URL ||
  "https://stock-tracker-sepia-eta.vercel.app,http://localhost:5173"
)
  .split(",")
  .map((url) => url.trim().replace(/\/$/, ""))
  .filter(Boolean);

app.use(
  cors({
    origin: allowedOrigins,
  })
);
app.use(express.json());

let dbConnectPromise = null;
app.use(async (_req, _res, next) => {
  if (mongoose.connection.readyState !== 1) {
    try {
      if (!dbConnectPromise) {
        dbConnectPromise = connectDB().finally(() => {
          dbConnectPromise = null;
        });
      }
      await dbConnectPromise;
    } catch (err) {
      console.warn(`MongoDB connection failed: ${err.message}`);
    }
  }
  next();
});

app.get("/api/health", (_req, res) => {
  const dbState = mongoose.connection.readyState === 1 ? "connected" : "disconnected";
  res.json({ status: "ok", db: dbState });
});

app.use("/api/products", productsRouter);

if (!process.env.VERCEL) {
  connectDB()
    .catch((err) => {
      console.warn(`MongoDB connection failed: ${err.message}`);
      console.warn("Server starting without an active database connection.");
    })
    .finally(() => {
      app.listen(PORT, () => {
        console.log(`Server running on http://localhost:${PORT}`);
      });
    });
}

export default app;
