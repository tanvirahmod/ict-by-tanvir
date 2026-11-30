import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { Link } from "../lib/router";
import { site } from "../site";

export default function NotFoundPage() {
  return (
    <div className="page-enter flex min-h-screen flex-col">
      <header className="border-b border-line/70 bg-paper/85">
        <div className="mx-auto flex h-[82px] max-w-[1360px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link to="/" aria-label={`${site.name} — home`} className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-white card-shadow">
              <span className="relative -mt-1 font-serif text-[22px] font-medium italic leading-none text-ink">
                t<span className="text-accent">.</span>
              </span>
            </span>
            <span className="hidden sm:block">
              <span className="block font-serif text-[18px] font-medium leading-tight text-ink">
                {site.name}
              </span>
              <span className="mt-0.5 block font-mono text-[8px] uppercase tracking-[0.2em] text-ink-faint">
                Independent developer
              </span>
            </span>
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-full border border-line bg-white/70 px-3.5 py-2 font-mono text-[9px] font-medium uppercase tracking-[0.13em] text-ink-soft transition-colors hover:border-line-strong hover:bg-white hover:text-ink"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Home
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center px-4 py-20 sm:px-6 lg:px-8">
        <div className="border-t border-line-strong/70 pt-8">
          <span className="font-mono text-[9px] font-medium uppercase tracking-[0.22em] text-accent">
            404 / Not found
          </span>
          <h1 className="mt-4 text-balance font-serif text-[clamp(3.5rem,12vw,7.5rem)] font-medium leading-[0.9] tracking-[-0.055em] text-ink">
            Wrong turn.
          </h1>
          <p className="mt-6 max-w-md text-[14px] leading-relaxed text-ink-soft">
            That page does not exist — or it moved somewhere with better typography. The way home
            is just below.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              to="/"
              className="group inline-flex items-center gap-2.5 rounded-full bg-ink px-5 py-3 font-mono text-[9.5px] font-medium uppercase tracking-[0.14em] text-paper transition-colors hover:bg-accent"
            >
              Back to the homepage
              <ArrowUpRight
                className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
            <Link
              to="/boolean-lab"
              className="inline-flex items-center gap-2 rounded-full border border-line-strong bg-white/55 px-5 py-3 font-mono text-[9.5px] font-medium uppercase tracking-[0.14em] text-ink-soft transition-colors hover:border-ink/30 hover:bg-white hover:text-ink"
            >
              Visit Boolean Lab
            </Link>
            <Link
              to="/twos-complement"
              className="inline-flex items-center gap-2 rounded-full border border-line-strong bg-white/55 px-5 py-3 font-mono text-[9.5px] font-medium uppercase tracking-[0.14em] text-ink-soft transition-colors hover:border-ink/30 hover:bg-white hover:text-ink"
            >
              Two&apos;s complement
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
