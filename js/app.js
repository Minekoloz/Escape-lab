const DIFFICULTY_CONFIG = {
  easy: { label: 'მარტივი', seconds: 300, multiplier: 1 },
  medium: { label: 'საშუალო', seconds: 210, multiplier: 1.25 },
  hard: { label: 'რთული', seconds: 120, multiplier: 1.5 }
};

const appState = {
  rooms: [], activeRoom: null, activeDifficulty: 'easy',
  currentStage: 1, unlockedStage: 1, timerId: null,
  timeLeft: 0, gameFinished: false, playerName: '',
  scoreManager: createScoreManager(0)
};

const el = (id) => document.getElementById(id);
const text = (id, value) => { el(id).textContent = value; };
const show = (id, visible = true) => { el(id).hidden = !visible; };
const formatTime = (seconds) => {
  seconds = Math.max(0, seconds);
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
};

function notify(type, message, title = '') {
  try {
    window.toastr?.[type]?.(message, title);
  } catch (error) {
    console.error('შეტყობინების შეცდომა:', error);
  }
}

function configureToastr() {
  if (window.toastr) {
    window.toastr.options = {
      closeButton: true, progressBar: true,
      positionClass: 'toast-bottom-right', timeOut: 2500
    };
  }
}

function switchSection(sectionId) {
  document.querySelectorAll('.nav-btn').forEach((button) => {
    button.classList.toggle('active', button.dataset.section === sectionId);
  });
  document.querySelectorAll('.app-section').forEach((section) => {
    section.classList.toggle('active-section', section.id === sectionId);
    section.hidden = section.id !== sectionId;
  });
  if (sectionId === 'scores-section') renderScoresTable();
}

function buildRoomsFromData({ rooms, puzzles }) {
  const puzzleInstances = puzzles.map((data) => new TextPuzzle(data));
  return rooms.map((room) => new EscapeRoom(
    room,
    puzzleInstances.filter((puzzle) => puzzle.roomId === room.id)
  ));
}

function getFilteredRooms() {
  const theme = el('theme-filter').value;
  const difficulty = el('difficulty-filter').value;
  return appState.rooms.filter((room) =>
    (theme === 'all' || room.theme === theme) &&
    (difficulty === 'all' || room.puzzles.some((puzzle) => puzzle.difficulty === difficulty))
  );
}

function renderRooms() {
  const rooms = getFilteredRooms();
  const progress = loadProgress();
  const globalDifficulty = el('difficulty-filter').value;

  if (!rooms.length) {
    el('rooms-grid').innerHTML =
      '<div class="card empty-state"><p>არჩეული ფილტრით ოთახი ვერ მოიძებნა.</p></div>';
    return;
  }

  el('rooms-grid').innerHTML = rooms.map((room) => {
    const unlocked = progress[room.id] || 1;
    const difficulty = globalDifficulty === 'all' ? 'easy' : globalDifficulty;
    return `
      <article class="room-card">
        <div class="room-top">
          <span class="badge">${room.themeLabel}</span>
          <span class="room-meta">ეტაპები: ${room.getTotalStages()}</span>
        </div>
        <h3>${room.title}</h3>
        <p>${room.description}</p>
        <div class="room-meta">გახსნილია ეტაპი: ${unlocked} / ${room.getTotalStages()}</div>
        <div class="room-start-controls">
          <select class="room-difficulty-select" aria-label="აირჩიე სირთულე">
            <option value="easy" ${difficulty === 'easy' ? 'selected' : ''}>მარტივი (5:00)</option>
            <option value="medium" ${difficulty === 'medium' ? 'selected' : ''}>საშუალო (3:30)</option>
            <option value="hard" ${difficulty === 'hard' ? 'selected' : ''}>რთული (2:00)</option>
          </select>
          <button class="btn btn-primary start-room-btn" data-room-id="${room.id}">დაწყება</button>
        </div>
      </article>`;
  }).join('');
}

