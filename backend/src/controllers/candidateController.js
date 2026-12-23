import mongoose from "mongoose";
import Candidate from "../models/Candidate.js";
import { storeResume, sendResume, releaseResume } from "../config/resumes.js";

export function getCandidate(req, res) {
  res.json(req.user.toSafeJSON());
}

export async function updateCandidateProfile(req, res, next) {
  try {
    const candidate = req.user;
    const body = req.body ?? {};
    if (typeof body.name === "string" && body.name.trim()) candidate.name = body.name.trim();
    if (body.headline !== undefined) candidate.headline = String(body.headline).trim();
    if (body.githubUrl !== undefined) candidate.githubUrl = String(body.githubUrl).trim();
    if (body.portfolioUrl !== undefined) candidate.portfolioUrl = String(body.portfolioUrl).trim();
    if (body.bio !== undefined) candidate.bio = String(body.bio).trim();
    if (body.location !== undefined) candidate.location = String(body.location).trim();
    if (body.experienceYears !== undefined) candidate.experienceYears = Number(body.experienceYears) || 0;
    if (Array.isArray(body.skills)) candidate.skills = body.skills.map((skill) => String(skill).trim()).filter(Boolean);

    await candidate.save();
    res.json({ message: "Profile updated successfully.", user: candidate.toSafeJSON() });
  } catch (error) {
    next(error);
  }
}

export async function uploadCandidateResume(req, res, next) {
  try {
    const { fileName, fileData } = req.body ?? {};
    if (typeof fileData !== "string" || !fileData) {
      return res.status(400).json({ message: "Please provide a valid PDF resume file." });
    }

    const candidate = req.user;
    const previous = candidate.resumeUrl;
    const stored = await storeResume(fileData, res);
    if (!stored) return;
    candidate.resumeData = undefined;
    candidate.resumeFileName = fileName || "resume.pdf";
    candidate.resumeContentType = "application/pdf";
    Object.assign(candidate, stored);
    try {
      await candidate.save();
    } catch (error) {
      await releaseResume(stored.resumeUrl);
      throw error;
    }
    await releaseResume(previous);

    res.json({
      message: "CV stored successfully.",
      resumeUrl: candidate.toSafeJSON().resumeUrl,
      fileName: candidate.resumeFileName,
      fileSize: candidate.resumeFileSize,
      user: candidate.toSafeJSON(),
    });
  } catch (error) {
    next(error);
  }
}

export async function removeCandidateResume(req, res, next) {
  try {
    const candidate = req.user;
    const previous = candidate.resumeUrl;
    candidate.resumeUrl = "";
    candidate.resumeData = undefined;
    candidate.resumeFileName = "";
    candidate.resumeFileSize = 0;
    candidate.resumeContentType = "application/pdf";
    await candidate.save();

    await releaseResume(previous);
    res.json({ message: "Resume removed successfully.", resumeUrl: "", user: candidate.toSafeJSON() });
  } catch (error) {
    next(error);
  }
}

export async function streamCandidateResume(req, res, next) {
  try {
    const { candidateId } = req.params;
    if (!mongoose.isValidObjectId(candidateId)) {
      return res.status(400).json({ message: "Invalid candidate ID." });
    }

    if (req.user.role !== "candidate" || req.user.id !== candidateId) {
      return res.status(403).json({ message: "Access denied." });
    }
    const candidate = await Candidate.findById(candidateId).select(
      "+resumeData +resumeFileName +resumeFileSize +resumeContentType",
    );
    if (!candidate) {
      return res.status(404).json({ message: "No resume found for this candidate." });
    }

    return await sendResume(candidate, res);
  } catch (error) {
    next(error);
  }
}
