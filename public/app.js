const AVATARS = { isabel: '🦋', delila: '🌟' };
const DEFAULT_AVATAR = '🎈';

const SUBJECT_ICONS = {
  'Math': '🔢',
  'Reading & Language Arts': '📖',
  'Science': '🔬',
  'Social Studies & History': '🏛️',
  'Geography': '🌍',
  'Vocabulary': '🔤',
  'Grammar & Spelling': '✍️',
  'Logic & Brain Teasers': '🧩'
};

const views = {
  profiles: document.getElementById('view-profiles'),
  subjects: document.getElementById('view-subjects'),
  quiz: document.getElementById('view-quiz'),
  results: document.getElementById('view-results')
};

const homeBtn = document.getElementById('homeBtn');

const state = {
  studentId: null,
  studentName: null,
  xp: 0,
  subject: null,
  testId: null,
  questions: [],
  currentIndex: 0,
  answers: {}
};

function showView(name) {
  Object.values(views).forEach((v) => (v.hidden = true));
  views[name].hidden = false;
  homeBtn.hidden = name === 'profiles';
}

async function api(path, options) {
  const res = await fetch(path, options);
  if (!res.ok) throw new Error((await res.json()).error || 'Request failed');
  return res.json();
}

async function loadProfiles() {
  const students = await api('/api/students');
  const list = document.getElementById('profileList');
  list.innerHTML = '';
  students.forEach((s) => {
    const card = document.createElement('div');
    card.className = 'profileCard';

    const avatar = document.createElement('div');
    avatar.className = 'avatar';
    avatar.textContent = AVATARS[s.id] || DEFAULT_AVATAR;

    const name = document.createElement('h3');
    name.textContent = s.name;

    const grade = document.createElement('div');
    grade.className = 'grade';
    grade.textContent = `Grade ${s.grade}`;

    const xp = document.createElement('span');
    xp.className = 'xpPill';
    xp.textContent = `${s.xp} XP`;

    card.append(avatar, name, grade, xp);
    card.addEventListener('click', () => selectStudent(s));
    list.appendChild(card);
  });
  showView('profiles');
}

async function selectStudent(student) {
  state.studentId = student.id;
  state.studentName = student.name;
  state.xp = student.xp;
  await loadSubjects();
}

async function loadSubjects() {
  document.getElementById('studentGreeting').textContent = `Hi, ${state.studentName}!`;
  document.getElementById('studentXp').textContent = `${state.xp} XP`;
  const subjects = await api(`/api/subjects?studentId=${encodeURIComponent(state.studentId)}`);
  const list = document.getElementById('subjectList');
  list.innerHTML = '';
  subjects.forEach((subject) => {
    const card = document.createElement('div');
    card.className = 'subjectCard';

    const icon = document.createElement('span');
    icon.className = 'icon';
    icon.textContent = SUBJECT_ICONS[subject] || '📚';

    card.append(icon, document.createTextNode(subject));
    card.addEventListener('click', () => startTest(subject));
    list.appendChild(card);
  });
  showView('subjects');
}

async function startTest(subject) {
  const data = await api('/api/test/start', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ studentId: state.studentId, subject })
  });
  state.subject = subject;
  state.testId = data.testId;
  state.questions = data.questions;
  state.currentIndex = 0;
  state.answers = {};
  document.getElementById('quizSubject').textContent = `${SUBJECT_ICONS[subject] || '📚'} ${subject}`;
  showView('quiz');
  renderQuestion();
}

