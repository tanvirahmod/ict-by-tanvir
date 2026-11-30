import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import {
  balanceTokens,
  caretAfterClosingGroups,
  endsOperand,
  matchingOpenIndex,
  startsOperand,
  tokensFromPlainText,
  tokensToText,
  TOKENS,
  type EditorToken,
} from "../lib/editorTokens";

interface SpanRef {
  index: number;
  el: HTMLSpanElement;
}

type RenderNode =
  | { type: "token"; token: EditorToken; index: number }
  | { type: "group"; children: RenderNode[]; open: number; close: number };

export interface MathInputHandle {
  insert: (tokens: EditorToken[]) => void;
  wrapOverline: () => void;
  wrapParens: () => void;
  insertPrime: () => void;
  backspace: () => void;
  clear: () => void;
  focus: () => void;
}

interface MathInputProps {
  value: string;
  onChange: (value: string) => void;
  ariaLabel?: string;
  placeholder?: string;
  className?: string;
}

/** Group overline boundaries so the DOM mirrors the nested bars. */
function buildTree(tokens: EditorToken[]): RenderNode[] {
  const root: RenderNode[] = [];
  const stack: { children: RenderNode[]; open: number }[] = [];

  const current = (): RenderNode[] =>
    stack.length ? stack[stack.length - 1].children : root;

  tokens.forEach((token, index) => {
    if (token.kind === "overline-open") {
      stack.push({ children: [], open: index });
      return;
    }
    if (token.kind === "overline-close" && stack.length) {
      const frame = stack.pop()!;
      current().push({
        type: "group",
        children: frame.children,
        open: frame.open,
        close: index,
      });
      return;
    }
    current().push({ type: "token", token, index });
  });

  return root;
}

function tokenClass(token: EditorToken): string {
  switch (token.kind) {
    case "var":
      return "math-var";
    case "const":
      return "math-var not-italic";
    case "and":
    case "or":
    case "xor":
      return "math-op";
    case "lparen":
    case "rparen":
      return "math-paren";
    case "prime":
      return "math-prime";
    default:
      return "math-tick";
  }
}

function tokenText(token: EditorToken): string {
  switch (token.kind) {
    case "var":
      return token.name;
    case "const":
      return token.value;
    case "and":
      return "·";
    case "or":
      return "+";
    case "xor":
      return "⊕";
    case "lparen":
      return "(";
    case "rparen":
      return ")";
    case "prime":
      return "′";
    default:
      return "";
  }
}

function renderNode(node: RenderNode, spans: SpanRef[]): Node {
  if (node.type === "group") {
    const wrapper = document.createElement("span");
    wrapper.className = "math-overline math-editor-overline";
    if (node.children.length === 0) wrapper.classList.add("is-empty");

    const openTick = document.createElement("span");
    openTick.className = "math-tick";
    wrapper.appendChild(openTick);
    spans.push({ index: node.open, el: openTick });

    node.children.forEach((child) => wrapper.appendChild(renderNode(child, spans)));

    const closeTick = document.createElement("span");
    closeTick.className = "math-tick";
    wrapper.appendChild(closeTick);
    spans.push({ index: node.close, el: closeTick });

    return wrapper;
  }

  const el = document.createElement("span");
  el.className = tokenClass(node.token);
  el.textContent = tokenText(node.token);
  spans.push({ index: node.index, el });
  return el;
}

function tokensFromValue(value: string): EditorToken[] {
  return tokensFromPlainText(value);
}

