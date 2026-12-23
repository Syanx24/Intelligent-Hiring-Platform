import mongoose from "mongoose";
import Application from "../models/Application.js";
import Candidate from "../models/Candidate.js";
import JobDetail from "../models/JobDetail.js";
import { storeResume, sendResume, releaseResume, visibleApplications } from "../config/resumes.js";

export async function createApplication(req, res, next) {
  let uploaded;
  try {
    if (req.user && req.user.role !== "candidate") {
      return res.status(403).json({ message: "Only candidates can submit job applications." });
    }

    const { jobId, name, email, githubUrl, resumeUrl, message } = req.body ?? {};

    if (typeof jobId !== "string" || !mongoose.isValidObjectId(jobId)) {
      return res.status(400).json({ message: "A valid job ID is required." });
    }

    const applicantName = (name || req.user?.name || "").trim();
    const applicantEmail = (req.user?.email || email || "").trim().toLowerCase();
    const applicantGithub = (githubUrl || req.user?.githubUrl || "").trim();
    let applicantResume = (resumeUrl || "").trim();
    if (applicantName.length > 100 || applicantEmail.length > 254) {
      return res.status(400).json({ message: "Invalid applicant details." });
    }

    if (
      !applicantName ||
      !applicantEmail ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(applicantEmail)
    ) {
      return res.status(400).json({ message: "Please provide your name and a valid email address." });
    }

    const job = await JobDetail.findById(jobId);
    if (!job) {
      return res.status(404).json({ message: "This job is no longer available." });
    }

    if (job.status !== "Active") {
      return res.status(409).json({ message: "This job is closed to applications." });
    }

    const priorApplicationQuery = req.user
      ? { job: jobId, $or: [{ candidateUser: req.user._id }, { email: req.user.email }] }
      : { job: jobId, email: applicantEmail };
    if (await Application.exists(priorApplicationQuery)) {
      return res.status(409).json({ message: "You have already applied to this role." });
    }

    let legacyData;
    if (applicantResume.startsWith("data:")) {
      uploaded = await storeResume(applicantResume, res);
      if (!uploaded) return;
      applicantResume = uploaded.resumeUrl;
    } else if (!applicantResume || applicantResume.startsWith("/api/")) {
      if (applicantResume && (!req.user || applicantResume !== req.user.toSafeJSON().resumeUrl)) {
        return res.status(400).json({ message: "Invalid resume reference." });
      }
      applicantResume = req.user?.resumeUrl || "";
      if (applicantResume.startsWith("/api/")) {
        const owner = await Candidate.findById(req.user._id).select("+resumeData");
        legacyData = owner?.resumeData;
        if (!legacyData) return res.status(400).json({ message: "Please upload your resume again." });
      }
    }

    const applicationData = {
      job: jobId,
      name: applicantName,
      email: applicantEmail,
      githubUrl: applicantGithub,
      resumeUrl: applicantResume,
      resumeData: legacyData,
      resumeFileSize: uploaded?.resumeFileSize || legacyData?.length || 0,
      message: (message ?? "").trim(),
      status: "Applied",
    };

    if (req.user) {
      applicationData.candidateUser = req.user._id;
    }

    const application = await Application.create(applicationData);
    // Recheck after the upload and insert so a concurrent close/delete cannot leave a late application.
    if (!await JobDetail.exists({ _id: jobId, status: "Active" })) {
      await application.deleteOne();
      await releaseResume(uploaded?.resumeUrl);
      return res.status(409).json({ message: "This job is no longer available." });
    }
    res.status(201).json({
      message: "Your application has been submitted successfully.",
      applicationId: application.id,
    });
  } catch (error) {
    await releaseResume(uploaded?.resumeUrl);
    if (error.code === 11000) {
      return res.status(409).json({
        message: "You have already applied to this role.",
      });
    }
    next(error);
  }
}

export async function getMyApplications(req, res, next) {
  try {
    // Email alone cannot prove ownership of an anonymous submission.
    const applications = await Application.find({ candidateUser: req.user._id })
      .populate({
        path: "job",
        select: "title company companyColor companyInitials location workplace salary type category createdAt companyUser",
        populate: { path: "companyUser", select: "companyWebsite" },
      })
      .sort({ createdAt: -1 });

    res.json(visibleApplications(applications));
  } catch (error) {
    next(error);
  }
}

export async function getJobApplicants(req, res, next) {
  try {
    const { jobId } = req.params;
    if (!mongoose.isValidObjectId(jobId)) {
      return res.status(400).json({ message: "Invalid job ID." });
    }

    const job = await JobDetail.findById(jobId);
    if (!job) {
      return res.status(404).json({ message: "Job listing not found." });
    }

    // Ownership check
    if (job.companyUser?.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "You are not authorized to view applicants for this role." });
    }

    const applicantRecords = await Application.find({ job: jobId })
      .populate("candidateUser", "name avatarUrl headline githubUrl portfolioUrl skills bio experienceYears")
      .sort({ createdAt: -1 });
    const applicants = visibleApplications(applicantRecords);

    res.json({
      jobTitle: job.title,
      company: job.company,
      totalApplicants: applicants.length,
      applicants,
    });
  } catch (error) {
    next(error);
  }
}

export async function getCompanyApplications(req, res, next) {
  try {
    const jobs = await JobDetail.find({ companyUser: req.user._id }).select("_id title category");
    const applicationRecords = await Application.find({ job: { $in: jobs.map((job) => job._id) } })
      .populate("job", "title company location workplace category type")
      .populate("candidateUser", "name avatarUrl headline githubUrl portfolioUrl skills bio experienceYears location")
      .sort({ createdAt: -1 });
    const applications = visibleApplications(applicationRecords);
    res.json(applications);
  } catch (error) {
    next(error);
  }
}

export async function streamApplicationResume(req, res, next) {
  try {
    const { applicationId } = req.params;
    if (!mongoose.isValidObjectId(applicationId)) {
      return res.status(400).json({ message: "Invalid application ID." });
    }

    const application = await Application.findById(applicationId).select(
      "+resumeData +resumeFileName +resumeFileSize",
    );
    if (!application) return res.status(404).json({ message: "Application not found." });

    const allowed = req.user.role === "candidate"
      ? application.candidateUser?.equals(req.user._id)
      : await JobDetail.exists({ _id: application.job, companyUser: req.user._id });
    if (!allowed) return res.status(403).json({ message: "Access denied." });
    if (!application.resumeData && application.candidateUser &&
        application.resumeUrl === "/api/resumes/user/" + application.candidateUser) {
      const legacy = await Candidate.findById(application.candidateUser).select("+resumeData");
      application.resumeData = legacy?.resumeData;
    }
    return await sendResume(application, res);
  } catch (error) {
    return next(error);
  }
}

export async function updateApplicationStatus(req, res, next) {
  try {
    const { id } = req.params;
    const { status } = req.body ?? {};

    const validStatuses = ["Applied", "Under review", "Interviewing", "Shortlisted", "Accepted", "Rejected"];
    if (!status || !validStatuses.includes(status)) {
      return res.status(400).json({
        message: `Status must be one of: ${validStatuses.join(", ")}`,
      });
    }

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid application ID." });
    }

    const application = await Application.findById(id).populate("job");
    if (!application) {
      return res.status(404).json({ message: "Application not found." });
    }

    // Verify company ownership of the job
    if (
      application.job?.companyUser?.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({ message: "You are not authorized to update this applicant's status." });
    }

    application.status = status;
    await application.save();

    res.json({
      message: `Applicant status updated to ${status}.`,
      application: visibleApplications([application])[0],
    });
  } catch (error) {
    next(error);
  }
}
