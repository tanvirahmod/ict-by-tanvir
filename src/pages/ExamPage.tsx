import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Clock3,
  Download,
  FileJson2,
  GraduationCap,
  Hash,
  Home,
  KeyRound,
  LoaderCircle,
  LogOut,
  Medal,
  Plus,
  Pencil,
  Save,
  Shield,
  Trash2,
  Trophy,
  UserRound,
  UsersRound,
  X,
} from "lucide-react";
import { MathText } from "../components/MathText";
import NumberSystemConverter from "../components/NumberSystemConverter";
import { navigate, usePathname } from "../lib/router";
import { apiRequest, postJson, type Batch, type Chapter, type Question, type Student, type StudentQuestion } from "../lib/examApi";
import { getUniqueStudentsByPhone } from "../lib/adminStudents";
import { useT } from "../lib/copy";
import { site } from "../site";

const TIME_LIMIT_SECONDS = 25 * 60;
const ANSWER_LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H"];
const IMPORT_SAMPLE = `[
  {
    "question": "What is $A + 0$?",
    "options": ["0", "A", "1", "A'"],
    "correct_index": 1,
    "chapter": 1
  }
]`;

interface QuizSession {
  student: Student;
  chapter: number;
  questions: Question[];
  answers: (number | null)[];
  attemptToken: string;
}

interface QuizResult extends QuizSession {
  score: number;
  reviewedQuestions: StudentQuestion[];
}

interface AdminQuestion extends StudentQuestion {
  created_at?: string;
}

interface AdminStudent extends Student {
  attempts: number;
  best_score: number | null;
  last_total: number | null;
  last_attempt_at: string | null;
}

interface LeaderboardRow {
  student_id: string;
  name: string;
  phone: string;
  best_score: number;
  total: number;
  attempts: number;
}

interface ExamNavItem {
  label: string;
  icon: typeof Home;
  href: string;
  page: string;
}

function classNames(...values: (string | false | null | undefined)[]) {
  return values.filter(Boolean).join(" ");
}

