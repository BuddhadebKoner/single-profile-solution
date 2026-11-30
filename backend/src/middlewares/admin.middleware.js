import { env } from "../config/env.config.js";

export function requireAdmin(req, res, next) {
  if (
    !req.userEmail ||
    !env.adminEmails.includes(req.userEmail.toLowerCase())
  ) {
    return res.status(403).json({
      message: "admin access required",
      errors: ["admin access required"],
    });
  }
  next();
}
