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
  currentAnswer: undefined,
  phase: 'answering', // 'answering' | 'feedback'
  feedback: null
};

function showView(name) {
  Object.values(views).forEach((v) => (v.hidden = true));
  views[name].hidden = false;
  homeBtn.hidden = name === 'profiles' || name === 'leaderboard';
  window.speechSynthesis && window.speechSynthesis.cancel();
  window.scrollTo(0, 0);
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

    const photoWrap = document.createElement('div');
    photoWrap.className = 'photoWrap';
    if (AVATAR_IMAGES[s.id]) {
      const img = document.createElement('img');
      img.src = AVATAR_IMAGES[s.id];
      img.alt = s.name;
      photoWrap.appendChild(img);
    } else {
      const emoji = document.createElement('div');
      emoji.className = 'avatarEmoji';
      emoji.textContent = DEFAULT_AVATAR_EMOJI;
      photoWrap.appendChild(emoji);
    }
    card.appendChild(photoWrap);

    const infoPanel = document.createElement('div');
    infoPanel.className = 'infoPanel';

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

    infoPanel.append(name, grade, xp, level);
    card.appendChild(infoPanel);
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
  state.currentAnswer = undefined;
  state.phase = 'answering';
  state.feedback = null;
  showView('quiz');
  renderQuestion();
}

function updateSubmitButton() {
  document.getElementById('nextBtn').disabled = state.currentAnswer === undefined;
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

  const locked = state.phase === 'feedback';
  const nextBtn = document.getElementById('nextBtn');

  if (q.type === 'mc' || q.type === 'tf') {
    const options = q.type === 'mc' ? q.options.map((o) => [o, o]) : [['True', true], ['False', false]];
    const grid = document.createElement('div');
    grid.className = 'optionGrid';
    options.forEach(([label, val]) => {
      const btn = document.createElement('button');
      btn.className = 'optionBtn';
      btn.textContent = label;
      if (state.currentAnswer === val) btn.classList.add('selected');
      if (locked) {
        btn.disabled = true;
        if (val === state.feedback.correctAnswer) btn.classList.add('correctChoice');
        else if (val === state.currentAnswer) btn.classList.add('wrongChoice');
      } else {
        btn.addEventListener('click', () => {
          state.currentAnswer = val;
          renderQuestion();
        });
      }
      grid.appendChild(btn);
    });
    card.appendChild(grid);
  } else if (q.type === 'fill' || q.type === 'spell') {
    if (q.type === 'spell') {
      const speakBtn = document.createElement('button');
      speakBtn.className = 'speakBtn';
      speakBtn.type = 'button';
      speakBtn.textContent = '🔊 Hear the word again';
      speakBtn.disabled = locked;
      speakBtn.addEventListener('click', () => speak(q.word));
      card.appendChild(speakBtn);
    }

    const input = document.createElement('input');
    input.className = 'fillInput';
    input.type = 'text';
    input.placeholder = q.type === 'spell' ? 'Type the word you heard...' : 'Type your answer...';
    if (q.type === 'spell') {
      input.autocomplete = 'off';
      input.spellcheck = false;
    }
    input.value = state.currentAnswer || '';
    input.disabled = locked;
    if (!locked) {
      input.addEventListener('input', () => {
        const val = input.value.trim();
        state.currentAnswer = val ? input.value : undefined;
        updateSubmitButton();
      });
    }
    card.appendChild(input);

    if (q.type === 'spell' && !locked) speak(q.word);
  }

  if (locked) {
    const resultIcon = document.createElement('div');
    resultIcon.className = 'resultIcon ' + (state.feedback.correct ? 'correct' : 'incorrect');
    resultIcon.textContent = state.feedback.correct ? '✅' : '❌';
    card.appendChild(resultIcon);

    if (!state.feedback.correct) {
      const correctLine = document.createElement('div');
      correctLine.className = 'correctAnswerLine';
      const correctText = typeof state.feedback.correctAnswer === 'boolean'
        ? (state.feedback.correctAnswer ? 'True' : 'False')
        : state.feedback.correctAnswer;
      correctLine.textContent = `Correct answer: ${correctText}`;
      card.appendChild(correctLine);
    }

    if (state.feedback.explanation) {
      const explanation = document.createElement('div');
      explanation.className = 'explanationBox';
      explanation.textContent = state.feedback.explanation;
      card.appendChild(explanation);
    }

    nextBtn.textContent = state.currentIndex === total - 1 ? 'See Results' : 'Next Question';
    nextBtn.disabled = false;
  } else {
    nextBtn.textContent = 'Submit Answer';
    updateSubmitButton();
  }
}

