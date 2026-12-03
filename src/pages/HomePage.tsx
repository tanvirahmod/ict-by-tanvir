import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import {
  Accessibility,
  ArrowDown,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  Clock3,
  Code2,
  Database,
  Gauge,
  GitBranch,
  Layers,
  LoaderCircle,
  Mail,
  Menu,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trophy,
  X,
  Zap,
} from "lucide-react";
import { Link } from "../lib/router";
import { apiRequest, type Chapter } from "../lib/examApi";
import { site } from "../site";

const NAV_LINKS = [
  { label: "Work", href: "#work" },
  { label: "About", href: "#about" },
  { label: "Toolbox", href: "#toolbox" },
  { label: "Contact", href: "#contact" },
];

const STACK = [
  { label: "Interface", icon: Layers, items: ["React", "Next.js", "TypeScript", "Tailwind CSS"] },
  { label: "Foundations", icon: Accessibility, items: ["HTML", "Modern CSS", "Accessibility", "Responsive layout"] },
  { label: "Backend", icon: Database, items: ["Node.js", "REST APIs", "SQL", "Auth"] },
  { label: "Motion", icon: Zap, items: ["CSS animation", "Framer Motion", "Micro-interactions"] },
  { label: "Quality", icon: Gauge, items: ["Performance", "Testing", "Semantics", "Core Web Vitals"] },
  { label: "Workflow", icon: GitBranch, items: ["Git", "Figma", "Vite", "Code review"] },
];

const PRINCIPLES = [
  {
    title: "Clarity over cleverness",
    description: "The best code is the code the next person can read. The best interface is the one nobody has to think about.",
  },
  {
    title: "Fast by default",
    description: "Performance is a design decision, not a cleanup pass. I build with the budget in mind from the first commit.",
  },
  {
    title: "Accessible, always",
    description: "Keyboard paths, contrast, semantics, reduced motion. The baseline — never the bonus round.",
  },
];

const FLOATING_WORDS = [
  { word: "curiosity", left: "8%", top: "22%", delay: "-1s", duration: "10s" },
  { word: "craft", left: "72%", top: "17%", delay: "-6s", duration: "12s" },
  { word: "clarity", left: "4%", top: "43%", delay: "-9s", duration: "11s" },
  { word: "imagine", left: "79%", top: "35%", delay: "-3s", duration: "13s" },
  { word: "iterate", left: "13%", top: "61%", delay: "-7s", duration: "12s" },
  { word: "wonder", left: "74%", top: "54%", delay: "-11s", duration: "10s" },
  { word: "make it matter", left: "28%", top: "12%", delay: "-4s", duration: "14s" },
  { word: "good things take thought", left: "20%", top: "76%", delay: "-8s", duration: "13s" },
  { word: "create", left: "60%", top: "72%", delay: "-2s", duration: "11s" },
  { word: "stay curious", left: "47%", top: "24%", delay: "-10s", duration: "14s" },
  { word: "details matter", left: "42%", top: "87%", delay: "-5s", duration: "12s" },
  { word: "build with care", left: "84%", top: "83%", delay: "-12s", duration: "13s" },
];

