import {
  useEffect,
  useState,
  type AnchorHTMLAttributes,
  type MouseEvent,
  type ReactNode,
} from "react";

const ROUTE_EVENT = "tanvir:navigate";

function normalizePath(pathname: string) {
  const trimmed = pathname.replace(/\/+$/, "");
  return trimmed === "" ? "/" : trimmed;
}

/**
 * A tiny history-based router. It is deliberately dependency-free: this site
 * only needs two real pages, and a hand-written router keeps the bundle honest.
 */
export function usePathname() {
  const [pathname, setPathname] = useState(() => normalizePath(window.location.pathname));

  useEffect(() => {
    const update = () => setPathname(normalizePath(window.location.pathname));
    window.addEventListener("popstate", update);
    window.addEventListener(ROUTE_EVENT, update);
    return () => {
      window.removeEventListener("popstate", update);
      window.removeEventListener(ROUTE_EVENT, update);
    };
  }, []);

  return pathname;
}

export function navigate(to: string) {
  const url = new URL(to, window.location.origin);

  if (url.origin !== window.location.origin) {
    window.location.href = to;
    return;
  }

  const samePath = normalizePath(url.pathname) === normalizePath(window.location.pathname);

  if (samePath && url.search === window.location.search && url.hash === window.location.hash) {
    return;
  }

  window.history.pushState({}, "", `${url.pathname}${url.search}${url.hash}`);
  window.dispatchEvent(new Event(ROUTE_EVENT));

  if (url.hash) {
    window.requestAnimationFrame(() => {
      const target = document.getElementById(decodeURIComponent(url.hash.slice(1)));
      if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
      else window.scrollTo({ top: 0, behavior: "auto" });
    });
  } else {
    window.scrollTo({ top: 0, behavior: "auto" });
  }
}

interface LinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  to: string;
  children: ReactNode;
}

export function Link({ to, onClick, children, ...props }: LinkProps) {
  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);

    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      (props.target && props.target !== "_self") ||
      props.download !== undefined
    ) {
      return;
    }

    if (new URL(to, window.location.origin).origin !== window.location.origin) return;

    event.preventDefault();
    navigate(to);
  };

  return (
    <a href={to} onClick={handleClick} {...props}>
      {children}
    </a>
  );
}