function stopTimer() {
  clearInterval(appState.timerId);
  appState.timerId = null;
}

function updateTimerUI() {
  text('timer-display', formatTime(appState.timeLeft));
  el('timer-display').classList.toggle('timer-warning', appState.timeLeft <= 30);
}

function startTimer() {
  stopTimer();
  updateTimerUI();
  appState.timerId = setInterval(() => {
    updateTimerUI(--appState.timeLeft);
    if (appState.timeLeft <= 0) {
      stopTimer();
      handleTimeUp();
    }
  }, 1000);
}

function startRoom(roomId, difficulty) {
  const name = el('player-name-input').value.trim();
  if (name.length < 2) {
    text('player-name-error', 'გთხოვ, ჩაწერე მინიმუმ 2 სიმბოლო (მოთამაშის სახელი).');
    el('player-name-input').focus();
    notify('warning', 'ჯერ მიუთითე მოთამაშის სახელი');
    return;
  }

  text('player-name-error', '');
  appState.playerName = name;
  savePlayerName(name);

  const room = appState.rooms.find((item) => item.id === roomId);
  if (!room) return notify('error', 'ოთახი ვერ მოიძებნა');

  room.resetPuzzles();
  const config = DIFFICULTY_CONFIG[difficulty] || DIFFICULTY_CONFIG.easy;
  Object.assign(appState, {
    activeRoom: room,
    activeDifficulty: difficulty,
    unlockedStage: loadProgress()[room.id] || 1,
    currentStage: 1,
    timeLeft: config.seconds,
    gameFinished: false
  });
  appState.scoreManager.reset();

  show('game-empty-state', false);
  show('finish-card', false);
  show('puzzle-card');
  show('game-active-state');

  text('active-room-theme', room.themeLabel);
  text('active-room-title', room.title);
  text('active-difficulty-label', `სირთულე: ${config.label} • მოთამაშე: ${name}`);
  renderStagesBar();
  renderCurrentPuzzle();
  updateHud();
  startTimer();
  switchSection('game-section');
  notify('info', `დაიწყო: ${room.title}`);
}

function updateHud() {
  text('score-display', appState.scoreManager.getStats().score);
  const room = appState.activeRoom;
  const solved = room ? room.puzzles.filter((puzzle) => puzzle.solved).length : 0;
  text('progress-display', `${solved} / ${room ? room.getTotalStages() : 0}`);
}

function renderStagesBar() {
  const room = appState.activeRoom;
  el('stages-bar').innerHTML = room ? room.puzzles.map((puzzle) => {
    const locked = puzzle.stage > appState.unlockedStage;
    const current = puzzle.stage === appState.currentStage;
    const classes = ['stage-btn'];
    if (puzzle.solved) classes.push('completed');
    else if (current) classes.push('current');
    if (locked) classes.push('locked');
    const state = puzzle.solved ? ' (გავლილია)' : locked ? ' (დაკეტილია)' : '';
    return `<button type="button" class="${classes.join(' ')}" data-stage="${puzzle.stage}" ${locked ? 'disabled' : ''}>ეტაპი ${puzzle.stage}${state}</button>`;
  }).join('') : '';
}

function renderCurrentPuzzle() {
  const puzzle = appState.activeRoom?.getPuzzleByStage(appState.currentStage);
  if (!puzzle) return;

  text('puzzle-stage-badge', `ეტაპი ${puzzle.stage} / ${appState.activeRoom.getTotalStages()}`);
  text('puzzle-points-badge', `${puzzle.points} ქულა`);
  text('puzzle-title', puzzle.title);
  text('puzzle-question', puzzle.question);
  el('answer-input').value = '';
  el('answer-input').disabled = puzzle.solved;
  el('check-answer-btn').disabled = puzzle.solved;
  text('answer-error', '');
  show('feedback-box', false);

  el('feedback-box').className = 'feedback-box';
  show('hint-box', puzzle.hintUsed);
  el('hint-btn').disabled = puzzle.solved || puzzle.hintUsed;
  if (puzzle.hintUsed) text('hint-text', puzzle.hint);
  el('answer-input').focus();
}