/** Recover a token stream from rendered DOM, for edits we did not originate. */
function tokensFromDom(root: HTMLElement): EditorToken[] {
  const tokens: EditorToken[] = [];

  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      for (const char of node.nodeValue ?? "") {
        if (/\s/.test(char)) continue;
        tokens.push(...tokensFromPlainText(char));
      }
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;

    const el = node as HTMLElement;
    if (el.classList.contains("math-ghost") || el.classList.contains("math-tick")) return;

    if (el.classList.contains("math-overline")) {
      tokens.push(TOKENS.open());
      el.childNodes.forEach(walk);
      tokens.push(TOKENS.close());
      return;
    }
    if (el.classList.contains("math-prime")) {
      tokens.push(TOKENS.prime());
      return;
    }
    if (el.classList.contains("math-paren")) {
      tokens.push((el.textContent ?? "").includes("(") ? TOKENS.lparen() : TOKENS.rparen());
      return;
    }
    if (el.classList.contains("math-op")) {
      const text = el.textContent ?? "";
      tokens.push(
        text.includes("⊕") ? TOKENS.xor() : text.includes("+") ? TOKENS.or() : TOKENS.and(),
      );
      return;
    }
    if (el.classList.contains("math-var")) {
      const text = (el.textContent ?? "").trim();
      tokens.push(
        text === "0" || text === "1" ? TOKENS.constant(text) : TOKENS.variable(text),
      );
      return;
    }

    el.childNodes.forEach(walk);
  };

  root.childNodes.forEach(walk);
  return balanceTokens(tokens);
}

/**
 * A direct-manipulation math field.
 *
 * The model is a flat token stream; the DOM is rebuilt from it after every
 * edit and the caret is restored by token index. That keeps overlines real
 * markup (not syntax) while leaving typing, wrapping and deletion predictable.
 */
