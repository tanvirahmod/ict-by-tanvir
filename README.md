# Boolean Lab

A Boolean algebra workbench: type a function in almost any familiar notation, get a clean law-by-law derivation, then read a slower explanation of every transformation. Every line is checked for equivalence against the function's complete truth table, and the final sum of products is compared with a Quine–McCluskey minimum cover.

## Run it

```bash
npm install
npm run dev
```

Production build and tests:

```bash
npm run build
npm test
```

## Deploy to Render

This app runs as one Render **Web Service**: Express serves both the built Vite app and the `/api` endpoints. The root `render.yaml` configures the Node runtime, production build, start command, and `/health` check.

1. Push the repository to GitHub and create a Render Blueprint from it, or create a Node Web Service using the commands in `render.yaml`.
2. Set these environment variables in Render. The Blueprint prompts for values marked `sync: false`:
   - `DATABASE_URL` — the PostgreSQL connection string for your Neon database. Use the connection string supplied by Neon and keep it private.
   - `ADMIN_ID` and `ADMIN_PASSWORD` — your chosen admin login credentials.
   - `ADMIN_SESSION_SECRET` — a long, unique random secret used to sign admin sessions and quiz attempts. Do not reuse the admin password.
3. Before opening the app to users, apply [`db/schema.sql`](./db/schema.sql) to the Neon database using the Neon SQL Editor. Alternatively, run `npm run db:migrate` from a Render Shell if your service plan provides one. The migration is safe to rerun because the schema uses `IF NOT EXISTS`.
4. Confirm the deployment’s `/health` check passes, then test the homepage, `/ict-apps`, `/number-addition`, `/number-subtraction`, `/converter`, quiz API, and admin login.

`npm start` and `npm run db:migrate` also load `.env.local` when it exists for local use, but do not require that file in production. Never commit `.env.local` or put production credentials in `render.yaml`.

## Features

- **Interactive keypad** for A–D, `·`, `+`, `⊕`, `¬`, parentheses, prime, and a dedicated **overline** button that wraps the current selection in `NOT(…)`.
- **Live rendered preview** with italic variables and true overline bars.
- **Flexible parser**: `A' + B'C`, `!A + B && C`, `NOT(A + B)`, `A + B.C`, `AB` (implicit AND), `A XOR B`, `A ⊕ B`, and Unicode `¬`, `∨`, `∧`.
- **Friendly validation** for missing parentheses, dangling operators, invalid symbols, and excessive variables.
- **Phase 1 — clean derivation**: an uninterrupted ledger from the original expression to the final form, with copy support.
- **Phase 2 — step-by-step reasoning**: the same chain with numbered explanations, a named law for every move, and a formula reference.
- **Final result card** with literal count, product count, variable count, minterm count, and a one-click copy.
- **Truth table toggle** with 1-minterm highlighting and canonical SOP summary.
- **Deterministic math**: no language model is involved in parsing, rewriting, or explaining the derivation.

## Supported syntax

| Meaning | Accepted forms |
| --- | --- |
| AND | `AB`, `A·B`, `A*B`, `A && B`, `A AND B` |
| OR | `A + B`, `A \| B`, `A \|\| B`, `A OR B` |
| NOT | `A'`, `!A`, `¬A`, `NOT(A)`, `(A + B)'` |
| XOR | `A ⊕ B`, `A ^ B`, `A XOR B` |
| Constants | `0`, `1` |
| Grouping | `( )`, including implicit products such as `(A + B)(C + D)` |

Variables are single letters A–Z (case-insensitive); up to 8 distinct variables can be simplified.

## How the engine works

1. **Parse** — a hand-written tokenizer and recursive-descent parser produce a small expression AST. Errors carry a character position for the editor.
2. **Normalize** — constants are folded, XOR is expanded (`X ⊕ Y = X'Y + XY'`), De Morgan's laws and double negation push `NOT` down to literals, and the distributive law produces a flat sum of products.
3. **Reduce** — the sum of products is simplified with auditable rewrites:
   - idempotence (duplicate terms and literals),
   - complement law (`XX' = 0`),
   - absorption (`X + XY = X`),
   - uniting (`XY + XY' = X`),
   - elimination (`X + X'Y = X + Y`),
   - consensus (`XY + X'Z + YZ = XY + X'Z`),
   - commutative reordering for readability.
4. **Prove the minimum** — a Quine–McCluskey prime-implicant search and branch-and-bound cover selection computes the exact minimum literal count. If the heuristic chain stops above that count, the missing implicants are rebuilt from the function's minterms with uniting steps and the rest are absorbed.
5. **Verify** — the final AST is evaluated on every assignment and compared with the original function. Every step is also equivalence-checked in the test suite.

The exact cover search has a short time budget so very large (7–8 variable) random functions cannot freeze the UI. When that budget is hit, the result is still a valid, verified sum of products and the UI labels it as a **minimal cover** rather than an exact minimum.

## Project layout

```
src/
  lib/
    ast.ts            Expression AST, evaluator, plain-text formatter
    parser.ts         Tokenizer + recursive-descent parser with friendly errors
    products.ts       Literal/product helpers, adjacency, text formatting
    qm.ts             Quine–McCluskey prime implicants and minimum cover
    simplify.ts       Step generation, rewrite rules, exact-cover fallback
    useCopy.ts        Clipboard helper with embedded-preview fallback
    simplify.test.ts  Parser, law, exhaustive 2/3-variable, random 4/6-variable tests
  components/
    ExpressionEditor.tsx  Keypad, overline wrapping, preview, examples
    MathExpr.tsx          Typographic AST renderer with overline bars
    FunctionLine.tsx      F(A, B, C) = … display
    Derivation.tsx        Phase 1 derivation ledger
    Explanation.tsx       Phase 2 numbered law explanations
    TruthTable.tsx        Toggleable truth table
    ResultSummary.tsx     Final-form card and stats
  App.tsx             Analysis pipeline and page composition
```

## Verification

`npm test` runs:

- parser acceptance and error-message tests,
- the worked example with every intermediate step checked for equivalence,
- specific law cases (absorption, consensus, elimination, XOR, constants, tautology),
- **every** Boolean function of 2 and 3 variables, checking the exact minimum literal count and each step,
- random 4- and 6-variable functions, checking the exact minimum and final equivalence.
