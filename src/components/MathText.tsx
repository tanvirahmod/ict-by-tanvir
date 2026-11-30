import { memo, useMemo } from "react";
import katex from "katex";

function escapeHtml(text: string) {
  return text.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character] ?? character);
}

function renderText(text: string) {
  const segments = text.split(/(\$[^$]+\$)/g);
  return segments.map((segment) => {
    if (segment.startsWith("$") && segment.endsWith("$")) {
      try {
        return katex.renderToString(segment.slice(1, -1), {
          displayMode: false,
          throwOnError: false,
          strict: false,
        });
      } catch {
        return escapeHtml(segment);
      }
    }
    return escapeHtml(segment);
  }).join("");
}

export const MathText = memo(function MathText({ text }: { text: string }) {
  const html = useMemo(() => renderText(text), [text]);
  return <span dangerouslySetInnerHTML={{ __html: html }} />;
});
