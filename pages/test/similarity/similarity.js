const app = getApp();
const scoring = require('../../../utils/scoring.js');
const util = require('../../../utils/util.js');
const questionBank = require('../../../utils/questionBank.js');
const testNavigator = require('../../../utils/testNavigator.js');

Page({
  data: {
    phase: 'intro',
    questions: [],
    currentIndex: 0,
    score: 0,
    selectedOption: -1,
    showFeedback: false,
    progress: 0,
    totalQuestions: 15,
    currentDifficulty: 1,
    timeLeft: 90,
    questionTimeLeft: 6,
    showTimeWarning: false
  },

  onLoad() {
    app.initQuestionSeed('similarity');
    this.wrongQuestions = [];
    this.usedPairs = new Set();
    const questions = this.generateUniqueQuestions(15);
    this.setData({
      questions: questions,
      totalQuestions: questions.length
    });
  },

  generateUniqueQuestions(count) {
    const questions = [];
    const diffDist = [];
    for (let i = 0; i < count; i++) {
      diffDist.push(Math.min(5, Math.floor(i / 3) + 1));
    }
    for (let i = 0; i < count; i++) {
      let attempts = 0;
      while (attempts < 50) {
        attempts++;
        const q = questionBank.generateOneQuestion('similarity', diffDist[i]);
        if (q && !this.usedPairs.has(q.pair)) {
          this.usedPairs.add(q.pair);
          questions.push(q);
          break;
        }
      }
    }
    return questions;
  },

  onStart() {
    this.setData({ phase: 'testing', timeLeft: 90, questionTimeLeft: 6 });
    this.startGameTimer();
    this.startQuestionTimer();
  },

  startGameTimer() {
    this.gameTimer = setInterval(() => {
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
    this.setData({ questionTimeLeft: 6, showTimeWarning: false });
    this.questionTimer = setInterval(() => {
      const questionTimeLeft = this.data.questionTimeLeft - 1;
      if (questionTimeLeft <= 1 && questionTimeLeft > 0) {
        this.setData({ showTimeWarning: true });
      }
      if (questionTimeLeft <= 0) {
        this.handleTimeout();
        return;
      }
      this.setData({ questionTimeLeft });
    }, 1000);
  },

  handleTimeout() {
    if (this.questionTimer) clearInterval(this.questionTimer);
    this.setData({
      showFeedback: true,
      selectedOption: -1
    });
    setTimeout(() => this.nextQuestion(), 1000);
  },

  onSelectOption(e) {
    if (this.data.showFeedback) return;
    if (this.questionTimer) clearInterval(this.questionTimer);
    const selected = e.currentTarget.dataset.index;
    const question = this.data.questions[this.data.currentIndex];
    const questionScore = question.scores[selected] || 0;
    const score = this.data.score + questionScore;
    if (questionScore === 0) {
      this.wrongQuestions.push({
        pair: question.pair,
        options: question.options,
        answer: question.answer
      });
    }
    this.setData({
      selectedOption: selected,
      showFeedback: true,
      score
    });
    util.vibrateShort();
    setTimeout(() => this.nextQuestion(), 1000);
  },

  nextQuestion() {
    const nextIndex = this.data.currentIndex + 1;
    if (nextIndex >= this.data.totalQuestions) {
      this.finishTest();
      return;
    }

    const maxScore = nextIndex * 2;
    const accuracy = maxScore > 0 ? this.data.score / maxScore : 0.5;
    let targetDifficulty;
    if (accuracy >= 0.8) {
      targetDifficulty = Math.min(5, this.data.currentDifficulty + 1);
    } else if (accuracy >= 0.5) {
      targetDifficulty = this.data.currentDifficulty;
    } else {
      targetDifficulty = Math.max(1, this.data.currentDifficulty - 1);
    }

    this.setData({
      currentIndex: nextIndex,
      selectedOption: -1,
      showFeedback: false,
      progress: Math.round((nextIndex / this.data.totalQuestions) * 100),
      currentDifficulty: targetDifficulty,
      showTimeWarning: false
    });
    this.startQuestionTimer();
  },

  finishTest() {
    app.clearQuestionSeed();
    if (this.questionTimer) clearInterval(this.questionTimer);
    if (this.gameTimer) clearInterval(this.gameTimer);
    const rawScore = this.data.score;
    const scaledScore = scoring.rawToScaled('similarity', rawScore);
    app.updateSessionTest('similarity', { rawScore, scaledScore, wrongQuestions: this.wrongQuestions });
    testNavigator.navigateNext('similarity', app);
  },

  onUnload() {
    if (this.questionTimer) clearInterval(this.questionTimer);
    if (this.gameTimer) clearInterval(this.gameTimer);
  }
});
