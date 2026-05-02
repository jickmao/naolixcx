const app = getApp();
const scoring = require('../../../utils/scoring.js');
const util = require('../../../utils/util.js');
const testNavigator = require('../../../utils/testNavigator.js');
const questionBank = require('../../../utils/questionBank.js');

Page({
  data: {
    phase: 'intro',
    currentTrial: 0,
    totalTrials: 20,
    score: 0,
    reactionTimes: [],
    currentShape: '',
    shapePosition: { left: 0, top: 0 },
    showShape: false,
    isWaiting: false,
    startTime: 0,
    lastReactionTime: 0,
    averageTime: 0,
    progress: 0,
    shapes: ['circle', 'square', 'triangle', 'diamond', 'star'],
    colors: ['#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A', '#98D8C8']
  },

  onLoad() {
    app.initQuestionSeed('reaction');
    this.questionBank = this.generateQuestionBank(150);
  },

  generateQuestionBank(count) {
    const bank = [];
    const usedIds = new Set();
    const shapes = this.data.shapes;
    const colors = this.data.colors;
    for (let i = 0; i < count; i++) {
      let item;
      let attempts = 0;
      do {
        item = {
          shape: shapes[Math.floor(questionBank.seededRandom() * shapes.length)],
          color: colors[Math.floor(questionBank.seededRandom() * colors.length)],
          size: 80 + Math.floor(questionBank.seededRandom() * 40)
        };
        attempts++;
      } while (usedIds.has(item.shape + item.color + item.size) && attempts < 30);
      usedIds.add(item.shape + item.color + item.size);
      bank.push(item);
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

    const delay = 500 + questionBank.seededRandom() * 1500;

    this.setData({
      showShape: false,
      isWaiting: true,
      progress: Math.round((currentTrial / this.data.totalTrials) * 100)
    });

    this.trialTimer = setTimeout(() => {
      this.showShape();
    }, delay);
  },

  showShape() {
    const question = this.questionBank[this.data.currentTrial];

    const left = 10 + questionBank.seededRandom() * 70;
    const top = 10 + questionBank.seededRandom() * 60;

    this.setData({
      currentShape: question.shape,
      shapeColor: question.color,
      shapeSize: question.size,
      shapePosition: { left, top },
      showShape: true,
      isWaiting: false,
      startTime: Date.now()
    });

    this.timeoutTimer = setTimeout(() => {
      if (this.data.showShape) {
        this.handleTimeout();
      }
    }, 1000);
  },

  onShapeTap() {
    if (!this.data.showShape || this.data.isWaiting) return;

    clearTimeout(this.timeoutTimer);

    const reactionTime = Date.now() - this.data.startTime;
    const reactionTimes = [...this.data.reactionTimes, reactionTime];
    const averageTime = Math.round(reactionTimes.reduce((a, b) => a + b, 0) / reactionTimes.length);

    this.setData({
      score: this.data.score + 1,
      reactionTimes,
      lastReactionTime: reactionTime,
      averageTime,
      showShape: false,
      phase: 'feedback'
    });

    setTimeout(() => {
      this.setData({ 
        phase: 'test',
        currentTrial: this.data.currentTrial + 1
      });
      this.nextTrial();
    }, 800);
  },

  handleTimeout() {
    const reactionTimes = [...this.data.reactionTimes, 1000];
    const averageTime = Math.round(reactionTimes.reduce((a, b) => a + b, 0) / reactionTimes.length);

    this.setData({
      reactionTimes,
      lastReactionTime: 1000,
      averageTime,
      showShape: false,
      phase: 'timeout'
    });

    setTimeout(() => {
      this.setData({ 
        phase: 'test',
        currentTrial: this.data.currentTrial + 1
      });
      this.nextTrial();
    }, 800);
  },

  finishTest() {
    app.clearQuestionSeed();
    if (this.trialTimer) clearTimeout(this.trialTimer);
    if (this.timeoutTimer) clearTimeout(this.timeoutTimer);

    const { score, reactionTimes, averageTime } = this.data;

    const rawScore = averageTime;

    const scaledScore = scoring.rawToScaled('reaction', rawScore);

    app.updateSessionTest('reaction', {
      rawScore,
      scaledScore,
      reactionTimes,
      averageTime,
      accuracy: Math.round((score / this.data.totalTrials) * 100)
    });

    testNavigator.navigateNext('reaction', app);
  },

  onUnload() {
    if (this.trialTimer) clearTimeout(this.trialTimer);
    if (this.timeoutTimer) clearTimeout(this.timeoutTimer);
  }
});
