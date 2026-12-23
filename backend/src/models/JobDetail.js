import mongoose from "mongoose";

const jobDetailSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    company: { type: String, required: true, trim: true },
    companyInitials: { type: String, required: true, trim: true, maxlength: 6 },
    companyColor: { type: String, default: "#059669" },
    companyAvatarUrl: { type: String, trim: true, default: "" },
    location: { type: String, required: true, trim: true },
    workplace: { type: String, enum: ["Remote", "Hybrid", "On-site"], default: "Hybrid" },
    type: {
      type: String,
      enum: ["Full-time", "Part-time", "Internship", "Contract", "Temporary"],
      default: "Full-time",
    },
    category: { type: String, required: true, trim: true },
    salary: { type: String, required: true, trim: true },
    description: { type: String, required: true },
    tags: [{ type: String, trim: true }],
    featured: { type: Boolean, default: false },
    companyUser: { type: mongoose.Schema.Types.ObjectId, ref: "Recruiter" },
    status: { type: String, enum: ["Active", "Closed"], default: "Active" },
  },
  { timestamps: true },
);

jobDetailSchema.index({ companyUser: 1, createdAt: -1 });
jobDetailSchema.index({ status: 1, featured: -1, createdAt: -1 });

export default mongoose.models.JobDetail || mongoose.model("JobDetail", jobDetailSchema);
