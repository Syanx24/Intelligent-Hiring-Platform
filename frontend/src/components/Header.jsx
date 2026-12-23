import { ArrowRight, Briefcase, LogOut, Menu, UserRound, X } from "lucide-react";
import { Link } from "react-router-dom";
import { useState } from "react";

const candidateLinks = [
  ["jobs", "Jobs"],
  ["applications", "Applications"],
  ["profile", "Profile"],
];

export default function Header({
  page = "home",
  user,
  activeTab,
  onTabChange,
  onOpenAuth,
  onLogout,
  onProfileClick,
  onRefresh,
  syncing = false,
  counts = {},
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const isCandidate = page === "candidate";
  const isRecruiter = page === "recruiter";
  const homeHref = user?.role === "company"
    ? "/recruiter"
    : user?.role === "candidate"
      ? "/candidate"
      : "/";

  return (
    <header className="site-header sticky top-0 z-40 w-full border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
      <div className="site-header-inner relative mx-auto flex min-h-16 w-full max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link to={homeHref} className="site-brand flex shrink-0 items-center gap-2.5" aria-label="HireMe home">
          <img src={import.meta.env.VITE_APP_LOGO_URL || "/logo.svg"} alt="" className="site-brand-mark site-brand-image h-9 w-9 rounded-xl object-cover" />
          <span className="flex items-center gap-1.5 text-[17px] font-semibold tracking-tight text-slate-900">
            HireMe <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] font-medium tracking-wide text-slate-600">NexTech99</span>
          </span>
        </Link>

        <nav className="site-header-nav hidden items-center gap-1 md:flex" aria-label="Main navigation">
          {isCandidate && user ? candidateLinks.map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-current={activeTab === key ? "page" : undefined}
              onClick={() => onTabChange?.(key)}
              className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${activeTab === key ? "bg-blue-50 text-blue-700" : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"}`}
            >{label}{Number.isFinite(counts[key]) && <span className="ml-1.5 rounded-full bg-white/80 px-1.5 py-0.5 text-[10px] text-slate-500">{counts[key]}</span>}</button>
          )) : isRecruiter ? (
            <span className="rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700">Recruiter workspace</span>
          ) : (
            <>
              {page === "home" && <a href="/#scanner" className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600">Profile demo</a>}
              <a href="/#catalog" className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900">Open roles</a>
              {page === "home" && <>
                <a href="/#comparison" className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900">Why HireMe</a>
                <a href="/#roadmap" className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900">Roadmap</a>
              </>}
              <Link to="/about" className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900">About us</Link>
            </>
          )}
        </nav>

        <div className="site-header-actions flex shrink-0 items-center gap-2">
          {isCandidate && user && onRefresh && <button type="button" onClick={onRefresh} className="hidden rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 sm:inline-flex">{syncing ? "Syncing…" : "Sync data"}</button>}
          {user ? (
            <>
              <button
                type="button"
                onClick={onProfileClick}
                className="inline-flex max-w-52 items-center gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                aria-label={isRecruiter ? "Edit company profile" : "Candidate profile"}
              >
                <span className="grid h-7 w-7 shrink-0 place-items-center overflow-hidden rounded-lg bg-blue-50 text-blue-700">
                  {user.avatarUrl ? (
                    <img src={user.avatarUrl} alt="" className="h-full w-full object-cover" />
                  ) : isRecruiter ? <Briefcase size={15} /> : <UserRound size={15} />}
                </span>
                <span className="hidden truncate sm:block">{isRecruiter ? "Profile" : (user.name || "Candidate")}</span>
              </button>
              <button type="button" onClick={onLogout} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 hover:border-slate-300 hover:bg-slate-50" aria-label="Sign out">
                <LogOut size={15} /><span className="hidden sm:inline">Sign out</span>
              </button>
            </>
          ) : onOpenAuth ? (
            <>
              <button type="button" onClick={() => onOpenAuth("company")} className="hidden rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 sm:inline-flex">Recruiter sign in</button>
              <button type="button" onClick={() => onOpenAuth("candidate")} className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700">
                Sign in <ArrowRight size={15} />
              </button>
            </>
          ) : (
            <Link to={isRecruiter ? "/" : "/#catalog"} className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
              {isRecruiter ? "Back to home" : "Browse jobs"}<ArrowRight size={15} />
            </Link>
          )}
        </div>
        {!isRecruiter && (
          <div className="relative md:hidden">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((open) => !open)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            >
              {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
            {mobileMenuOpen && (
              <nav className="absolute right-0 top-[calc(100%+12px)] z-50 grid min-w-48 gap-1 rounded-xl border border-slate-200 bg-white p-2 shadow-xl" aria-label="Mobile navigation">
                {isCandidate && user ? candidateLinks.map(([key, label]) => (
                  <button key={key} type="button" onClick={() => { onTabChange?.(key); setMobileMenuOpen(false); }} className={`flex items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm font-medium ${activeTab === key ? "bg-blue-50 text-blue-700" : "text-slate-700 hover:bg-slate-50"}`}>
                    {label}{Number.isFinite(counts[key]) && <span className="text-xs text-slate-500">{counts[key]}</span>}
                  </button>
                )) : (
                  <>
                    {page === "home" && <a href="/#scanner" onClick={() => setMobileMenuOpen(false)} className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50">Profile demo</a>}
                    <a href="/#catalog" onClick={() => setMobileMenuOpen(false)} className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50">Explore roles</a>
                    {page === "home" && <>
                      <a href="/#comparison" onClick={() => setMobileMenuOpen(false)} className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50">Why HireMe</a>
                      <a href="/#roadmap" onClick={() => setMobileMenuOpen(false)} className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50">Roadmap</a>
                    </>}
                    <Link to="/about" onClick={() => setMobileMenuOpen(false)} className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50">About us</Link>
                    {!user && onOpenAuth && <button type="button" onClick={() => { onOpenAuth("company"); setMobileMenuOpen(false); }} className="rounded-lg px-3 py-2.5 text-left text-sm font-medium text-slate-700 hover:bg-slate-50">For recruiters</button>}
                  </>
                )}
              </nav>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