export const MathInput = forwardRef<MathInputHandle, MathInputProps>(function MathInput(
  { value, onChange, ariaLabel, placeholder, className = "" },
  ref,
) {
  const containerRef = useRef<HTMLDivElement>(null);
  const spansRef = useRef<SpanRef[]>([]);
  const caretRef = useRef({ start: 0, end: 0 });
  const pendingCaret = useRef<number | null>(null);
  const pendingFocus = useRef(false);
  const softAnd = useRef<number | null>(null);
  const historyRef = useRef<EditorToken[][]>([]);
  const futureRef = useRef<EditorToken[][]>([]);
  const lastEmitted = useRef(tokensToText(tokensFromValue(value)));

  const [tokens, setTokens] = useState<EditorToken[]>(() => tokensFromValue(value));
  const tokensRef = useRef(tokens);
  tokensRef.current = tokens;

  // ---------------------------------------------------------------------------
  // Selection <-> token index
  // ---------------------------------------------------------------------------

  /**
   * Token index of a DOM point: one per glyph character, plus one per overline
   * fence (they are zero-width but still occupy a token slot).
   */
  const indexAt = (node: Node, offset: number, total: number): number => {
    const container = containerRef.current;
    if (!container) return 0;

    let count = 0;

    const visit = (current: Node): boolean => {
      if (current === node) {
        if (current.nodeType === Node.TEXT_NODE) {
          count += Math.min(offset, (current.nodeValue ?? "").length);
        } else {
          Array.from(current.childNodes)
            .slice(0, offset)
            .forEach((child) => visit(child));
        }
        return true;
      }
      if (current.nodeType === Node.TEXT_NODE) {
        count += (current.nodeValue ?? "").length;
        return false;
      }
      if (current.nodeType !== Node.ELEMENT_NODE) return false;

      const el = current as HTMLElement;
      if (el.classList.contains("math-ghost")) return false;
      if (el.classList.contains("math-tick")) {
        count += 1;
        return false;
      }

      for (const child of Array.from(current.childNodes)) {
        if (visit(child)) return true;
      }
      return false;
    };

    visit(container);
    return Math.max(0, Math.min(count, total));
  };

  const readSelection = (): { start: number; end: number } | null => {
    const container = containerRef.current;
    const selection = window.getSelection();
    if (!container || !selection || selection.rangeCount === 0) return null;
    const { anchorNode, anchorOffset, focusNode, focusOffset } = selection;
    if (!anchorNode || !focusNode) return null;
    if (!container.contains(anchorNode) || !container.contains(focusNode)) return null;

    const total = tokensRef.current.length;
    const anchor = indexAt(anchorNode, anchorOffset, total);
    const focus = indexAt(focusNode, focusOffset, total);
    return { start: Math.min(anchor, focus), end: Math.max(anchor, focus) };
  };

  const placeCaret = useCallback((index: number) => {
    const container = containerRef.current;
    if (!container) return;
    const spans = spansRef.current;
    const total = tokensRef.current.length;
    const target = Math.max(0, Math.min(index, total));

    const range = document.createRange();
    const span = target < total ? spans.find((entry) => entry.index === target) : undefined;
    if (span) {
      range.setStart(span.el, 0);
      range.collapse(true);
    } else {
      // Past the last token: sit after the whole document so a trailing
      // overline closes rather than trapping the caret inside it.
      range.selectNodeContents(container);
      range.collapse(false);
    }

    const selection = window.getSelection();
    if (!selection) return;
    selection.removeAllRanges();
    selection.addRange(range);
    caretRef.current = { start: target, end: target };
  }, []);

  const paint = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    const spans: SpanRef[] = [];
    const nodes = buildTree(tokensRef.current).map((node) => renderNode(node, spans));

    if (nodes.length === 0) {
      const ghost = document.createElement("span");
      ghost.className = "math-ghost";
      ghost.textContent = "\u200b";
      nodes.push(ghost);
    }

    container.replaceChildren(...nodes);
    spansRef.current = spans;
  }, []);

  // Keep the rendered glyphs in sync with the model, then restore the caret.
  useLayoutEffect(() => {
    paint();

    if (pendingFocus.current) {
      pendingFocus.current = false;
      containerRef.current?.focus({ preventScroll: true });
    }

    const index = pendingCaret.current;
    pendingCaret.current = null;
    if (index !== null && document.activeElement === containerRef.current) {
      placeCaret(index);
    }
  }, [tokens, paint, placeCaret]);

  // Adopt text handed to us from outside (examples, clear, restored input).
  useLayoutEffect(() => {
    if (value === lastEmitted.current) return;
    const next = tokensFromValue(value);
    lastEmitted.current = tokensToText(next);
    historyRef.current = [];
    futureRef.current = [];
    pendingCaret.current = next.length;
    caretRef.current = { start: next.length, end: next.length };
    tokensRef.current = next;
    setTokens(next);
  }, [value]);

  // Track the caret while it moves without any model change.
  useEffect(() => {
    const track = () => {
      const selection = readSelection();
      if (selection) caretRef.current = selection;
      softAnd.current = null;
    };
    document.addEventListener("selectionchange", track);
    return () => document.removeEventListener("selectionchange", track);
  }, []);

  // ---------------------------------------------------------------------------
  // Model edits
  // ---------------------------------------------------------------------------

  const applyModel = (next: EditorToken[], caret: number, record: boolean) => {
    softAnd.current = null;
    const balanced = balanceTokens(next);
    const text = tokensToText(balanced);

    if (record) {
      historyRef.current.push(tokensRef.current);
      if (historyRef.current.length > 120) historyRef.current.shift();
      futureRef.current = [];
    }

    const caretIndex = Math.max(0, Math.min(caret, balanced.length));
    pendingCaret.current = caretIndex;
    caretRef.current = { start: caretIndex, end: caretIndex };
    pendingFocus.current = true;
    tokensRef.current = balanced;
    setTokens(balanced);

    lastEmitted.current = text;
    onChange(text);
  };

  // While a model change has not been painted yet, the DOM selection still
  // points at the old document, so the pending caret wins.
  const selection = () =>
    pendingCaret.current !== null
      ? { start: pendingCaret.current, end: pendingCaret.current }
      : (readSelection() ?? caretRef.current);

  const replaceRange = (
    start: number,
    end: number,
    incoming: EditorToken[],
    caret?: number,
    moveOutsideGroups = false,
  ) => {
    const current = tokensRef.current;
    const next = [...current.slice(0, start), ...incoming, ...current.slice(end)];
    const caretIndex = caret ?? start + incoming.length;
    applyModel(
      next,
      moveOutsideGroups ? caretAfterClosingGroups(next, caretIndex) : caretIndex,
      true,
    );
  };

  const insertTokens = (incoming: EditorToken[], caret?: number) => {
    const { start, end } = selection();
    replaceRange(start, end, incoming, caret === undefined ? undefined : caret);
  };

  const wrapOverline = () => {
    const { start, end } = selection();
    if (start === end) {
      replaceRange(start, start, [TOKENS.open(), TOKENS.close()], start + 1);
      return;
    }
    const current = tokensRef.current;
    replaceRange(
      start,
      end,
      [TOKENS.open(), ...current.slice(start, end), TOKENS.close()],
      end + 2,
      true,
    );
  };

  const wrapParens = () => {
    const { start, end } = selection();
    if (start === end) {
      replaceRange(start, start, [TOKENS.lparen(), TOKENS.rparen()], start + 1);
      return;
    }
    const current = tokensRef.current;
    replaceRange(
      start,
      end,
      [TOKENS.lparen(), ...current.slice(start, end), TOKENS.rparen()],
      end + 2,
    );
  };

  const insertPrime = () => {
    const { start, end } = selection();
    if (start !== end) {
      wrapOverline();
      return;
    }
    replaceRange(start, start, [TOKENS.prime()], start + 1);
  };

  /** `!` / `¬`: bar the selection, else the atom just before the caret. */
  const overlineAtCaret = () => {
    const { start, end } = selection();
    if (start !== end) {
      wrapOverline();
      return;
    }
    const current = tokensRef.current;
    let index = start;
    while (index > 0 && current[index - 1].kind === "prime") index -= 1;
    const previous = current[index - 1];

    if (!previous) {
      replaceRange(start, start, [TOKENS.open(), TOKENS.close()], start + 1);
      return;
    }

    if (previous.kind === "var" || previous.kind === "const") {
      replaceRange(
        index - 1,
        index,
        [TOKENS.open(), previous, TOKENS.close()],
        index + 2,
        true,
      );
      return;
    }

    if (previous.kind === "rparen" || previous.kind === "overline-close") {
      const open = matchingOpenIndex(current, index - 1);
      if (open >= 0) {
        replaceRange(open, index, [TOKENS.open(), ...current.slice(open, index), TOKENS.close()], index + 2);
        return;
      }
    }

    replaceRange(start, start, [TOKENS.open(), TOKENS.close()], start + 1);
  };

  const backspace = () => {
    const { start, end } = selection();
    if (start !== end) {
      replaceRange(start, end, [], start);
      return;
    }
    if (start === 0) return;
    replaceRange(start - 1, start, [], start - 1);
  };

  const deleteForward = () => {
    const { start, end } = selection();
    const current = tokensRef.current;
    if (start !== end) {
      replaceRange(start, end, [], start);
      return;
    }
    if (start >= current.length) return;
    replaceRange(start, start + 1, [], start);
  };

  const clear = () => applyModel([], 0, true);

  const restore = (target: EditorToken[], caret: number) => applyModel(target, caret, false);

  const undo = () => {
    const previous = historyRef.current.pop();
    if (!previous) return;
    futureRef.current.push(tokensRef.current);
    restore(previous, previous.length);
  };

  const redo = () => {
    const next = futureRef.current.pop();
    if (!next) return;
    historyRef.current.push(tokensRef.current);
    restore(next, next.length);
  };

  useImperativeHandle(ref, () => ({
    insert: insertTokens,
    // Bar the selection; with no selection, bar the term before the caret
    // (or open an empty bar to type into).
    wrapOverline: overlineAtCaret,
    wrapParens,
    insertPrime,
    backspace,
    clear,
    focus: () => containerRef.current?.focus({ preventScroll: true }),
  }));

  // ---------------------------------------------------------------------------
  // Keyboard: type math, not syntax
  // ---------------------------------------------------------------------------

  /**
   * A space sets up an explicit conjunction: the `·` appears as soon as the
   * next operand is typed, so spacing a term never leaves a dangling operator.
   */
  const applySoftAnd = (at: number) => {
    if (softAnd.current !== null && softAnd.current === at) insertTokens([TOKENS.and()]);
    softAnd.current = null;
  };

  /** Turn a run of typed characters into tokens, one glyph at a time. */
  const typeChars = (text: string) => {
    for (const char of text) {
      const { start, end } = selection();
      const current = tokensRef.current;

      if (char === " ") {
        softAnd.current = null;
        if (start === end && endsOperand(current[start - 1])) {
          if (startsOperand(current[start])) insertTokens([TOKENS.and()]);
          else if (!current[start]) softAnd.current = start;
        }
        continue;
      }

      if (/[A-Za-z]/.test(char)) {
        applySoftAnd(start);
        insertTokens([TOKENS.variable(char)]);
        continue;
      }
      if (char === "0" || char === "1") {
        applySoftAnd(start);
        insertTokens([TOKENS.constant(char)]);
        continue;
      }
      if (char === "+" || char === "|") {
        insertTokens([TOKENS.or()]);
        continue;
      }
      if (char === "·" || char === "⋅" || char === "*" || char === "&" || char === ".") {
        insertTokens([TOKENS.and()]);
        continue;
      }
      if (char === "⊕" || char === "^") {
        insertTokens([TOKENS.xor()]);
        continue;
      }
      if (char === "'" || char === "’" || char === "′") {
        insertPrime();
        continue;
      }
      if (char === "!" || char === "¬" || char === "~") {
        overlineAtCaret();
        continue;
      }
      if (char === "(") {
        // Auto-pair, with the caret waiting between the parentheses.
        applySoftAnd(start);
        insertTokens([TOKENS.lparen(), TOKENS.rparen()], selection().start + 1);
        continue;
      }
      if (char === ")") {
        if (start === end && current[start]?.kind === "rparen") {
          placeCaret(start + 1);
          caretRef.current = { start: start + 1, end: start + 1 };
          continue;
        }
        if (start === end && current[start]?.kind === "overline-close") {
          placeCaret(start + 1);
          caretRef.current = { start: start + 1, end: start + 1 };
          continue;
        }
        insertTokens([TOKENS.rparen()]);
      }
    }
  };

  const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.ctrlKey || event.metaKey) {
      const key = event.key.toLowerCase();
      if (key === "z") {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
        return;
      }
      if (key === "y") {
        event.preventDefault();
        redo();
        return;
      }
      return;
    }
    if (event.altKey) return;

    if (event.key === "Backspace") {
      event.preventDefault();
      backspace();
      return;
    }
    if (event.key === "Delete") {
      event.preventDefault();
      deleteForward();
      return;
    }
    if (event.key === "Enter" || event.key === "Tab" || event.key === "Escape") {
      if (event.key === "Enter") event.preventDefault();
      return;
    }
    if (event.key.length !== 1) return;

    event.preventDefault();
    typeChars(event.key);
  };

  /**
   * Other input paths (mobile keyboards, IME commits, automation) never fire
   * keydown. Route them through the same token model so nothing is lost.
   */
  const onBeforeInput = (event: React.FormEvent<HTMLDivElement>) => {
    const native = event.nativeEvent as InputEvent;
    const type = native.inputType;

    if (type === "insertText" && native.data) {
      event.preventDefault();
      typeChars(native.data);
      return;
    }
    if (type === "insertParagraph" || type === "insertLineBreak") {
      event.preventDefault();
      return;
    }
    if (type === "deleteContentBackward") {
      event.preventDefault();
      backspace();
      return;
    }
    if (type === "deleteContentForward") {
      event.preventDefault();
      deleteForward();
    }
  };

  const onCompositionEnd = (event: React.CompositionEvent<HTMLDivElement>) => {
    const text = event.data;
    if (text) typeChars(text);
  };

  const onPaste = (event: ClipboardEvent<HTMLDivElement>) => {
    const text = event.clipboardData?.getData("text/plain") || "";
    if (!text) return;
    event.preventDefault();
    const incoming = tokensFromPlainText(text);
    if (incoming.length) insertTokens(incoming);
  };

  return (
    <div
      ref={containerRef}
      role="textbox"
      aria-label={ariaLabel ?? "Boolean expression"}
      aria-multiline="false"
      tabIndex={0}
      contentEditable
      suppressContentEditableWarning
      spellCheck={false}
      autoCapitalize="off"
      autoCorrect="off"
      translate="no"
      data-empty={tokens.length === 0 ? "true" : undefined}
      data-placeholder={placeholder}
      className={`math-editor ${className}`}
      onKeyDown={onKeyDown}
      onPaste={onPaste}
      onBeforeInput={onBeforeInput}
      onCompositionEnd={onCompositionEnd}
      onInput={(event) => {
        // Edits from paths that bypass keydown (IME commits, mobile keyboards,
        // drag-and-drop) are folded back into the token model.
        if (event.nativeEvent.isComposing) return;
        const container = containerRef.current;
        if (!container) return;

        const next = tokensFromDom(container);
        if (tokensToText(next) === tokensToText(tokensRef.current)) return;
        applyModel(next, next.length, true);
      }}
    />
  );
});
