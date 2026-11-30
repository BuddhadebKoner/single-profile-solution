import { verifyToken } from "../utils/jwt.util.js";
import { User } from "../models/user.model.js";

export async function requireAuth(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    return res.status(401).json({ errors: ["missing authorization token"] });
  }

  const token = header.slice("Bearer ".length);
  try {
    const payload = verifyToken(token);
    const user = await User.findById(payload.id).select("+tokenVersion");
    if (!user) {
      return res.status(401).json({ errors: ["invalid or expired token"] });
    }
    if (!user.isVerified) {
      return res.status(403).json({ errors: ["email is not verified"] });
    }
    if ((payload.tokenVersion || 0) !== (user.tokenVersion || 0)) {
      return res.status(401).json({ errors: ["invalid or expired token"] });
    }
    req.userId = user._id.toString();
    req.userEmail = user.email;
    next();
  } catch (_err) {
    return res.status(401).json({ errors: ["invalid or expired token"] });
  }
}