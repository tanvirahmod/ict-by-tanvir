import { createHmac, timingSafeEqual } from "node:crypto";
import express from "express";
import pg from "pg";

const requiredEnvironment = ["DATABASE_URL", "ADMIN_ID", "ADMIN_PASSWORD", "ADMIN_SESSION_SECRET"];
const missingEnvironment = requiredEnvironment.filter((key) => !process.env[key]);

if (missingEnvironment.length) {
  throw new Error(`Missing required environment variables: ${missingEnvironment.join(", ")}`);
}

const app = express();
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const sessionCookie = "exam_admin";
const sessionDurationSeconds = 7 * 24 * 60 * 60;
const questionsPerTest = 25;
const adminFailures = new Map();
const allowedFrontendOrigins = new Set(
  (process.env.FRONTEND_ORIGIN ?? "http://localhost:5173,http://127.0.0.1:5173")
    .split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter(Boolean),
);

app.set("trust proxy", 1);
app.use((request, response, next) => {
  const origin = request.get("Origin");
  if (!origin) {
    if (request.method === "OPTIONS") {
      response.sendStatus(204);
      return;
    }
    next();
    return;
  }

  if (!allowedFrontendOrigins.has(origin)) {
    response.status(403).json({ error: "This website is not allowed to access the API." });
    return;
  }

  response.vary("Origin");
  response.set("Access-Control-Allow-Origin", origin);
  response.set("Access-Control-Allow-Credentials", "true");
  response.set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  response.set("Access-Control-Allow-Headers", "Content-Type");
  if (request.method === "OPTIONS") {
    response.sendStatus(204);
    return;
  }
  next();
});
app.use(express.json({ limit: "2mb" }));

app.get("/health", (_request, response) => {
  response.json({ status: "ok" });
});

function getSessionCookieOptions(request) {
  const secure = request.secure || !["localhost", "127.0.0.1", "::1"].includes(request.hostname);
  return {
    httpOnly: true,
    sameSite: secure ? "none" : "lax",
    secure,
    path: "/",
  };
}

function isUuid(value) {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function isChapter(value) {
  return Number.isInteger(value) && value >= 1;
}

function readChapter(value) {
  if (value === undefined || value === null || value === "" || value === "all") return null;
  const parsed = Number(value);
  return isChapter(parsed) ? parsed : undefined;
}

async function chapterExists(chapter) {
  if (chapter === null) return true;
  const { rowCount } = await pool.query("SELECT 1 FROM chapters WHERE number = $1", [chapter]);
  return Boolean(rowCount);
}

function invalidChapterMessage() {
  return "Select a valid chapter.";
}

function cleanText(value) {
  return typeof value === "string" ? value.trim() : "";
}

function equalSecret(actual, expected) {
  const actualBuffer = Buffer.from(String(actual));
  const expectedBuffer = Buffer.from(String(expected));
  return actualBuffer.length === expectedBuffer.length && timingSafeEqual(actualBuffer, expectedBuffer);
}

function signSession(expiry) {
  return createHmac("sha256", process.env.ADMIN_SESSION_SECRET).update(String(expiry)).digest("hex");
}

function getCookie(request, name) {
  const prefix = `${name}=`;
  const cookie = (request.headers.cookie ?? "").split(";").map((part) => part.trim()).find((part) => part.startsWith(prefix));
  return cookie ? cookie.slice(prefix.length) : "";
}

function hasAdminSession(request) {
  const [expiry, signature, extra] = getCookie(request, sessionCookie).split(".");
  if (extra !== undefined || !/^\d+$/.test(expiry ?? "") || Number(expiry) <= Math.floor(Date.now() / 1000)) return false;
  return equalSecret(signature ?? "", signSession(expiry));
}

function requireAdmin(request, response, next) {
  if (!hasAdminSession(request)) {
    response.status(401).json({ error: "Authentication required." });
    return;
  }
  next();
}

function signAttempt(questionIds, chapter) {
  const payload = Buffer.from(JSON.stringify({
    questionIds,
    chapter,
    expiresAt: Date.now() + 30 * 60 * 1000,
  })).toString("base64url");
  const signature = createHmac("sha256", process.env.ADMIN_SESSION_SECRET)
    .update(payload)
    .digest("base64url");
  return `${payload}.${signature}`;
}

function verifyAttempt(token, questionIds, chapter) {
  if (typeof token !== "string") return false;
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra !== undefined) return false;

  const expected = createHmac("sha256", process.env.ADMIN_SESSION_SECRET).update(payload).digest("base64url");
  if (!equalSecret(signature, expected)) return false;

  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return data.expiresAt > Date.now()
      && data.chapter === chapter
      && Array.isArray(data.questionIds)
      && data.questionIds.length === questionIds.length
      && data.questionIds.every((id, index) => id === questionIds[index]);
  } catch {
    return false;
  }
}

