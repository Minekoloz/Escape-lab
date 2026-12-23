class BasePuzzle {
  constructor({ id, roomId, stage, title, question, hint, difficulty, points }) {
    Object.assign(this, { id, roomId, stage, title, question, hint, difficulty, points });
    this.hintUsed = false;
    this.solved = false;
  }

  getHint() {
    this.hintUsed = true;
    return this.hint;
  }

  checkAnswer() {
    throw new Error('checkAnswer მეთოდი უნდა გადაიფაროს შვილობილ კლასში');
  }
}

class TextPuzzle extends BasePuzzle {
  constructor(data) {
    super(data);
    this.answer = data.answer;
    this.acceptedAnswers = data.acceptedAnswers || [data.answer];
  }

  checkAnswer(userInput) {
    const normalized = String(userInput || '').trim().toLowerCase();
    const isCorrect = this.acceptedAnswers
      .some((item) => String(item).trim().toLowerCase() === normalized);
    if (isCorrect) this.solved = true;
    return isCorrect;
  }
}

class EscapeRoom {
  constructor({ id, title, theme, themeLabel, description }, puzzles = []) {
    Object.assign(this, { id, title, theme, themeLabel, description });
    this.puzzles = [...puzzles].sort((a, b) => a.stage - b.stage);
  }

  getTotalStages() {
    return this.puzzles.length;
  }

  getPuzzleByStage(stageNumber) {
    return this.puzzles.find((puzzle) => puzzle.stage === stageNumber) || null;
  }

  getTotalPoints() {
    return this.puzzles.reduce((sum, puzzle) => sum + puzzle.points, 0);
  }

  resetPuzzles() {
    this.puzzles.forEach((puzzle) => {
      puzzle.hintUsed = false;
      puzzle.solved = false;
    });
  }
}
