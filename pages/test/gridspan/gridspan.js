const app = getApp();
const scoring = require('../../../utils/scoring.js');
const util = require('../../../utils/util.js');
const testNavigator = require('../../../utils/testNavigator.js');
const questionBank = require('../../../utils/questionBank.js');

Page({
  data: {
    phase: 'intro',
    grid: [0, 1, 2, 3, 4, 5, 6, 7, 8],
    activePosition: -1,
    activeNumber: -1,
    score: 0,
    totalTrials: 0,
    practiceCount: 0,
    testCount: 0,
    timeLeft: 60,
    showNumber: false,
    showButtons: false,
    isSame: false,
    progress: 0,
    feedback: ''
  },

  onLoad() {
    app.initQuestionSeed('gridspan');
    this.PRACTICE_ROUNDS = 5;
    this.MAX_TEST_ROUNDS = 35;
    this.SHOW_DURATION = 1000;
    this.RESPONSE_DURATION = 1000;
    this.firstPositionOfNumber = {};
    this.firstNumberOfPosition = {};
    this.sameCount = 0;
    this.diffCount = 0;
  },

  onStart() {
    this.setData({ phase: 'test' });
    this.startGameTimer();
    this.nextTrial();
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

  nextTrial() {
    if (this.data.testCount >= this.MAX_TEST_ROUNDS) {
      this.finishTest();
      return;
    }

    if (this.data.practiceCount < this.PRACTICE_ROUNDS) {
      this.generatePracticeTrial();
      return;
    }

    this.generateTestTrial();
  },

  generatePracticeTrial() {
    const position = Math.floor(questionBank.seededRandom() * 9);
    const number = Math.floor(questionBank.seededRandom() * 9) + 1;

    if (this.firstPositionOfNumber[number] === undefined) {
      this.firstPositionOfNumber[number] = position;
    }
    if (this.firstNumberOfPosition[position] === undefined) {
      this.firstNumberOfPosition[position] = number;
    }

    this.setData({
      activePosition: position,
      activeNumber: number,
      showNumber: true,
      showButtons: false,
      isSame: false,
      feedback: '练习中 (' + (this.data.practiceCount + 1) + '/' + this.PRACTICE_ROUNDS + ')',
      practiceCount: this.data.practiceCount + 1
    });

    this.trialTimer = setTimeout(() => {
      this.setData({
        showNumber: false,
        totalTrials: this.data.totalTrials + 1
      });
      this.nextTrial();
    }, this.SHOW_DURATION);
  },

  generateTestTrial() {
    const usedNumbers = Object.keys(this.firstPositionOfNumber).map(Number);
    const usedPositions = Object.keys(this.firstNumberOfPosition).map(Number);
    const newNumbers = [];
    for (let n = 1; n <= 9; n++) {
      if (this.firstPositionOfNumber[n] === undefined) newNumbers.push(n);
    }
    const newPositions = [];
    for (let p = 0; p < 9; p++) {
      if (this.firstNumberOfPosition[p] === undefined) newPositions.push(p);
    }

    const total = this.sameCount + this.diffCount;
    let targetIsSame;
    if (total === 0) {
      targetIsSame = questionBank.seededRandom() < 0.5;
    } else {
      const sameRatio = this.sameCount / total;
      if (sameRatio > 0.6) targetIsSame = false;
      else if (sameRatio < 0.4) targetIsSame = true;
      else targetIsSame = questionBank.seededRandom() < 0.5;
    }

    let position, number, isSame;

    if (targetIsSame) {
      const strategies = [];
      if (usedNumbers.length > 0) strategies.push('repeat');
      if (newNumbers.length > 0 && newPositions.length > 0) strategies.push('newPair');

      if (strategies.length === 0) {
        position = Math.floor(questionBank.seededRandom() * 9);
        number = Math.floor(questionBank.seededRandom() * 9) + 1;
      } else {
        const strategy = strategies[Math.floor(questionBank.seededRandom() * strategies.length)];
        if (strategy === 'repeat') {
          number = usedNumbers[Math.floor(questionBank.seededRandom() * usedNumbers.length)];
          position = this.firstPositionOfNumber[number];
        } else {
          number = newNumbers[Math.floor(questionBank.seededRandom() * newNumbers.length)];
          position = newPositions[Math.floor(questionBank.seededRandom() * newPositions.length)];
        }
      }
      isSame = true;
    } else {
      const strategies = [];
      if (newNumbers.length > 0 && usedPositions.length > 0) strategies.push('newNumOldPos');
      if (usedNumbers.length > 0) strategies.push('oldNumDiffPos');

      if (strategies.length === 0) {
        position = Math.floor(questionBank.seededRandom() * 9);
        number = Math.floor(questionBank.seededRandom() * 9) + 1;
      } else {
        const strategy = strategies[Math.floor(questionBank.seededRandom() * strategies.length)];
        if (strategy === 'newNumOldPos') {
          number = newNumbers[Math.floor(questionBank.seededRandom() * newNumbers.length)];
          position = usedPositions[Math.floor(questionBank.seededRandom() * usedPositions.length)];
        } else {
          number = usedNumbers[Math.floor(questionBank.seededRandom() * usedNumbers.length)];
          const firstPos = this.firstPositionOfNumber[number];
          const otherPositions = [];
          for (let p = 0; p < 9; p++) {
            if (p !== firstPos) otherPositions.push(p);
          }
          position = otherPositions[Math.floor(questionBank.seededRandom() * otherPositions.length)];
        }
      }
      isSame = false;
    }

    if (this.firstPositionOfNumber[number] === undefined) {
      this.firstPositionOfNumber[number] = position;
    }
    if (this.firstNumberOfPosition[position] === undefined) {
      this.firstNumberOfPosition[position] = number;
    }

    if (isSame) {
      this.sameCount++;
    } else {
      this.diffCount++;
    }

    this.setData({
      activePosition: position,
      activeNumber: number,
      showNumber: true,
      showButtons: false,
      isSame,
      feedback: ''
    });

    this.trialTimer = setTimeout(() => {
      this.setData({
        showNumber: false,
        showButtons: true
      });
      this.responseTimer = setTimeout(() => {
        if (this.data.showButtons) {
          this.handleNoResponse();
        }
      }, this.RESPONSE_DURATION);
    }, this.SHOW_DURATION);
  },

  handleNoResponse() {
    this.setData({
      showButtons: false,
      feedback: '超时!'
    });
    const testCount = this.data.testCount + 1;
    this.setData({
      testCount,
      totalTrials: this.data.totalTrials + 1,
      progress: Math.round((testCount / this.MAX_TEST_ROUNDS) * 100)
    });
    this.feedbackTimer = setTimeout(() => {
      this.nextTrial();
    }, 500);
  },

  onAnswer(e) {
    if (this.responseTimer) {
      clearTimeout(this.responseTimer);
      this.responseTimer = null;
    }

    const answer = e.currentTarget.dataset.answer;
    const actualIsSame = this.data.isSame;

    const isCorrect = (answer === 'same' && actualIsSame) || (answer === 'different' && !actualIsSame);

    const score = isCorrect ? this.data.score + 1 : this.data.score;
    const testCount = this.data.testCount + 1;

    this.setData({
      score,
      testCount,
      totalTrials: this.data.totalTrials + 1,
      showButtons: false,
      feedback: isCorrect ? '正确!' : '错误!',
      progress: Math.round((testCount / this.MAX_TEST_ROUNDS) * 100)
    });

    this.feedbackTimer = setTimeout(() => {
      this.nextTrial();
    }, 500);
  },

  finishTest() {
    app.clearQuestionSeed();
    if (this.gameTimer) clearInterval(this.gameTimer);
    if (this.trialTimer) clearTimeout(this.trialTimer);
    if (this.responseTimer) clearTimeout(this.responseTimer);
    if (this.feedbackTimer) clearTimeout(this.feedbackTimer);

    const { score, testCount } = this.data;
    const rawScore = score;
    const scaledScore = scoring.rawToScaled('gridspan', rawScore);

    app.updateSessionTest('gridspan', {
      rawScore,
      scaledScore,
      totalTrials: testCount,
      accuracy: testCount > 0 ? Math.round((score / testCount) * 100) : 0
    });

    testNavigator.navigateNext('gridspan', app);
  },

  onUnload() {
    if (this.gameTimer) clearInterval(this.gameTimer);
    if (this.trialTimer) clearTimeout(this.trialTimer);
    if (this.responseTimer) clearTimeout(this.responseTimer);
    if (this.feedbackTimer) clearTimeout(this.feedbackTimer);
  }
});
