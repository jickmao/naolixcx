const app = getApp();
const scoring = require('../../../utils/scoring.js');
const util = require('../../../utils/util.js');
const questionBank = require('../../../utils/questionBank.js');
const testNavigator = require('../../../utils/testNavigator.js');

Page({
  data: {
    phase: 'intro',
    currentRound: null,
    score: 0,
    wrongCount: 0,
    totalRounds: 0,
    maxRounds: 60,
    totalTime: 60,
    timeLeft: 60,
    questionTimeLeft: 2,
    timerRunning: false,
    progress: 0,
    showFeedback: false,
    feedbackType: '',
    currentDifficulty: 1
  },

  onLoad() {
    app.initQuestionSeed('symbol');
    this.usedRoundIds = new Set();
    this.roundSequence = this.buildDifficultySequence(60);
    this.generateNewRound();
  },

  buildDifficultySequence(total) {
    const seq = [];
    const perDiff = Math.floor(total / 5);
    const remainder = total % 5;
    for (let d = 1; d <= 5; d++) {
      const cnt = perDiff + (d <= remainder ? 1 : 0);
      for (let i = 0; i < cnt; i++) {
        seq.push(d);
      }
    }
    return seq;
  },

  generateNewRound() {
    const idx = this.data.totalRounds;
    const difficulty = idx < this.roundSequence.length ? this.roundSequence[idx] : 5;
    let round;
    let attempts = 0;
    do {
      round = questionBank.generateSymbolRound(difficulty);
      attempts++;
    } while (this.usedRoundIds.has(round.id) && attempts < 30);
    this.usedRoundIds.add(round.id);
    this.setData({ currentRound: round, questionTimeLeft: 2, currentDifficulty: difficulty });
  },

  onStart() {
    this.setData({ phase: 'testing', timerRunning: true, timeLeft: 60, questionTimeLeft: 2 });
    this.startTotalTimer();
    this.startQuestionTimer();
  },

  startTotalTimer() {
    this.totalTimer = setInterval(() => {
      const timeLeft = this.data.timeLeft - 1;
      if (timeLeft <= 0) {
        this.finishTest();
        return;
      }
      this.setData({ timeLeft });
    }, 1000);
  },

  startQuestionTimer() {
    if (this.questionTimer) clearInterval(this.questionTimer);
    this.questionTimer = setInterval(() => {
      const questionTimeLeft = this.data.questionTimeLeft - 1;
      if (questionTimeLeft <= 0) {
        this.processAnswer(false);
        return;
      }
      this.setData({ questionTimeLeft });
    }, 1000);
  },

  onYes() {
    if (this.data.showFeedback) return;
    const round = this.data.currentRound;
    const isCorrect = round.hasTarget;
    this.processAnswer(isCorrect);
  },

  onNo() {
    if (this.data.showFeedback) return;
    const round = this.data.currentRound;
    const isCorrect = !round.hasTarget;
    this.processAnswer(isCorrect);
  },

  processAnswer(isCorrect) {
    if (this.questionTimer) clearInterval(this.questionTimer);
    const score = this.data.score + (isCorrect ? 1 : 0);
    const wrongCount = this.data.wrongCount + (isCorrect ? 0 : 1);
    const totalRounds = this.data.totalRounds + 1;

    this.setData({
      score,
      wrongCount,
      totalRounds,
      showFeedback: true,
      feedbackType: isCorrect ? 'correct' : 'wrong',
      progress: Math.round((totalRounds / this.data.maxRounds) * 100)
    });
    util.vibrateShort();
    setTimeout(() => {
      if (totalRounds >= this.data.maxRounds || this.data.timeLeft <= 0) {
        this.finishTest();
        return;
      }
      this.setData({ showFeedback: false });
      this.generateNewRound();
      this.startQuestionTimer();
    }, 300);
  },

  finishTest() {
    app.clearQuestionSeed();
    if (this.totalTimer) {
      clearInterval(this.totalTimer);
      this.totalTimer = null;
    }
    if (this.questionTimer) {
      clearInterval(this.questionTimer);
      this.questionTimer = null;
    }
    const rawScore = Math.max(0, this.data.score - this.data.wrongCount);
    const scaledScore = scoring.rawToScaled('symbol', rawScore);
    app.updateSessionTest('symbol', { rawScore, scaledScore, correctCount: this.data.score, wrongCount: this.data.wrongCount });
    testNavigator.navigateNext('symbol', app);
  },

  onUnload() {
    if (this.totalTimer) {
      clearInterval(this.totalTimer);
    }
    if (this.questionTimer) {
      clearInterval(this.questionTimer);
    }
  }
});
