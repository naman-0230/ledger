import express from "express";

const router = express.Router();

router.post("/client-error", (req, res) => {
  console.error("🔴 [sw.js push error]", JSON.stringify(req.body, null, 2));
  res.json({ logged: true });
});

export default router;