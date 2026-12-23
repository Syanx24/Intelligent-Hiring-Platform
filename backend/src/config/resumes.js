import { randomUUID } from "node:crypto";
import cloudinary, { isCloudinaryConfigured, uploadCloudinaryPdf } from "./cloudinary.js";
import Application from "../models/Application.js";
import Candidate from "../models/Candidate.js";

const prefix = "private:intelligent-hiring/resumes/";
const maxBytes = 2 * 1024 * 1024;

export async function storeResume(fileData, res) {
  const encoded = typeof fileData === "string" &&
    /^data:application\/(?:pdf|octet-stream);base64,([A-Za-z0-9+/]+={0,2})$/.exec(fileData);
  const bytes = encoded && Buffer.from(encoded[1], "base64");
  if (!bytes || bytes.length > maxBytes || bytes.subarray(0, 5).toString() !== "%PDF-" ||
      !bytes.subarray(-1024).includes("%%EOF")) {
    res.status(400).json({ message: "Choose a valid PDF resume up to 2MB." });
    return null;
  }
  if (!isCloudinaryConfigured()) {
    res.status(503).json({ message: "Resume uploads are not configured." });
    return null;
  }
  try {
    const uploaded = await uploadCloudinaryPdf(bytes, {
      folder: "intelligent-hiring/resumes",
      publicId: randomUUID() + ".pdf",
    });
    return { resumeUrl: "private:" + uploaded.public_id, resumeFileSize: bytes.length };
  } catch {
    res.status(502).json({ message: "Could not upload resume. Please try again." });
    return null;
  }
}

// Immutable uploads can be referenced by multiple previously submitted applications.
export async function releaseResume(url) {
  if (!url?.startsWith(prefix)) return;
  try {
    if (await Candidate.exists({ resumeUrl: url }) || await Application.exists({ resumeUrl: url })) return;
    await cloudinary.uploader.destroy(url.slice(8), { resource_type: "raw", type: "authenticated", invalidate: true });
  } catch {
    console.warn("An unused resume needs storage cleanup.");
  }
}

export function visibleApplications(records) {
  return records.map((record) => {
    const view = record.toObject();
    if (view.resumeUrl?.startsWith("private:") || view.resumeUrl?.startsWith("/api/resumes/")) {
      view.resumeUrl = "/api/resumes/application/" + record.id;
    }
    return view;
  });
}

export async function sendResume(record, res) {
  let data = record.resumeData;
  if (record.resumeUrl?.startsWith(prefix)) {
    const signed = cloudinary.url(record.resumeUrl.slice(8), {
      type: "authenticated", resource_type: "raw", sign_url: true, secure: true,
    });
    try {
      const response = await fetch(signed, { signal: AbortSignal.timeout(15000), redirect: "error" });
      if (!response.ok) throw new Error();
      data = Buffer.from(await response.arrayBuffer());
    } catch {
      return res.status(502).json({ message: "Unable to retrieve the stored resume." });
    }
  }
  if (!data) return res.status(404).json({ message: "No stored PDF found." });
  res.type("application/pdf").set("Content-Disposition", "inline; filename=resume.pdf");
  return res.send(data);
}