function formatTime(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function formatDateTime(value: string | null) {
  return value ? new Date(value).toLocaleString() : "—";
}

function getChapterName(chapters: Chapter[], number: number) {
  return chapters.find((chapter) => chapter.number === number)?.name ?? `Chapter ${number}`;
}

function IconTile({ children, tone = "sky" }: { children: ReactNode; tone?: "sky" | "amber" | "dark" | "green" }) {
  const tones = {
    sky: "bg-gradient-to-br from-sky-500 to-teal-500 text-white shadow-lg shadow-sky-500/25",
    amber: "bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-lg shadow-orange-500/25",
    dark: "bg-slate-900 text-white shadow-lg shadow-slate-900/15",
    green: "bg-gradient-to-br from-emerald-500 to-teal-500 text-white shadow-lg shadow-emerald-500/25",
  };
  return <div className={classNames("grid size-16 shrink-0 place-items-center rounded-2xl", tones[tone])}>{children}</div>;
}

function PageTitle({
  icon,
  title,
  description,
  tone,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  tone?: "sky" | "amber" | "dark" | "green";
}) {
  return (
    <div className="mb-8 flex items-center gap-4">
      <IconTile tone={tone}>{icon}</IconTile>
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">{title}</h1>
        <p className="mt-1 text-sm leading-6 text-slate-600 sm:text-base">{description}</p>
      </div>
    </div>
  );
}

function Field({
  label,
  icon,
  children,
}: {
  label: string;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <label className="block min-w-0">
      <span className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-700">
        <span className="text-slate-400">{icon}</span>
        {label}<span className="text-rose-500" aria-hidden="true">*</span>
      </span>
      {children}
    </label>
  );
}

const inputClass = "input min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-sky-500 focus:ring-4 focus:ring-sky-100";
const cardClass = "card rounded-2xl border border-slate-200 bg-white shadow-sm";
const primaryButtonClass = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-55";
const ghostButtonClass = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50";

function Notice({ children, tone = "error" }: { children: ReactNode; tone?: "error" | "success" }) {
  return (
    <div className={classNames(
      "flex items-start gap-2 rounded-xl border px-3.5 py-3 text-sm",
      tone === "error" ? "border-rose-200 bg-rose-50 text-rose-800" : "border-emerald-200 bg-emerald-50 text-emerald-800",
    )}>
      {tone === "error" ? <AlertCircle className="mt-0.5 size-4 shrink-0" /> : <CheckCircle2 className="mt-0.5 size-4 shrink-0" />}
      <div>{children}</div>
    </div>
  );
}

export default function ExamPage() {
  const t = useT();
  const pathname = usePathname();
  const [batches, setBatches] = useState<Batch[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [chapterError, setChapterError] = useState("");
  const [batchError, setBatchError] = useState("");
  const [quizSession, setQuizSession] = useState<QuizSession | null>(null);
  const [quizResult, setQuizResult] = useState<QuizResult | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState(TIME_LIMIT_SECONDS);
  const [showReview, setShowReview] = useState(false);
  const [activeQuestion, setActiveQuestion] = useState(0);
  const [quizError, setQuizError] = useState("");
  const [registering, setRegistering] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const autoSubmitAttempted = useRef(false);
  const [registration, setRegistration] = useState({
    name: "",
    phone: "",
    college_name: "",
    roll_number: "",
    batch_id: "",
    chapter: "",
  });
  const [registrationError, setRegistrationError] = useState("");
  const [batchLoading, setBatchLoading] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);

  const refreshBatches = useCallback(async () => {
    setBatchLoading(true);
    setBatchError("");
    try {
      const result = await apiRequest<{ batches: Batch[] }>("/api/batches");
      setBatches(result.batches);
    } catch (error) {
      setBatchError(error instanceof Error ? error.message : t.common.error);
    } finally {
      setBatchLoading(false);
    }
  }, [t.common.error]);

  const refreshChapters = useCallback(async () => {
    setChapterError("");
    try {
      const result = await apiRequest<{ chapters: Chapter[] }>("/api/chapters");
      setChapters(result.chapters);
    } catch (error) {
      setChapterError(error instanceof Error ? error.message : t.common.error);
    }
  }, [t.common.error]);

  useEffect(() => {
    if (pathname === "/converter") {
      setCheckingSession(false);
      return;
    }
    void refreshBatches();
    void refreshChapters();
    void apiRequest<{ authenticated: boolean }>("/api/admin/session")
      .then((result) => setAuthenticated(result.authenticated))
      .catch(() => setAuthenticated(false))
      .finally(() => setCheckingSession(false));
  }, [pathname, refreshBatches, refreshChapters]);

  const startQuiz = useCallback(async (student: Student, chapter: number) => {
    setQuizError("");
    const result = await postJson<{ questions: Question[]; attemptToken: string }>("/api/quiz/start", { chapter });
    setQuizSession({
      student,
      chapter,
      questions: result.questions,
      answers: Array.from({ length: result.questions.length }, () => null),
      attemptToken: result.attemptToken,
    });
    setQuizResult(null);
    setRemainingSeconds(TIME_LIMIT_SECONDS);
    setActiveQuestion(0);
    setShowReview(false);
    submittingRef.current = false;
    autoSubmitAttempted.current = false;
    navigate("/test");
  }, []);

  const submitQuiz = useCallback(async () => {
    if (!quizSession || submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    setQuizError("");
    try {
      const result = await postJson<{
        score: number;
        total: number;
        questions: StudentQuestion[];
      }>("/api/quiz/submit", {
        studentId: quizSession.student.id,
        chapter: quizSession.chapter,
        questionIds: quizSession.questions.map((question) => question.id),
        answers: quizSession.answers,
        attemptToken: quizSession.attemptToken,
      });
      setQuizResult({
        ...quizSession,
        score: result.score,
        reviewedQuestions: result.questions,
      });
      navigate("/result");
    } catch (error) {
      setQuizError(error instanceof Error ? error.message : t.common.error);
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }, [quizSession, t.common.error]);

  useEffect(() => {
    if (pathname !== "/test" || !quizSession || remainingSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setRemainingSeconds((seconds) => Math.max(0, seconds - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [pathname, quizSession, remainingSeconds]);

  useEffect(() => {
    if (pathname === "/test" && quizSession && remainingSeconds === 0 && !autoSubmitAttempted.current) {
      autoSubmitAttempted.current = true;
      void submitQuiz();
    }
  }, [pathname, quizSession, remainingSeconds, submitQuiz]);

  const setAnswer = (answer: number | null) => {
    setQuizSession((current) => {
      if (!current) return current;
      const answers = [...current.answers];
      answers[activeQuestion] = answer;
      return { ...current, answers };
    });
  };

  const submitRegistration = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setRegistrationError("");
    if (![registration.name, registration.phone, registration.college_name, registration.roll_number].every((value) => value.trim())) {
      setRegistrationError(t.registration.missing);
      return;
    }
    if (!registration.batch_id) {
      setRegistrationError(t.registration.missingBatch);
      return;
    }
    if (!registration.chapter) {
      setRegistrationError(t.registration.missingChapter);
      return;
    }

    setRegistering(true);
    try {
      const registered = await postJson<{ student: Student }>("/api/students", {
        name: registration.name.trim(),
        phone: registration.phone.trim(),
        college_name: registration.college_name.trim(),
        roll_number: registration.roll_number.trim(),
        batch_id: registration.batch_id,
      });
      await startQuiz(registered.student, Number(registration.chapter));
    } catch (error) {
      setRegistrationError(error instanceof Error ? error.message : t.common.error);
    } finally {
      setRegistering(false);
    }
  };

  const retake = async () => {
    if (!quizResult) return;
    setSubmitting(true);
    try {
      await startQuiz(quizResult.student, quizResult.chapter);
    } catch (error) {
      setQuizError(error instanceof Error ? error.message : t.common.error);
      navigate("/test");
    } finally {
      setSubmitting(false);
    }
  };

  const immersive = (pathname === "/result") || (pathname === "/test" && Boolean(quizSession));
  const page = pathname === "/"
    ? "home"
    : pathname === "/test"
      ? quizSession ? "quiz" : "registration"
      : pathname === "/result"
        ? "result"
        : pathname === "/leaderboard"
          ? "leaderboard"
          : pathname === "/converter"
            ? "converter"
          : pathname === "/admin/login"
            ? "admin-login"
            : pathname === "/admin"
              ? "admin"
              : "home";
  const navItems: ExamNavItem[] = [
    { label: t.nav.home, icon: Home, href: "/", page: "home" },
    { label: t.nav.leaderboard, icon: Trophy, href: "/leaderboard", page: "leaderboard" },
    { label: t.nav.converter, icon: Hash, href: "/converter", page: "converter" },
  ];

  return (
    <div className="mcq-app min-h-screen bg-slate-50 text-slate-900">
      {!immersive && (
        <AppHeader
          page={page}
          checkingSession={checkingSession}
          navItems={navItems}
          onAdmin={() => navigate(authenticated ? "/admin" : "/admin/login")}
        />
      )}
      <main className={classNames("mx-auto w-full max-w-6xl px-4 pb-24 pt-8 sm:px-6 sm:pt-12 lg:px-8", immersive && "max-w-4xl pb-10 pt-6")}>
        {page === "home" && <HomeScreen onStart={() => navigate("/test")} onLeaderboard={() => navigate("/leaderboard")} />}
        {page === "registration" && (
          <RegistrationScreen
            registration={registration}
            setRegistration={setRegistration}
            batches={batches}
            chapters={chapters}
            batchLoading={batchLoading}
            batchError={batchError}
            chapterError={chapterError}
            error={registrationError}
            registering={registering}
            onSubmit={submitRegistration}
            onBack={() => navigate("/")}
          />
        )}
        {page === "quiz" && quizSession && (
          <QuizScreen
            session={quizSession}
            activeQuestion={activeQuestion}
            remainingSeconds={remainingSeconds}
            submitting={submitting}
            error={quizError}
            onChangeQuestion={setActiveQuestion}
            onAnswer={setAnswer}
            onSubmit={() => void submitQuiz()}
            onLeave={() => {
              if (window.confirm("Leave this test? Your answers will not be submitted.")) {
                setQuizSession(null);
                navigate("/");
              }
            }}
          />
        )}
        {page === "result" && quizResult && (
          <ResultScreen
            result={quizResult}
            showReview={showReview}
            setShowReview={setShowReview}
            retaking={submitting}
            onRetake={() => void retake()}
            onHome={() => {
              setQuizSession(null);
              setQuizResult(null);
              navigate("/");
            }}
          />
        )}
        {page === "result" && !quizResult && (
          <div className={`${cardClass} mx-auto max-w-xl p-8 text-center`}>
            <AlertCircle className="mx-auto mb-4 size-10 text-amber-500" />
            <p className="font-semibold">{t.common.emptyResult}</p>
            <button type="button" className={`${primaryButtonClass} mt-5`} onClick={() => navigate("/")}>{t.common.backHome}</button>
          </div>
        )}
        {page === "leaderboard" && <LeaderboardScreen batches={batches} chapters={chapters} chapterError={chapterError} />}
        {page === "converter" && <NumberSystemConverter />}
        {page === "admin-login" && (
          <AdminLoginScreen
            onSuccess={() => {
              setAuthenticated(true);
              navigate("/admin");
            }}
            onBack={() => navigate("/")}
          />
        )}
        {page === "admin" && (
          <AdminPanel
            authenticated={authenticated}
            checkingSession={checkingSession}
            batches={batches}
            chapters={chapters}
            chapterError={chapterError}
            onBatchesChanged={refreshBatches}
            onChaptersChanged={refreshChapters}
            onLogout={async () => {
              await apiRequest("/api/admin/logout", { method: "POST" });
              setAuthenticated(false);
              navigate("/admin/login");
            }}
          />
        )}
      </main>
      {!immersive && <MobileTabs page={page} authenticated={authenticated} navItems={navItems} />}
    </div>
  );
}

function AppHeader({
  page,
  checkingSession,
  navItems,
  onAdmin,
}: {
  page: string;
  checkingSession: boolean;
  navItems: ExamNavItem[];
  onAdmin: () => void;
}) {
  const t = useT();
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-xl">
      <div className="mx-auto flex h-[68px] max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <button type="button" className="home-wordmark text-left" onClick={() => navigate("/")}>
          <span className="mcq-brand-mark">t.</span>
          <span className="home-wordmark-copy">
            <strong>{site.name}</strong>
            <small>{t.appName}</small>
          </span>
        </button>
        <nav className="hidden items-center gap-1 sm:flex">
          {navItems.map(({ label, icon: Icon, href, page: navPage }) => (
            <button key={href} type="button" onClick={() => navigate(href)} className={classNames(
              "inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition",
              page === navPage
                ? "bg-sky-600 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-950",
            )}>
              <Icon className="size-4" />{label}
            </button>
          ))}
          <button type="button" onClick={onAdmin} className={classNames(
            "inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition",
            page === "admin" || page === "admin-login" ? "bg-sky-600 text-white" : "text-slate-600 hover:bg-slate-100",
          )}>
            {checkingSession ? <LoaderCircle className="size-4 animate-spin" /> : <Shield className="size-4" />}
            {t.nav.admin}
          </button>
        </nav>
        <div className="flex items-center gap-2 sm:hidden">
          <button type="button" aria-label={t.nav.leaderboard} onClick={() => navigate("/leaderboard")} className="grid size-10 place-items-center rounded-xl text-slate-600 hover:bg-slate-100"><Trophy className="size-5" /></button>
          <button type="button" aria-label={t.nav.admin} onClick={onAdmin} className="grid size-10 place-items-center rounded-xl text-slate-600 hover:bg-slate-100"><Shield className="size-5" /></button>
        </div>
      </div>
    </header>
  );
}

function MobileTabs({
  page,
  authenticated,
  navItems,
}: {
  page: string;
  authenticated: boolean;
  navItems: ExamNavItem[];
}) {
  const t = useT();
  const tabs = [
    ...navItems.map(({ label, href, icon, page: navPage }) => ({
      label,
      href,
      icon,
      active: page === navPage,
    })),
    { label: t.nav.admin, href: authenticated ? "/admin" : "/admin/login", icon: Shield, active: page === "admin" || page === "admin-login" },
  ];
  return (
    <nav aria-label="Mobile navigation" className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-3 pb-[max(env(safe-area-inset-bottom),8px)] pt-2 shadow-[0_-8px_24px_rgba(15,23,42,0.06)] backdrop-blur sm:hidden">
      <div className="mx-auto flex max-w-md items-center justify-around">
        {tabs.map(({ label, href, icon: Icon, active }) => (
          <button key={href} type="button" onClick={() => navigate(href)} className={classNames(
            "flex min-w-0 flex-1 flex-col items-center gap-1 rounded-2xl px-1 py-2 text-[10px] font-semibold transition sm:text-[11px]",
            active ? "bg-sky-50 text-sky-700" : "text-slate-500",
          )}>
            <Icon className="size-5" />{label}
          </button>
        ))}
      </div>
    </nav>
  );
}

function HomeScreen({ onStart, onLeaderboard }: { onStart: () => void; onLeaderboard: () => void }) {
  const t = useT();
  return (
    <section className="mx-auto flex max-w-3xl flex-col items-center py-10 text-center sm:py-16">
      <IconTile><BookOpen className="size-9" /></IconTile>
      <p className="mt-7 text-sm font-bold uppercase tracking-[0.18em] text-sky-700">{t.appName}</p>
      <h1 className="mt-3 text-4xl font-extrabold tracking-tight text-slate-950 sm:text-5xl">{t.home.title}</h1>
      <p className="mt-4 max-w-xl text-base leading-7 text-slate-600 sm:text-lg">{t.home.description}</p>
      <p className="mt-2 text-sm font-medium text-slate-500">{t.tagline}</p>
      <div className="mt-8 flex w-full flex-col justify-center gap-3 sm:w-auto sm:flex-row">
        <button type="button" className={`${primaryButtonClass} min-w-44`} onClick={onStart}>{t.home.start}<ArrowRight className="size-4" /></button>
        <button type="button" className={`${ghostButtonClass} min-w-52`} onClick={onLeaderboard}><Trophy className="size-4 text-amber-500" />{t.home.leaderboard}</button>
      </div>
      <div className="mt-14 grid w-full gap-4 text-left sm:grid-cols-3">
        {[
          { icon: Clock3, title: "25-minute test", text: "A focused timed challenge." },
          { icon: CircleHelp, title: "Random questions", text: "A fresh question set each time." },
          { icon: CheckCircle2, title: "Review every answer", text: "Learn from the full solution review." },
        ].map(({ icon: Icon, title, text }) => (
          <div key={title} className={`${cardClass} p-5`}>
            <Icon className="size-5 text-sky-600" />
            <h2 className="mt-3 font-bold text-slate-900">{title}</h2>
            <p className="mt-1 text-sm leading-6 text-slate-600">{text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function RegistrationScreen({
  registration,
  setRegistration,
  batches,
  chapters,
  batchLoading,
  batchError,
  chapterError,
  error,
  registering,
  onSubmit,
  onBack,
}: {
  registration: { name: string; phone: string; college_name: string; roll_number: string; batch_id: string; chapter: string };
  setRegistration: React.Dispatch<React.SetStateAction<typeof registration>>;
  batches: Batch[];
  chapters: Chapter[];
  batchLoading: boolean;
  batchError: string;
  chapterError: string;
  error: string;
  registering: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onBack: () => void;
}) {
  const t = useT();
  const update = (key: keyof typeof registration, value: string) => setRegistration((current) => ({ ...current, [key]: value }));
  return (
    <section className="mx-auto max-w-2xl">
      <button type="button" className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-950" onClick={onBack}><ArrowLeft className="size-4" />{t.registration.back}</button>
      <div className={`${cardClass} mx-auto max-w-xl p-5 sm:p-8`}>
        <div className="mb-7 flex items-center gap-4">
          <IconTile><BookOpen className="size-8" /></IconTile>
          <div>
            <h1 className="text-xl font-extrabold text-slate-950 sm:text-2xl">{t.appName}</h1>
            <p className="mt-1 text-sm text-slate-600">{t.registration.title}</p>
          </div>
        </div>
        <form className="space-y-5" onSubmit={(event) => void onSubmit(event)}>
          <Field label={t.registration.name} icon={<UserRound className="size-4" />}>
            <input autoComplete="name" className={inputClass} value={registration.name} onChange={(event) => update("name", event.target.value)} />
          </Field>
          <Field label={t.registration.phone} icon={<span className="text-xs font-bold">☎</span>}>
            <input type="tel" autoComplete="tel" className={inputClass} value={registration.phone} onChange={(event) => update("phone", event.target.value)} />
          </Field>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label={t.registration.college} icon={<GraduationCap className="size-4" />}>
              <input autoComplete="organization" className={inputClass} value={registration.college_name} onChange={(event) => update("college_name", event.target.value)} />
            </Field>
            <Field label={t.registration.roll} icon={<UsersRound className="size-4" />}>
              <input className={inputClass} value={registration.roll_number} onChange={(event) => update("roll_number", event.target.value)} />
            </Field>
          </div>
          <Field label={t.registration.batch} icon={<UsersRound className="size-4" />}>
            <span className="relative block">
              <select className={`${inputClass} appearance-none pr-10`} value={registration.batch_id} onChange={(event) => update("batch_id", event.target.value)} disabled={batchLoading}>
                <option value="">{batchLoading ? t.registration.loadingBatches : t.registration.chooseBatch}</option>
                {batches.map((batch) => <option key={batch.id} value={batch.id}>{batch.name}</option>)}
              </select>
              {batchLoading && <LoaderCircle className="absolute right-3 top-3 size-4 animate-spin text-slate-400" />}
            </span>
          </Field>
          <Field label={t.registration.chapter} icon={<BookOpen className="size-4" />}>
            <select className={`${inputClass} appearance-none`} value={registration.chapter} onChange={(event) => update("chapter", event.target.value)} disabled={!chapters.length}>
              <option value="" disabled>{t.registration.chooseChapter}</option>
              {chapters.map((chapter) => <option key={chapter.number} value={chapter.number}>{chapter.name}</option>)}
            </select>
          </Field>
          {(error || batchError || chapterError) && <Notice>{error || batchError || chapterError}</Notice>}
          <button className={`${primaryButtonClass} w-full`} type="submit" disabled={registering || batchLoading}>
            {registering ? <><LoaderCircle className="size-4 animate-spin" />{t.registration.starting}</> : <>{t.registration.submit}<ArrowRight className="size-4" /></>}
          </button>
          <p className="text-center text-xs leading-5 text-slate-500">{t.registration.privacy}</p>
        </form>
      </div>
    </section>
  );
}

function QuizScreen({
  session,
  activeQuestion,
  remainingSeconds,
  submitting,
  error,
  onChangeQuestion,
  onAnswer,
  onSubmit,
  onLeave,
}: {
  session: QuizSession;
  activeQuestion: number;
  remainingSeconds: number;
  submitting: boolean;
  error: string;
  onChangeQuestion: (index: number) => void;
  onAnswer: (answer: number | null) => void;
  onSubmit: () => void;
  onLeave: () => void;
}) {
  const t = useT();
  const question = session.questions[activeQuestion];
  const answered = session.answers.filter((answer) => answer !== null).length;
  const percent = Math.round(answered / session.questions.length * 100);
  const isLast = activeQuestion === session.questions.length - 1;
  const canSubmit = answered === session.questions.length || remainingSeconds === 0;
  return (
    <section>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">{t.quiz.student}</p>
          <h1 className="mt-1 truncate text-lg font-bold text-slate-950">{session.student.name}</h1>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" className={`${ghostButtonClass} min-h-10 px-3 text-xs`} onClick={onLeave}>{t.quiz.leave}</button>
          <div className={classNames(
            "flex min-h-10 items-center gap-2 rounded-xl border px-3 font-mono text-sm font-bold tabular-nums",
            remainingSeconds <= 60 ? "border-rose-200 bg-rose-50 text-rose-700 animate-pulse" : "border-slate-200 bg-white text-slate-700",
          )}>
            <Clock3 className="size-4" />{formatTime(remainingSeconds)}
          </div>
        </div>
        <div className="basis-full sm:basis-auto sm:text-right">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">{t.quiz.question}</p>
          <p className="mt-1 text-lg font-bold text-slate-950">{activeQuestion + 1} <span className="font-medium text-slate-400">/ {session.questions.length}</span></p>
        </div>
      </div>

      <div className={`${cardClass} mb-5 p-4 sm:p-5`}>
        <div className="mb-2 flex justify-between text-xs font-semibold text-slate-600"><span>{answered} {t.quiz.answered}</span><span>{percent}%</span></div>
        <div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-sky-500 transition-all" style={{ width: `${percent}%` }} /></div>
      </div>

      <div className={`${cardClass} p-5 sm:p-8`}>
        <p className="mb-6 text-xl font-bold leading-relaxed text-slate-950 sm:text-2xl"><MathText text={question.question} /></p>
        <div className="space-y-3">
          {question.options.map((option, index) => {
            const selected = session.answers[activeQuestion] === index;
            return (
              <button
                type="button"
                key={`${question.id}-${index}`}
                onClick={() => onAnswer(index)}
                className={classNames(
                  "flex w-full items-center gap-3 rounded-xl border px-4 py-3.5 text-left text-sm transition sm:text-base",
                  selected ? "border-sky-500 bg-sky-50 text-slate-950 ring-2 ring-sky-100" : "border-slate-200 bg-white text-slate-700 hover:border-sky-300 hover:bg-slate-50",
                )}
              >
                <span className={classNames(
                  "grid size-8 shrink-0 place-items-center rounded-full border text-xs font-bold",
                  selected ? "border-sky-600 bg-sky-600 text-white" : "border-slate-300 bg-white text-slate-600",
                )}>{ANSWER_LETTERS[index] ?? index + 1}</span>
                <span className="min-w-0 flex-1"><MathText text={option} /></span>
                {selected && <Check className="size-4 text-sky-700" />}
              </button>
            );
          })}
        </div>
      </div>

      {error && <div className="mt-4"><Notice>{error}</Notice></div>}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <button type="button" className={ghostButtonClass} onClick={() => onChangeQuestion(Math.max(0, activeQuestion - 1))} disabled={activeQuestion === 0}>
          <ChevronLeft className="size-4" />{t.quiz.previous}
        </button>
        <div className="flex items-center gap-3">
          <button type="button" aria-label={t.quiz.clear} title={t.quiz.clear} className={`${ghostButtonClass} size-11 min-h-11 px-0`} onClick={() => onAnswer(null)} disabled={session.answers[activeQuestion] === null}>
            <X className="size-4" />
          </button>
          <span className="hidden text-xs font-medium text-slate-500 sm:inline">{session.questions.length - answered} {t.quiz.left}</span>
          {isLast ? (
            <button type="button" className={primaryButtonClass} onClick={onSubmit} disabled={!canSubmit || submitting}>
              {submitting ? <><LoaderCircle className="size-4 animate-spin" />{t.quiz.submitting}</> : <>{t.quiz.submit}<CheckCircle2 className="size-4" /></>}
            </button>
          ) : (
            <button type="button" className={primaryButtonClass} onClick={() => onChangeQuestion(activeQuestion + 1)}>
              {t.quiz.next}<ChevronRight className="size-4" />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

function ResultScreen({
  result,
  showReview,
  setShowReview,
  retaking,
  onRetake,
  onHome,
}: {
  result: QuizResult;
  showReview: boolean;
  setShowReview: (value: boolean) => void;
  retaking: boolean;
  onRetake: () => void;
  onHome: () => void;
}) {
  const t = useT();
  const percent = Math.round(result.score / result.questions.length * 100);
  const passed = percent >= 60;
  return (
    <section>
      <div className="mx-auto max-w-2xl text-center">
        <IconTile tone={passed ? "green" : "amber"}><Trophy className="size-9" /></IconTile>
        <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">{t.result.title}</h1>
        <p className="mt-2 text-slate-600">{t.result.wellDone} <strong className="text-slate-900">{result.student.name}.</strong></p>
        <div className="mt-7 flex items-baseline justify-center gap-2">
          <span className="text-5xl font-extrabold tracking-tight text-slate-950 sm:text-6xl">{result.score}</span>
          <span className="text-2xl font-semibold text-slate-400">/{result.questions.length}</span>
        </div>
        <p className="mt-1 text-sm text-slate-600">{t.result.correct}</p>
        <div className="mx-auto mt-6 max-w-md">
          <div className="h-3 overflow-hidden rounded-full bg-slate-200"><div className={classNames("h-full rounded-full transition-all", passed ? "bg-emerald-500" : "bg-amber-500")} style={{ width: `${percent}%` }} /></div>
          <p className={classNames(
            "mt-3 inline-flex rounded-full px-3.5 py-1.5 text-sm font-bold",
            passed ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800",
          )}>{percent}% — {passed ? t.result.passed : t.result.practice}</p>
        </div>
        <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
          <button type="button" className={ghostButtonClass} onClick={onHome}><Home className="size-4" />{t.result.home}</button>
          <button type="button" className={primaryButtonClass} onClick={onRetake} disabled={retaking}>
            {retaking ? <LoaderCircle className="size-4 animate-spin" /> : <ArrowRight className="size-4" />}{t.result.retake}
          </button>
        </div>
      </div>

      <div className="mt-10">
        <button type="button" className={`${ghostButtonClass} w-full sm:w-auto`} onClick={() => setShowReview(!showReview)}>
          <BookOpen className="size-4" />{showReview ? t.result.hideReview : t.result.review}
          {showReview ? <ChevronLeft className="size-4" /> : <ChevronRight className="size-4" />}
        </button>
        {showReview && (
          <div className="mt-4 space-y-4">
            {result.reviewedQuestions.map((question, questionIndex) => {
              const picked = result.answers[questionIndex];
              const correct = picked === question.correct_index;
              return (
                <article key={question.id} className={`${cardClass} p-5 sm:p-6`}>
                  <div className="flex items-start gap-3">
                    <span className={classNames(
                      "grid size-8 shrink-0 place-items-center rounded-full",
                      correct ? "bg-emerald-100 text-emerald-700" : picked === null ? "bg-slate-100 text-slate-500" : "bg-rose-100 text-rose-700",
                    )}>
                      {correct ? <Check className="size-4" /> : picked === null ? <CircleHelp className="size-4" /> : <X className="size-4" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold uppercase tracking-wide text-slate-500">{t.result.question} {questionIndex + 1}</p>
                      <p className="mt-2 text-base font-semibold leading-7 text-slate-900"><MathText text={question.question} /></p>
                      <div className="mt-4 space-y-2">
                        {question.options.map((option, optionIndex) => {
                          const isCorrect = optionIndex === question.correct_index;
                          const isPicked = picked === optionIndex;
                          return (
                            <div key={`${question.id}-review-${optionIndex}`} className={classNames(
                              "flex items-center gap-3 rounded-lg border px-3 py-2.5 text-sm",
                              isCorrect ? "border-emerald-200 bg-emerald-50 text-emerald-900" : isPicked ? "border-rose-200 bg-rose-50 text-rose-900" : "border-slate-100 text-slate-600",
                            )}>
                              <span className="grid size-6 shrink-0 place-items-center rounded-full border border-current/20 text-[11px] font-bold">{ANSWER_LETTERS[optionIndex] ?? optionIndex + 1}</span>
                              <span className="min-w-0 flex-1"><MathText text={option} /></span>
                              {isCorrect && <span className="text-xs font-bold">{t.result.correctAnswer}</span>}
                              {isPicked && <span className="text-xs font-bold">{t.result.yourAnswer}</span>}
                              {isCorrect && isPicked && <Check className="size-4" />}
                            </div>
                          );
                        })}
                      </div>
                      {picked === null && <p className="mt-3 text-sm italic text-slate-500">{t.result.skipped}</p>}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

function LeaderboardScreen({
  batches,
  chapters,
  chapterError,
}: {
  batches: Batch[];
  chapters: Chapter[];
  chapterError: string;
}) {
  const t = useT();
  const [batchId, setBatchId] = useState("");
  const [chapter, setChapter] = useState("");
  const [rows, setRows] = useState<LeaderboardRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const ready = Boolean(batchId && chapter);

  useEffect(() => {
    if (!ready) {
      setRows([]);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setError("");
    apiRequest<{ rows: LeaderboardRow[] }>(
      `/api/leaderboard?batchId=${encodeURIComponent(batchId)}&chapter=${encodeURIComponent(chapter === "all" ? "" : chapter)}`,
      { signal: controller.signal },
    ).then((result) => setRows(result.rows))
      .catch((cause) => {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : t.common.error);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [batchId, chapter, ready, t.common.error]);

  return (
    <section className="mx-auto max-w-4xl">
      <PageTitle icon={<Trophy className="size-9" />} title={t.leaderboard.title} description={t.leaderboard.description} tone="amber" />
      {chapterError && <div className="mb-5"><Notice>{chapterError}</Notice></div>}
      <div className={`${cardClass} p-5 sm:p-6`}>
        <h2 className="font-bold text-slate-950">{t.leaderboard.filters}</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-slate-700">{t.leaderboard.batch} <span className="text-rose-500">*</span></span>
            <select className={`${inputClass} appearance-none`} value={batchId} onChange={(event) => setBatchId(event.target.value)}>
              <option value="">{t.leaderboard.selectBatch}</option>
              {batches.map((batch) => <option key={batch.id} value={batch.id}>{batch.name}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-slate-700">{t.leaderboard.chapter} <span className="text-rose-500">*</span></span>
            <select className={`${inputClass} appearance-none`} value={chapter} onChange={(event) => setChapter(event.target.value)}>
              <option value="">{t.leaderboard.selectChapter}</option>
              <option value="all">{t.leaderboard.allChapters}</option>
              {chapters.map((item) => <option key={item.number} value={item.number}>{item.name}</option>)}
            </select>
          </label>
        </div>
      </div>
      <div className={`${cardClass} mt-5 overflow-hidden`}>
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h2 className="font-bold text-slate-950">{t.leaderboard.scores}</h2>
          {loading && <LoaderCircle className="size-4 animate-spin text-sky-600" />}
        </div>
        {!ready ? (
          <p className="px-5 py-8 text-center text-sm text-slate-500">{t.leaderboard.prompt}</p>
        ) : error ? (
          <div className="p-5"><Notice>{error}</Notice></div>
        ) : loading ? (
          <p className="px-5 py-8 text-center text-sm text-slate-500">{t.leaderboard.loading}</p>
        ) : rows.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-slate-500">{t.leaderboard.noScores}</p>
        ) : (
          <ol className="divide-y divide-slate-100">
            {rows.map((row, index) => {
              const medalColors = ["bg-amber-100 text-amber-700", "bg-slate-100 text-slate-600", "bg-orange-100 text-orange-800"];
              const percent = Math.round(row.best_score / row.total * 100);
              return (
                <li key={row.student_id} className="flex items-center gap-3 px-4 py-4 sm:gap-4 sm:px-5">
                  <span className={classNames("grid size-9 shrink-0 place-items-center rounded-xl text-sm font-bold", index < 3 ? medalColors[index] : "bg-slate-50 text-slate-500")}>
                    {index < 3 ? <Medal className="size-5" /> : index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-slate-900">{row.name}</p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500"><span aria-hidden="true">☎</span>{row.phone}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-mono text-base font-bold text-slate-900">{row.best_score}<span className="text-slate-400">/{row.total}</span></p>
                    <p className="mt-0.5 text-[11px] text-slate-500">{percent}% · {row.attempts} {t.leaderboard.attempts}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </section>
  );
}

function AdminLoginScreen({ onSuccess, onBack }: { onSuccess: () => void; onBack: () => void }) {
  const t = useT();
  const [id, setId] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      await postJson("/api/admin/login", { id, password });
      onSuccess();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t.admin.incorrect);
    } finally {
      setLoading(false);
    }
  };
  return (
    <section className="mx-auto max-w-md">
      <div className={`${cardClass} p-6 sm:p-8`}>
        <div className="mb-6 flex items-center gap-4">
          <IconTile tone="dark"><KeyRound className="size-7" /></IconTile>
          <div>
            <h1 className="text-2xl font-extrabold text-slate-950">{t.admin.loginTitle}</h1>
            <p className="mt-1 text-sm text-slate-600">{t.admin.loginDescription}</p>
          </div>
        </div>
        <form className="space-y-5" onSubmit={(event) => void submit(event)}>
          <label className="block">
            <span className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-700"><UserRound className="size-4 text-slate-400" />{t.admin.id}</span>
            <input autoComplete="username" className={inputClass} value={id} onChange={(event) => setId(event.target.value)} required />
          </label>
          <label className="block">
            <span className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-700"><KeyRound className="size-4 text-slate-400" />{t.admin.password}</span>
            <input type="password" autoComplete="current-password" className={inputClass} value={password} onChange={(event) => setPassword(event.target.value)} required />
          </label>
          {error && <Notice>{error === "Incorrect ID or password. Please try again." ? t.admin.incorrect : error}</Notice>}
          <button type="submit" className={`${primaryButtonClass} w-full`} disabled={loading}>{loading ? <LoaderCircle className="size-4 animate-spin" /> : <KeyRound className="size-4" />}{t.admin.login}</button>
          <button type="button" className={`${ghostButtonClass} w-full`} onClick={onBack}><ArrowLeft className="size-4" />{t.registration.back}</button>
        </form>
      </div>
    </section>
  );
}

type AdminTab = "questions" | "students" | "batches" | "chapters";
type QuestionMode = "manual" | "import";

function AdminPanel({
  authenticated,
  checkingSession,
  batches,
  chapters,
  chapterError,
  onBatchesChanged,
  onChaptersChanged,
  onLogout,
}: {
  authenticated: boolean;
  checkingSession: boolean;
  batches: Batch[];
  chapters: Chapter[];
  chapterError: string;
  onBatchesChanged: () => Promise<void>;
  onChaptersChanged: () => Promise<void>;
  onLogout: () => Promise<void>;
}) {
  const t = useT();
  const [tab, setTab] = useState<AdminTab>("questions");
  const [mode, setMode] = useState<QuestionMode>("manual");
  const [questions, setQuestions] = useState<AdminQuestion[]>([]);
  const [students, setStudents] = useState<AdminStudent[]>([]);
  const [adminBatches, setAdminBatches] = useState<Batch[]>([]);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [banner, setBanner] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [questionFilter, setQuestionFilter] = useState("all");
  const [studentBatchFilter, setStudentBatchFilter] = useState("all");
  const [studentChapterFilter, setStudentChapterFilter] = useState("all");
  const [uniqueStudentsOnly, setUniqueStudentsOnly] = useState(false);
  const [deletingStudentId, setDeletingStudentId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [questionText, setQuestionText] = useState("");
  const [options, setOptions] = useState(["", ""]);
  const [correctIndex, setCorrectIndex] = useState(0);
  const [manualChapter, setManualChapter] = useState("1");
  const [importText, setImportText] = useState("");
  const [importChapter, setImportChapter] = useState("each");
  const [newBatchName, setNewBatchName] = useState("");
  const [creatingBatch, setCreatingBatch] = useState(false);
  const [newChapterName, setNewChapterName] = useState("");
  const [editingChapter, setEditingChapter] = useState<number | null>(null);
  const [editingChapterName, setEditingChapterName] = useState("");
  const [savingChapter, setSavingChapter] = useState(false);
  const [deletingChapter, setDeletingChapter] = useState<number | null>(null);
  const [adminQuestionCount, setAdminQuestionCount] = useState(0);
  const bannerTimer = useRef<number | null>(null);
  const importSample = useMemo(
    () => IMPORT_SAMPLE.replace('"chapter": 1', `"chapter": ${chapters[0]?.number ?? 1}`),
    [chapters],
  );

  const showBanner = useCallback((type: "success" | "error", message: string) => {
    setBanner({ type, message });
    if (bannerTimer.current !== null) window.clearTimeout(bannerTimer.current);
    bannerTimer.current = window.setTimeout(() => setBanner(null), 4000);
  }, []);

  const loadQuestions = useCallback(async () => {
    setBusy(true);
    setLoadError("");
    try {
      const result = await apiRequest<{ questions: AdminQuestion[] }>("/api/admin/questions");
      setQuestions(result.questions);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : t.common.error);
    } finally {
      setBusy(false);
    }
  }, [t.common.error]);

  const loadBatches = useCallback(async () => {
    try {
      const result = await apiRequest<{ batches: Batch[] }>("/api/admin/batches");
      setAdminBatches(result.batches);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : t.common.error);
    }
  }, [t.common.error]);

  const loadStudents = useCallback(async () => {
    setBusy(true);
    setLoadError("");
    try {
      const params = new URLSearchParams();
      if (studentBatchFilter !== "all") params.set("batchId", studentBatchFilter);
      if (studentChapterFilter !== "all") params.set("chapter", studentChapterFilter);
      const suffix = params.size ? `?${params.toString()}` : "";
      const result = await apiRequest<{ students: AdminStudent[] }>(`/api/admin/students${suffix}`);
      setStudents(result.students);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : t.common.error);
    } finally {
      setBusy(false);
    }
  }, [studentBatchFilter, studentChapterFilter, t.common.error]);

  useEffect(() => {
    if (checkingSession) return;
    if (!authenticated) {
      navigate("/admin/login");
      return;
    }
    void loadQuestions();
    void loadBatches();
  }, [authenticated, checkingSession, loadBatches, loadQuestions]);

  useEffect(() => {
    if (authenticated && tab === "students") void loadStudents();
  }, [authenticated, tab, loadStudents]);

  useEffect(() => {
    setAdminQuestionCount(questions.length);
    setPage(1);
  }, [questions]);

  useEffect(() => {
    if (chapters.length && !chapters.some((chapter) => String(chapter.number) === manualChapter)) {
      setManualChapter(String(chapters[0].number));
    }
  }, [chapters, manualChapter]);

  const filteredQuestions = useMemo(
    () => questionFilter === "all" ? questions : questions.filter((question) => question.chapter === Number(questionFilter)),
    [questionFilter, questions],
  );
  const pageCount = Math.max(1, Math.ceil(filteredQuestions.length / 20));
  const displayedQuestions = filteredQuestions.slice((page - 1) * 20, page * 20);
  const displayedStudents = useMemo(
    () => uniqueStudentsOnly ? getUniqueStudentsByPhone(students) : students,
    [students, uniqueStudentsOnly],
  );

  useEffect(() => {
    setPage(1);
  }, [questionFilter]);

  useEffect(() => () => {
    if (bannerTimer.current !== null) window.clearTimeout(bannerTimer.current);
  }, []);

  if (checkingSession) {
    return <div className={`${cardClass} mx-auto max-w-xl p-8 text-center text-sm text-slate-600`}><LoaderCircle className="mx-auto mb-3 size-5 animate-spin text-sky-600" />{t.common.loading}</div>;
  }
  if (!authenticated) return null;

  const addManualQuestion = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanedOptions = options.map((option) => option.trim());
    if (!questionText.trim() || cleanedOptions.some((option) => !option)) {
      showBanner("error", "Fill in the question and every option.");
      return;
    }
    setBusy(true);
    try {
      await postJson("/api/admin/questions", {
        question: questionText.trim(),
        options: cleanedOptions,
        correct_index: correctIndex,
        chapter: Number(manualChapter),
      });
      setQuestionText("");
      setOptions(["", ""]);
      setCorrectIndex(0);
      showBanner("success", "Question added successfully.");
      await loadQuestions();
    } catch (error) {
      showBanner("error", error instanceof Error ? error.message : t.common.error);
    } finally {
      setBusy(false);
    }
  };

  const importQuestions = async () => {
    let parsed: unknown;
    try {
      parsed = JSON.parse(importText);
    } catch {
      showBanner("error", t.admin.invalidJson);
      return;
    }
    const items = Array.isArray(parsed) ? parsed : parsed && typeof parsed === "object" ? [parsed] : [];
    if (!items.length) {
      showBanner("error", t.admin.noneValid);
      return;
    }
    const normalized: { question: string; options: string[]; correct_index: number; chapter: number }[] = [];
    for (const raw of items) {
      if (!raw || typeof raw !== "object" || typeof (raw as Record<string, unknown>).question !== "string"
        || !Array.isArray((raw as Record<string, unknown>).options)
        || typeof (raw as Record<string, unknown>).correct_index !== "number") {
        showBanner("error", t.admin.badShape);
        return;
      }
      const item = raw as { question: string; options: unknown[]; correct_index: number; chapter?: unknown };
      if (item.options.length < 2) {
        showBanner("error", t.admin.fewOptions);
        return;
      }
      if (item.options.some((option) => typeof option !== "string")) {
        showBanner("error", t.admin.badShape);
        return;
      }
      const chapter = importChapter === "each" ? Number(item.chapter ?? chapters[0]?.number) : Number(importChapter);
      if (!chapters.some((availableChapter) => availableChapter.number === chapter)
        || !item.question.trim()
        || item.options.some((option) => !(option as string).trim())
        || !Number.isInteger(item.correct_index)
        || item.correct_index < 0
        || item.correct_index >= item.options.length) {
        showBanner("error", t.admin.noneValid);
        return;
      }
      normalized.push({
        question: item.question.trim(),
        options: item.options.map((option) => (option as string).trim()),
        correct_index: item.correct_index,
        chapter,
      });
    }
    setBusy(true);
    try {
      const result = await postJson<{ count: number }>("/api/admin/questions/import", { items: normalized });
      setImportText("");
      showBanner("success", `${result.count} questions imported successfully.`);
      await loadQuestions();
    } catch (error) {
      showBanner("error", error instanceof Error ? error.message : t.common.error);
    } finally {
      setBusy(false);
    }
  };

  const deleteQuestion = async (question: AdminQuestion) => {
    if (!window.confirm(`Delete this question from ${getChapterName(chapters, question.chapter)}? This cannot be undone.`)) return;
    try {
      await apiRequest(`/api/admin/questions/${question.id}`, { method: "DELETE" });
      showBanner("success", "Question deleted.");
      await loadQuestions();
    } catch (error) {
      showBanner("error", error instanceof Error ? error.message : t.common.error);
    }
  };

  const deleteFilteredQuestions = async () => {
    const count = filteredQuestions.length;
    if (!count) return;
    const scope = questionFilter === "all"
      ? "all questions"
      : `all ${count} questions in ${getChapterName(chapters, Number(questionFilter))}`;
    if (!window.confirm(`Delete ${count} ${scope}? ${t.admin.deleteConfirm}`)) return;
    try {
      const query = questionFilter === "all" ? "" : `?chapter=${questionFilter}`;
      const result = await apiRequest<{ deleted: number }>(`/api/admin/questions${query}`, { method: "DELETE" });
      showBanner("success", `${result.deleted} questions deleted.`);
      await loadQuestions();
    } catch (error) {
      showBanner("error", error instanceof Error ? error.message : t.common.error);
    }
  };

  const exportFilteredQuestions = () => {
    const exportData = filteredQuestions.map(({ question, options, correct_index, chapter }) => ({
      question,
      options,
      correct_index,
      chapter,
    }));
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = questionFilter === "all"
      ? "ict-questions-all.json"
      : `ict-questions-chapter-${questionFilter}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  const addBatch = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!newBatchName.trim()) return;
    setCreatingBatch(true);
    try {
      await postJson("/api/admin/batches", { name: newBatchName.trim() });
      setNewBatchName("");
      showBanner("success", "Batch created.");
      await Promise.all([loadBatches(), onBatchesChanged()]);
    } catch (error) {
      showBanner("error", error instanceof Error ? error.message : t.common.error);
    } finally {
      setCreatingBatch(false);
    }
  };

  const addChapter = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!newChapterName.trim()) return;
    setSavingChapter(true);
    try {
      const result = await postJson<{ chapter: Chapter }>("/api/admin/chapters", { name: newChapterName.trim() });
      setNewChapterName("");
      setManualChapter(String(result.chapter.number));
      showBanner("success", "Chapter added.");
      await onChaptersChanged();
    } catch (error) {
      showBanner("error", error instanceof Error ? error.message : t.common.error);
    } finally {
      setSavingChapter(false);
    }
  };

  const renameChapter = async (event: FormEvent<HTMLFormElement>, chapter: Chapter) => {
    event.preventDefault();
    if (!editingChapterName.trim()) return;
    setSavingChapter(true);
    try {
      await apiRequest(`/api/admin/chapters/${chapter.number}`, {
        method: "PUT",
        body: JSON.stringify({ name: editingChapterName.trim() }),
      });
      setEditingChapter(null);
      setEditingChapterName("");
      showBanner("success", "Chapter renamed.");
      await onChaptersChanged();
    } catch (error) {
      showBanner("error", error instanceof Error ? error.message : t.common.error);
    } finally {
      setSavingChapter(false);
    }
  };

  const deleteChapter = async (chapter: Chapter) => {
    if (!window.confirm(`Delete "${chapter.name}"? Chapters with questions or quiz results cannot be deleted.`)) return;
    setDeletingChapter(chapter.number);
    try {
      await apiRequest(`/api/admin/chapters/${chapter.number}`, { method: "DELETE" });
      if (questionFilter === String(chapter.number)) setQuestionFilter("all");
      if (studentChapterFilter === String(chapter.number)) setStudentChapterFilter("all");
      if (manualChapter === String(chapter.number)) {
        setManualChapter(String(chapters.find((item) => item.number !== chapter.number)?.number ?? ""));
      }
      showBanner("success", "Chapter deleted.");
      await onChaptersChanged();
    } catch (error) {
      showBanner("error", error instanceof Error ? error.message : t.common.error);
    } finally {
      setDeletingChapter(null);
    }
  };

  const deleteBatch = async (batch: Batch) => {
    const message = `Delete batch "${batch.name}"? Students linked to it will keep their records but lose the batch association.`;
    if (!window.confirm(message)) return;
    try {
      await apiRequest(`/api/admin/batches/${batch.id}`, { method: "DELETE" });
      showBanner("success", "Batch deleted.");
      await Promise.all([loadBatches(), onBatchesChanged()]);
    } catch (error) {
      showBanner("error", error instanceof Error ? error.message : t.common.error);
    }
  };

  const deleteStudent = async (student: AdminStudent) => {
    if (!window.confirm(`${t.admin.deleteStudentConfirm}\n\n${student.name} · ${student.phone}`)) return;
    setDeletingStudentId(student.id);
    try {
      await apiRequest(`/api/admin/students/${student.id}`, { method: "DELETE" });
      showBanner("success", `${student.name} deleted.`);
      await loadStudents();
    } catch (error) {
      showBanner("error", error instanceof Error ? error.message : t.common.error);
    } finally {
      setDeletingStudentId(null);
    }
  };

  const tabs: { id: AdminTab; label: string; icon: typeof BookOpen; count?: number }[] = [
    { id: "questions", label: t.admin.questions, icon: BookOpen, count: adminQuestionCount },
    { id: "students", label: `${t.admin.students} (${students.length})`, icon: UsersRound },
    { id: "batches", label: `${t.admin.batches} (${adminBatches.length})`, icon: GraduationCap },
    { id: "chapters", label: `${t.admin.chapters} (${chapters.length})`, icon: BookOpen },
  ];

  return (
    <section className="mx-auto max-w-6xl">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-950">{t.admin.panelTitle}</h1>
          <p className="mt-1 text-sm text-slate-600">{t.admin.panelDescription}</p>
        </div>
        <button type="button" className={ghostButtonClass} onClick={() => void onLogout()}><LogOut className="size-4" />{t.admin.logout}</button>
      </div>
      {banner && <div className="mb-5"><Notice tone={banner.type}>{banner.message}</Notice></div>}
      {loadError && <div className="mb-5"><Notice>{loadError}</Notice></div>}
      {chapterError && <div className="mb-5"><Notice>{chapterError}</Notice></div>}
      <div className="mb-5 flex gap-1 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-1.5">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button type="button" key={id} onClick={() => setTab(id)} className={classNames(
            "inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition sm:px-4",
            tab === id ? "bg-sky-600 text-white shadow-sm" : "text-slate-600 hover:bg-slate-100",
          )}><Icon className="size-4" />{label}</button>
        ))}
      </div>

      {tab === "questions" && (
        <div className="space-y-5">
          <div className={`${cardClass} p-4 sm:p-6`}>
            <div className="mb-5 flex gap-2 border-b border-slate-100 pb-3">
              {(["manual", "import"] as const).map((item) => (
                <button key={item} type="button" onClick={() => setMode(item)} className={classNames(
                  "rounded-lg px-3 py-2 text-sm font-semibold",
                  mode === item ? "bg-sky-50 text-sky-700" : "text-slate-500 hover:bg-slate-50",
                )}>{item === "manual" ? t.admin.manual : t.admin.import}</button>
              ))}
            </div>
            {mode === "manual" ? (
              <form className="space-y-5" onSubmit={(event) => void addManualQuestion(event)}>
                <h2 className="text-lg font-bold text-slate-950">{t.admin.addQuestion}</h2>
                <label className="block">
                  <span className="mb-2 block text-sm font-semibold text-slate-700">{t.admin.questionText}</span>
                  <textarea rows={3} className={`${inputClass} resize-y`} value={questionText} onChange={(event) => setQuestionText(event.target.value)} required />
                </label>
                <div className="space-y-3">
                  {options.map((option, index) => (
                    <div key={`option-${index}`} className="flex items-center gap-2">
                      <button type="button" aria-label={t.admin.markCorrect} title={t.admin.markCorrect} onClick={() => setCorrectIndex(index)} className={classNames(
                        "grid size-9 shrink-0 place-items-center rounded-full border text-xs font-bold",
                        correctIndex === index ? "border-emerald-500 bg-emerald-500 text-white" : "border-slate-300 text-slate-500 hover:border-emerald-400",
                      )}>{ANSWER_LETTERS[index] ?? index + 1}</button>
                      <input className={inputClass} aria-label={`${t.admin.option} ${index + 1}`} placeholder={`${t.admin.option} ${index + 1}`} value={option} onChange={(event) => setOptions((current) => current.map((value, i) => i === index ? event.target.value : value))} />
                      {options.length > 2 && <button type="button" aria-label="Remove option" className="grid size-10 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600" onClick={() => {
                        setOptions((current) => current.filter((_, i) => i !== index));
                        setCorrectIndex((current) => current === index ? 0 : current > index ? current - 1 : current);
                      }}><X className="size-4" /></button>}
                    </div>
                  ))}
                </div>
                <button type="button" className={`${ghostButtonClass} min-h-10`} onClick={() => setOptions((current) => [...current, ""])}><Plus className="size-4" />{t.admin.addOption}</button>
                <p className="text-xs text-slate-500">{t.admin.helper}</p>
                <label className="block max-w-xs">
                  <span className="mb-2 block text-sm font-semibold text-slate-700">{t.admin.chapter}</span>
                  <select className={`${inputClass} appearance-none`} value={manualChapter} onChange={(event) => setManualChapter(event.target.value)} disabled={!chapters.length}>
                    {chapters.map((chapter) => <option key={chapter.number} value={chapter.number}>{chapter.name}</option>)}
                  </select>
                </label>
                <button type="submit" className={primaryButtonClass} disabled={busy || !chapters.length}>{busy ? <><LoaderCircle className="size-4 animate-spin" />{t.admin.saving}</> : <><Plus className="size-4" />{t.admin.save}</>}</button>
              </form>
            ) : (
              <div className="space-y-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-950">{t.admin.import}</h2>
                  <p className="mt-1 text-sm leading-6 text-slate-600">{t.admin.importDescription}</p>
                </div>
                <label className="block max-w-sm">
                  <span className="mb-2 block text-sm font-semibold text-slate-700">{t.admin.importChapter}</span>
                  <select className={`${inputClass} appearance-none`} value={importChapter} onChange={(event) => setImportChapter(event.target.value)}>
                    <option value="each">{t.admin.eachChapter}</option>
                    {chapters.map((chapter) => <option key={chapter.number} value={chapter.number}>{t.admin.applyAll} — {chapter.name}</option>)}
                  </select>
                </label>
                <pre className="overflow-x-auto rounded-xl bg-slate-950 p-4 font-mono text-xs leading-6 text-slate-100">{importSample}</pre>
                <textarea aria-label={t.admin.import} className={`${inputClass} min-h-48 resize-y font-mono text-xs leading-5`} value={importText} onChange={(event) => setImportText(event.target.value)} placeholder={importSample} />
                <button type="button" className={primaryButtonClass} disabled={busy || !chapters.length || !importText.trim()} onClick={() => void importQuestions()}>
                  {busy ? <><LoaderCircle className="size-4 animate-spin" />{t.admin.importing}</> : <><FileJson2 className="size-4" />{t.admin.importButton}</>}
                </button>
              </div>
            )}
          </div>

          <div className={`${cardClass} overflow-hidden`}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-4 sm:px-6">
              <h2 className="font-bold text-slate-950">{t.admin.existing} ({filteredQuestions.length})</h2>
              <div className="flex flex-wrap items-center gap-2">
                <select aria-label="Filter by chapter" className={`${inputClass} min-h-10 w-auto py-2`} value={questionFilter} onChange={(event) => setQuestionFilter(event.target.value)}>
                  <option value="all">{t.admin.allChapters}</option>
                  {chapters.map((chapter) => <option key={chapter.number} value={chapter.number}>{chapter.name}</option>)}
                </select>
                <button type="button" className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50" onClick={exportFilteredQuestions} disabled={!filteredQuestions.length}>
                  <Download className="size-3.5" />{t.admin.exportJson}
                </button>
                <button type="button" className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-rose-200 px-3 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50" onClick={() => void deleteFilteredQuestions()} disabled={!filteredQuestions.length}>
                  <Trash2 className="size-3.5" />{questionFilter === "all" ? t.admin.deleteAll : `${t.admin.deleteChapter} ${getChapterName(chapters, Number(questionFilter))}`}
                </button>
              </div>
            </div>
            {busy && questions.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-slate-500"><LoaderCircle className="mr-2 inline size-4 animate-spin" />{t.common.loading}</p>
            ) : displayedQuestions.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-slate-500">{t.common.noQuestions}</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {displayedQuestions.map((question, index) => (
                  <article key={question.id} className="p-4 sm:p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-500">Q{(page - 1) * 20 + index + 1} · <span className="text-sky-700">{getChapterName(chapters, question.chapter)}</span></p>
                        <p className="mt-2 text-sm font-semibold leading-6 text-slate-900"><MathText text={question.question} /></p>
                      </div>
                      <button type="button" aria-label="Delete question" className="grid size-9 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600" onClick={() => void deleteQuestion(question)}><Trash2 className="size-4" /></button>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {question.options.map((option, optionIndex) => (
                        <span key={optionIndex} className={classNames("rounded-lg border px-2.5 py-1.5 text-xs", optionIndex === question.correct_index ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-slate-200 bg-slate-50 text-slate-600")}>
                          <b className="mr-1">{ANSWER_LETTERS[optionIndex] ?? optionIndex + 1}.</b><MathText text={option} />
                        </span>
                      ))}
                    </div>
                  </article>
                ))}
              </div>
            )}
            {filteredQuestions.length > 20 && (
              <div className="flex items-center justify-center gap-4 border-t border-slate-100 px-4 py-3">
                <button type="button" className={ghostButtonClass + " min-h-9 px-3 py-1.5 text-xs"} onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page === 1}><ChevronLeft className="size-3.5" />{t.admin.prev}</button>
                <span className="text-xs text-slate-500">{t.admin.page} {page} {t.admin.of} {pageCount}</span>
                <button type="button" className={ghostButtonClass + " min-h-9 px-3 py-1.5 text-xs"} onClick={() => setPage((current) => Math.min(pageCount, current + 1))} disabled={page === pageCount}>{t.admin.next}<ChevronRight className="size-3.5" /></button>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === "students" && (
        <div className={`${cardClass} overflow-hidden`}>
          <div className="grid gap-3 border-b border-slate-100 p-4 sm:grid-cols-2 sm:px-5 lg:grid-cols-[1fr_1fr_auto]">
            <select aria-label={t.admin.allBatches} className={`${inputClass} appearance-none`} value={studentBatchFilter} onChange={(event) => setStudentBatchFilter(event.target.value)}>
              <option value="all">{t.admin.allBatches}</option>
              {batches.map((batch) => <option key={batch.id} value={batch.id}>{batch.name}</option>)}
            </select>
            <select aria-label="Filter by chapter attempts" className={`${inputClass} appearance-none`} value={studentChapterFilter} onChange={(event) => setStudentChapterFilter(event.target.value)}>
              <option value="all">{t.admin.allChapters}</option>
              {chapters.map((chapter) => <option key={chapter.number} value={chapter.number}>{chapter.name} attempts</option>)}
            </select>
            <label className="flex min-h-11 items-center gap-2 whitespace-nowrap px-1 text-sm font-medium text-slate-700">
              <input
                type="checkbox"
                checked={uniqueStudentsOnly}
                onChange={(event) => setUniqueStudentsOnly(event.target.checked)}
                className="size-4 accent-sky-600"
              />
              {t.admin.uniqueStudents}
            </label>
          </div>
          {busy ? <p className="p-8 text-center text-sm text-slate-500"><LoaderCircle className="mr-2 inline size-4 animate-spin" />{t.common.loading}</p>
            : displayedStudents.length === 0 ? <p className="p-8 text-center text-sm text-slate-500">{students.length === 0 ? t.admin.noStudents : t.admin.noUniqueStudents}</p>
              : <>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full min-w-[850px] text-left text-sm">
                    <thead className="bg-slate-50 text-xs font-semibold text-slate-500"><tr>{["Name", "Phone", "College", "Roll", "Batch", t.admin.attempts, t.admin.bestScore, t.admin.lastTest, ""].map((heading, index) => <th key={`${heading}-${index}`} className="px-4 py-3">{heading}</th>)}</tr></thead>
                    <tbody className="divide-y divide-slate-100">
                      {displayedStudents.map((student) => <tr key={student.id}>
                        <td className="px-4 py-3 font-semibold text-slate-900">{student.name}</td>
                        <td className="px-4 py-3 text-slate-600">{student.phone}</td>
                        <td className="px-4 py-3 text-slate-600">{student.college_name}</td>
                        <td className="px-4 py-3 text-slate-600">{student.roll_number}</td>
                        <td className="px-4 py-3 text-slate-600">{student.batch_name ?? "—"}</td>
                        <td className="px-4 py-3 text-center text-slate-600">{student.attempts}</td>
                        <td className="px-4 py-3 text-center font-semibold text-emerald-700">{student.best_score === null ? "—" : `${student.best_score}/${student.last_total}`}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-600">{formatDateTime(student.last_attempt_at)}</td>
                        <td className="px-4 py-2 text-right">
                          <button
                            type="button"
                            aria-label={`${t.admin.deleteStudent}: ${student.name}`}
                            title={t.admin.deleteStudent}
                            disabled={deletingStudentId === student.id}
                            className="grid size-9 place-items-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                            onClick={() => void deleteStudent(student)}
                          >
                            {deletingStudentId === student.id ? <LoaderCircle className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
                          </button>
                        </td>
                      </tr>)}
                    </tbody>
                  </table>
                </div>
                <div className="space-y-3 p-4 md:hidden">
                  {displayedStudents.map((student) => <article key={student.id} className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                    <div className="flex items-start justify-between gap-3"><div><p className="font-bold text-slate-900">{student.name}</p><p className="mt-1 text-xs text-slate-500">{student.phone}</p></div><div className="flex items-start gap-2"><p className="text-right text-xs font-semibold text-emerald-700">{student.best_score === null ? "—" : `${student.best_score}/${student.last_total}`}<span className="block font-normal text-slate-500">{student.attempts} {t.admin.attempts}</span></p><button type="button" aria-label={`${t.admin.deleteStudent}: ${student.name}`} title={t.admin.deleteStudent} disabled={deletingStudentId === student.id} className="grid size-9 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-rose-100 hover:text-rose-600 disabled:opacity-50" onClick={() => void deleteStudent(student)}>{deletingStudentId === student.id ? <LoaderCircle className="size-4 animate-spin" /> : <Trash2 className="size-4" />}</button></div></div>
                    <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-600"><span>{student.college_name}</span><span>{student.roll_number}</span><span>{student.batch_name ?? "—"}</span><span className="col-span-2">{t.admin.lastTest}: {formatDateTime(student.last_attempt_at)}</span></div>
                  </article>)}
                </div>
              </>}
        </div>
      )}

      {tab === "batches" && (
        <div className={`${cardClass} p-4 sm:p-6`}>
          <h2 className="text-lg font-bold text-slate-950">{t.admin.batchesTitle}</h2>
          <p className="mt-1 text-sm text-slate-600">{t.admin.batchesDescription}</p>
          <form className="mt-5 flex flex-col gap-2 sm:flex-row" onSubmit={(event) => void addBatch(event)}>
            <input className={inputClass} placeholder={t.admin.batchName} value={newBatchName} onChange={(event) => setNewBatchName(event.target.value)} />
            <button type="submit" className={primaryButtonClass} disabled={creatingBatch || !newBatchName.trim()}>{creatingBatch ? <LoaderCircle className="size-4 animate-spin" /> : <Plus className="size-4" />}{creatingBatch ? t.admin.creating : t.admin.add}</button>
          </form>
          <div className="mt-5 divide-y divide-slate-100 rounded-xl border border-slate-100">
            {adminBatches.length === 0 ? <p className="p-5 text-center text-sm text-slate-500">{t.admin.noBatches}</p>
              : adminBatches.map((batch) => <div key={batch.id} className="flex items-center justify-between gap-4 px-4 py-3">
                <span className="flex items-center gap-3 font-medium text-slate-800"><GraduationCap className="size-4 text-sky-600" />{batch.name}</span>
                <button type="button" aria-label={`Delete ${batch.name}`} className="grid size-9 place-items-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600" onClick={() => void deleteBatch(batch)}><Trash2 className="size-4" /></button>
              </div>)}
          </div>
        </div>
      )}

      {tab === "chapters" && (
        <div className={`${cardClass} p-4 sm:p-6`}>
          <h2 className="text-lg font-bold text-slate-950">{t.admin.chaptersTitle}</h2>
          <p className="mt-1 text-sm text-slate-600">{t.admin.chaptersDescription}</p>
          <form className="mt-5 flex flex-col gap-2 sm:flex-row" onSubmit={(event) => void addChapter(event)}>
            <input
              className={inputClass}
              placeholder={t.admin.chapterName}
              value={newChapterName}
              onChange={(event) => setNewChapterName(event.target.value)}
              maxLength={120}
              required
            />
            <button type="submit" className={primaryButtonClass} disabled={savingChapter || !newChapterName.trim()}>
              {savingChapter ? <LoaderCircle className="size-4 animate-spin" /> : <Plus className="size-4" />}
              {savingChapter ? t.admin.creating : t.admin.add}
            </button>
          </form>
          <div className="mt-5 divide-y divide-slate-100 rounded-xl border border-slate-100">
            {chapters.length === 0 ? <p className="p-5 text-center text-sm text-slate-500">{t.admin.noChapters}</p>
              : chapters.map((chapter) => (
                <div key={chapter.number} className="flex items-center justify-between gap-3 px-4 py-3">
                  {editingChapter === chapter.number ? (
                    <form className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row" onSubmit={(event) => void renameChapter(event, chapter)}>
                      <input
                        className={`${inputClass} min-w-0`}
                        aria-label={t.admin.renameChapter}
                        value={editingChapterName}
                        onChange={(event) => setEditingChapterName(event.target.value)}
                        maxLength={120}
                        required
                        autoFocus
                      />
                      <div className="flex gap-2">
                        <button type="submit" className={`${primaryButtonClass} min-h-10 px-3`} disabled={savingChapter || !editingChapterName.trim()}>
                          {savingChapter ? <LoaderCircle className="size-4 animate-spin" /> : <Save className="size-4" />}
                          {t.admin.saveChapterName}
                        </button>
                        <button type="button" className={`${ghostButtonClass} min-h-10 px-3`} onClick={() => setEditingChapter(null)} disabled={savingChapter}>
                          {t.admin.cancel}
                        </button>
                      </div>
                    </form>
                  ) : (
                    <>
                      <span className="flex min-w-0 items-center gap-3 font-medium text-slate-800">
                        <BookOpen className="size-4 shrink-0 text-sky-600" />
                        <span className="truncate">{chapter.name}</span>
                      </span>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          aria-label={`${t.admin.renameChapter}: ${chapter.name}`}
                          title={t.admin.renameChapter}
                          className="grid size-9 place-items-center rounded-lg text-slate-400 hover:bg-sky-50 hover:text-sky-700"
                          onClick={() => {
                            setEditingChapter(chapter.number);
                            setEditingChapterName(chapter.name);
                          }}
                        >
                          <Pencil className="size-4" />
                        </button>
                        <button
                          type="button"
                          aria-label={`${t.admin.deleteChapterItem}: ${chapter.name}`}
                          title={t.admin.deleteChapterItem}
                          disabled={deletingChapter === chapter.number}
                          className="grid size-9 place-items-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                          onClick={() => void deleteChapter(chapter)}
                        >
                          {deletingChapter === chapter.number ? <LoaderCircle className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ))}
          </div>
        </div>
      )}
    </section>
  );
}
