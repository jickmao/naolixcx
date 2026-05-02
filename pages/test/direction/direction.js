const app = getApp();
const scoring = require('../../../utils/scoring.js');
const util = require('../../../utils/util.js');
const testNavigator = require('../../../utils/testNavigator.js');
const questionBank = require('../../../utils/questionBank.js');

Page({
  data: {
    phase: 'intro',
    currentTrial: 0,
    totalTrials: 30,
    score: 0,
    wrongCount: 0,
    arrows: [],
    showArrows: false,
    showButtons: false,
    feedback: '',
    progress: 0,
    startTime: 0
  },

  onLoad() {
    app.initQuestionSeed('direction');
    this.questionBank = this.generateQuestionBank(50);
  },

  generateQuestionBank(count) {
    const bank = [];
    const usedIds = new Set();
    const arrowCounts = [3, 3, 3, 3, 3, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 3, 5, 3, 5, 7, 3, 5, 7, 5, 3, 7, 5, 3, 7, 5, 3, 7, 5, 3, 7];

    for (let i = 0; i < count; i++) {
      let arrows;
      let attempts = 0;
      do {
        const arrowCount = arrowCounts[i % arrowCounts.length];
        arrows = [];
        for (let j = 0; j < arrowCount; j++) {
          arrows.push({
            direction: questionBank.seededRandom() > 0.5 ? 'left' : 'right',
            id: j
          });
        }
        attempts++;
      } while (usedIds.has(arrows.map(a => a.direction).join(',')) && attempts < 30);
      usedIds.add(arrows.map(a => a.direction).join(','));

      const leftCount = arrows.filter(a => a.direction === 'left').length;
      const rightCount = arrows.filter(a => a.direction === 'right').length;
      let correctAnswer;
      if (leftCount > rightCount) {
        correctAnswer = 'left';
      } else if (rightCount > leftCount) {
        correctAnswer = 'right';
      } else {
        correctAnswer = questionBank.seededRandom() > 0.5 ? 'left' : 'right';
      }

      bank.push({
        arrows,
        correctAnswer
      });
    }
    return bank;
  },

  onStart() {
    this.setData({ phase: 'test' });
    this.nextTrial();
  },

  nextTrial() {
    const currentTrial = this.data.currentTrial;
    if (currentTrial >= this.data.totalTrials) {
      this.finishTest();
      return;
    }

    const question = this.questionBank[currentTrial];

    this.setData({
      currentTrial,
      arrows: question.arrows,
      showArrows: true,
      showButtons: false,
      feedback: '',
      progress: Math.round((currentTrial / this.data.totalTrials) * 100),
      startTime: Date.now()
    });

    this.reactionTimer = setTimeout(() => {
      this.setData({ showArrows: false, showButtons: true });
      this.answerTimer = setTimeout(() => {
        if (this.data.showButtons) {
          this.handleTimeout();
        }
      }, 1000);
    }, 1000);
  },

  onAnswer(e) {
    if (!this.data.showButtons) return;

    clearTimeout(this.reactionTimer);
    clearTimeout(this.answerTimer);

    const answer = e.currentTarget.dataset.answer;
    const question = this.questionBank[this.data.currentTrial];
    const isCorrect = answer === question.correctAnswer;

    const score = isCorrect ? this.data.score + 1 : this.data.score - 1;
    const wrongCount = isCorrect ? this.data.wrongCount : this.data.wrongCount + 1;

    this.setData({
      score,
      wrongCount,
      showButtons: false,
      feedback: isCorrect ? '正确!' : '错误!'
    });

    setTimeout(() => {
      this.setData({ currentTrial: this.data.currentTrial + 1 });
      this.nextTrial();
    }, 500);
  },

  handleTimeout() {
    this.setData({
      wrongCount: this.data.wrongCount + 1,
      showButtons: false,
      feedback: '超时!'
    });

    setTimeout(() => {
      this.setData({ currentTrial: this.data.currentTrial + 1 });
      this.nextTrial();
    }, 500);
  },

  finishTest() {
    app.clearQuestionSeed();
    if (this.reactionTimer) clearTimeout(this.reactionTimer);
    if (this.answerTimer) clearTimeout(this.answerTimer);

    const { score, wrongCount, totalTrials } = this.data;
    const rawScore = Math.max(0, score);
    const scaledScore = scoring.rawToScaled('direction', rawScore);

    app.updateSessionTest('direction', {
      rawScore,
      scaledScore,
      wrongCount,
      accuracy: Math.round((score / totalTrials) * 100)
    });

    testNavigator.navigateNext('direction', app);
  },

  onUnload() {
    if (this.reactionTimer) clearTimeout(this.reactionTimer);
    if (this.answerTimer) clearTimeout(this.answerTimer);
  }
});
