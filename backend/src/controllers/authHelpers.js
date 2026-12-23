import jwt from "jsonwebtoken";


export function generateToken(account) {
  return jwt.sign(
    { userId: account._id, role: account.role, email: account.email },
    process.env.JWT_SECRET,
    { expiresIn: "7d" },
  );
}

export function isValidEmail(email) {
  return typeof email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function cleanEmail(email) {
  return email.trim().toLowerCase();
}
