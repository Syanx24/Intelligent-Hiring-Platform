import mongoose from "mongoose";
import Candidate from "../models/Candidate.js";
import Recruiter from "../models/Recruiter.js";
import { deleteCloudinaryAsset, isCloudinaryConfigured, uploadCloudinaryImage } from "../config/cloudinary.js";

export function detectImage(buffer) {
  if (buffer.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex"))) return "image/png";
  if (buffer.subarray(0, 3).equals(Buffer.from("ffd8ff", "hex"))) return "image/jpeg";
  if (/^GIF8[79]a/.test(buffer.subarray(0, 6).toString())) return "image/gif";
  if (buffer.subarray(0, 4).toString() === "RIFF" && buffer.subarray(8, 12).toString() === "WEBP") return "image/webp";
  return null;
}

export async function uploadAvatar(req, res, next) {
  try {
    const { fileName, fileData } = req.body ?? {};
    if (typeof fileData !== "string" || !fileData) {
      return res.status(400).json({ message: "Please select a valid image file." });
    }

    const safeFileName = typeof fileName === "string" ? fileName.trim() : "avatar.jpg";
    const match = /^data:(image\/(?:jpeg|png|gif|webp));base64,([a-z0-9+/]+={0,2})$/i.exec(fileData);
    const buffer = match && Buffer.from(match[2], "base64");
    const contentType = buffer && detectImage(buffer);
    if (!contentType || contentType !== match[1].toLowerCase()) {
      return res.status(400).json({ message: "Choose a JPEG, PNG, GIF or WEBP image." });
    }

    // Maximum 3MB file size limit for avatars
    if (buffer.length > 3 * 1024 * 1024) {
      return res.status(400).json({ message: "Image files cannot exceed 3MB." });
    }

    if (!isCloudinaryConfigured()) {
      return res.status(503).json({ message: "Image uploads are not configured. Add Cloudinary credentials to the API environment." });
    }

    const user = req.user;
    const folder = "intelligent-hiring/avatars";
    let uploaded;
    try {
      uploaded = await uploadCloudinaryImage(buffer, {
        folder,
        publicId: `${user.role}-${user._id}`,
      });
    } catch (error) {
      console.error("Cloudinary avatar upload failed:", error.message);
      return res.status(502).json({ message: "Could not upload image to Cloudinary. Check the Cloudinary configuration." });
    }

    user.avatarData = undefined;
    user.avatarFileName = "";
    user.avatarContentType = contentType || "image/jpeg";
    user.avatarUrl = uploaded.secure_url;
    await user.save();

    res.json({
      message: "Profile photo uploaded successfully.",
      avatarUrl: user.avatarUrl,
      fileName: safeFileName,
      fileSize: buffer.length,
      user: user.toSafeJSON(),
    });
  } catch (error) {
    next(error);
  }
}

export async function removeAvatar(req, res, next) {
  try {
    const user = req.user;
    const ownedPath = "/intelligent-hiring/avatars/" + user.role + "-" + user._id + ".";
    if (user.avatarUrl?.includes(ownedPath)) await deleteCloudinaryAsset(user.avatarUrl, "image");
    user.avatarData = undefined;
    user.avatarFileName = "";
    user.avatarContentType = "image/jpeg";
    user.avatarUrl = "";
    await user.save();

    res.json({
      message: "Profile photo removed successfully.",
      avatarUrl: "",
      user: user.toSafeJSON(),
    });
  } catch (error) {
    next(error);
  }
}

export async function streamAvatar(req, res, next) {
  try {
    const { role, id } = req.params;
    const targetId = id || req.params.userId;

    if (!mongoose.isValidObjectId(targetId)) {
      return res.status(400).json({ message: "Invalid user ID." });
    }

    let user = null;
    const selectFields = "+avatarData +avatarFileName +avatarContentType";

    if (role === "candidate") {
      user = await Candidate.findById(targetId).select(selectFields);
    } else if (role === "company" || role === "recruiter") {
      user = await Recruiter.findById(targetId).select(selectFields);
    } else {
      user =
        (await Candidate.findById(targetId).select(selectFields)) ||
        (await Recruiter.findById(targetId).select(selectFields));
    }

    if (!user?.avatarData) {
      return res.status(404).json({ message: "No profile photo found." });
    }

    const type = detectImage(user.avatarData);
    if (!type) return res.status(415).json({ message: "Unsupported image." });
    res.setHeader("Content-Type", type);
    res.setHeader("Content-Length", user.avatarData.length);
    res.setHeader("Cache-Control", "public, max-age=86400, stale-while-revalidate=43200");
    res.setHeader("Content-Disposition", `inline; filename="${encodeURIComponent(user.avatarFileName || "avatar.jpg")}"`);
    res.send(user.avatarData);
  } catch (error) {
    next(error);
  }
}
