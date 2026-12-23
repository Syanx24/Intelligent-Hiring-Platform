import mongoose from "mongoose";
import { releaseResume } from "../config/resumes.js";
import Application from "../models/Application.js";
import JobDetail from "../models/JobDetail.js";

export async function listJobs(req, res, next) {
  try {
    const { search, category, workplace } = req.query;
    if ([category, workplace, search].some((v) => v !== undefined && (typeof v !== "string" || v.length > 200))) {
      return res.status(400).json({ message: "Invalid job search filters." });
    }
    const filter = { status: { $ne: "Closed" } };

    if (category && category !== "All roles") filter.category = category;
    if (workplace) filter.workplace = workplace;
    if (search) {
      const expression = new RegExp(
        search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
        "i",
      );
      filter.$or = [
        { title: expression },
        { company: expression },
        { location: expression },
        { category: expression },
        { tags: expression },
      ];
    }

    const jobs = await JobDetail.find(filter)
      .populate("companyUser", "companyWebsite")
      .sort({ featured: -1, createdAt: -1 });
    res.json(jobs);
  } catch (error) {
    next(error);
  }
}

export async function getJob(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid job ID." });
    }

    const job = await JobDetail.findById(req.params.id).populate("companyUser", "companyWebsite");
    if (!job) return res.status(404).json({ message: "Job not found." });
    res.json(job);
  } catch (error) {
    next(error);
  }
}

export async function getMyCompanyJobs(req, res, next) {
  try {
    const jobs = await JobDetail.find({ companyUser: req.user._id }).sort({ createdAt: -1 });

    const counts = await Application.aggregate([
      { $match: { job: { $in: jobs.map((job) => job._id) } } },
      { $group: { _id: "$job", total: { $sum: 1 } } },
    ]);
    const totals = new Map(counts.map((entry) => [String(entry._id), entry.total]));
    res.json(jobs.map((job) => ({ ...job.toObject(), applicantCount: totals.get(job.id) || 0 })));
  } catch (error) {
    next(error);
  }
}

export async function createJob(req, res, next) {
  try {
    const missingProfileFields = [
      ["name", "full name"],
      ["position", "position at company"],
      ["avatarUrl", "personal profile photo"],
      ["companyName", "company name"],
      ["companyWebsite", "company website"],
      ["companyLocation", "headquarters location"],
      ["companySize", "company size"],
      ["companyDescription", "company mission and culture"],
    ]
      .filter(([field]) => !String(req.user?.[field] || "").trim())
      .map(([, label]) => label);
    if (missingProfileFields.length) {
      return res.status(400).json({
        message: `Complete your recruiter profile before posting a job: ${missingProfileFields.join(", ")}.`,
      });
    }

    const {
      title,
      location,
      workplace = "Remote",
      type = "Full-time",
      category,
      salary,
      description,
      tags = [],
      featured = false,
    } = req.body ?? {};

    if (!title || !category || !salary || !description) {
      return res.status(400).json({
        message: "Title, category, salary range, and description are required.",
      });
    }

    const companyName = req.user.companyName || req.user.name || "Engineering Team";
    const initials = req.user.companyInitials || companyName.slice(0, 4).toUpperCase();
    const color = req.user.companyColor || "#059669";
    const loc = location || req.user.companyLocation || "Remote";
    const avatar = req.user.avatarUrl || "";

    const job = await JobDetail.create({
      title: title.trim(),
      company: companyName.trim(),
      companyInitials: initials.trim(),
      companyColor: color,
      companyAvatarUrl: avatar.trim(),
      location: loc.trim(),
      workplace,
      type,
      category: category.trim(),
      salary: salary.trim(),
      description: description.trim(),
      tags: Array.isArray(tags) ? tags : typeof tags === "string" ? tags.split(",").map((t) => t.trim()).filter(Boolean) : [],
      featured: Boolean(featured),
      companyUser: req.user._id,
      status: "Active",
    });

    res.status(201).json({
      message: "Job listing created successfully.",
      job,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateJob(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid job ID." });
    }

    const job = await JobDetail.findById(req.params.id);
    if (!job) {
      return res.status(404).json({ message: "Job not found." });
    }

    // Ownership check
    if (job.companyUser?.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "You are not authorized to edit this job listing." });
    }

    const body = req.body ?? {};
    if (body.title !== undefined) job.title = String(body.title).trim();
    job.company = req.user.companyName || job.company;
    job.companyInitials = req.user.companyInitials || job.companyInitials;
    job.companyColor = req.user.companyColor || job.companyColor;
    job.companyAvatarUrl = req.user.avatarUrl || "";
    if (body.location !== undefined) job.location = String(body.location).trim();
    if (body.workplace !== undefined) job.workplace = body.workplace;
    if (body.type !== undefined) job.type = body.type;
    if (body.category !== undefined) job.category = String(body.category).trim();
    if (body.salary !== undefined) job.salary = String(body.salary).trim();
    if (body.description !== undefined) job.description = String(body.description).trim();
    if (body.status !== undefined) job.status = body.status;
    if (body.featured !== undefined) job.featured = Boolean(body.featured);
    if (body.tags !== undefined) {
      job.tags = Array.isArray(body.tags)
        ? body.tags
        : typeof body.tags === "string"
        ? body.tags.split(",").map((t) => t.trim()).filter(Boolean)
        : [];
    }

    await job.save();

    res.json({
      message: "Job listing updated successfully.",
      job,
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteJob(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid job ID." });
    }

    const job = await JobDetail.findById(req.params.id);
    if (!job) {
      return res.status(404).json({ message: "Job not found." });
    }

    // Ownership check
    if (job.companyUser?.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "You are not authorized to delete this job listing." });
    }

    await JobDetail.findByIdAndDelete(req.params.id);
    // Delete associated applications
    const resumes = await Application.distinct("resumeUrl", { job: job._id, resumeUrl: /^private:/ });
    await Application.deleteMany({ job: job._id });
    for (const url of resumes) await releaseResume(url);

    res.json({ message: "Job listing and associated applications deleted successfully." });
  } catch (error) {
    next(error);
  }
}