function Reveal({
  children,
  className = "",
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delay}ms` }}
      className={`home-reveal ${visible ? "is-visible" : ""} ${className}`}
    >
      {children}
    </div>
  );
}

function SectionHeading({
  index,
  label,
  title,
  description,
}: {
  index: string;
  label: string;
  title: ReactNode;
  description: string;
}) {
  return (
    <Reveal className="home-section-heading">
      <div className="home-section-index">{index}</div>
      <div className="home-section-title">
        <p className="home-eyebrow">{label}</p>
        <h2>{title}</h2>
      </div>
      <p className="home-section-description">{description}</p>
    </Reveal>
  );
}

function HomeHeader() {
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  return (
    <header className="home-header">
      <div className="home-header-inner">
        <a href="#top" className="home-wordmark" aria-label={`${site.name} — home`}>
          <span className="home-monogram">t<span>.</span></span>
          <span className="home-wordmark-copy">
            <strong>{site.name}</strong>
            <small>Independent developer</small>
          </span>
        </a>

        <nav className="home-desktop-nav" aria-label="Primary">
          {NAV_LINKS.map((link) => (
            <a key={link.href} href={link.href}>{link.label}</a>
          ))}
        </nav>

        <div className="home-header-actions">
          <Link to="/ict-apps" className="home-header-cta">
            ICT Apps <ArrowUpRight aria-hidden="true" />
          </Link>
          <button
            type="button"
            className="home-menu-button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-expanded={menuOpen}
            aria-controls="home-mobile-navigation"
            aria-label={menuOpen ? "Close navigation" : "Open navigation"}
          >
            {menuOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav id="home-mobile-navigation" className="home-mobile-nav" aria-label="Mobile">
          {NAV_LINKS.map((link) => (
            <a key={link.href} href={link.href} onClick={() => setMenuOpen(false)}>
              {link.label}<ArrowUpRight aria-hidden="true" />
            </a>
          ))}
          <Link to="/ict-apps" onClick={() => setMenuOpen(false)}>
            Explore ICT Apps<ArrowUpRight aria-hidden="true" />
          </Link>
        </nav>
      )}
    </header>
  );
}

function Hero() {
  return (
    <section className="home-hero" aria-labelledby="hero-title">
      <div className="home-hero-grid" aria-hidden="true" />
      <div className="home-hero-copy">
        <div className="home-availability">
          <span className="home-status-dot" />
          {site.available}
        </div>
        <p className="home-hero-kicker"><Code2 aria-hidden="true" /> WEB DEVELOPER · DESIGN / BUILD / SHIP</p>
        <h1 id="hero-title" className="home-code-headline" aria-label="I make the web feel human.">
          <span className="home-code-tag" aria-hidden="true">&lt;h1&gt;</span>
          <span className="home-code-typed home-code-typed-first" aria-hidden="true">
            I make the web
          </span>
          <span className="home-code-typed home-code-typed-second" aria-hidden="true">
            feel <em>human.</em>
          </span>
          <span className="home-code-tag home-code-tag-close" aria-hidden="true">&lt;/h1&gt;</span>
        </h1>
        <p className="home-hero-intro">
          Hey, I&apos;m <strong>{site.name}</strong> — a {site.role.toLowerCase()} turning thoughtful ideas
          into fast, accessible, and genuinely enjoyable digital experiences.
        </p>
        <div className="home-hero-actions home-hero-actions-desktop">
          <a className="home-button home-button-lime" href="#work">
            Explore my work <ArrowDownRight aria-hidden="true" />
          </a>
          <Link className="home-button home-button-outline" to="/boolean-lab">
            Try Boolean Lab <ArrowUpRight aria-hidden="true" />
          </Link>
          <Link className="home-button home-button-outline" to="/twos-complement">
            2&apos;s Complement <ArrowUpRight aria-hidden="true" />
          </Link>
        </div>
        <div className="home-hero-actions home-hero-actions-mobile">
          <Link className="home-button home-button-lime" to="/ict-apps">
            ICT Apps <ArrowUpRight aria-hidden="true" />
          </Link>
        </div>
        <div className="home-hero-meta">
          <span><small>Based in</small> The internet</span>
          <span><small>Currently into</small> Interfaces &amp; logic</span>
        </div>
      </div>

      <div className="home-hero-art" aria-label="Portrait of Tanvir">
        <div className="home-portrait-disc" />
        <div className="home-orbit home-orbit-one" />
        <div className="home-orbit home-orbit-two" />
        <svg
          className="home-orbit-type"
          viewBox="0 0 600 600"
          aria-hidden="true"
          focusable="false"
        >
          <defs>
            <path
              id="portrait-text-orbit"
              d="M 300,300 m -258,0 a 258,258 0 1,1 516,0 a 258,258 0 1,1 -516,0"
            />
          </defs>
          <circle className="home-orbit-type-guide" cx="300" cy="300" r="258" />
          <text className="home-orbit-type-copy">
            <textPath href="#portrait-text-orbit" startOffset="0%">
              BUILD WITH CARE ✳ DESIGN WITH INTENTION ✳ MAKE IT HUMAN ✳ GOOD IDEAS, BUILT WELL ✳
              BUILD WITH CARE ✳ DESIGN WITH INTENTION ✳ MAKE IT HUMAN ✳ GOOD IDEAS, BUILT WELL ✳
              <animate
                attributeName="startOffset"
                from="0%"
                to="100%"
                dur="36s"
                repeatCount="indefinite"
              />
            </textPath>
          </text>
        </svg>
        <div className="home-floating-words" aria-hidden="true">
          {FLOATING_WORDS.map(({ word, left, top, delay, duration }) => (
            <span
              className="home-floating-word"
              key={word}
              style={{ left, top, animationDelay: delay, animationDuration: duration } as CSSProperties}
            >
              {word}
            </span>
          ))}
        </div>
        <div className="home-code-card" aria-hidden="true">
          <span><i /> <i /> <i /> <b>tanvir.dev / idea.ts</b></span>
          <code><em>const</em> idea = <strong>&quot;make it matter&quot;</strong>;</code>
          <code><em>build</em>(idea); <span>✓</span></code>
        </div>
        <img
          src="/tanvir.webp"
          alt="Tanvir, web developer"
          width={1100}
          height={1017}
          fetchPriority="high"
          decoding="async"
        />
        <div className="home-portrait-caption">
          <span className="home-caption-mark">T.</span>
          <span><strong>Curious by default.</strong><small>Always building something.</small></span>
          <Sparkles aria-hidden="true" />
        </div>
        <span className="home-hero-index" aria-hidden="true">01 / 05</span>
      </div>

      <a className="home-scroll-cue" href="#work">
        <span>Scroll to explore</span><ArrowDown aria-hidden="true" />
      </a>
      <span className="home-hero-decoration" aria-hidden="true">{"{ }"}</span>
    </section>
  );
}

function HomeMCQSection() {
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [chaptersLoading, setChaptersLoading] = useState(true);
  const [chaptersError, setChaptersError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    setChaptersLoading(true);
    setChaptersError("");

    void apiRequest<{ chapters: Chapter[] }>("/api/chapters")
      .then((result) => {
        if (active) setChapters(result.chapters);
      })
      .catch((error: unknown) => {
        if (active) setChaptersError(error instanceof Error ? error.message : "Unable to load topics.");
      })
      .finally(() => {
        if (active) setChaptersLoading(false);
      });

    return () => {
      active = false;
    };
  }, [retry]);

  return (
    <section className="home-section home-mcq" aria-label="ICT multiple-choice practice">
      <div className="home-container">
        <SectionHeading
          index="02"
          label="Put your knowledge to the test"
          title={<>Practice ICT.<br /><em>One question at a time.</em></>}
          description="Chapter-wise multiple-choice practice with a timer, instant results, and answer review."
        />

        <div className="home-mcq-layout">
          <Reveal>
            <article className="home-mcq-promo">
              <div aria-hidden="true" className="home-mcq-orbit"><span>0</span><span>1</span><i /></div>
              <div className="home-mcq-promo-content">
                <p className="home-mcq-kicker"><BookOpen aria-hidden="true" /> ICT · MCQ PRACTICE</p>
                <h3>Ready to<br /><em>test your logic?</em></h3>
                <p className="home-mcq-promo-description">
                  Take a focused quiz, see your score right away, and learn from every answer.
                </p>
                <div className="home-mcq-stats">
                  <span><Clock3 aria-hidden="true" /><b>25 min</b><small>per test</small></span>
                  <span><Trophy aria-hidden="true" /><b>Live</b><small>batch scores</small></span>
                </div>
                <Link to="/test" className="home-mcq-start">
                  Start a practice test <ArrowRight aria-hidden="true" />
                </Link>
              </div>
              <span className="home-mcq-promo-index" aria-hidden="true">ICT / 02</span>
            </article>
          </Reveal>

          <Reveal delay={90}>
            <div className="home-mcq-topics">
              <div className="home-mcq-topics-header">
                <div>
                  <p className="home-mcq-kicker">THE QUESTION BANK</p>
                  <h3>Explore the topics</h3>
                </div>
                <span className="home-mcq-topic-count">
                  {chaptersLoading ? <LoaderCircle aria-label="Loading topics" /> : `${chapters.length} ${chapters.length === 1 ? "topic" : "topics"}`}
                </span>
              </div>

              {chaptersLoading ? (
                <p className="home-mcq-topic-message"><LoaderCircle aria-hidden="true" /> Loading chapter topics…</p>
              ) : chaptersError ? (
                <div className="home-mcq-topic-message home-mcq-topic-error" role="status">
                  <span>{chaptersError}</span>
                  <button type="button" onClick={() => setRetry((current) => current + 1)}>
                    <RefreshCw aria-hidden="true" /> Try again
                  </button>
                </div>
              ) : chapters.length === 0 ? (
                <p className="home-mcq-topic-message">New ICT topics are on the way.</p>
              ) : (
                <div
                  className="home-mcq-topic-window"
                  role="region"
                  aria-label="Available ICT topics"
                  tabIndex={0}
                >
                  <div className={`home-mcq-topic-track${chapters.length > 2 ? " is-moving" : ""}`}>
                    {[false, ...(chapters.length > 2 ? [true] : [])].map((duplicate) => (
                      <ul
                        key={duplicate ? "duplicate" : "topics"}
                        className="home-mcq-topic-list"
                        aria-hidden={duplicate || undefined}
                      >
                        {chapters.map((chapter) => (
                          <li key={chapter.number}>
                            <span className="home-mcq-topic-number">{String(chapter.number).padStart(2, "0")}</span>
                            <span>{chapter.name}</span>
                          </li>
                        ))}
                      </ul>
                    ))}
                  </div>
                </div>
              )}
              <p className="home-mcq-topic-foot"><span /> TOPICS UPDATED FROM THE QUESTION DATABASE</p>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

export default function HomePage() {
  return (
    <div id="top" className="home-site">
      <HomeHeader />

      <main>
        <Hero />

        <div className="home-stack-ribbon" aria-label="Technologies and interests">
          <span className="home-ribbon-label">IN MY TOOLKIT</span>
          <div className="home-ribbon-track">
            {["React", "TypeScript", "Next.js", "Thoughtful UI", "Accessibility", "Node.js", "Performance"].map((item) => (
              <span key={item}>{item}<i aria-hidden="true">✳</i></span>
            ))}
          </div>
        </div>

        <section id="work" className="home-section home-work">
          <div className="home-container">
            <SectionHeading
              index="01"
              label="A few things I made"
              title={<>Useful things, <em>made with care.</em></>}
              description="A small collection of ideas I’ve taken from a scribble to something you can actually use."
            />

            <Reveal className="home-featured-project">
              <div className="home-project-copy">
                <div className="home-project-topline">
                  <span><i /> FEATURED PROJECT</span><span>01 — 02</span>
                </div>
                <div className="home-project-content">
                  <p className="home-project-type">A little logic, a lot less guesswork.</p>
                  <h3>Boolean<br /><em>Lab.</em></h3>
                  <p className="home-project-description">
                    A friendly Boolean algebra workbench. Simplify an expression, follow every
                    logical step, and verify the result against a complete truth table.
                  </p>
                  <div className="home-project-tags">
                    {["React", "TypeScript", "Symbolic logic", "Quine–McCluskey"].map((tag) => (
                      <span key={tag}>{tag}</span>
                    ))}
                  </div>
                  <Link to="/boolean-lab" className="home-project-link">
                    Take it for a spin <ArrowUpRight aria-hidden="true" />
                  </Link>
                </div>
                <div className="home-project-foot">
                  <span><ShieldCheck aria-hidden="true" /> DETERMINISTIC · VERIFIED</span>
                  <span>BUILT FROM SCRATCH</span>
                </div>
              </div>

              <div className="home-lab-preview" aria-label="Boolean Lab expression preview">
                <div className="home-preview-window">
                  <div className="home-preview-bar">
                    <span><i /><i /><i /></span><span>boolean-lab / simplify</span><span>•••</span>
                  </div>
                  <div className="home-preview-body">
                    <p className="home-preview-label">YOUR EXPRESSION <span>✳</span></p>
                    <div className="home-formula">F = AB + A(B + C) + B(B + C)</div>
                    <div className="home-preview-divider"><span>APPLY ABSORPTION</span></div>
                    <p className="home-preview-label">MINIMUM FORM <span>✓ VERIFIED</span></p>
                    <div className="home-formula home-formula-result">F = B + AC</div>
                    <div className="home-preview-stats">
                      <span><b>8 / 8</b> rows checked</span><span><b>2</b> literals saved</span>
                    </div>
                  </div>
                  <div className="home-preview-footer"><span><i /> ALL CHECKS PASSED</span><span>01 — 05</span></div>
                </div>
                <span className="home-preview-stamp">A tiny<br />logic engine<br /><b>with proof.</b></span>
              </div>
            </Reveal>

            <div className="home-project-secondary">
              <Reveal>
                <article className="home-side-project">
                  <div className="home-side-project-art">
                    <div className="home-browser-card">
                      <div><i /><i /><i /><span>tanvir.dev</span></div>
                      <strong>Ideas into<br /><em>interfaces.</em></strong>
                      <small>DESIGNED &amp; BUILT BY TANVIR</small>
                    </div>
                    <span className="home-art-spark">✳</span>
                  </div>
                  <div className="home-side-copy">
                    <p>PERSONAL SITE <span>02 — 02</span></p>
                    <h3>A corner of the internet.</h3>
                    <p>A personal portfolio built with React, TypeScript, and a slight Boolean habit. You&apos;re right here.</p>
                    <span className="home-built-label"><CheckCircle2 aria-hidden="true" /> YOU&apos;RE LOOKING AT IT</span>
                  </div>
                </article>
              </Reveal>
              <Reveal delay={90}>
                <a className="home-next-project" href="#contact">
                  <span className="home-next-spark"><Sparkles aria-hidden="true" /></span>
                  <p>GOT A GOOD IDEA?</p>
                  <h3>It could be<br />the next one.</h3>
                  <span className="home-next-link">Let&apos;s make it real <ArrowUpRight aria-hidden="true" /></span>
                </a>
              </Reveal>
            </div>
          </div>
        </section>

        <HomeMCQSection />

        <section id="about" className="home-about">
          <div className="home-container">
            <SectionHeading
              index="03"
              label="A little about me"
              title={<>Engineer&apos;s brain.<br /><em>Editor&apos;s eye.</em></>}
              description="I like making things feel simple on the surface — and making sure the details underneath are just as considered."
            />

            <div className="home-about-layout">
              <Reveal>
                <div className="home-about-card">
                  <div className="home-about-card-top"><span>PERSONAL FILE</span><span>OPEN / READ</span></div>
                  <div className="home-about-monogram">t<span>.</span></div>
                  <div className="home-about-quote">
                    <p>“Good interfaces feel inevitable.”</p>
                    <span><i /> OPEN TO SELECT PROJECTS</span>
                  </div>
                  <span className="home-about-coordinate">DESIGN <b>×</b> ENGINEERING</span>
                </div>
              </Reveal>

              <Reveal delay={100}>
                <div className="home-about-copy">
                  <p className="home-eyebrow">THE SHORT VERSION</p>
                  <h3>Most of my work happens where design meets engineering.</h3>
                  <p>
                    I spend my days in the browser — turning loose ideas into interfaces that feel
                    obvious, then building the systems underneath so they stay that way. Typography,
                    motion, and the small affordances aren&apos;t decoration; they&apos;re how a product
                    explains itself.
                  </p>
                  <p>
                    I&apos;m most at home in React and TypeScript, happiest when a layout survives a
                    320px screen, and convinced the best performance work is the kind nobody notices.
                    When I&apos;m not shipping, I&apos;m taking things apart to see how they work.
                  </p>
                  <div className="home-principles">
                    {PRINCIPLES.map((principle, index) => (
                      <div key={principle.title}>
                        <span>0{index + 1}</span>
                        <div><h4>{principle.title}</h4><p>{principle.description}</p></div>
                      </div>
                    ))}
                  </div>
                </div>
              </Reveal>
            </div>
          </div>
        </section>

        <section id="toolbox" className="home-section home-toolbox">
          <div className="home-container">
            <SectionHeading
              index="04"
              label="My everyday toolkit"
              title={<>Good tools.<br /><em>Better outcomes.</em></>}
              description="A practical stack, chosen for speed and longevity — not novelty. The right tool is the one that gets out of the way."
            />

            <div className="home-tool-grid">
              {STACK.map((group, index) => (
                <Reveal key={group.label} delay={index * 45}>
                  <article className="home-tool-card">
                    <div className="home-tool-card-top"><span>0{index + 1}</span><group.icon aria-hidden="true" /></div>
                    <h3>{group.label}</h3>
                    <div>{group.items.map((item) => <span key={item}>{item}</span>)}</div>
                  </article>
                </Reveal>
              ))}
            </div>
            <Reveal>
              <div className="home-quality-strip">
                <span><CheckCircle2 aria-hidden="true" /> Semantic HTML</span>
                <span><CheckCircle2 aria-hidden="true" /> Keyboard tested</span>
                <span><CheckCircle2 aria-hidden="true" /> Reduced-motion aware</span>
              </div>
            </Reveal>
          </div>
        </section>

        <section id="contact" className="home-contact">
          <div className="home-container">
            <Reveal>
              <div className="home-contact-heading">
                <p className="home-eyebrow"><span /> OPEN TO SELECT PROJECTS</p>
                <h2>Have a good one<br />in <em>mind?</em></h2>
                <p>Have a project, a half-formed idea, or just a question? I read every message and usually reply within a day or two.</p>
                <a className="home-contact-link" href={`mailto:${site.email}`}>
                  <span><small>SEND ME A NOTE</small>{site.email}</span>
                  <span className="home-contact-arrow"><ArrowUpRight aria-hidden="true" /></span>
                </a>
              </div>
            </Reveal>
            <Reveal delay={100}>
              <div className="home-contact-aside">
                <span className="home-contact-orbit" aria-hidden="true">✳</span>
                <p>GOOD WORK<br />STARTS WITH<br /><em>A CONVERSATION.</em></p>
                <Mail aria-hidden="true" />
                <span>NO DECK REQUIRED. JUST SAY HELLO.</span>
              </div>
            </Reveal>
          </div>
        </section>
      </main>

      <footer className="home-footer">
        <a href="#top" className="home-footer-brand"><span>t<span>.</span></span>{site.name}</a>
        <p>DESIGNED WITH CARE. BUILT FOR THE WEB.</p>
        <nav aria-label="Footer">
          {NAV_LINKS.map((link) => <a key={link.href} href={link.href}>{link.label}</a>)}
          <Link to="/ict-apps">ICT Apps</Link>
        </nav>
        <small>© {new Date().getFullYear()} {site.name}</small>
      </footer>
    </div>
  );
}