function renderQuestion() {
  const q = state.questions[state.currentIndex];
  const total = state.questions.length;
  document.getElementById('quizProgress').textContent = `Question ${state.currentIndex + 1} of ${total}`;
  document.getElementById('progressBar').style.width = `${(state.currentIndex / total) * 100}%`;

  const card = document.getElementById('quizCard');
  card.innerHTML = '';
  const questionText = document.createElement('div');
  questionText.className = 'questionText';
  questionText.textContent = q.question;
  card.appendChild(questionText);

  const nextBtn = document.getElementById('nextBtn');
  nextBtn.textContent = state.currentIndex === total - 1 ? 'Finish' : 'Next';
  nextBtn.disabled = state.answers[q.id] === undefined;

  if (q.type === 'mc') {
    const grid = document.createElement('div');
    grid.className = 'optionGrid';
    q.options.forEach((opt) => {
      const btn = document.createElement('button');
      btn.className = 'optionBtn';
      btn.textContent = opt;
      if (state.answers[q.id] === opt) btn.classList.add('selected');
      btn.addEventListener('click', () => {
        state.answers[q.id] = opt;
        renderQuestion();
      });
      grid.appendChild(btn);
    });
    card.appendChild(grid);
  } else if (q.type === 'tf') {
    const grid = document.createElement('div');
    grid.className = 'optionGrid';
    [['True', true], ['False', false]].forEach(([label, val]) => {
      const btn = document.createElement('button');
      btn.className = 'optionBtn';
      btn.textContent = label;
      if (state.answers[q.id] === val) btn.classList.add('selected');
      btn.addEventListener('click', () => {
        state.answers[q.id] = val;
        renderQuestion();
      });
      grid.appendChild(btn);
    });
    card.appendChild(grid);
  } else if (q.type === 'fill') {
    const input = document.createElement('input');
    input.className = 'fillInput';
    input.type = 'text';
    input.placeholder = 'Type your answer...';
    input.value = state.answers[q.id] || '';
    input.addEventListener('input', () => {
      const val = input.value.trim();
      if (val) state.answers[q.id] = input.value;
      else delete state.answers[q.id];
      document.getElementById('nextBtn').disabled = state.answers[q.id] === undefined;
    });
    card.appendChild(input);
  }
}

document.getElementById('nextBtn').addEventListener('click', async () => {
  if (state.currentIndex < state.questions.length - 1) {
    state.currentIndex += 1;
    renderQuestion();
  } else {
    await finishTest();
  }
});

async function finishTest() {
  document.getElementById('progressBar').style.width = '100%';
  const data = await api('/api/test/submit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ testId: state.testId, answers: state.answers })
  });
  state.xp = data.totalXp;
  renderResults(data);
}

function cheerFor(score) {
  if (score === 10) return "🏆 PERFECT SCORE! Absolutely amazing!";
  if (score === 9) return "🌟 So close to perfect, awesome job!";
  if (score >= 6) return "🎉 Great work!";
  if (score >= 1) return "👍 Nice try, keep practicing!";
  return "💪 Keep going, you'll get it next time!";
}

function renderResults(data) {
  const summary = document.getElementById('resultsSummary');
  summary.innerHTML = '';
  const rows = [
    ['div', 'Score'],
    ['div bigScore', `${data.score} / 10`],
    ['div xpGain', `+${data.xpEarned} XP earned`],
    ['div totalXp', `Total: ${data.totalXp} XP`],
    ['div cheer', cheerFor(data.score)]
  ];
  rows.forEach(([tagAndClass, text]) => {
    const [tag, cls] = tagAndClass.split(' ');
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    el.textContent = text;
    summary.appendChild(el);
  });

  const review = document.getElementById('resultsReview');
  review.innerHTML = '';
  data.review.forEach((r) => {
    const item = document.createElement('div');
    item.className = 'reviewItem' + (r.correct ? '' : ' wrong');

    const q = document.createElement('div');
    q.className = 'q';
    q.textContent = `${r.correct ? '✅' : '❌'} ${r.question}`;

    const yourAnswerText = r.yourAnswer === undefined ? '(no answer)' : String(r.yourAnswer);
    const a = document.createElement('div');
    a.className = 'a';
    a.textContent = r.correct
      ? `Your answer: ${yourAnswerText}`
      : `Your answer: ${yourAnswerText} — Correct answer: ${r.correctAnswer}`;

    item.append(q, a);
    review.appendChild(item);
  });

  showView('results');
}

document.getElementById('retakeBtn').addEventListener('click', loadSubjects);
document.getElementById('switchBtn').addEventListener('click', loadProfiles);
homeBtn.addEventListener('click', loadProfiles);

loadProfiles();
