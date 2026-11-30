import { useCallback, useEffect, useRef, useState } from "react";

/** Copy-to-clipboard with a short-lived "copied" key for button feedback. */
export function useCopy(resetAfter = 2000) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const copy = useCallback(
    async (text: string, key = "default") => {
      const legacyCopy = () => {
        const area = document.createElement("textarea");
        area.value = text;
        area.setAttribute("readonly", "");
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.appendChild(area);
        area.select();
        const succeeded = document.execCommand("copy");
        document.body.removeChild(area);
        return succeeded;
      };

      const markCopied = () => {
        setCopiedKey(key);
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => setCopiedKey(null), resetAfter);
      };

      // The selection-based command is synchronous and works in embedded
      // previews where the async clipboard permission prompt never settles.
      if (legacyCopy()) {
        markCopied();
        return;
      }

      try {
        await navigator.clipboard.writeText(text);
        markCopied();
      } catch {
        setCopiedKey(null);
      }
    },
    [resetAfter],
  );

  return { copiedKey, copy };
}