function validateQuestion(item) {
  if (!item || typeof item !== "object" || Array.isArray(item)) return "Each question must be an object.";
  if (!cleanText(item.question)) return "Question must be a non-empty string.";
  if (!Array.isArray(item.options) || item.options.length < 2) return "Each question needs at least two options.";
  if (item.options.some((option) => typeof option !== "string" || !option.trim())) {
    return "Options must be non-empty strings.";
  }
  if (!Number.isInteger(item.correct_index) || item.correct_index < 0 || item.correct_index >= item.options.length) {
    return "The correct answer must match one of the options.";
  }
  if (!isChapter(item.chapter)) return "Chapter must be a positive number.";
  return null;
}

function parseQuestionFilter(request, response) {
  const chapter = readChapter(request.query.chapter);
  if (chapter === undefined) {
    response.status(400).json({ error: invalidChapterMessage() });
    return undefined;
  }
  return chapter;
}

app.get("/api/chapters", async (_request, response) => {
  const { rows } = await pool.query("SELECT number, name FROM chapters ORDER BY number");
  response.json({ chapters: rows });
});

app.get("/api/batches", async (_request, response) => {
  const { rows } = await pool.query("SELECT id, name FROM batches ORDER BY name");
  response.json({ batches: rows });
});

app.post("/api/students", async (request, response) => {
  const name = cleanText(request.body?.name);
  const phone = cleanText(request.body?.phone);
  const collegeName = cleanText(request.body?.college_name);
  const rollNumber = cleanText(request.body?.roll_number);
  const batchId = request.body?.batch_id;

  if (![name, phone, collegeName, rollNumber].every(Boolean)) {
    response.status(400).json({ error: "Please fill in all fields to continue." });
    return;
  }
  if (!isUuid(batchId)) {
    response.status(400).json({ error: "Please select a batch." });
    return;
  }

  const { rows } = await pool.query(
    `INSERT INTO students (name, phone, college_name, roll_number, batch_id)
     SELECT $1, $2, $3, $4, id FROM batches WHERE id = $5
     RETURNING id, name, phone, college_name, roll_number, batch_id`,
    [name, phone, collegeName, rollNumber, batchId],
  );
  if (!rows[0]) {
    response.status(404).json({ error: "The selected batch could not be found." });
    return;
  }
  response.status(201).json({ studentId: rows[0].id, student: rows[0] });
});

app.post("/api/quiz/start", async (request, response) => {
  const chapter = readChapter(request.body?.chapter);
  if (chapter === undefined) {
    response.status(400).json({ error: invalidChapterMessage() });
    return;
  }
  if (!(await chapterExists(chapter))) {
    response.status(400).json({ error: "The selected chapter is no longer available." });
    return;
  }

  const { rows } = await pool.query(
    `SELECT id, question, options, chapter
     FROM questions
     WHERE ($1::int IS NULL OR chapter = $1)
     ORDER BY random()
     LIMIT $2`,
    [chapter, questionsPerTest],
  );
  if (!rows.length) {
    response.status(409).json({ error: "No questions have been added yet." });
    return;
  }

  response.json({
    questions: rows,
    attemptToken: signAttempt(rows.map((question) => question.id), chapter),
  });
});

