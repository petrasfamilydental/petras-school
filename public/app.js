const AVATAR_IMAGES = { isabel: 'images/isabel.png', delila: 'images/delila.png' };
const DEFAULT_AVATAR_EMOJI = '🎈';

const SUBJECT_ICONS = {
  'Math': '🔢',
  'Reading & Language Arts': '📖',
  'Science': '🔬',
  'Social Studies & History': '🏛️',
  'Geography': '🌍',
  'Vocabulary': '🔤',
  'Grammar & Spelling': '✍️',
  'Logic & Brain Teasers': '🧩',
  'Catholic Religion': '✝️',
  'Spelling': '🔊'
};

function levelForXp(xp) {
  return Math.floor(xp / 100) + 1;
}

const views = {
  profiles: document.getElementById('view-profiles'),
  start: document.getElementById('view-start'),
  quiz: document.getElementById('view-quiz'),
  results: document.getElementById('view-results'),
  leaderboard: document.getElementById('view-leaderboard')
};

const homeBtn = document.getElementById('homeBtn');

const state = {
  studentId: null,
  studentName: null,
  xp: 0,
  testId: null,
  questions: [],
  currentIndex: 0,
  answers: {}
};

function showView(name) {
  Object.values(views).forEach((v) => (v.hidden = true));
  views[name].hidden = false;
  homeBtn.hidden = name === 'profiles' || name === 'leaderboard';
  window.speechSynthesis && window.speechSynthesis.cancel();
}

async function api(path, options) {
  const res = await fetch(path, options);
  if (!res.ok) throw new Error((await res.json()).error || 'Request failed');
  return res.json();
}

function speak(text) {
  if (!window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = 0.85;
  window.speechSynthesis.speak(utterance);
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
    if (AVATAR_IMAGES[s.id]) {
      const img = document.createElement('img');
      img.src = AVATAR_IMAGES[s.id];
      img.alt = s.name;
      avatar.appendChild(img);
    } else {
      avatar.textContent = DEFAULT_AVATAR_EMOJI;
    }

    const name = document.createElement('h3');
    name.textContent = s.name;

    const grade = document.createElement('div');
    grade.className = 'grade';
    grade.textContent = `Grade ${s.grade}`;

    const xp = document.createElement('span');
    xp.className = 'xpPill';
    xp.textContent = `${s.xp} XP`;

    const level = document.createElement('div');
    level.className = 'levelText';
    level.textContent = `Level ${levelForXp(s.xp)}`;

    card.append(avatar, name, grade, xp, level);
    card.addEventListener('click', () => selectStudent(s));
    list.appendChild(card);
  });
  showView('profiles');
}

async function selectStudent(student) {
  state.studentId = student.id;
  state.studentName = student.name;
  state.xp = student.xp;
  document.getElementById('studentGreeting').textContent = `Hi, ${state.studentName}!`;
  document.getElementById('studentXp').textContent = `${state.xp} XP`;
  document.getElementById('studentLevel').textContent = `Level ${levelForXp(state.xp)}`;
  showView('start');
}

document.getElementById('startTestBtn').addEventListener('click', startTest);

async function startTest() {
  const data = await api('/api/test/start', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ studentId: state.studentId })
  });
  state.testId = data.testId;
  state.questions = data.questions;
  state.currentIndex = 0;
  state.answers = {};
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

  const subjectTag = document.createElement('div');
  subjectTag.className = 'subjectTag';
  subjectTag.textContent = `${SUBJECT_ICONS[q.subject] || '📚'} ${q.subject}`;
  card.appendChild(subjectTag);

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
  } else if (q.type === 'spell') {
    const speakBtn = document.createElement('button');
    speakBtn.className = 'speakBtn';
    speakBtn.type = 'button';
    speakBtn.textContent = '🔊 Hear the word again';
    speakBtn.addEventListener('click', () => speak(q.word));
    card.appendChild(speakBtn);

    const input = document.createElement('input');
    input.className = 'fillInput';
    input.type = 'text';
    input.placeholder = 'Type the word you heard...';
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.value = state.answers[q.id] || '';
    input.addEventListener('input', () => {
      const val = input.value.trim();
      if (val) state.answers[q.id] = input.value;
      else delete state.answers[q.id];
      document.getElementById('nextBtn').disabled = state.answers[q.id] === undefined;
    });
    card.appendChild(input);

    speak(q.word);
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
    ['div totalXp', `Total: ${data.totalXp} XP · Level ${levelForXp(data.totalXp)}`],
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
    q.textContent = `${r.correct ? '✅' : '❌'} ${SUBJECT_ICONS[r.subject] || ''} ${r.question}`;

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

async function loadLeaderboard() {
  const stats = await api('/api/leaderboard');
  const body = document.getElementById('leaderboardBody');
  body.innerHTML = '';
  stats.forEach((s) => {
    const row = document.createElement('tr');

    const nameCell = document.createElement('td');
    nameCell.textContent = s.name;

    const testsCell = document.createElement('td');
    testsCell.textContent = s.testsCompleted;

    const correctCell = document.createElement('td');
    correctCell.textContent = `${s.questionsCorrect} / ${s.questionsTotal}`;

    const percentCell = document.createElement('td');
    percentCell.textContent = `${s.percentCorrect}%`;

    const xpCell = document.createElement('td');
    xpCell.textContent = `${s.xp} XP`;

    row.append(nameCell, testsCell, correctCell, percentCell, xpCell);
    body.appendChild(row);
  });
  showView('leaderboard');
}

document.getElementById('leaderboardLink').addEventListener('click', (e) => {
  e.preventDefault();
  loadLeaderboard();
});
document.getElementById('leaderboardBackBtn').addEventListener('click', loadProfiles);
document.getElementById('retakeBtn').addEventListener('click', startTest);
document.getElementById('switchBtn').addEventListener('click', loadProfiles);
homeBtn.addEventListener('click', loadProfiles);

loadProfiles();
