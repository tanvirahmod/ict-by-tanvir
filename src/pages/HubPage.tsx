import {
  ArrowRight,
  ArrowUpRight,
  Binary,
  BookOpen,
  Calculator,
  ClipboardCheck,
  Hash,
  Plus,
  Minus,
} from "lucide-react";
import { Link } from "../lib/router";
import { site } from "../site";

const tools = [
  {
    number: "01",
    category: "BOOLEAN ALGEBRA",
    title: "Boolean Lab",
    description: "Simplify expressions step by step, see the law behind every change, and verify your result with a truth table.",
    action: "Open Boolean Lab",
    href: "/boolean-lab",
    icon: Binary,
    detail: "Derivations · Truth tables · Verification",
  },
  {
    number: "02",
    category: "NUMBER SYSTEMS",
    title: "Two’s Complement",
    description: "Work through signed binary addition and subtraction with clear conversions, carry, and overflow explanations.",
    action: "Use the calculator",
    href: "/twos-complement",
    icon: Calculator,
    detail: "Binary · Octal · Decimal · Hex",
  },
  {
    number: "03",
    category: "EXAM PRACTICE",
    title: "ICT MCQ Test",
    description: "Take a timed chapter quiz, review every answer, and compare your best score on the leaderboard.",
    action: "Start a practice test",
    href: "/test",
    icon: ClipboardCheck,
    detail: "Timed quizzes · Answer review · Leaderboard",
  },
  {
    number: "04",
    category: "NUMBER SYSTEMS",
    title: "Number System Converter",
    description: "Convert Decimal, Hexadecimal, Octal, and Binary values instantly — including fractions.",
    action: "Convert a number",
    href: "/converter",
    icon: Hash,
    detail: "Decimal · Hexadecimal · Octal · Binary",
  },
  {
    number: "05",
    category: "NUMBER SYSTEMS",
    title: "Number System Addition",
    description: "Add numbers written in different bases, choose the answer’s number system, and work with fractional values.",
    action: "Add numbers",
    href: "/number-addition",
    icon: Plus,
    detail: "Mixed bases · Multiple numbers · Fractions",
  },
  {
    number: "06",
    category: "NUMBER SYSTEMS",
    title: "Number System Subtraction",
    description: "Subtract mixed-base numbers with independent base choices for every operand and the answer, including fractions.",
    action: "Subtract numbers",
    href: "/number-subtraction",
    icon: Minus,
    detail: "Mixed bases · Multiple numbers · Fractions",
  },
];

export default function HubPage() {
  return (
    <div className="ict-hub min-h-screen bg-white text-[#080808]">
      <header className="ict-hub-header sticky top-0 z-30 border-b border-black/10 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex h-[72px] max-w-6xl items-center justify-between px-5 sm:px-8">
          <Link to="/ict-apps" className="ict-hub-brand" aria-label={`${site.name} ICT tools home`}>
            <span className="ict-hub-mark">t.</span>
            <span>
              <strong>{site.name}</strong>
              <small>ICT LEARNING TOOLS</small>
            </span>
          </Link>
          <nav aria-label="Main navigation" className="flex items-center gap-3 sm:gap-6">
            <a href="#apps" className="text-sm font-semibold text-black/65 transition hover:text-black">Explore apps</a>
            <Link to="/" className="ict-hub-nav-link hidden sm:inline-flex">About Tanvir <ArrowUpRight aria-hidden="true" /></Link>
          </nav>
        </div>
      </header>

      <main>
        <section className="ict-hub-hero relative mx-auto mt-5 flex max-w-6xl flex-col justify-between gap-10 overflow-hidden px-6 py-12 sm:mt-7 sm:px-10 sm:py-16 lg:min-h-[390px] lg:flex-row lg:items-end lg:px-14">
          <div className="relative z-10 max-w-3xl">
            <p className="ict-hub-kicker"><span /> A SMALL TOOLKIT FOR ICT</p>
            <h1 className="mt-5 max-w-3xl text-4xl font-bold leading-[1.08] tracking-[-0.055em] text-white sm:text-5xl lg:text-6xl">
              Understand the logic.<br className="hidden sm:block" /> Practice with confidence.
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-7 text-white/70 sm:text-lg">
              Interactive tools for digital logic, number systems, and exam practice — built to make each idea easier to follow.
            </p>
            <a href="#apps" className="ict-hub-primary-link mt-7">
              Explore the tools <ArrowRight className="size-4" />
            </a>
          </div>
          <div className="ict-hub-formula hidden shrink-0 lg:block" aria-hidden="true">
            <span>F = A + BC</span>
            <span>−13 + 6 = ?</span>
            <span>A · B · C · D</span>
          </div>
          <BookOpen className="absolute -bottom-16 -right-10 size-64 text-white/[0.035] sm:-right-2 sm:size-80" aria-hidden="true" />
        </section>

        <section id="apps" className="mx-auto max-w-6xl px-5 py-14 sm:px-8 sm:py-20">
          <div className="ict-hub-section-heading">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-black/50">THE TOOLKIT</p>
            <h2 className="mt-3 text-3xl font-bold tracking-[-0.045em] sm:text-4xl">Pick up where you need help.</h2>
            <p className="mt-3 max-w-2xl text-base leading-7 text-black/60">
              Each tool focuses on one part of ICT, with practical examples and explanations as you work.
            </p>
          </div>

          <div className="mt-9 grid gap-4 md:grid-cols-2">
            {tools.map(({ number, category, title, description, action, href, icon: Icon, detail }) => (
              <Link key={href} to={href} className="ict-tool-card group">
                <div className="flex items-start justify-between gap-4">
                  <span className="ict-tool-icon"><Icon className="size-6" strokeWidth={1.8} /></span>
                  <span className="font-mono text-xs font-medium text-black/40">{number}</span>
                </div>
                <p className="mt-7 text-[11px] font-bold tracking-[0.14em] text-black/45">{category}</p>
                <h3 className="mt-2 text-2xl font-bold tracking-tight text-black">{title}</h3>
                <p className="mt-3 min-h-[84px] text-sm leading-6 text-black/65">{description}</p>
                <p className="mt-4 border-t border-black/10 pt-4 text-xs leading-5 text-black/45">{detail}</p>
                <span className="ict-tool-action">
                  {action}<ArrowUpRight className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                </span>
              </Link>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-black/10">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-5 py-6 text-xs text-black/50 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <span>Thoughtful tools for learning ICT.</span>
          <Link to="/" className="font-semibold text-black/70 hover:text-black">Made by {site.name} <ArrowUpRight className="inline size-3.5" /></Link>
        </div>
      </footer>
    </div>
  );
}
