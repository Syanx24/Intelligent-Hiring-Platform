import { Router } from "express";
import {
  createApplication,
  getJobApplicants,
  getCompanyApplications,
  getMyApplications,
  streamApplicationResume,
  updateApplicationStatus,
} from "../controllers/applicationController.js";
import {
  exchangeGithubGrant,
  getGithubAuthStatus,
  githubAuthCallback,
  initiateGithubAuth,
  login,
  register,
} from "../controllers/auth.js";
import {
  getCandidate,
  removeCandidateResume,
  streamCandidateResume,
  updateCandidateProfile,
  uploadCandidateResume,
} from "../controllers/candidateController.js";
import {
  removeAvatar,
  streamAvatar,
  uploadAvatar,
} from "../controllers/avatarController.js";
import {
  createJob,
  deleteJob,
  getJob,
  getMyCompanyJobs,
  listJobs,
  updateJob,
} from "../controllers/jobDetailController.js";
import {
  getRecruiter,
  updateRecruiterProfile,
} from "../controllers/recruiterController.js";
import { authRequired, optionalAuth, roleRequired } from "../middleware/auth.js";
import { getGithubSummary } from "../controllers/githubSummaryController.js";
import {
  aboutImagesAdminRequired,
  deleteAboutImage,
  listAboutImages,
  uploadAboutImage,
  verifyAboutImagesAdmin,
} from "../controllers/aboutImageController.js";
import {
  createPlan,
  listPlans,
  updatePlanCompletion,
} from "../features/improvement/controller.js";

import { validateFields } from "../middleware/validate.js";

const router = Router();
router.use(validateFields);

// Service health endpoint.
router.get("/health", (_req, res) => res.json({ status: "ok" }));

// About Us images are public to read; upload and delete require the admin password.
router.get("/about/images", listAboutImages);
router.post("/about/images/admin/verify", aboutImagesAdminRequired, verifyAboutImagesAdmin);
router.post("/about/images", aboutImagesAdminRequired, uploadAboutImage);
router.delete("/about/images/:id", aboutImagesAdminRequired, deleteAboutImage);

// Route shared account endpoints to the controller for the signed-in role.
function accountController(req, res, next, candidateController, recruiterController) {
  const handler = req.user?.role === "candidate" ? candidateController : recruiterController;
  return handler(req, res, next);
}

// Authentication and account profile routes.
router.post("/auth/register", register);
router.post("/auth/login", login);
router.get("/auth/github", initiateGithubAuth);
router.get("/auth/github/callback", githubAuthCallback);
router.post("/auth/github/exchange", exchangeGithubGrant);
router.get("/auth/github/status", getGithubAuthStatus);

router.get(
  "/auth/me",
  authRequired,
  (req, res, next) => accountController(req, res, next, getCandidate, getRecruiter),
);
router.put(
  "/auth/profile",
  authRequired,
  (req, res, next) => accountController(req, res, next, updateCandidateProfile, updateRecruiterProfile),
);
router.post("/auth/upload-avatar", authRequired, uploadAvatar);
router.delete("/auth/avatar", authRequired, removeAvatar);
router.post("/auth/upload-resume", authRequired, roleRequired("candidate"), uploadCandidateResume);
router.delete("/auth/resume", authRequired, roleRequired("candidate"), removeCandidateResume);
router.get("/github-summary", authRequired, getGithubSummary);

// Public profile avatar streaming routes.
router.get("/avatars/:role/:id", streamAvatar);
router.get("/avatars/:id", streamAvatar);

// Public job browsing and recruiter-only job management.
// Keep the static recruiter path before the dynamic job ID route.
router.get("/jobs", listJobs);
router.get("/jobs/company/my-jobs", authRequired, roleRequired("company"), getMyCompanyJobs);
router.post("/jobs", authRequired, roleRequired("company"), createJob);
router.put("/jobs/:id", authRequired, roleRequired("company"), updateJob);
router.delete("/jobs/:id", authRequired, roleRequired("company"), deleteJob);
router.get("/jobs/:id", getJob);

// Candidate applications and recruiter applicant-management routes.
router.post("/applications", optionalAuth, createApplication);
router.get("/applications/candidate/my-applications", authRequired, roleRequired("candidate"), getMyApplications);
router.get("/applications/company/job/:jobId", authRequired, roleRequired("company"), getJobApplicants);
router.get("/applications/company/all", authRequired, roleRequired("company"), getCompanyApplications);
router.patch("/applications/:id/status", authRequired, roleRequired("company"), updateApplicationStatus);

// Require a valid session even for legacy resume links.
router.use("/resumes", authRequired);
router.get("/resumes/user/:candidateId", streamCandidateResume);
router.get("/resumes/application/:applicationId", streamApplicationResume);
router.get("/resumes/:id", (req, res, next) => {
  req.params.applicationId = req.params.id;
  return streamApplicationResume(req, res, next);
});

// Improvement-plan feature routes.
router.get("/improvement-plans", listPlans);
router.post("/improvement-plans", createPlan);
router.patch("/improvement-plans/:id", authRequired, (req, res, next) => {
  const admins = (process.env.ROADMAP_ADMIN_IDS || "").split(",").map((id) => id.trim());
  if (!admins.includes(req.user.id)) {
    return res.status(403).json({ message: "Only a roadmap administrator can change completion." });
  }
  return updatePlanCompletion(req, res, next);
});

export default router;
