import ContributionField from "../components/ContributionField.jsx";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Briefcase,
  Clock,
  Code2,
  Github,
  MapPin,
  PlayCircle,
  Search,
} from "lucide-react";

import AuthModal from "../components/AuthModal.jsx";
import Footer from "../components/Footer.jsx";
import Header from "../components/Header.jsx";
import { ApplicationModal, JobDetailsModal } from "../components/candidate/JobModals.jsx";
import { CompanyMark, timeAgo } from "../components/candidate/jobUtils.jsx";
import Improvement from "../features/improvements/Improvement.jsx";
import { clearStoredAuth, getStoredUser, requestJson, setStoredAuth } from "../service/apiClient.js";
import { submitApplication } from "../service/application/jobApplicationAPI.js";
import { getJobs } from "../service/JobList/jobListAPI.js";

// Demo candidates for the Interactive Live Profile Scanner
const DEMO_CANDIDATES = [
  {
    id: "alex",
    handle: "alex-rivera",
    name: "Alex Rivera",
    role: "Staff Eng",
    location: "San Francisco, CA",
    avatar:
      "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80",
    score: 98,
    tier: "Top 0.5% Signal",
    summary: "Staff-Level Code Craft",
    metrics: {
      prThoroughness: "96%",
      prNote: "4.2 notes/PR",
      astCraft: "98%",
      astNote: "Zero debt anti-patterns",
      ghostFilter: "42 bots",
      ghostNote: "Fluff filtered",
    },
    languages: [
      { name: "Rust", pct: 65, color: "#3525cd" },
      { name: "TypeScript", pct: 25, color: "#6063ee" },
      { name: "Go", pct: 10, color: "#58677b" },
    ],
    cadence: "+34% vs peers",
    sparkPoints: "M2 16 L15 11 L30 14 L45 5 L60 12 L75 4 L90 7 L98 2",
    sampleSnippet: `// Zero-allocation async ring buffer driver
pub async fn poll_transmit(&mut self, cx: &mut Context<'_>) -> Poll<Result<usize>> {
    let mut guard = ready!(self.buffer.poll_lock(cx))?;
    guard.flush_unpinned()
}`,
  },
  {
    id: "elena",
    handle: "elena-rs",
    name: "Elena Rostova",
    role: "Systems Core",
    location: "Berlin, Germany",
    avatar:
      "https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&auto=format&fit=crop&q=80",
    score: 96,
    tier: "Top 1% Signal",
    summary: "Kernel & eBPF Observability",
    metrics: {
      prThoroughness: "97%",
      prNote: "5.1 notes/PR",
      astCraft: "97%",
      astNote: "Formal specs verified",
      ghostFilter: "58 bots",
      ghostNote: "CI passes filtered",
    },
    languages: [
      { name: "Go", pct: 70, color: "#3525cd" },
      { name: "Rust", pct: 20, color: "#6063ee" },
      { name: "C++", pct: 10, color: "#58677b" },
    ],
    cadence: "+42% vs peers",
    sparkPoints: "M2 18 L15 14 L30 10 L45 8 L60 6 L75 7 L90 3 L98 1",
    sampleSnippet: `// eBPF kernel memory ring collector
func (p *Probe) AttachRingBuffer(ctx context.Context) error {
    rb, err := ringbuf.NewReader(p.bpfSpec.Maps["events"])
    if err != nil { return fmt.Errorf("rb init: %w", err) }
    defer rb.Close()
    return nil
}`,
  },
  {
    id: "david",
    handle: "dkim-cloud",
    name: "David Kim",
    role: "Senior+ Arch",
    location: "Seattle, WA",
    avatar:
      "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80",
    score: 91,
    tier: "Top 3% Signal",
    summary: "Distributed Web Performance",
    metrics: {
      prThoroughness: "92%",
      prNote: "3.8 notes/PR",
      astCraft: "94%",
      astNote: "Clean boundary decoupling",
      ghostFilter: "35 bots",
      ghostNote: "Dependabot filtered",
    },
    languages: [
      { name: "TypeScript", pct: 60, color: "#3525cd" },
      { name: "Rust", pct: 25, color: "#6063ee" },
      { name: "React", pct: 15, color: "#58677b" },
    ],
    cadence: "+28% vs peers",
    sparkPoints: "M2 17 L15 13 L30 15 L45 9 L60 11 L75 6 L90 5 L98 3",
    sampleSnippet: `// WASM-accelerated diff engine
export function computeVirtualTree(prev: ASTNode, next: ASTNode): Patch[] {
  return wasmModule.reconcile(prev.ptr, next.ptr);
}`,
  },
  {
    id: "marcus",
    handle: "mvance-core",
    name: "Marcus Vance",
    role: "ML Platform",
    location: "New York, NY",
    avatar:
      "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80",
    score: 87,
    tier: "Top 5% Signal",
    summary: "Distributed PyTorch Infra",
    metrics: {
      prThoroughness: "89%",
      prNote: "3.5 notes/PR",
      astCraft: "91%",
      astNote: "Clean CUDA wrappers",
      ghostFilter: "29 bots",
      ghostNote: "Auto-format filtered",
    },
    languages: [
      { name: "Python", pct: 65, color: "#3525cd" },
      { name: "PyTorch", pct: 25, color: "#6063ee" },
      { name: "CUDA", pct: 10, color: "#58677b" },
    ],
    cadence: "+19% vs peers",
    sparkPoints: "M2 19 L15 15 L30 16 L45 12 L60 10 L75 9 L90 7 L98 5",
    sampleSnippet: `// Custom kernel allocation hook
@torch.inference_mode()
def execute_tensor_pipeline(tensor: torch.Tensor, stream: Stream) -> torch.Tensor:
    with torch.cuda.stream(stream):
        return custom_cuda.fast_gemm(tensor)`,
  },
];

