import jwt from "jsonwebtoken";

const SECRET = process.env.JWT_SECRET;
export const SESSION_COOKIE = "migros_session";

export function signSession(payload) {
  return jwt.sign(payload, SECRET, { expiresIn: "30d" });
}

export function verifySession(token) {
  try {
    return jwt.verify(token, SECRET);
  } catch {
    return null;
  }
}