app.post("/api/quiz/submit", async (request, response) => {
  const { studentId, chapter: rawChapter, questionIds, answers, attemptToken } = request.body ?? {};
  const chapter = readChapter(rawChapter);

  if (!isUuid(studentId)) {
    response.status(400).json({ error: "A valid student registration is required." });
    return;
  }
  if (chapter === undefined) {
    response.status(400).json({ error: invalidChapterMessage() });
    return;
  }
  if (!(await chapterExists(chapter))) {
    response.status(400).json({ error: "The selected chapter is no longer available." });
    return;
  }
  if (!Array.isArray(questionIds) || !questionIds.length || questionIds.some((id) => !isUuid(id))) {
    response.status(400).json({ error: "The question list is invalid." });
    return;
  }
  if (new Set(questionIds).size !== questionIds.length) {
    response.status(400).json({ error: "Duplicate question IDs are not allowed." });
    return;
  }
  if (!Array.isArray(answers) || questionIds.length !== answers.length) {
    response.status(400).json({ error: "The answers do not match the question list." });
    return;
  }
  if (!verifyAttempt(attemptToken, questionIds, chapter)) {
    response.status(400).json({ error: "This quiz session is invalid or has expired. Please start again." });
    return;
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows: studentRows } = await client.query("SELECT id FROM students WHERE id = $1", [studentId]);
    if (!studentRows[0]) {
      await client.query("ROLLBACK");
      response.status(404).json({ error: "Student registration could not be found." });
      return;
    }

    const { rows: questions } = await client.query(
      "SELECT id, question, options, correct_index, chapter FROM questions WHERE id = ANY($1::uuid[])",
      [questionIds],
    );
    if (questions.length !== questionIds.length) {
      await client.query("ROLLBACK");
      response.status(400).json({ error: "One or more questions are no longer available." });
      return;
    }
    const byId = new Map(questions.map((question) => [question.id, question]));
    const orderedQuestions = questionIds.map((id) => byId.get(id));
    if (orderedQuestions.some((question) => chapter !== null && question.chapter !== chapter)) {
      await client.query("ROLLBACK");
      response.status(400).json({ error: "The quiz questions do not match the selected chapter." });
      return;
    }

    for (let index = 0; index < answers.length; index += 1) {
      const answer = answers[index];
      const optionCount = orderedQuestions[index].options.length;
      if (answer !== null && (!Number.isInteger(answer) || answer < 0 || answer >= optionCount)) {
        await client.query("ROLLBACK");
        response.status(400).json({ error: "An answer is outside the available options." });
        return;
      }
    }

    const score = orderedQuestions.reduce(
      (total, question, index) => total + Number(answers[index] === question.correct_index),
      0,
    );
    await client.query(
      "INSERT INTO attempts (student_id, score, total, answers, chapter) VALUES ($1, $2, $3, $4::jsonb, $5)",
      [studentId, score, questionIds.length, JSON.stringify(answers), chapter],
    );
    await client.query("COMMIT");
    response.json({ score, total: questionIds.length, questions: orderedQuestions });
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
});

app.get("/api/leaderboard", async (request, response) => {
  const { batchId } = request.query;
  const chapter = readChapter(request.query.chapter);
  if (!isUuid(batchId)) {
    response.status(400).json({ error: "A valid batch is required." });
    return;
  }
  if (chapter === undefined) {
    response.status(400).json({ error: invalidChapterMessage() });
    return;
  }
  if (!(await chapterExists(chapter))) {
    response.status(400).json({ error: "The selected chapter is no longer available." });
    return;
  }

  const { rows } = await pool.query(
    `WITH matching_attempts AS (
       SELECT s.id AS student_id, s.name, s.phone,
              a.score, a.total, a.created_at,
              COALESCE(
                NULLIF(regexp_replace(s.phone, '[^0-9]', '', 'g'), ''),
                lower(btrim(s.phone))
              ) AS phone_key
       FROM students s
       JOIN attempts a ON a.student_id = s.id
       WHERE s.batch_id = $1 AND ($2::int IS NULL OR a.chapter = $2)
     ),
     ranked_attempts AS (
       SELECT *,
              COUNT(*) OVER (PARTITION BY phone_key)::int AS attempts,
              ROW_NUMBER() OVER (
                PARTITION BY phone_key
                ORDER BY score DESC, total DESC, created_at DESC, student_id
              ) AS student_rank
       FROM matching_attempts
     )
     SELECT student_id, name, phone, score::int AS best_score,
            total::int AS total, attempts
     FROM ranked_attempts
     WHERE student_rank = 1
     ORDER BY best_score DESC, attempts ASC, phone_key
     LIMIT 20`,
    [batchId, chapter],
  );
  response.json({ rows });
});

