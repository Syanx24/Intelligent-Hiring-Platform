import jwt from "jsonwebtoken";
import Candidate from "../models/Candidate.js";
import Recruiter from "../models/Recruiter.js";


async function findAccount(decoded) {
  if (decoded.role === "candidate") return Candidate.findById(decoded.userId);
  if (decoded.role === "company") return Recruiter.findById(decoded.userId);
  return null;
}

export async function authRequired(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Authentication required. Please log in." });
  }

  try {
    const token = authHeader.slice("Bearer ".length).trim();
    if (!token) return res.status(401).json({ message: "Authentication token missing." });

    const decoded = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
    const account = await findAccount(decoded);
    if (!account) {
      return res.status(401).json({ message: "User session is invalid or user no longer exists." });
    }

    req.user = account;
    return next();
  } catch (error) {
    if (error.name === "TokenExpiredError") {
      return res.status(401).json({ message: "Session expired. Please log in again." });
    }
    if (!(error instanceof jwt.JsonWebTokenError)) return next(error);
    return res.status(401).json({ message: "Invalid authentication token." });
  }
}

export function roleRequired(roles = []) {
  const allowedRoles = Array.isArray(roles) ? roles : [roles];
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ message: "Authentication required." });
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        message: `Access denied. This action requires a ${allowedRoles.join(" or ")} account.`,
      });
    }
    return next();
  };
}

export function optionalAuth(req, res, next) {
  return req.headers.authorization === undefined ? next() : authRequired(req, res, next);
}
