import express from "express";
import areasRouter from "./routes/areas.js";
import cors from "cors";
import dotenv from "dotenv";
import { pool } from "./db/connection.js";
import itemsRouter from "./routes/items.js";
import checkinsRouter from "./routes/checkins.js";
import notificationsRouter from "./routes/notifications.js";
import backupRouter from "./routes/backup.js";
import importCsvRouter from "./routes/importCsv.js";
import newsRouter from "./routes/news.js";
import templatesRouter from "./routes/templates.js";
import reflectionRouter from "./routes/reflection.js";
import financeCategoriesRouter from "./routes/finance-categories.js";
import financeAccountsRouter from "./routes/finance-accounts.js";
import financeBudgetsRouter from "./routes/finance-budgets.js";
import financeGoalsRouter from "./routes/finance-goals.js";
import mediaSearchRouter from "./routes/media-search.js";
import itemLinksRouter from "./routes/item-links.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 4000;

// ─── Middleware ──────────────────────────

app.use(cors());
app.use(express.json({ limit: "50mb" })); // large for backups + base64 attachments
app.use("/areas", areasRouter);
app.use("/templates", templatesRouter);
app.use("/reflection", reflectionRouter);
app.use("/finance/categories", financeCategoriesRouter);
app.use("/finance/accounts", financeAccountsRouter);
app.use("/finance/budgets", financeBudgetsRouter);
app.use("/finance/goals", financeGoalsRouter);
app.use("/media", mediaSearchRouter);
app.use("/item-links", itemLinksRouter);
// ─── Routes ──────────────────────────

app.get("/", (req, res) => {
  res.json({
    name: "Daybook Backend",
    status: "ok",
    time: new Date().toISOString(),
  });
});

app.get("/health", async (req, res) => {
  try {
    const result = await pool.query("SELECT NOW() as time");
    res.json({
      status: "ok",
      db: "connected",
      dbTime: result.rows[0].time,
    });
  } catch (err) {
    res.status(500).json({
      status: "error",
      db: "disconnected",
      error: err.message,
    });
  }
});

app.use("/items", itemsRouter);
app.use("/checkins", checkinsRouter);
app.use("/notifications", notificationsRouter);
app.use("/backup", backupRouter);
app.use("/import", importCsvRouter);
app.use("/news", newsRouter);

// ─── 404 fallback ──────────────────────────

app.use((req, res) => {
  res.status(404).json({ error: "Not found", path: req.path });
});

// ─── Error handler ──────────────────────────

app.use((err, req, res, next) => {
  console.error("❌ Unhandled error:", err);
  res.status(500).json({ error: "Internal server error" });
});

// ─── Start ──────────────────────────

app.listen(PORT, () => {
  console.log(`🚀 Backend running at http://localhost:${PORT}`);
  console.log(`   Health:          http://localhost:${PORT}/health`);
  console.log(`   Items:           http://localhost:${PORT}/items`);
  console.log(`   Checkins:        http://localhost:${PORT}/checkins`);
  console.log(`   Notifications:   http://localhost:${PORT}/notifications`);
  console.log(`   Backup:          http://localhost:${PORT}/backup`);
  console.log(`   Import CSV:      http://localhost:${PORT}/import/csv`);
  console.log(`   News:            http://localhost:${PORT}/news`);
  console.log(`   Areas:           http://localhost:${PORT}/areas`);
  console.log(`   Templates:       http://localhost:${PORT}/templates`);
  console.log(`   Reflection:      http://localhost:${PORT}/reflection/stats`);
  console.log(`   Categories:      http://localhost:${PORT}/finance/categories`);
console.log(`   Accounts:        http://localhost:${PORT}/finance/accounts`);
});