function handleAnswerSubmit(event) {
  event.preventDefault();
  if (!appState.activeRoom || appState.gameFinished) return;
  const puzzle = appState.activeRoom.getPuzzleByStage(appState.currentStage);
  if (!puzzle || puzzle.solved) return;

  const answer = el('answer-input').value.trim();
  if (!answer) {
    text('answer-error', 'გთხოვ, ჯერ ჩაწერე პასუხი.');
    return;
  }
  text('answer-error', '');

  if (puzzle.checkAnswer(answer)) {
    const gained = Math.round(
      puzzle.points * DIFFICULTY_CONFIG[appState.activeDifficulty].multiplier
    );
    appState.scoreManager.addPoints(gained);
    const feedback = el('feedback-box');
    feedback.className = 'feedback-box success';
    feedback.textContent = `სწორია! +${gained} ქულა`;
    show('feedback-box');
    notify('success', `ეტაპი ${puzzle.stage} ამოხსნილია! (+${gained} ქულა)`);

    const nextStage = puzzle.stage + 1;
    if (nextStage <= appState.activeRoom.getTotalStages()) {
      appState.unlockedStage = Math.max(appState.unlockedStage, nextStage);
      saveUnlockedStage(appState.activeRoom.id, appState.unlockedStage);
      renderStagesBar();
      updateHud();
      setTimeout(() => {
        if (!appState.gameFinished) {
          appState.currentStage = nextStage;
          renderStagesBar();
          renderCurrentPuzzle();
        }
      }, 850);
    } else {
      handleRoomComplete();
    }
  } else {
    appState.scoreManager.recordWrongAttempt();
    updateHud();
    const feedback = el('feedback-box');
    feedback.className = 'feedback-box error';
    feedback.textContent = 'არასწორი პასუხია (-10 ქულა). სცადე კიდევ ერთხელ!';
    show('feedback-box');
    notify('error', 'არასწორი პასუხი, სცადე თავიდან');
  }
}

function handleHintClick() {
  if (!appState.activeRoom || appState.gameFinished) return;
  const puzzle = appState.activeRoom.getPuzzleByStage(appState.currentStage);
  if (!puzzle || puzzle.hintUsed || puzzle.solved) return;

  text('hint-text', puzzle.getHint());
  show('hint-box');
  el('hint-btn').disabled = true;
  appState.scoreManager.recordHint();
  updateHud();
  notify('warning', 'მინიშნება გამოყენებულია (-20 ქულა)');
}

function handleRoomComplete() {
  stopTimer();
  appState.gameFinished = true;
  const timeBonus = appState.timeLeft * 2;
  const totalScore = appState.scoreManager.addPoints(timeBonus);
  const room = appState.activeRoom;

  saveScoreEntry({
    player: appState.playerName,
    roomId: room.id,
    roomTitle: room.title,
    difficulty: DIFFICULTY_CONFIG[appState.activeDifficulty].label,
    score: totalScore,
    timeLeft: formatTime(appState.timeLeft),
    date: new Date().toLocaleDateString('ka-GE')
  });
  updateHud();
  renderStagesBar();
  renderRooms();
  show('puzzle-card', false);
  text('finish-title', 'გილოცავ! ოთახი დასრულებულია!');
  text('finish-message',
    `დროის ბონუსი: +${timeBonus} ქულა • საბოლოო ქულა: ${totalScore} • დარჩენილი დრო: ${formatTime(appState.timeLeft)}`
  );
  show('finish-card');
  notify('success', `შედეგი შენახულია! ქულა: ${totalScore}`);
}