async function submitAnswer() {
  const q = state.questions[state.currentIndex];
  const data = await api('/api/test/answer', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ testId: state.testId, questionId: q.id, answer: state.currentAnswer })
  });
  state.feedback = data;
  state.phase = 'feedback';
  renderQuestion();
}

document.getElementById('nextBtn').addEventListener('click', async () => {
  if (state.phase === 'answering') {
    await submitAnswer();
    return;
  }
  if (state.currentIndex < state.questions.length - 1) {
    state.currentIndex += 1;
    state.currentAnswer = undefined;
    state.phase = 'answering';
    state.feedback = null;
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
    body: JSON.stringify({ testId: state.testId })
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
  data.log.forEach((entry) => {
    const item = document.createElement('div');
    item.className = 'reviewItem' + (entry.correct ? '' : ' wrong');
    item.textContent = `Question #${entry.index} - ${SUBJECT_ICONS[entry.subject] || ''} ${entry.subject} - ${entry.correct ? 'Correct' : 'Incorrect'}`;
    review.appendChild(item);
  });

  showView('results');
}

const LEADERBOARD_CATEGORIES = [
  { key: 'testsCompleted', label: 'Tests Completed', format: (v) => String(v) },
  { key: 'questionsCorrect', label: 'Questions Right', format: (v) => String(v) },
  { key: 'percentCorrect', label: '% Right', format: (v) => `${v}%` },
  { key: 'xp', label: 'Total XP', format: (v) => `${v} XP` }
];

function rankWithMedals(list, key) {
  const sorted = list.slice().sort((a, b) => b[key] - a[key]);
  if (sorted.length === 0) return sorted;
  const maxVal = sorted[0][key];
  const silverEntry = sorted.find((s) => s[key] < maxVal);
  const silverVal = silverEntry ? silverEntry[key] : null;
  return sorted.map((s) => ({
    ...s,
    medal: s[key] === maxVal ? '🥇' : (silverVal !== null && s[key] === silverVal ? '🥈' : '')
  }));
}

async function loadLeaderboard() {
  const stats = await api('/api/leaderboard');
  const grid = document.getElementById('leaderboardGrid');
  grid.innerHTML = '';

  LEADERBOARD_CATEGORIES.forEach(({ key, label, format }) => {
    const ranked = rankWithMedals(stats, key);

    const block = document.createElement('div');
    block.className = 'leaderboardBlock';

    const heading = document.createElement('h3');
    heading.textContent = label;
    block.appendChild(heading);

    const table = document.createElement('table');
    table.className = 'leaderboardTable';

    const thead = document.createElement('thead');
    const headRow = document.createElement('tr');
    const studentTh = document.createElement('th');
    studentTh.textContent = 'Student';
    const valueTh = document.createElement('th');
    valueTh.textContent = label;
    headRow.append(studentTh, valueTh);
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = document.createElement('tbody');
    ranked.forEach((s) => {
      const row = document.createElement('tr');

      const nameCell = document.createElement('td');
      if (s.medal) {
        const medal = document.createElement('span');
        medal.className = 'medal';
        medal.textContent = s.medal;
        nameCell.appendChild(medal);
      }
      nameCell.appendChild(document.createTextNode(s.name));

      const valueCell = document.createElement('td');
      valueCell.textContent = format(s[key]);

      row.append(nameCell, valueCell);
      tbody.appendChild(row);
    });
    table.appendChild(tbody);
    block.appendChild(table);
    grid.appendChild(block);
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
