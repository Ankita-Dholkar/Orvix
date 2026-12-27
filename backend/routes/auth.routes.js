import { Router } from "express";
import { login, logOut, me } from "../controllers/auth.controller.js";
import { protect } from "../middleware/protect.js";


const authRouter = Router();

authRouter.post("/login", login);
authRouter.post("/logout", logOut);
authRouter.get("/me", protect, me);
authRouter.get("/session", (req, res, next) => {
  res.set("Cache-Control", "no-store");
  if (!req.cookies?.token) {
    return res.json({ success: true, user: null });
  }
  next();
}, protect, me);

export default authRouter;