const JOB_CATEGORIES = [
  "All roles",
  "Full Stack",
  "Backend",
  "Frontend",
  "AI / Systems",
  "DevOps",
];

function DemoAvatar({ candidate }) {
  const [failed, setFailed] = useState(false);
  return (
    <span aria-hidden="true" className="demo-avatar h-14 w-14">
      {candidate.name.split(" ").map(part => part[0]).join("")}
      {!failed && <img src={candidate.avatar} alt="" onError={() => setFailed(true)} />}
    </span>
  );
}

export default function LandingPage() {
  const navigate = useNavigate();

  // Auth & User State
  const [auth, setAuth] = useState({ isOpen: false, role: "candidate", oauthError: "" });
  const [currentUser, setCurrentUser] = useState(() => getStoredUser());

  // Interactive Scanner State
  const [activeCandidateId, setActiveCandidateId] = useState("alex");
  const [hiring, setHiring] = useState(false);
  const [showCode, setShowCode] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [scanStep, setScanStep] = useState("");

  // Job Catalog State
  const [jobs, setJobs] = useState([]);
  const [loadingJobs, setLoadingJobs] = useState(true);
  const [jobsError, setJobsError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All roles");
  const [selectedWorkplace, setSelectedWorkplace] = useState("All");

  // Job Modal State
  const [selectedJob, setSelectedJob] = useState(null);
  const [applyJob, setApplyJob] = useState(null);
  const [applyStatus, setApplyStatus] = useState("idle");
  const [applyError, setApplyError] = useState("");

  const activeCandidate = useMemo(
    () => DEMO_CANDIDATES.find((c) => c.id === activeCandidateId) || DEMO_CANDIDATES[0],
    [activeCandidateId],
  );

  const handleAuthSuccess = (user) => {
    setCurrentUser(user);
    navigate(user.role === "candidate" ? "/candidate" : "/recruiter", { replace: true });
  };

  // Exchange the one-time GitHub code using this tab’s verifier.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = new URLSearchParams(window.location.hash.slice(1)).get("oauth_code");
    const oauthError = params.get("oauth_error");

    if (code) {
      window.history.replaceState({}, document.title, window.location.pathname);
      const verifier = sessionStorage.getItem("github_verifier");
      sessionStorage.removeItem("github_verifier");
      requestJson("/api/auth/github/exchange", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, verifier }),
      }).then(({ token, user }) => {
        setStoredAuth(token, user);
        handleAuthSuccess(user);
      }).catch((error) => setAuth({ isOpen: true, role: "candidate", oauthError: error.message }));
    } else if (oauthError) {
      window.history.replaceState({}, document.title, window.location.pathname);
      setAuth({ isOpen: true, role: "candidate", oauthError });
    }
  }, []);

  // Fetch Jobs on Mount
  useEffect(() => {
    const controller = new AbortController();
    setLoadingJobs(true);

    getJobs({}, { signal: controller.signal })
      .then((data) => {
        setJobs(Array.isArray(data) ? data : data.jobs || []);
        setJobsError("");
      })
      .catch((err) => {
        if (err.name !== "AbortError") {
          setJobsError(err.message || "Could not load jobs");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingJobs(false);
      });

    return () => controller.abort();
  }, []);

  // Filter Jobs
  const filteredJobs = useMemo(() => {
    return jobs.filter((job) => {
      const matchSearch =
        !searchQuery ||
        job.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        job.company?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        job.tags?.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchCategory =
        selectedCategory === "All roles" ||
        job.category?.toLowerCase() === selectedCategory.toLowerCase();

      const matchWorkplace =
        selectedWorkplace === "All" ||
        job.workplace?.toLowerCase() === selectedWorkplace.toLowerCase();

      return matchSearch && matchCategory && matchWorkplace;
    });
  }, [jobs, searchQuery, selectedCategory, selectedWorkplace]);

  // Simulated Telemetry Scan
  const runLiveSimulation = () => {
    setIsScanning(true);
    setScanStep("Reading the sample project…");

    setTimeout(() => {
      setScanStep("Checking commit activity…");
    }, 700);

    setTimeout(() => {
      setScanStep("Reviewing sample pull requests…");
    }, 1400);

    setTimeout(() => {
      setScanStep("Simulation complete");
      setIsScanning(false);
    }, 2100);
  };

  // Submit Job Application Handler
  const handleApplicationSubmit = async (e) => {
    e.preventDefault();
    if (!applyJob) return;

    setApplyStatus("submitting");
    setApplyError("");

    const formData = new FormData(e.target);
    const payload = {
      jobId: applyJob._id,
      name: formData.get("name"),
      email: formData.get("email"),
      githubUrl: formData.get("githubUrl"),
      resumeUrl: formData.get("resumeUrl") || "",
      coverNote: formData.get("coverNote") || "",
    };

    try {
      await submitApplication(payload);
      setApplyStatus("success");
    } catch (err) {
      setApplyError(err.message || "Failed to submit application. Please try again.");
      setApplyStatus("error");
    }
  };

  return (
    <div className="site-shell public-home min-h-screen w-full overflow-x-clip antialiased selection:bg-[#4f46e5] selection:text-white">
      {/* 1. Brand Header */}
      <Header
        user={currentUser}
        onOpenAuth={(role) => setAuth({ isOpen: true, role, oauthError: "" })}
        onProfileClick={() => navigate(currentUser?.role === "company" ? "/recruiter" : "/candidate")}
        onLogout={() => {
          clearStoredAuth();
          setCurrentUser(null);
        }}
      />

      <main id="home" className="flex flex-col items-center">
        {/* ==========================================================================
            2. HERO SECTION
            ========================================================================== */}
        <section className="landing-intro" aria-labelledby="intro-heading">
          <div className="intro-layout">
            <div className="intro-copy">
              <div className="audience" role="group" aria-label="Choose your view">
                <button type="button" aria-pressed={!hiring} onClick={() => setHiring(false)}>I’m looking for work</button>
                <button type="button" aria-pressed={hiring} onClick={() => setHiring(true)}>I’m hiring</button>
              </div>
              <div key={String(hiring)} className="intro-message" aria-live="polite">
                <h1 id="intro-heading">{hiring ? <>Hire for what<br /><span>they build.</span></> : <>Let your code<br /><span>do the talking.</span></>}</h1>
                <p>{hiring ? "Post an opening and explore the projects behind each application alongside the candidate’s résumé." : "Bring your GitHub projects into your applications. Show hiring teams the work you’re proud of."}</p>
                <div className="intro-actions">
                  <button type="button" onClick={() => setAuth({ isOpen: true, role: hiring ? "company" : "candidate", oauthError: "" })}>
                    {hiring ? <Briefcase size={18} /> : <Github size={19} />}
                    {hiring ? "Start hiring" : "Analyze GitHub profile"}
                  </button>
                  <a href={hiring ? "#scanner" : "#catalog"}>{hiring ? "Explore a sample" : <span><span className="long-action">Browse </span><span className="capitalize sm:normal-case">open</span> roles</span>} <ArrowRight size={17} /></a>
                </div>
              </div>
            </div>
            <ContributionField hiring={hiring} />
          </div>
        </section>

        <section id="scanner" aria-labelledby="scanner-title">
          <div className="scanner-heading">
            <div>
              <h2 id="scanner-title">Inside a developer profile</h2>
              <p>Switch profiles to explore sample code and simulated results.</p>
            </div>
            <button className="run-demo" type="button" disabled={isScanning} onClick={runLiveSimulation}>
              <PlayCircle size={17} /> {isScanning ? "Scanning…" : "Run simulation"}
            </button>
          </div>
          <div className="profile-lab">
            <div className="scanner-profiles" role="group" aria-label="Sample profiles">
              {DEMO_CANDIDATES.map(cand => (
                <button key={cand.id} type="button" disabled={isScanning} aria-pressed={activeCandidateId === cand.id}
                  onClick={() => { setActiveCandidateId(cand.id); setScanStep(""); }}>
                  <DemoAvatar candidate={cand} />
                  <span>{cand.name}<small>{cand.role}</small></span>
                  <ArrowRight size={16} />
                </button>
              ))}
            </div>
            <div className="lab-screen" key={activeCandidate.id}>
              <div className="lab-strip">
                <span><Github size={16}/> {activeCandidate.handle}</span>
                <div role="group" aria-label="Profile detail">
                  <button type="button" aria-pressed={!showCode} onClick={() => setShowCode(false)}>Overview</button>
                  <button type="button" aria-pressed={showCode} onClick={() => setShowCode(true)}>Code</button>
                </div>
              </div>
              {showCode ? <pre><code>{activeCandidate.sampleSnippet}</code></pre> : (
                <div className="lab-data">
                  <h3>{activeCandidate.summary}</h3>
                  <p>{activeCandidate.location} · Demo score {activeCandidate.score}/100 · {activeCandidate.tier}</p>
                  <div className="lab-metrics">
                    <div>PR thoroughness<b>{activeCandidate.metrics.prThoroughness}</b><small>{activeCandidate.metrics.prNote}</small></div>
                    <div>Code quality<b>{activeCandidate.metrics.astCraft}</b><small>{activeCandidate.metrics.astNote}</small></div>
                    <div>Commits filtered<b>{activeCandidate.metrics.ghostFilter}</b><small>{activeCandidate.metrics.ghostNote}</small></div>
                    <div>30-day activity<svg viewBox="0 0 100 20" width="100" height="34"><path d={activeCandidate.sparkPoints} stroke="currentColor" fill="none" strokeWidth="2"/></svg><small>{activeCandidate.cadence}</small></div>
                  </div>
                  <div className="lab-languages">{activeCandidate.languages.map(({name,pct}) => <span key={name} style={{flexGrow:pct}}>{name} {pct}%</span>)}</div>
                </div>
              )}
              <div className="scan-step" role="status">{scanStep}</div>
            </div>
          </div>
        </section>

        {/* ==========================================================================
            4. LIVE JOB CATALOG (Real API Integration from Stitch)
            ========================================================================== */}
        <section id="catalog" className="w-full max-w-5xl px-4 py-12 sm:px-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#e2e8f0] pb-6">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full border border-[#e2e8f0] bg-white px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#4f46e5]">
                <Briefcase size={12} />
                <span>Job board</span>
              </div>
              <h2 className="mt-1.5 font-sans text-2xl sm:text-3xl font-bold tracking-tight text-[#101114]">
                Open engineering roles
              </h2>
              <p className="mt-1 text-sm text-[#475569]">
                Search by role, company, or technology.
              </p>
            </div>

            {/* Quick Count Badge */}
            <div className="flex items-center gap-2 font-mono text-[12px] text-[#475569]">
              <span className="flex h-2 w-2 rounded-full bg-emerald-500" />
              <span>{filteredJobs.length} live opportunities available</span>
            </div>
          </div>

          {/* Search & Category Filter Controls */}
          <div className="mt-6 flex flex-col gap-4">
            {/* Search Input Bar */}
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#58677b]" />
                <input
                  type="text"
                  aria-label="Search open roles"
                  placeholder="Role, company, or technology"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full rounded-xl border border-[#e2e8f0] bg-white py-2.5 pl-10 pr-4 text-[13px] text-[#101114] outline-none shadow-xs transition-all placeholder:text-[#a1a1aa] focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/10"
                />
              </div>

              {/* Workplace Filter Buttons */}
              <div className="flex rounded-xl border border-[#e2e8f0] bg-white p-1 shadow-xs">
                {["All", "Remote", "Hybrid", "On-site"].map((w) => (
                  <button
                    key={w}
                    aria-pressed={selectedWorkplace === w}
                    type="button"
                    onClick={() => setSelectedWorkplace(w)}
                    className={`rounded-lg px-3 py-1.5 text-[11px] font-medium transition-all ${
                      selectedWorkplace === w
                        ? "bg-[#101114] text-white shadow-xs font-semibold"
                        : "text-[#58677b] hover:text-[#101114]"
                    }`}
                  >
                    {w}
                  </button>
                ))}
              </div>
            </div>

            {/* Category Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-nowrap scrollbar-none">
              {JOB_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  aria-pressed={selectedCategory === cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`rounded-full px-3.5 py-1.5 text-[12px] font-medium transition-all ${
                    selectedCategory === cat
                      ? "bg-[#101114] text-white shadow-xs font-semibold"
                      : "border border-[#e2e8f0] bg-white text-[#475569] hover:border-[#101114] hover:text-[#101114]"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Job Card Stream */}
          <div className="mt-6 flex flex-col gap-3.5">
            {loadingJobs ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-[#e2e8f0] bg-white p-12 text-center">
                <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#4f46e5] border-t-transparent" />
                <span className="mt-3 font-mono text-[12px] text-[#58677b]">
                  Loading deterministic job stream...
                </span>
              </div>
            ) : jobsError ? (
              <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center text-[13px] text-red-700">
                <p>Failed to load jobs: {jobsError}</p>
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="mt-2 rounded-lg bg-red-600 px-3 py-1 font-mono text-[11px] text-white"
                >
                  Retry
                </button>
              </div>
            ) : filteredJobs.length === 0 ? (
              <div className="rounded-2xl border border-[#e2e8f0] bg-white p-10 text-center">
                <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-[#f1f5f9] text-[#58677b]">
                  <Search size={18} />
                </div>
                <h3 className="mt-2 font-sans text-[15px] font-semibold text-[#101114]">
                  No matching roles found
                </h3>
                <p className="mt-1 text-[13px] text-[#58677b]">
                  Try clearing your search query or switching to another category.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setSelectedCategory("All roles");
                    setSelectedWorkplace("All");
                  }}
                  className="mt-3 rounded-lg border border-[#e2e8f0] bg-[#f1f5f9] px-3.5 py-1.5 font-mono text-[11px] font-medium text-[#101114]"
                >
                  Reset all filters
                </button>
              </div>
            ) : (
              filteredJobs.map((job) => (
                <article
                  key={job._id || job.id}
                  className="group relative overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs transition-all hover:border-[#101114]/30 hover:shadow-sm"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    {/* Company Logo & Details */}
                    <div className="flex items-start gap-3.5 min-w-0 flex-1">
                      <CompanyMark job={job} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-sans text-[16px] font-semibold text-[#101114] group-hover:text-[#4f46e5] transition-colors truncate">
                            {job.title}
                          </span>
                          <span className="rounded-full bg-[#f1f5f9] px-2 py-0.5 font-mono text-[10px] font-medium text-[#475569] border border-[#e2e8f0]/60">
                            {job.workplace || "Remote"}
                          </span>
                        </div>

                        {/* Company & Meta info */}
                        <div className="mt-1 flex items-center gap-2 flex-wrap text-[12px] text-[#475569]">
                          <span className="font-medium text-[#101114]">{job.company}</span>
                          <span className="text-[#d4d4d8]">•</span>
                          <span className="flex items-center gap-1">
                            <MapPin size={12} className="text-[#58677b]" />
                            <span>{job.location || "Remote"}</span>
                          </span>
                          {job.salary && (
                            <>
                              <span className="text-[#d4d4d8]">•</span>
                              <span className="font-semibold text-emerald-600 font-mono text-[11px]">
                                {job.salary}
                              </span>
                            </>
                          )}
                        </div>

                        {/* Rubric Description */}
                        {job.description && (
                          <p className="mt-2 text-[13px] leading-relaxed text-[#58677b] line-clamp-2">
                            {job.description}
                          </p>
                        )}

                        {/* Skill Tags */}
                        {job.tags && job.tags.length > 0 && (
                          <div className="mt-3 flex items-center gap-1.5 flex-wrap">
                            {job.tags.map((tag, idx) => (
                              <span
                                key={idx}
                                className="rounded-md border border-[#e2e8f0]/60 bg-[#f1f5f9] px-2 py-0.5 font-mono text-[10px] text-[#475569]"
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-2 shrink-0 pt-2 sm:pt-0 border-t border-[#e2e8f0]/50 sm:border-t-0">
                      <span className="font-mono text-[11px] text-[#58677b] flex items-center gap-1">
                        <Clock size={12} />
                        <span>{timeAgo(job.createdAt)}</span>
                      </span>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedJob(job)}
                          className="rounded-lg border border-[#e2e8f0] bg-white px-3 py-1.5 text-[12px] font-medium text-[#101114] shadow-2xs hover:bg-[#f1f5f9] transition-colors"
                        >
                          Details
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (!currentUser) {
                              setAuth({ isOpen: true, role: "candidate", oauthError: "" });
                            } else {
                              setApplyJob(job);
                              setApplyStatus("idle");
                              setApplyError("");
                            }
                          }}
                          className="rounded-lg bg-[#101114] px-3.5 py-1.5 text-[12px] font-semibold text-white shadow-xs hover:bg-[#27272a] active:scale-95 transition-all"
                        >
                          Apply
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              ))
            )}
          </div>
        </section>


        {/* ==========================================================================
            6. COMPARISON MATRIX (How HireMe supports hiring teams)
            ========================================================================== */}
        <section id="comparison" className="w-full max-w-5xl px-4 py-8 sm:px-6">
          <div className="text-left mb-6">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#4f46e5]">
              Why Teams Switch
            </span>
            <h2 className="mt-1 font-sans text-2xl sm:text-3xl font-bold tracking-tight text-[#101114]">
              Traditional Hiring vs. HireMe NexTech99
            </h2>
            <p className="mt-1 text-sm text-[#475569]">
              See how a developer’s projects can guide your review.
            </p>
          </div>

          <div className="overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white p-4 sm:p-6 shadow-xs flex flex-col gap-3">
            {/* Comparison Row 1 */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-[#e2e8f0]/70 bg-[#f1f5f9]/60 p-4">
              <div>
                <span className="flex items-center gap-1.5 font-mono text-[11px] font-semibold text-rose-600">
                  <span>✕</span> Traditional Hiring
                </span>
                <p className="mt-1 text-[13px] font-medium text-[#101114]">
                  60-minute LeetCode binary tree puzzles and algorithmic trivia
                </p>
              </div>
              <div className="border-t sm:border-t-0 sm:border-l border-[#e2e8f0] pt-3 sm:pt-0 sm:pl-4">
                <span className="flex items-center gap-1.5 font-mono text-[11px] font-semibold text-[#4f46e5]">
                  <span>✓</span> HireMe NexTech99
                </span>
                <p className="mt-1 text-[13px] font-semibold text-[#101114]">
                  Public repositories, languages, and recent activity in one view
                </p>
              </div>
            </div>

            {/* Comparison Row 2 */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-[#e2e8f0]/70 bg-[#f1f5f9]/60 p-4">
              <div>
                <span className="flex items-center gap-1.5 font-mono text-[11px] font-semibold text-rose-600">
                  <span>✕</span> Resume Screening
                </span>
                <p className="mt-1 text-[13px] font-medium text-[#101114]">
                  Keyword stuffing, buzzword inflation, and unverifiable claims
                </p>
              </div>
              <div className="border-t sm:border-t-0 sm:border-l border-[#e2e8f0] pt-3 sm:pt-0 sm:pl-4">
                <span className="flex items-center gap-1.5 font-mono text-[11px] font-semibold text-[#4f46e5]">
                  <span>✓</span> Project review
                </span>
                <p className="mt-1 text-[13px] font-semibold text-[#101114]">
                  Repository links for reviewing contributions and code
                </p>
              </div>
            </div>

            {/* Comparison Row 3 */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-[#e2e8f0]/70 bg-[#f1f5f9]/60 p-4">
              <div>
                <span className="flex items-center gap-1.5 font-mono text-[11px] font-semibold text-rose-600">
                  <span>✕</span> Outcome
                </span>
                <p className="mt-1 text-[13px] font-medium text-[#101114]">
                  Limited context for follow-up questions
                </p>
              </div>
              <div className="border-t sm:border-t-0 sm:border-l border-[#e2e8f0] pt-3 sm:pt-0 sm:pl-4">
                <span className="flex items-center gap-1.5 font-mono text-[11px] font-semibold text-[#4f46e5]">
                  <span>✓</span> Outcome
                </span>
                <p className="mt-1 text-[13px] font-semibold text-[#101114]">
                  Interview questions grounded in the candidate’s projects
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ==========================================================================
            7. RECRUITER OVERVIEW
            ========================================================================== */}
        <section className="w-full max-w-5xl px-4 py-8 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-5 border-y border-slate-200 py-8">
            <div>
              <h3 className="text-xl font-semibold tracking-tight">Hiring developers?</h3>
              <p className="mt-1 text-slate-600">Post openings, review applications, and shortlist candidates in your recruiter workspace.</p>
            </div>
            <button type="button" className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm font-semibold hover:text-indigo-700"
              onClick={() => setAuth({ isOpen: true, role: "company", oauthError: "" })}>
              For recruiters <ArrowRight size={16} />
            </button>
          </div>
        </section>

        {/* ==========================================================================
            8. BOTTOM CONVERSION CTA BANNER
            ========================================================================== */}
        <section className="w-full max-w-5xl px-4 py-12 sm:px-6">
          <div className="flex flex-col items-start rounded-2xl border border-[#e2e8f0] bg-white p-8 sm:p-12 shadow-md">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[#4f46e5] font-mono text-xl font-bold text-white shadow-sm">
              <Code2 size={24} />
            </div>
            <h2 className="font-sans text-2xl sm:text-3xl font-bold tracking-tight text-[#101114]">
              Show teams what you build.
            </h2>
            <p className="mt-2 max-w-md text-sm text-[#475569] leading-relaxed">
              Connect your GitHub profile and share your work with hiring teams.
            </p>
            <div className="mt-6 flex flex-col items-start gap-2">
              <button
                type="button"
                onClick={() => setAuth({ isOpen: true, role: "candidate", oauthError: "" })}
                className="flex items-center gap-2 rounded-lg bg-indigo-600 px-6 py-3.5 text-[14px] font-semibold text-white shadow-sm transition-all hover:bg-indigo-700 active:scale-[0.98]"
              >
                <span>Get Started for Free</span>
                <ArrowRight size={16} />
              </button>
              <span className="font-mono text-[11px] text-[#58677b]">
                No credit card required · Instant GitHub sync
              </span>
            </div>
          </div>
        </section>

        {/* ==========================================================================
            9. PLATFORM IMPROVEMENTS / ROADMAP SECTION
            ========================================================================== */}
        <section id="roadmap" className="w-full max-w-5xl px-4 pb-16 sm:px-6" aria-label="Community roadmap">
          <Improvement />
        </section>
      </main>

      {/* Footer */}
      <Footer />

      {/* Authentication Modal */}
      <AuthModal
        isOpen={auth.isOpen}
        initialRole={auth.role}
        initialError={auth.oauthError || ""}
        onClose={() => setAuth((current) => ({ ...current, isOpen: false, oauthError: "" }))}
        onAuthSuccess={handleAuthSuccess}
      />

      {/* Job Details Modal */}
      {selectedJob && (
        <JobDetailsModal
          job={selectedJob}
          onClose={() => setSelectedJob(null)}
          onApply={() => {
            const jobToApply = selectedJob;
            setSelectedJob(null);
            if (!currentUser) {
              setAuth({ isOpen: true, role: "candidate", oauthError: "" });
            } else {
              setApplyJob(jobToApply);
              setApplyStatus("idle");
              setApplyError("");
            }
          }}
        />
      )}

      {/* Job Application Modal */}
      {applyJob && (
        <ApplicationModal
          job={applyJob}
          user={currentUser}
          status={applyStatus}
          error={applyError}
          onClose={() => setApplyJob(null)}
          onSubmit={handleApplicationSubmit}
        />
      )}
    </div>
  );
}
