import type { ReactNode } from "react";

type SourceToken =
  | { type: "var" | "const" | "and" | "or" | "xor"; text: string }
  | { type: "not"; wrapsOperand?: boolean }
  | { type: "lparen" | "rparen" | "prime" };

type SourceNode =
  | { type: "text"; text: string; className: string }
  | { type: "group"; children: SourceNode[] }
  | { type: "sequence"; children: SourceNode[] }
  | { type: "bar"; child: SourceNode };

function tokenize(source: string): SourceToken[] {
  const tokens: SourceToken[] = [];
  for (let index = 0; index < source.length; ) {
    const rest = source.slice(index);
    if (rest.startsWith("&&")) {
      tokens.push({ type: "and", text: "&&" });
      index += 2;
      continue;
    }
    if (rest.startsWith("||")) {
      tokens.push({ type: "or", text: "||" });
      index += 2;
      continue;
    }
    const keyword = rest.match(/^(AND|OR|XOR|NOT)\b/i);
    if (keyword) {
      const word = keyword[0].toUpperCase();
      if (word === "NOT") tokens.push({ type: "not", wrapsOperand: true });
      else {
        tokens.push({
          type: word === "AND" ? "and" : word === "OR" ? "or" : "xor",
          text: word,
        });
      }
      index += keyword[0].length;
      continue;
    }

    const char = source[index];
    if (/\s/.test(char)) {
      index += 1;
      continue;
    }
    if (/[A-Za-z]/.test(char)) {
      tokens.push({ type: "var", text: char.toUpperCase() });
    } else if (char === "0" || char === "1") {
      tokens.push({ type: "const", text: char });
    } else if (["+", "|", "∨"].includes(char)) {
      tokens.push({ type: "or", text: char });
    } else if (["·", "⋅", "&", "*", ".", "∧"].includes(char)) {
      tokens.push({ type: "and", text: char });
    } else if (["⊕", "⊻", "^"].includes(char)) {
      tokens.push({ type: "xor", text: char });
    } else if (["!", "~", "¬", "¯"].includes(char)) {
      tokens.push({ type: "not" });
    } else if (char === "(") {
      tokens.push({ type: "lparen" });
    } else if (char === ")") {
      tokens.push({ type: "rparen" });
    } else if (["'", "’", "′"].includes(char)) {
      tokens.push({ type: "prime" });
    }
    index += 1;
  }
  return tokens;
}

function parseSource(source: string): SourceNode[] {
  const tokens = tokenize(source);
  let index = 0;

  const parseSequence = (): SourceNode[] => {
    const nodes: SourceNode[] = [];
    while (index < tokens.length && tokens[index].type !== "rparen") {
      const token = tokens[index];
      index += 1;

      if (token.type === "not") {
        let operand: SourceNode;
        if (token.wrapsOperand && tokens[index]?.type === "lparen") {
          index += 1;
          const children = parseSequence();
          if (tokens[index]?.type === "rparen") index += 1;
          operand = { type: "sequence", children };
        } else {
          operand = parseAtom();
        }
        nodes.push({ type: "bar", child: operand });
      } else if (token.type === "lparen") {
        const children = parseSequence();
        if (tokens[index]?.type === "rparen") index += 1;
        let group: SourceNode = { type: "group", children };
        while (tokens[index]?.type === "prime") {
          index += 1;
          group = { type: "bar", child: group };
        }
        nodes.push(group);
      } else if (token.type === "prime") {
        const previous = nodes.pop();
        if (previous) nodes.push({ type: "bar", child: previous });
      } else if (token.type === "var" || token.type === "const") {
        nodes.push({ type: "text", text: token.text, className: "math-var" });
      } else {
        nodes.push({
          type: "text",
          text: token.type === "and" ? "·" : token.type === "or" ? "+" : "⊕",
          className: "math-op",
        });
      }
    }
    return nodes;
  };

  const parseAtom = (): SourceNode => {
    const token = tokens[index];
    if (!token) return { type: "text", text: "", className: "math-var" };
    index += 1;
    if (token.type === "lparen") {
      const children = parseSequence();
      if (tokens[index]?.type === "rparen") index += 1;
      return { type: "group", children };
    }
    if (token.type === "not") return { type: "bar", child: parseAtom() };
    if (token.type === "var" || token.type === "const") {
      return { type: "text", text: token.text, className: "math-var" };
    }
    return {
      type: "text",
      text: token.type === "and" ? "·" : token.type === "or" ? "+" : token.type === "xor" ? "⊕" : "",
      className: "math-op",
    };
  };

  return parseSequence();
}

function renderNodes(nodes: SourceNode[]): ReactNode {
  return nodes.map((node, index) => {
    if (node.type === "bar") {
      return (
        <span className="math-overline" key={index}>
          {renderNodes([node.child])}
        </span>
      );
    }
    if (node.type === "group") {
      return (
        <span className="math-paren" key={index}>
          ({renderNodes(node.children)})
        </span>
      );
    }
    if (node.type === "sequence") return <span key={index}>{renderNodes(node.children)}</span>;
    return (
      <span className={node.className} key={index}>
        {node.text}
      </span>
    );
  });
}

export function OriginalExpression({ source }: { source: string }) {
  return <span className="math-serif">{renderNodes(parseSource(source))}</span>;
}
