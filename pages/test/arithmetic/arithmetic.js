const app = getApp();
const scoring = require('../../../utils/scoring.js');
const util = require('../../../utils/util.js');
const questionBank = require('../../../utils/questionBank.js');
const testNavigator = require('../../../utils/testNavigator.js');

Page({
  data: {
    phase: 'intro',
    currentQuestion: null,
    currentIndex: 0,
    score: 0,
    difficulty: 1,
    selectedOption: -1,
    showFeedback: false,
    isCorrect: false,
    progress: 0,
    totalQuestions: 15,
    timePerQuestion: 6,
    timeLeft: 6,
    timerRunning: false,
    showTimeWarning: false
  },

  onLoad() {
    app.initQuestionSeed('arithmetic');
    this.wrongQuestions = [];
    try {
      this.generateNewQuestion();
    } catch (e) {
      console.error('arithmetic onLoad error:', e);
    }
  },

  generateNewQuestion() {
    const question = questionBank.getArithmeticQuestion(this.data.score, this.data.currentIndex);
    this.setData({
      currentQuestion: question,
      difficulty: question.difficulty,
      timeLeft: 4,
      showTimeWarning: false
    });
  },

  onStart() {
    this.setData({ phase: 'testing', timerRunning: true });
    this.startQuestionTimer();
  },

  startQuestionTimer() {
    if (this.questionTimer) clearInterval(this.questionTimer);
    this.questionTimer = setInterval(() => {
      const timeLeft = this.data.timeLeft - 1;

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
      isCorrect: false,
      selectedOption: -1
    });
    setTimeout(() => this.nextQuestion(), 1000);
  },

  onSelectOption(e) {
    if (this.data.showFeedback) return;
    if (this.questionTimer) clearInterval(this.questionTimer);
    const selected = e.currentTarget.dataset.index;
    const question = this.data.currentQuestion;
    const isCorrect = question.options[selected] === question.answer;
    const score = this.data.score + (isCorrect ? 1 : 0);
    if (!isCorrect) {
      this.wrongQuestions.push({
        question: question.question,
        options: question.options,
        answer: question.answerIndex
      });
    }
    this.setData({ selectedOption: selected, isCorrect, showFeedback: true, score });
    util.vibrateShort();
    setTimeout(() => this.nextQuestion(), 800);
  },

  nextQuestion() {
    const nextIndex = this.data.currentIndex + 1;
    if (nextIndex >= this.data.totalQuestions) {
      this.finishTest();
      return;
    }
    this.setData({
      currentIndex: nextIndex,
      selectedOption: -1,
      showFeedback: false,
      progress: Math.round((nextIndex / this.data.totalQuestions) * 100)
    });
    this.generateNewQuestion();
    this.startQuestionTimer();
  },

  finishTest() {
    app.clearQuestionSeed();
    if (this.questionTimer) clearInterval(this.questionTimer);
    const rawScore = this.data.score;
    const scaledScore = scoring.rawToScaled('arithmetic', rawScore);
    app.updateSessionTest('arithmetic', { rawScore, scaledScore, wrongQuestions: this.wrongQuestions });
    testNavigator.navigateNext('arithmetic', app);
  },

  onUnload() {
    if (this.questionTimer) clearInterval(this.questionTimer);
  }
});
