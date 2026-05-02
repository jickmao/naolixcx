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
    timeLeft: 6,
    timerRunning: false,
    showTimeWarning: false
  },

  onLoad() {
    app.initQuestionSeed('vocabulary');
    this.wrongQuestions = [];
    try {
      const questions = questionBank.getInitialQuestions('vocabulary', 15);
      this.setData({
        questions: questions,
        totalQuestions: questions.length
      });
    } catch (e) {
      console.error('vocabulary onLoad error:', e);
      this.setData({
        questions: [],
        totalQuestions: 0
      });
    }
  },

  onStart() {
    this.setData({ phase: 'testing', timerRunning: true, timeLeft: 6 });
    this.startQuestionTimer();
  },

  startQuestionTimer() {
    if (this.questionTimer) clearInterval(this.questionTimer);
    this.questionTimer = setInterval(() => {
      const timeLeft = this.data.timeLeft - 1;
      if (timeLeft <= 1 && timeLeft > 0) {
        this.setData({ showTimeWarning: true });
      }
      if (timeLeft <= 0) {
        this.handleTimeout();
        return;
      }
      this.setData({ timeLeft });
    }, 1000);
  },

  handleTimeout() {
    if (this.questionTimer) clearInterval(this.questionTimer);
    this.setData({
      showFeedback: true,
      selectedOption: -1
    });
    setTimeout(() => this.nextQuestion(), 800);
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
        word: question.word,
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
    setTimeout(() => this.nextQuestion(), 800);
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
      timeLeft: 6,
      showTimeWarning: false
    });
    this.startQuestionTimer();
  },

  finishTest() {
    app.clearQuestionSeed();
    if (this.questionTimer) clearInterval(this.questionTimer);
    const rawScore = this.data.score;
    const scaledScore = scoring.rawToScaled('vocabulary', rawScore);
    app.updateSessionTest('vocabulary', { rawScore, scaledScore, wrongQuestions: this.wrongQuestions });
    testNavigator.navigateNext('vocabulary', app);
  },

  onUnload() {
    if (this.questionTimer) clearInterval(this.questionTimer);
  }
});