app.post("/api/admin/login", async (request, response) => {
  const ip = request.ip ?? "unknown";
  const now = Date.now();
  const previous = adminFailures.get(ip);
  if (previous && now - previous.firstAt > 10 * 60 * 1000) adminFailures.delete(ip);
  const failures = adminFailures.get(ip)?.count ?? 0;
  if (failures >= 5) await new Promise((resolveDelay) => setTimeout(resolveDelay, 500));

  const idMatches = equalSecret(cleanText(request.body?.id), process.env.ADMIN_ID);
  const passwordMatches = equalSecret(
    typeof request.body?.password === "string" ? request.body.password : "",
    process.env.ADMIN_PASSWORD,
  );
  if (!idMatches || !passwordMatches) {
    adminFailures.set(ip, {
      firstAt: previous?.firstAt ?? now,
      count: failures + 1,
    });
    response.status(401).json({ error: "Incorrect ID or password. Please try again." });
    return;
  }

  adminFailures.delete(ip);
  const expiry = Math.floor(Date.now() / 1000) + sessionDurationSeconds;
  response.cookie(sessionCookie, `${expiry}.${signSession(expiry)}`, {
    ...getSessionCookieOptions(request),
    maxAge: sessionDurationSeconds * 1000,
  });
  response.json({ authenticated: true });
});

app.post("/api/admin/logout", (request, response) => {
  response.clearCookie(sessionCookie, getSessionCookieOptions(request));
  response.json({ authenticated: false });
});

app.get("/api/admin/session", (request, response) => {
  response.json({ authenticated: hasAdminSession(request) });
});

app.get("/api/admin/questions", requireAdmin, async (_request, response) => {
  const { rows } = await pool.query(
    "SELECT id, question, options, correct_index, chapter, created_at FROM questions ORDER BY created_at DESC",
  );
  response.json({ questions: rows });
});

app.post("/api/admin/questions", requireAdmin, async (request, response) => {
  const item = request.body;
  const error = validateQuestion(item);
  if (error) {
    response.status(400).json({ error });
    return;
  }
  if (!(await chapterExists(item.chapter))) {
    response.status(400).json({ error: "Select an existing chapter." });
    return;
  }
  const { rows } = await pool.query(
    `INSERT INTO questions (question, options, correct_index, chapter)
     VALUES ($1, $2::jsonb, $3, $4)
     RETURNING id, question, options, correct_index, chapter, created_at`,
    [item.question.trim(), JSON.stringify(item.options.map((option) => option.trim())), item.correct_index, item.chapter],
  );
  response.status(201).json({ question: rows[0] });
});

app.post("/api/admin/questions/import", requireAdmin, async (request, response) => {
  const body = request.body;
  const items = Array.isArray(body)
    ? body
    : Array.isArray(body?.items)
      ? body.items
      : body?.items
        ? [body.items]
        : [body];
  if (!items.length || items.length > 500) {
    response.status(400).json({ error: "Provide between 1 and 500 questions." });
    return;
  }
  for (const item of items) {
    const error = validateQuestion(item);
    if (error) {
      response.status(400).json({ error });
      return;
    }
  }
  const chapterNumbers = [...new Set(items.map((item) => item.chapter))];
  const { rows: availableChapters } = await pool.query(
    "SELECT number FROM chapters WHERE number = ANY($1::int[])",
    [chapterNumbers],
  );
  if (availableChapters.length !== chapterNumbers.length) {
    response.status(400).json({ error: "One or more questions use a chapter that does not exist." });
    return;
  }

  const values = [];
  const placeholders = items.map((item, index) => {
    const offset = index * 4;
    values.push(
      item.question.trim(),
      JSON.stringify(item.options.map((option) => option.trim())),
      item.correct_index,
      item.chapter,
    );
    return `($${offset + 1}, $${offset + 2}::jsonb, $${offset + 3}, $${offset + 4})`;
  });
  const { rows } = await pool.query(
    `INSERT INTO questions (question, options, correct_index, chapter)
     VALUES ${placeholders.join(", ")}
     RETURNING id, question, options, correct_index, chapter, created_at`,
    values,
  );
  response.status(201).json({ count: rows.length, questions: rows });
});

