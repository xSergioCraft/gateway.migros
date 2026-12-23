import jwt from "jsonwebtoken";

const SECRET = process.env.JWT_SECRET;
export const SESSION_COOKIE = "migros_session";
export const PASSWORD_CHANGE_COOKIE = "migros_password_change";

export function signSession(payload) {
  return jwt.sign(payload, SECRET, { expiresIn: "30d" });
}

export function signPasswordChangeSession(payload) {
  return jwt.sign({ ...payload, purpose: "password_change" }, SECRET, { expiresIn: "1h" });
}

export function verifyPasswordChangeSession(token) {
  try {
    const payload = jwt.verify(token, SECRET);
    return payload.purpose === "password_change" ? payload : null;
  } catch {
    return null;
  }
}

export function verifySession(token) {
  try {
    return jwt.verify(token, SECRET);
  } catch {
    return null;
  }
}