function handleTimeUp() {
  appState.gameFinished = true;
  el('answer-input').disabled = true;
  el('check-answer-btn').disabled = true;
  el('hint-btn').disabled = true;
  show('puzzle-card', false);
  text('finish-title', 'დრო ამოიწურა!');
  text('finish-message', 'სამწუხაროდ, დრო დასრულდა. სცადე ოთახი თავიდან.');
  show('finish-card');
  notify('error', 'დრო ამოიწურა!');
}

function renderScoresTable() {
  const scores = loadScores();
  const total = scores.length;
  const best = total ? Math.max(...scores.map((score) => score.score)) : 0;
  const average = total
    ? Math.round(scores.reduce((sum, score) => sum + score.score, 0) / total)
    : 0;

  text('stat-total-games', total);
  text('stat-best-score', best);
  text('stat-avg-score', average);
  el('scores-tbody').innerHTML = total ? scores.map((item, index) => `
    <tr>
      <td>${index + 1}</td>
      <td>${item.player}</td>
      <td>${item.roomTitle}</td>
      <td>${item.difficulty}</td>
      <td><strong>${item.score}</strong></td>
      <td>${item.timeLeft}</td>
      <td>${item.date}</td>
    </tr>`).join('')
    : '<tr class="empty-row"><td colspan="7">შედეგები ჯერ არ არის შენახული.</td></tr>';
}

function bindEvents() {
  document.querySelectorAll('.nav-btn').forEach((button) => {
    button.addEventListener('click', () => switchSection(button.dataset.section));
  });

  ['theme-filter', 'difficulty-filter'].forEach((id) =>
    el(id).addEventListener('change', renderRooms)
  );
  el('player-name-input').addEventListener('input', (event) => {
    if (event.target.value.trim().length >= 2) text('player-name-error', '');
  });
  el('rooms-grid').addEventListener('click', (event) => {
    const button = event.target.closest('.start-room-btn');
    if (!button) return;
    const card = button.closest('.room-card');
    startRoom(button.dataset.roomId, card.querySelector('.room-difficulty-select').value);
  });
  el('stages-bar').addEventListener('click', (event) => {
    const button = event.target.closest('.stage-btn');
    if (!button || appState.gameFinished) return;
    appState.currentStage = Number(button.dataset.stage);
    renderStagesBar();
    renderCurrentPuzzle();
  });

  el('answer-form').addEventListener('submit', handleAnswerSubmit);
  el('hint-btn').addEventListener('click', handleHintClick);
  el('restart-room-btn').addEventListener('click', () => {
    if (!appState.activeRoom) return;
    resetRoomProgress(appState.activeRoom.id);
    startRoom(appState.activeRoom.id, appState.activeDifficulty);
  });
  ['back-to-rooms-btn', 'go-to-rooms-btn', 'finish-rooms-btn'].forEach((id) =>
    el(id).addEventListener('click', () => {
      stopTimer();
      renderRooms();
      switchSection('rooms-section');
    })
  );
  el('finish-scores-btn').addEventListener('click', () => switchSection('scores-section'));
  el('clear-scores-btn').addEventListener('click', () => {
    clearAllScores();
    renderScoresTable();
    notify('info', 'შედეგები გასუფთავდა');
  });
}

async function initApp() {
  configureToastr();
  bindEvents();

  const savedName = loadPlayerName();
  if (savedName) el('player-name-input').value = savedName;
  show('loading-indicator');

  try {
    const { data, fromServer } = await fetchGameData();
    appState.rooms = buildRoomsFromData(data);
    renderRooms();
    renderScoresTable();
    if (!fromServer) notify('info', 'მონაცემები ჩაიტვირთა სარეზერვო რეჟიმში');
  } catch (error) {
    console.error('ინიციალიზაციის შეცდომა:', error);
    notify('error', 'მონაცემების ჩატვირთვა ვერ მოხერხდა');
  } finally {
    show('loading-indicator', false);
  }
}

document.addEventListener('DOMContentLoaded', initApp);
