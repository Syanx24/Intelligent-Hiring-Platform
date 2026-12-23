const limits = {
  name: 100, email: 254, companyName: 150, companyInitials: 6, companyColor: 40,
  companyLocation: 200, companySize: 100, companyDescription: 10000, position: 150,
  title: 180, description: 20000, category: 120, salary: 120, location: 200,
  headline: 250, bio: 10000, message: 2000, company: 150, workplace: 30, type: 40,
  status: 32, fileName: 255,
};
export function webLink(value) {
  if (typeof value !== "string" || value.length > 2048 || !URL.canParse(value)) return false;
  const url = new URL(value);
  return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password;
}

export function validateFields(req, res, next) {
  const body = req.body ?? {};
  const invalid = (field) => res.status(400).json({ message: "Invalid " + field + "." });
  if (Array.isArray(body) || typeof body !== "object") return invalid("request body");
  for (const [key, max] of Object.entries(limits)) {
    if (body[key] != null && (typeof body[key] !== "string" || body[key].length > max)) return invalid(key);
  }
  for (const field of ["portfolioUrl", "companyWebsite", "githubUrl", "avatarUrl", "companyAvatarUrl", "resumeUrl"]) {
    const value = body[field];
    if (value == null || value === "") continue;
    if (typeof value !== "string") return invalid(field);
    if (field === "resumeUrl" && req.path === "/applications" && value.startsWith("data:")) continue;
    if (field === "resumeUrl" && /^\/api\/resumes\/user\/[a-f0-9]{24}$/i.test(value)) continue;
    if (field === "avatarUrl" && /^\/api\/avatars\/(candidate|company)\/[a-f0-9]{24}$/i.test(value)) continue;
    if (!webLink(value)) return invalid(field);
    if (field === "githubUrl" && !/^https:\/\/(www\.)?github\.com\/[a-z0-9-]{1,39}\/?$/i.test(value.trim())) {
      return invalid("GitHub profile URL");
    }
  }
  for (const key of ["tags", "skills"]) {
    if (body[key] === undefined) continue;
    const values = key === "tags" && typeof body.tags === "string" ? body.tags.split(",") : body[key];
    if (!Array.isArray(values) || values.length > 100 ||
        values.some((item) => typeof item !== "string" || item.length > 100)) return invalid(key);
  }
  if (body.featured !== undefined && typeof body.featured !== "boolean") return invalid("featured");
  if (body.experienceYears != null && (!Number.isFinite(Number(body.experienceYears)) ||
      Number(body.experienceYears) < 0 || Number(body.experienceYears) > 100)) return invalid("experience");
  next();
}
