import express from "express";
import { pool } from "../db/connection.js";

const router = express.Router();

// GET /reflection/stats?period=week
// Returns activity breakdown by area for a given period.
router.get("/stats", async (req, res) => {
  try {
    const period = req.query.period === "month" ? "month" : "week";
    const now = new Date();

    let start;
    if (period === "week") {
      // Monday of current week
      const day = now.getDay();
      const daysBack = day === 0 ? 6 : day - 1;
      start = new Date(now);
      start.setDate(now.getDate() - daysBack);
      start.setHours(0, 0, 0, 0);
    } else {
      // First of current month
      start = new Date(now.getFullYear(), now.getMonth(), 1);
    }
    const startIso = start.toISOString();

    // Fetch all items created OR updated in this period, along with their area
    const { rows: items } = await pool.query(
      `SELECT i.id, i.type, i.status, i.area_id, i.created_at, i.updated_at,
              a.name AS area_name, a.color AS area_color
       FROM hub_items i
       LEFT JOIN areas a ON a.id = i.area_id
       WHERE i.is_archived = FALSE
         AND (i.created_at >= $1 OR i.updated_at >= $1)`,
      [startIso],
    );

    // Fetch checkins in this period
    const startDay = start.toISOString().slice(0, 10);
    const { rows: checkins } = await pool.query(
      `SELECT c.id, c.habit_id, c.checked_date,
              i.area_id, a.name AS area_name, a.color AS area_color
       FROM habit_checkins c
       LEFT JOIN hub_items i ON i.id = c.habit_id
       LEFT JOIN areas a ON a.id = i.area_id
       WHERE c.checked_date >= $1`,
      [startDay],
    );

    // Build per-area breakdown
    const byArea = new Map();

    function bumpArea(id, name, color, key, count = 1) {
      if (!id) id = "uncategorized";
      if (!byArea.has(id)) {
        byArea.set(id, {
          areaId: id === "uncategorized" ? null : id,
          areaName: name ?? "Uncategorized",
          areaColor: color ?? "slate",
          tasksCompleted: 0,
          habitsCheckedIn: 0,
          itemsCreated: 0,
          goalsUpdated: 0,
        });
      }
      const entry = byArea.get(id);
      entry[key] += count;
    }

    for (const item of items) {
      // Items created in window
      if (new Date(item.created_at) >= start) {
        bumpArea(
          item.area_id,
          item.area_name,
          item.area_color,
          "itemsCreated",
        );
      }
      // Tasks completed in window
      if (
        item.type === "task" &&
        ["done", "complete", "completed"].includes(item.status?.toLowerCase() ?? "") &&
        new Date(item.updated_at) >= start
      ) {
        bumpArea(
          item.area_id,
          item.area_name,
          item.area_color,
          "tasksCompleted",
        );
      }
      // Goals updated in window
      if (item.type === "goal" && new Date(item.updated_at) >= start) {
        bumpArea(
          item.area_id,
          item.area_name,
          item.area_color,
          "goalsUpdated",
        );
      }
    }

    // Habit check-ins
    for (const c of checkins) {
      bumpArea(c.area_id, c.area_name, c.area_color, "habitsCheckedIn");
    }

    const breakdown = Array.from(byArea.values()).sort((a, b) => {
      const totalA =
        a.tasksCompleted + a.habitsCheckedIn + a.itemsCreated + a.goalsUpdated;
      const totalB =
        b.tasksCompleted + b.habitsCheckedIn + b.itemsCreated + b.goalsUpdated;
      return totalB - totalA;
    });

    res.json({ period, startDate: startDay, breakdown });
  } catch (err) {
    console.error("Reflection stats failed:", err);
    res.status(500).json({ error: "Could not compute stats." });
  }
});

export default router;