app.delete("/api/admin/questions/:id", requireAdmin, async (request, response) => {
  if (!isUuid(request.params.id)) {
    response.status(400).json({ error: "Invalid question ID." });
    return;
  }
  const { rowCount } = await pool.query("DELETE FROM questions WHERE id = $1", [request.params.id]);
  if (!rowCount) {
    response.status(404).json({ error: "Question not found." });
    return;
  }
  response.json({ deleted: rowCount });
});

app.delete("/api/admin/questions", requireAdmin, async (request, response) => {
  const chapter = parseQuestionFilter(request, response);
  if (chapter === undefined) return;
  const { rowCount } = chapter === null
    ? await pool.query("DELETE FROM questions")
    : await pool.query("DELETE FROM questions WHERE chapter = $1", [chapter]);
  response.json({ deleted: rowCount });
});

app.get("/api/admin/students", requireAdmin, async (request, response) => {
  const batchId = request.query.batchId || null;
  const chapter = readChapter(request.query.chapter);
  if (batchId !== null && !isUuid(batchId)) {
    response.status(400).json({ error: "Invalid batch ID." });
    return;
  }
  if (chapter === undefined) {
    response.status(400).json({ error: invalidChapterMessage() });
    return;
  }
  if (!(await chapterExists(chapter))) {
    response.status(400).json({ error: "The selected chapter is no longer available." });
    return;
  }

  const { rows } = await pool.query(
    `SELECT s.id, s.name, s.phone, s.college_name, s.roll_number, s.batch_id,
            b.name AS batch_name, COUNT(a.id)::int AS attempts,
           MAX(a.score)::int AS best_score, latest.total AS last_total,
           latest.created_at AS last_attempt_at
     FROM students s
     LEFT JOIN batches b ON b.id = s.batch_id
     LEFT JOIN attempts a ON a.student_id = s.id AND ($2::int IS NULL OR a.chapter = $2)
     LEFT JOIN LATERAL (
       SELECT attempt.total, attempt.created_at
       FROM attempts attempt
       WHERE attempt.student_id = s.id AND ($2::int IS NULL OR attempt.chapter = $2)
       ORDER BY attempt.created_at DESC
       LIMIT 1
     ) latest ON true
     WHERE ($1::uuid IS NULL OR s.batch_id = $1)
       AND ($2::int IS NULL OR EXISTS (
         SELECT 1 FROM attempts filtered
         WHERE filtered.student_id = s.id AND filtered.chapter = $2
       ))
     GROUP BY s.id, b.name, latest.total, latest.created_at
     ORDER BY s.created_at DESC`,
    [batchId, chapter],
  );
  response.json({ students: rows });
});

app.delete("/api/admin/students/:id", requireAdmin, async (request, response) => {
  if (!isUuid(request.params.id)) {
    response.status(400).json({ error: "Invalid student ID." });
    return;
  }
  const { rowCount } = await pool.query("DELETE FROM students WHERE id = $1", [request.params.id]);
  if (!rowCount) {
    response.status(404).json({ error: "Student not found." });
    return;
  }
  response.json({ deleted: rowCount });
});

