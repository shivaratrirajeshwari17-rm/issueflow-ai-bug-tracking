import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { User } from "../models/User.js";

export function requireAuth() {
  return async (request, response, next) => {
    const authorization = request.headers.authorization || "";
    const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : null;
    if (!token) return next({ status: 401, code: "UNAUTHENTICATED", message: "Authentication required" });

    try {
      const payload = jwt.verify(token, env.accessSecret);
      const user = await User.findById(payload.sub).select("+passwordHash");
      if (!user || !user.isActive) return next({ status: 401, code: "UNAUTHENTICATED", message: "Authentication required" });
      request.user = user;
      next();
    } catch {
      next({ status: 401, code: "INVALID_TOKEN", message: "Access token is invalid or expired" });
    }
  };
}

export function requireRole(...roles) {
  return (request, response, next) => {
    if (!request.user || !roles.includes(request.user.role)) {
      return next({ status: 403, code: "FORBIDDEN", message: "You do not have permission for this action" });
    }
    next();
  };
}
