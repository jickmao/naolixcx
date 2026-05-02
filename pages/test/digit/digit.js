const app = getApp();
const scoring = require('../../../utils/scoring.js');
const util = require('../../../utils/util.js');
const testNavigator = require('../../../utils/testNavigator.js');
const questionBank = require('../../../utils/questionBank.js');

Page({
  data: {
    phase: 'intro',
    mode: 'forward',
    currentLength: 3,
    sequence: [],
    displayIndex: 0,
    userInput: '',
    forwardMaxLength: 0,
    forwardCurrentLength: 3,
    forwardConsecutiveErrors: 0,
    backwardMaxLength: 0,
    backwardCurrentLength: 3,
    backwardConsecutiveErrors: 0,
    showNumber: false,
    currentNumber: '',
    isCorrect: false,
    showFeedback: false,
    progress: 0,
    timeLeft: 5,
    correctCount: 0
  },

  onLoad() {
    app.initQuestionSeed('digit');
    this.usedSequences = new Set();
  },

  generateSequence(length) {
    let seq;
    let attempts = 0;
    do {
      seq = [];
      for (let i = 0; i < length; i++) {
        seq.push(Math.floor(questionBank.seededRandom() * 10));
      }
      attempts++;
    } while (this.usedSequences.has(seq.join(',')) && attempts < 30);
    this.usedSequences.add(seq.join(','));
    return seq;
  },

  getAnswerTime(length) {
    const baseTime = 4;
    const extraTime = Math.max(0, length - 5);
    return baseTime + extraTime;
  },

  onStart() {
    this.setData({ phase: 'display' });
    this.startForwardTrial();
  },

  startForwardTrial() {
    const length = this.data.forwardCurrentLength;
    const sequence = this.generateSequence(length);

    this.setData({
      phase: 'display',
      mode: 'forward',
      sequence,
      userInput: '',
      displayIndex: 0,
      showNumber: false,
      currentNumber: '',
      showFeedback: false,
      currentLength: length,
      progress: this.calculateProgress()
    });

    setTimeout(() => {
      this.showSequence(sequence);
    }, 100);
  },

  startBackwardTrial() {
    const length = this.data.backwardCurrentLength;
    const sequence = this.generateSequence(length);

    this.setData({
      phase: 'display',
      mode: 'backward',
      sequence,
      userInput: '',
      displayIndex: 0,
      showNumber: false,
      currentNumber: '',
      showFeedback: false,
      currentLength: length,
      progress: this.calculateProgress()
    });

    setTimeout(() => {
      this.showSequence(sequence);
    }, 100);
  },

  calculateProgress() {
    const forwardMax = this.data.forwardMaxLength;
    const backwardMax = this.data.backwardMaxLength;
    return Math.round(((forwardMax + backwardMax) / 20) * 100);
  },

  showSequence(sequence) {
    if (this.showSequenceTimer) {
      clearTimeout(this.showSequenceTimer);
      this.showSequenceTimer = null;
    }

    if (!sequence || sequence.length === 0) return;

    const length = sequence.length;
    let index = 0;

    const showNext = () => {
      if (index >= length) {
        const answerTime = this.getAnswerTime(length);
        this.setData({
          showNumber: false,
          phase: 'input',
          timeLeft: answerTime
        });
        this.startAnswerTimer();
        return;
      }

      this.setData({
        showNumber: true,
        currentNumber: sequence[index].toString(),
        displayIndex: index
      });
      util.vibrateShort();

      index++;
      this.showSequenceTimer = setTimeout(showNext, 800);
    };

    this.setData({
      showNumber: true,
      currentNumber: sequence[0].toString(),
      displayIndex: 0
    });
    util.vibrateShort();

    index = 1;
    this.showSequenceTimer = setTimeout(showNext, 800);
  },

  startAnswerTimer() {
    if (this.answerTimer) clearInterval(this.answerTimer);
    this.answerTimer = setInterval(() => {
      const timeLeft = this.data.timeLeft - 1;
      if (timeLeft <= 0) {
        this.handleTimeout();
        return;
      }
      this.setData({ timeLeft });
    }, 1000);
  },

  handleTimeout() {
    if (this.answerTimer) clearInterval(this.answerTimer);
    this.setData({
      isCorrect: false,
      showFeedback: true
    });
    setTimeout(() => {
      this.handleTrialResult(false);
    }, 1200);
  },

  onNumberInput(e) {
    const num = e.currentTarget.dataset.num;
    const userInput = this.data.userInput + num;
    this.setData({ userInput });
    util.vibrateShort();
  },

  onDeleteInput() {
    const userInput = this.data.userInput.slice(0, -1);
    this.setData({ userInput });
  },

  onSubmitInput() {
    if (this.answerTimer) clearInterval(this.answerTimer);
    const { userInput, sequence, mode } = this.data;
    let expected;
    if (mode === 'forward') {
      expected = sequence.join('');
    } else {
      expected = sequence.slice().reverse().join('');
    }
    const isCorrect = userInput === expected;
    this.setData({
      isCorrect,
      showFeedback: true
    });
    setTimeout(() => {
      this.handleTrialResult(isCorrect);
    }, 1200);
  },

  handleTrialResult(isCorrect) {
    const { mode } = this.data;
    if (mode === 'forward') {
      this.handleForwardResult(isCorrect);
    } else {
      this.handleBackwardResult(isCorrect);
    }
  },

  handleForwardResult(isCorrect) {
    const length = this.data.forwardCurrentLength;
    let forwardMaxLength = this.data.forwardMaxLength;
    let forwardConsecutiveErrors = this.data.forwardConsecutiveErrors;
    let correctCount = this.data.correctCount;

    if (isCorrect) {
      if (length > forwardMaxLength) {
        forwardMaxLength = length;
      }
      correctCount++;
      const nextLength = length + 1;
      if (nextLength > 10) {
        this.setData({
          forwardMaxLength,
          forwardConsecutiveErrors: 0,
          correctCount
        });
        this.startBackwardPhase();
        return;
      }
      this.setData({
        forwardCurrentLength: nextLength,
        forwardMaxLength,
        forwardConsecutiveErrors: 0,
        correctCount
      });
      this.startForwardTrial();
    } else {
      forwardConsecutiveErrors++;

      if (forwardConsecutiveErrors >= 2) {
        this.setData({
          forwardMaxLength,
          forwardConsecutiveErrors,
          correctCount
        });
        this.startBackwardPhase();
        return;
      }

      this.setData({
        forwardConsecutiveErrors,
        correctCount
      });
      this.startForwardTrial();
    }
  },

  startBackwardPhase() {
    this.setData({
      mode: 'backward',
      backwardCurrentLength: 3,
      backwardConsecutiveErrors: 0,
      phase: 'display'
    });
    this.startBackwardTrial();
  },

  handleBackwardResult(isCorrect) {
    const length = this.data.backwardCurrentLength;
    let backwardMaxLength = this.data.backwardMaxLength;
    let backwardConsecutiveErrors = this.data.backwardConsecutiveErrors;
    let correctCount = this.data.correctCount;

    if (isCorrect) {
      if (length > backwardMaxLength) {
        backwardMaxLength = length;
      }
      correctCount++;
      const nextLength = length + 1;
      if (nextLength > 10) {
        this.setData({
          backwardMaxLength,
          backwardConsecutiveErrors: 0,
          correctCount
        });
        this.finishTest();
        return;
      }
      this.setData({
        backwardCurrentLength: nextLength,
        backwardMaxLength,
        backwardConsecutiveErrors: 0,
        correctCount
      });
      this.startBackwardTrial();
    } else {
      backwardConsecutiveErrors++;

      if (backwardConsecutiveErrors >= 2) {
        this.setData({
          backwardMaxLength,
          backwardConsecutiveErrors,
          correctCount
        });
        this.finishTest();
        return;
      }

      this.setData({
        backwardConsecutiveErrors,
        correctCount
      });
      this.startBackwardTrial();
    }
  },

  finishTest() {
    app.clearQuestionSeed();
    if (this.answerTimer) clearInterval(this.answerTimer);
    if (this.showSequenceTimer) clearTimeout(this.showSequenceTimer);

    const forwardMax = this.data.forwardMaxLength;
    const backwardMax = this.data.backwardMaxLength;

    const rawScore = this.data.correctCount;
    const scaledScore = scoring.rawToScaled('digit', rawScore);

    app.updateSessionTest('digit', {
      rawScore,
      scaledScore,
      forwardMaxLength: forwardMax,
      backwardMaxLength: backwardMax
    });

    testNavigator.navigateNext('digit', app);
  },

  onUnload() {
    if (this.answerTimer) clearInterval(this.answerTimer);
    if (this.showSequenceTimer) clearTimeout(this.showSequenceTimer);
  }
});