app.post("/api/admin/chapters", requireAdmin, async (request, response) => {
  const name = cleanText(request.body?.name);
  if (!name || name.length > 120) {
    response.status(400).json({ error: "Chapter name must be between 1 and 120 characters." });
    return;
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtext('ict-logic-gate-chapter-create'))");
    const { rows: numberRows } = await client.query(
      "SELECT COALESCE(MAX(number), 0) + 1 AS number FROM chapters",
    );
    const { rows } = await client.query(
      "INSERT INTO chapters (number, name) VALUES ($1, $2) RETURNING number, name",
      [numberRows[0].number, name],
    );
    await client.query("COMMIT");
    response.status(201).json({ chapter: rows[0] });
  } catch (error) {
    await client.query("ROLLBACK");
    if (error.code === "23505") {
      response.status(409).json({ error: "A chapter with this name already exists." });
      return;
    }
    throw error;
  } finally {
    client.release();
  }
});

app.put("/api/admin/chapters/:number", requireAdmin, async (request, response) => {
  const number = Number(request.params.number);
  const name = cleanText(request.body?.name);
  if (!isChapter(number)) {
    response.status(400).json({ error: "Invalid chapter number." });
    return;
  }
  if (!name || name.length > 120) {
    response.status(400).json({ error: "Chapter name must be between 1 and 120 characters." });
    return;
  }

  try {
    const { rows } = await pool.query(
      "UPDATE chapters SET name = $2 WHERE number = $1 RETURNING number, name",
      [number, name],
    );
    if (!rows[0]) {
      response.status(404).json({ error: "Chapter not found." });
      return;
    }
    response.json({ chapter: rows[0] });
  } catch (error) {
    if (error.code === "23505") {
      response.status(409).json({ error: "A chapter with this name already exists." });
      return;
    }
    throw error;
  }
});

app.delete("/api/admin/chapters/:number", requireAdmin, async (request, response) => {
  const number = Number(request.params.number);
  if (!isChapter(number)) {
    response.status(400).json({ error: "Invalid chapter number." });
    return;
  }

  try {
    const { rowCount } = await pool.query("DELETE FROM chapters WHERE number = $1", [number]);
    if (!rowCount) {
      response.status(404).json({ error: "Chapter not found." });
      return;
    }
    response.json({ deleted: rowCount });
  } catch (error) {
    if (error.code === "23503") {
      response.status(409).json({ error: "This chapter has questions or quiz results and cannot be deleted." });
      return;
    }
    throw error;
  }
});

app.get("/api/admin/batches", requireAdmin, async (_request, response) => {
  const { rows } = await pool.query("SELECT id, name, created_at FROM batches ORDER BY name");
  response.json({ batches: rows });
});

app.post("/api/admin/batches", requireAdmin, async (request, response) => {
  const name = cleanText(request.body?.name);
  if (!name || name.length > 120) {
    response.status(400).json({ error: "Batch name must be between 1 and 120 characters." });
    return;
  }
  try {
    const { rows } = await pool.query(
      "INSERT INTO batches (name) VALUES ($1) RETURNING id, name, created_at",
      [name],
    );
    response.status(201).json({ batch: rows[0] });
  } catch (error) {
    if (error.code === "23505") {
      response.status(409).json({ error: "A batch with this name already exists." });
      return;
    }
    throw error;
  }
});

app.delete("/api/admin/batches/:id", requireAdmin, async (request, response) => {
  if (!isUuid(request.params.id)) {
    response.status(400).json({ error: "Invalid batch ID." });
    return;
  }
  const { rowCount } = await pool.query("DELETE FROM batches WHERE id = $1", [request.params.id]);
  if (!rowCount) {
    response.status(404).json({ error: "Batch not found." });
    return;
  }
  response.json({ deleted: rowCount });
});

app.use("/api", (_request, response) => {
  response.status(404).json({ error: "API route not found." });
});

app.use((error, _request, response, _next) => {
  console.error("Request failed:", error.message);
  if (response.headersSent) return;
  response.status(500).json({ error: "Something went wrong. Please try again." });
});

const port = Number(process.env.PORT) || 3001;
const server = app.listen(port, () => {
  console.log(`Exam server listening on port ${port}.`);
});

async function shutdown() {
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
