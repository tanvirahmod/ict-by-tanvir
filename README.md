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

The frontend is a Render **Static Site** and the Express API is a separate Render **Web Service**. The frontend calls the API using `VITE_API_BASE_URL`; the API only allows browser requests from the configured `FRONTEND_ORIGIN`. The root `render.yaml` defines both services.

### Create the API Web Service

1. In Render, choose **New → Web Service** and connect this GitHub repository on the `master` branch.
2. Set the build command to `npm ci`, the start command to `npm start`, and the health check path to `/health`.
3. Add these environment variables:
   - `DATABASE_URL` — the Neon PostgreSQL connection string; keep it private.
   - `ADMIN_ID` and `ADMIN_PASSWORD` — credentials for the website's admin login.
   - `ADMIN_SESSION_SECRET` — a long, unique random secret; do not reuse the admin password.
   - `FRONTEND_ORIGIN` — the exact Static Site origin, such as `https://ict-by-tanvir.onrender.com`, with no trailing slash. Add it after creating the Static Site.
4. Deploy and copy the API service's public URL, for example `https://ict-by-tanvir-api.onrender.com`.

### Create the Static Site

1. In Render, choose **New → Static Site** and connect the same repository on the `master` branch.
2. Set the build command to `npm ci && npm run build` and the publish directory to `dist`.
3. Add the build environment variable `VITE_API_BASE_URL` with the API service's public origin, for example `https://ict-by-tanvir-api.onrender.com` (no trailing slash).
4. Add a rewrite rule: source `/*`, destination `/index.html`, action **Rewrite**. This makes direct links such as `/test` and `/converter` load the app.
5. Deploy. Copy the Static Site's public origin and add it as `FRONTEND_ORIGIN` in the API Web Service environment settings, then redeploy the API.

The Blueprint in `render.yaml` can create both services instead; provide the API URL for `VITE_API_BASE_URL` and the Static Site URL for `FRONTEND_ORIGIN` when prompted.

Before deploying chapter management, run `npm run db:migrate` against the Neon database referenced by `DATABASE_URL`. The migration is safe to rerun: it adds the chapters table, seeds the six existing chapters, and protects chapters that are referenced by questions or quiz results from deletion. For Render, run the migration with the production database URL before deploying the updated API. The earlier schema migration was applied to the database in the local `.env.local`; use that same Neon connection string if you want to update that database.

`npm start` and `npm run db:migrate` load `.env.local` when it exists for local use, but do not require that file in production. Never commit `.env.local` or put production credentials in `render.yaml`. The `VITE_API_BASE_URL` is a public URL, not a secret.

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
