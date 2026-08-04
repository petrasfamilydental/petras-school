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

app.get('/api/subjects', async (req, res, next) => {
  try {
    const student = await pool.query('SELECT grade FROM students WHERE id = $1', [req.query.studentId]);
    if (student.rows.length === 0) return res.status(404).json({ error: 'Unknown student' });
    const grade = student.rows[0].grade;
    res.json(Object.keys(questionBanks[grade].subjects));
  } catch (err) {
    next(err);
  }
});

app.post('/api/test/start', async (req, res, next) => {
  try {
    const { studentId, subject } = req.body;
    const student = await pool.query('SELECT grade FROM students WHERE id = $1', [studentId]);
    if (student.rows.length === 0) return res.status(404).json({ error: 'Unknown student' });
    const grade = student.rows[0].grade;
    const subjectPool = questionBanks[grade].subjects[subject];
    if (!subjectPool) return res.status(400).json({ error: 'Unknown subject' });

    const chosen = shuffle(subjectPool).slice(0, 10);
    const testId = crypto.randomUUID();
    activeTests.set(testId, { studentId, subject, grade, questions: chosen });

    const publicQuestions = chosen.map((q) => ({
      id: q.id,
      type: q.type,
      question: q.question,
      options: q.options
    }));

    res.json({ testId, subject, questions: publicQuestions });
  } catch (err) {
    next(err);
  }
});

app.post('/api/test/submit', async (req, res, next) => {
  try {
    const { testId, answers } = req.body;
    const test = activeTests.get(testId);
    if (!test) return res.status(404).json({ error: 'Test not found or already submitted' });
    activeTests.delete(testId);

    let score = 0;
    const review = test.questions.map((q) => {
      const submitted = answers ? answers[q.id] : undefined;
      const correct = isCorrect(q, submitted);
      if (correct) score += 1;
      return {
        id: q.id,
        question: q.question,
        yourAnswer: submitted,
        correct,
        correctAnswer: q.type === 'fill' ? q.answer[0] : q.answer
      };
    });

    const xpEarned = XP_BY_SCORE(score);

    await pool.query(
      'INSERT INTO test_attempts (student_id, subject, grade, score, xp_earned) VALUES ($1, $2, $3, $4, $5)',
      [test.studentId, test.subject, test.grade, score, xpEarned]
    );
    const updated = await pool.query(
      'UPDATE students SET xp = xp + $1 WHERE id = $2 RETURNING xp',
      [xpEarned, test.studentId]
    );

    res.json({ score, xpEarned, totalXp: updated.rows[0].xp, review });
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
