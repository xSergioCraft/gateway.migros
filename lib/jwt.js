import jwt from "jsonwebtoken";

const SECRET = process.env.JWT_SECRET;
export const SESSION_COOKIE = "migros_session";

export function signSession(payload) {
  return jwt.sign(payload, SECRET, { expiresIn: "30d" });
}

export function signRegistrationTicket(payload) {
  const { purpose = "account_creation", ...claims } = payload;
  return jwt.sign({ ...claims, purpose }, SECRET, { expiresIn: "10m" });
}

export function verifyRegistrationTicket(token) {
  try {
    const payload = jwt.verify(token, SECRET);
    return ["account_creation", "account_reset"].includes(payload.purpose) ? payload : null;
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
