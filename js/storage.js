const STORAGE_KEYS = {
  SCORES: 'escape_lab_scores_v1',
  PROGRESS: 'escape_lab_progress_v1',
  PLAYER: 'escape_lab_player_v1'
};

function createScoreManager(initialScore = 0) {
  let score = initialScore;
  let hintsUsed = 0;
  let wrongAttempts = 0;

  return {
    addPoints: (amount) => score = Math.max(0, score + amount),
    subtractPoints: (amount) => score = Math.max(0, score - amount),
    recordHint: () => {
      hintsUsed++;
      score = Math.max(0, score - 20);
      return { score, hintsUsed };
    },
    recordWrongAttempt: () => {
      wrongAttempts++;
      score = Math.max(0, score - 10);
      return { score, wrongAttempts };
    },
    reset: () => {
      score = 0;
      hintsUsed = 0;
      wrongAttempts = 0;
    },
    getStats: () => ({ score, hintsUsed, wrongAttempts })
  };
}

function readStorage(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch (error) {
    console.error('localStorage წაკითხვის შეცდომა:', error);
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.error('localStorage შენახვის შეცდომა:', error);
  }
}

const loadScores = () => {
  const scores = readStorage(STORAGE_KEYS.SCORES, []);
  return Array.isArray(scores) ? scores : [];
};

const loadProgress = () => readStorage(STORAGE_KEYS.PROGRESS, {}) || {};

function saveScoreEntry(entry) {
  const scores = [...loadScores(), entry]
    .sort((a, b) => b.score - a.score)
    .slice(0, 20);
  writeStorage(STORAGE_KEYS.SCORES, scores);
  return scores;
}

function clearAllScores() {
  try {
    localStorage.removeItem(STORAGE_KEYS.SCORES);
  } catch (error) {
    console.error('შედეგების გასუფთავების შეცდომა:', error);
  }
}

function saveUnlockedStage(roomId, stageNumber) {
  const progress = loadProgress();
  if (stageNumber > (progress[roomId] || 1)) {
    progress[roomId] = stageNumber;
    writeStorage(STORAGE_KEYS.PROGRESS, progress);
  }
  return progress[roomId] || 1;
}

function resetRoomProgress(roomId) {
  const progress = loadProgress();
  progress[roomId] = 1;
  writeStorage(STORAGE_KEYS.PROGRESS, progress);
}

function savePlayerName(name) {
  try {
    localStorage.setItem(STORAGE_KEYS.PLAYER, name);
  } catch (error) {
    console.error('მოთამაშის სახელის შენახვის შეცდომა:', error);
  }
}

function loadPlayerName() {
  try {
    return localStorage.getItem(STORAGE_KEYS.PLAYER) || '';
  } catch (error) {
    console.error('მოთამაშის სახელის წაკითხვის შეცდომა:', error);
    return '';
  }
}
