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
    isCorrect: false,
    progress: 0,
    totalQuestions: 16,
    currentDifficulty: 1,
    timeLeft: 8,
    timerRunning: false,
    showTimeWarning: false
  },

  onLoad() {
    app.initQuestionSeed('matrix');
    this.wrongQuestions = [];
    const questions = this.generateProgressiveQuestions(16);
    this.setData({
      questions: questions,
      totalQuestions: questions.length
    });
  },

  generateProgressiveQuestions(count) {
    const questions = [];
    const diffDist = [];
    for (let i = 0; i < count; i++) {
      if (i < 3) diffDist.push(1);
      else if (i < 6) diffDist.push(2);
      else if (i < 10) diffDist.push(3);
      else if (i < 13) diffDist.push(4);
      else diffDist.push(5);
    }

    const usedIds = new Set();
    const usedPatterns = new Set();
    for (let i = 0; i < count; i++) {
      let attempts = 0;
      while (attempts < 100) {
        attempts++;
        const q = questionBank.generateOneQuestion('matrix', diffDist[i]);
        if (q && !usedIds.has(q.id)) {
          const patternKey = q.pattern.map(r => r.join(',')).join('|');
          if (!usedPatterns.has(patternKey)) {
            usedIds.add(q.id);
            usedPatterns.add(patternKey);
            questions.push(q);
            break;
          }
        }
      }
    }
    return questions;
  },

  onStart() {
    this.setData({ phase: 'testing', timerRunning: true, timeLeft: 8 });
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
    const question = this.data.questions[this.data.currentIndex];
    this.wrongQuestions.push({
      question: '规律: ' + question.pattern.map(r => r.join(',')).join(' | '),
      options: question.options,
      answer: question.answer
    });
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
    const question = this.data.questions[this.data.currentIndex];
    const isCorrect = selected === question.answer;
    const score = this.data.score + (isCorrect ? 1 : 0);
    if (!isCorrect) {
      this.wrongQuestions.push({
        question: '规律: ' + question.pattern.map(r => r.join(',')).join(' | '),
        options: question.options,
        answer: question.answer
      });
    }
    this.setData({
      selectedOption: selected,
      isCorrect,
      showFeedback: true,
      score
    });
    util.vibrateShort();
    setTimeout(() => {
      this.nextQuestion();
    }, 1000);
  },

  nextQuestion() {
    const nextIndex = this.data.currentIndex + 1;
    if (nextIndex >= this.data.totalQuestions) {
      this.finishTest();
      return;
    }

    const nextQuestion = this.data.questions[nextIndex];
    this.setData({
      currentIndex: nextIndex,
      selectedOption: -1,
      showFeedback: false,
      progress: Math.round((nextIndex / this.data.totalQuestions) * 100),
      currentDifficulty: nextQuestion.difficulty || 1,
      timeLeft: 8,
      showTimeWarning: false
    });
    this.startQuestionTimer();
  },

  finishTest() {
    app.clearQuestionSeed();
    if (this.questionTimer) clearInterval(this.questionTimer);
    const rawScore = this.data.score;
    const scaledScore = scoring.rawToScaled('matrix', rawScore);
    app.updateSessionTest('matrix', { rawScore, scaledScore, wrongQuestions: this.wrongQuestions });
    testNavigator.navigateNext('matrix', app);
  },

  onUnload() {
    if (this.questionTimer) clearInterval(this.questionTimer);
  }
});
