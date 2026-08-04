require('dotenv').config();
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const { pool, initSchema } = require('./db');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const XP_BY_SCORE = (score) => {
  if (score === 10) return 25;
  if (score === 9) return 15;
  if (score >= 6) return 10;
  if (score >= 1) return 5;
  return 0;
};

const questionBanks = {
  4: JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'questions-grade4.json'), 'utf8')),
  6: JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'questions-grade6.json'), 'utf8'))
};

// In-memory store of in-progress tests: testId -> { studentId, subject, grade, questions (with answers) }
const activeTests = new Map();

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function isCorrect(question, submitted) {
  if (question.type === 'mc') {
    return typeof submitted === 'string' && submitted.trim() === question.answer;
  }
  if (question.type === 'tf') {
    return typeof submitted === 'boolean' && submitted === question.answer;
  }
  if (question.type === 'fill') {
    if (typeof submitted !== 'string') return false;
    const normalized = submitted.trim().toLowerCase();
    return question.answer.some((accepted) => accepted.trim().toLowerCase() === normalized);
  }
  if (question.type === 'spell') {
    return typeof submitted === 'string' && submitted.trim().toLowerCase() === question.word.trim().toLowerCase();
  }
  return false;
}

app.get('/api/students', async (req, res, next) => {
  try {
    const { rows } = await pool.query('SELECT id, name, grade, xp FROM students ORDER BY name');
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

app.get('/api/students/:id/history', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      'SELECT subject, grade, score, xp_earned, created_at FROM test_attempts WHERE student_id = $1 ORDER BY created_at DESC LIMIT 20',
      [req.params.id]
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

app.get('/api/leaderboard', async (req, res, next) => {
  try {
    const { rows } = await pool.query(`
      SELECT s.id, s.name, s.xp,
        COUNT(t.id)::int AS tests_completed,
        COALESCE(SUM(t.score), 0)::int AS questions_correct
      FROM students s
      LEFT JOIN test_attempts t ON t.student_id = s.id
      GROUP BY s.id, s.name, s.xp
      ORDER BY s.xp DESC
    `);
    const leaderboard = rows.map((r) => {
      const questionsTotal = r.tests_completed * 10;
      const percentCorrect = questionsTotal > 0 ? Math.round((r.questions_correct / questionsTotal) * 100) : 0;
      return {
        id: r.id,
        name: r.name,
        xp: r.xp,
        testsCompleted: r.tests_completed,
        questionsCorrect: r.questions_correct,
        questionsTotal,
        percentCorrect
      };
    });
    res.json(leaderboard);
  } catch (err) {
    next(err);
  }
});

app.post('/api/test/start', async (req, res, next) => {
  try {
    const { studentId } = req.body;
    const student = await pool.query('SELECT grade FROM students WHERE id = $1', [studentId]);
    if (student.rows.length === 0) return res.status(404).json({ error: 'Unknown student' });
    const grade = student.rows[0].grade;

    const seenRows = await pool.query('SELECT question_id FROM seen_questions WHERE student_id = $1', [studentId]);
    const seenIds = new Set(seenRows.rows.map((r) => r.question_id));

    // One question from every subject, so every test covers the whole curriculum.
    // Prefer questions the student hasn't seen yet; once a subject's pool is
    // fully exhausted, clear its seen history and start that subject's cycle over.
    const chosen = [];
    for (const [subject, subjectPool] of Object.entries(questionBanks[grade].subjects)) {
      let unseen = subjectPool.filter((q) => !seenIds.has(q.id));
      if (unseen.length === 0) {
        await pool.query(
          'DELETE FROM seen_questions WHERE student_id = $1 AND question_id = ANY($2::text[])',
          [studentId, subjectPool.map((q) => q.id)]
        );
        unseen = subjectPool;
      }
      const q = shuffle(unseen)[0];
      chosen.push({ ...q, subject });
    }
    const shuffledChosen = shuffle(chosen);

    const testId = crypto.randomUUID();
    activeTests.set(testId, { studentId, grade, questions: shuffledChosen, answers: {} });

    const publicQuestions = shuffledChosen.map((q) => ({
      id: q.id,
      type: q.type,
      subject: q.subject,
      question: q.question,
      options: q.options,
      word: q.type === 'spell' ? q.word : undefined
    }));

    res.json({ testId, questions: publicQuestions });
  } catch (err) {
    next(err);
  }
});

app.post('/api/test/answer', (req, res, next) => {
  try {
    const { testId, questionId, answer } = req.body;
    const test = activeTests.get(testId);
    if (!test) return res.status(404).json({ error: 'Test not found or already submitted' });
    const question = test.questions.find((q) => q.id === questionId);
    if (!question) return res.status(400).json({ error: 'Unknown question for this test' });

    const correct = isCorrect(question, answer);
    test.answers[questionId] = { answer, correct };

    let correctAnswer = question.answer;
    if (question.type === 'fill') correctAnswer = question.answer[0];
    if (question.type === 'spell') correctAnswer = question.word;

    res.json({ correct, correctAnswer, explanation: question.explanation || '' });
  } catch (err) {
    next(err);
  }
});

app.post('/api/test/submit', async (req, res, next) => {
  try {
    const { testId } = req.body;
    const test = activeTests.get(testId);
    if (!test) return res.status(404).json({ error: 'Test not found or already submitted' });
    activeTests.delete(testId);

    let score = 0;
    const log = test.questions.map((q, idx) => {
      const recorded = test.answers[q.id];
      const correct = !!(recorded && recorded.correct);
      if (correct) score += 1;
      return { index: idx + 1, subject: q.subject, correct };
    });

    const xpEarned = XP_BY_SCORE(score);

    await pool.query(
      'INSERT INTO test_attempts (student_id, subject, grade, score, xp_earned) VALUES ($1, $2, $3, $4, $5)',
      [test.studentId, 'All Subjects', test.grade, score, xpEarned]
    );
    await pool.query(
      `INSERT INTO seen_questions (student_id, question_id)
       SELECT $1, unnest($2::text[])
       ON CONFLICT DO NOTHING`,
      [test.studentId, test.questions.map((q) => q.id)]
    );
    const updated = await pool.query(
      'UPDATE students SET xp = xp + $1 WHERE id = $2 RETURNING xp',
      [xpEarned, test.studentId]
    );

    res.json({ score, xpEarned, totalXp: updated.rows[0].xp, log });
  } catch (err) {
    next(err);
  }
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Something went wrong' });
});

const PORT = process.env.PORT || 3000;

initSchema()
  .then(() => {
    app.listen(PORT, () => console.log(`Petra's School app running on port ${PORT}`));
  })
  .catch((err) => {
    console.error('Failed to initialize database schema:', err);
    process.exit(1);
  });
