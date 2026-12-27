import crypto from "crypto";
import { env } from "../config/env.js";

export function requireSameOrigin(request, response, next) {
  if (env.nodeEnv !== "production") return next();
  const origin = request.headers.origin;
  const referer = request.headers.referer;
  if (origin && origin !== env.clientOrigin) {
    return next({ status: 403, code: "CSRF_BLOCKED", message: "Request origin is not allowed" });
  }
  if (!origin && referer) {
    try {
      if (new URL(referer).origin !== env.clientOrigin) {
        return next({ status: 403, code: "CSRF_BLOCKED", message: "Request origin is not allowed" });
      }
    } catch {
      return next({ status: 403, code: "CSRF_BLOCKED", message: "Request origin is not allowed" });
    }
  }
  if (!origin && !referer) {
    return next({ status: 403, code: "CSRF_BLOCKED", message: "Request origin is required" });
  }
  next();
}

export function requireCsrf(request, response, next) {
  if (env.nodeEnv !== "production") return next();
  const cookieToken = request.cookies?.csrfToken;
  const headerToken = request.headers["x-csrf-token"];
  if (!cookieToken || !headerToken || cookieToken.length !== headerToken.length || !crypto.timingSafeEqual(Buffer.from(cookieToken), Buffer.from(headerToken))) {
    return next({ status: 403, code: "CSRF_TOKEN_INVALID", message: "CSRF token is invalid" });
  }
  next();
}

export function setCsrfCookie(response) {
  const token = crypto.randomBytes(32).toString("hex");
  response.cookie("csrfToken", token, {
    httpOnly: false,
    secure: env.nodeEnv === "production",
    sameSite: "strict",
    maxAge: 7 * 24 * 60 * 60 * 1000
  });
  return token;
}
