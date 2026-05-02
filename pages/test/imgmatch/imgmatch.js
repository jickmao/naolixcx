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
    showImage: false,
    currentImage: '',
    imageType: '',
    isSecondImage: false,
    showButtons: false,
    feedback: '',
    progress: 0,
    startTime: 0
  },

  onLoad() {
    app.initQuestionSeed('imgmatch');
    this.questionBank = this.generateQuestionBank(50);
  },

  generateQuestionBank(count) {
    const bank = [];
    const usedIds = new Set();
    const shapes = ['circle', 'square', 'star', 'diamond', 'heart'];
    const colors = ['red', 'blue', 'green', 'yellow', 'purple', 'orange'];

    for (let i = 0; i < count; i++) {
      let item;
      let attempts = 0;
      do {
        const isSame = questionBank.seededRandom() > 0.5;
        const shape = shapes[Math.floor(questionBank.seededRandom() * shapes.length)];
        const color = colors[Math.floor(questionBank.seededRandom() * colors.length)];
        const size = 160 + Math.floor(questionBank.seededRandom() * 3) * 20;

        if (isSame) {
          item = {
            type: 'same',
            image1: { shape, color, size },
            image2: { shape, color, size }
          };
        } else {
          const changeType = questionBank.seededRandom() > 0.5 ? 'shape' : 'color';
          let shape2 = shape;
          let color2 = color;
          if (changeType === 'shape') {
            shape2 = shapes[Math.floor(questionBank.seededRandom() * shapes.length)];
            while (shape2 === shape) {
              shape2 = shapes[Math.floor(questionBank.seededRandom() * shapes.length)];
            }
          } else {
            color2 = colors[Math.floor(questionBank.seededRandom() * colors.length)];
            while (color2 === color) {
              color2 = colors[Math.floor(questionBank.seededRandom() * colors.length)];
            }
          }
          const size2 = size + (questionBank.seededRandom() > 0.5 ? 10 : -10);
          item = {
            type: 'different',
            image1: { shape, color, size },
            image2: { shape: shape2, color: color2, size: size2 }
          };
        }
        attempts++;
      } while (usedIds.has(item.type + item.image1.shape + item.image1.color + item.image2.shape + item.image2.color) && attempts < 30);
      usedIds.add(item.type + item.image1.shape + item.image1.color + item.image2.shape + item.image2.color);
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

    const question = this.questionBank[currentTrial];

    this.setData({
      currentTrial,
      showImage: true,
      currentImage: question.image1,
      imageType: question.type,
      isSecondImage: false,
      showButtons: false,
      feedback: '',
      progress: Math.round((currentTrial / this.data.totalTrials) * 100)
    });

    this.imageTimer = setTimeout(() => {
      this.setData({ showImage: false });

      this.gapTimer = setTimeout(() => {
        this.showSecondImage();
      }, 200);
    }, 800);
  },

  showSecondImage() {
    const question = this.questionBank[this.data.currentTrial];
    this.setData({
      showImage: true,
      currentImage: question.image2,
      isSecondImage: true,
      showButtons: true,
      startTime: Date.now()
    });

    this.reactionTimer = setTimeout(() => {
      if (this.data.showButtons) {
        this.handleTimeout();
      }
    }, 1000);
  },

  onAnswer(e) {
    if (!this.data.showButtons) return;

    clearTimeout(this.reactionTimer);

    const answer = e.currentTarget.dataset.answer;
    const isCorrect = (answer === this.data.imageType);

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
    if (this.imageTimer) clearTimeout(this.imageTimer);
    if (this.gapTimer) clearTimeout(this.gapTimer);
    if (this.reactionTimer) clearTimeout(this.reactionTimer);

    const { score, wrongCount, totalTrials } = this.data;
    const rawScore = Math.max(0, score);
    const scaledScore = scoring.rawToScaled('imgmatch', rawScore);

    app.updateSessionTest('imgmatch', {
      rawScore,
      scaledScore,
      wrongCount,
      accuracy: Math.round((score / totalTrials) * 100)
    });

    testNavigator.navigateNext('imgmatch', app);
  },

  onUnload() {
    if (this.imageTimer) clearTimeout(this.imageTimer);
    if (this.gapTimer) clearTimeout(this.gapTimer);
    if (this.reactionTimer) clearTimeout(this.reactionTimer);
  }
});
