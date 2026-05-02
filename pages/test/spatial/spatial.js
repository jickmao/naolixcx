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
    fixedCards: [],
    targetCard: null,
    showCards: false,
    feedback: '',
    progress: 0,
    timeLeft: 60
  },

  onLoad() {
    app.initQuestionSeed('spatial');
    this.shapes = ['circle', 'square', 'triangle', 'diamond'];
    this.colors = ['red', 'blue', 'green', 'orange'];
    this.numbers = [1, 2, 3, 4];
    this.usedTargets = new Set();
  },

  generateFixedCards() {
    const shuffledShapes = [...this.shapes].sort(() => questionBank.seededRandom() - 0.5);
    const shuffledColors = [...this.colors].sort(() => questionBank.seededRandom() - 0.5);
    const shuffledNumbers = [...this.numbers].sort(() => questionBank.seededRandom() - 0.5);

    return [
      { id: 0, shape: shuffledShapes[0], color: shuffledColors[0], number: shuffledNumbers[0] },
      { id: 1, shape: shuffledShapes[1], color: shuffledColors[1], number: shuffledNumbers[1] },
      { id: 2, shape: shuffledShapes[2], color: shuffledColors[2], number: shuffledNumbers[2] },
      { id: 3, shape: shuffledShapes[3], color: shuffledColors[3], number: shuffledNumbers[3] }
    ];
  },

  generateTargetCard() {
    let card;
    let attempts = 0;
    do {
      card = {
        shape: this.shapes[Math.floor(questionBank.seededRandom() * this.shapes.length)],
        color: this.colors[Math.floor(questionBank.seededRandom() * this.colors.length)],
        number: this.numbers[Math.floor(questionBank.seededRandom() * this.numbers.length)]
      };
      attempts++;
    } while (this.usedTargets.has(card.shape + card.color + card.number) && attempts < 30);
    this.usedTargets.add(card.shape + card.color + card.number);
    return card;
  },

  findCorrectAnswer(targetCard, fixedCards) {
    let correctCard = 0;
    let maxMatches = -1;
    let maxMatchDetails = [];

    for (let j = 0; j < 4; j++) {
      const matches = [];
      if (fixedCards[j].shape === targetCard.shape) matches.push('shape');
      if (fixedCards[j].color === targetCard.color) matches.push('color');
      if (fixedCards[j].number === targetCard.number) matches.push('number');

      if (matches.length > maxMatches) {
        maxMatches = matches.length;
        correctCard = j;
        maxMatchDetails = matches;
      } else if (matches.length === maxMatches && matches.length > 0) {
        const priority = ['shape', 'color', 'number'];
        const currentPriority = priority.findIndex(p => maxMatchDetails.includes(p));
        const newPriority = priority.findIndex(p => matches.includes(p));
        
        if (newPriority < currentPriority) {
          correctCard = j;
          maxMatchDetails = matches;
        }
      }
    }

    return correctCard;
  },

  onStart() {
    const fixedCards = this.generateFixedCards();
    
    this.setData({ 
      phase: 'test',
      fixedCards
    });
    
    this.startTimer();
    this.nextTrial();
  },

  startTimer() {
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
    const currentTrial = this.data.currentTrial;
    if (currentTrial >= this.data.totalTrials) {
      this.finishTest();
      return;
    }

    const targetCard = this.generateTargetCard();
    const correctCard = this.findCorrectAnswer(targetCard, this.data.fixedCards);

    this.currentCorrectCard = correctCard;

    const displayCards = this.data.fixedCards.map(card => ({
      ...card,
      highlight: false,
      selected: false
    }));

    this.setData({
      currentTrial,
      fixedCards: displayCards,
      targetCard,
      showCards: true,
      feedback: '',
      progress: Math.round((currentTrial / this.data.totalTrials) * 100)
    });

    this.reactionTimer = setTimeout(() => {
      if (this.data.showCards) {
        this.handleTimeout();
      }
    }, 2000);
  },

  onCardTap(e) {
    if (!this.data.showCards) return;

    clearTimeout(this.reactionTimer);

    const cardIndex = parseInt(e.currentTarget.dataset.index);
    const isCorrect = cardIndex === this.currentCorrectCard;

    const score = isCorrect ? this.data.score + 1 : this.data.score - 1;
    const wrongCount = isCorrect ? this.data.wrongCount : this.data.wrongCount + 1;

    const cards = this.data.fixedCards.map((card, index) => ({
      ...card,
      highlight: index === this.currentCorrectCard,
      selected: index === cardIndex
    }));

    this.setData({
      score,
      wrongCount,
      cards,
      showCards: false,
      feedback: isCorrect ? '正确!' : '错误!'
    });

    setTimeout(() => {
      this.setData({ currentTrial: this.data.currentTrial + 1 });
      this.nextTrial();
    }, 800);
  },

  handleTimeout() {
    const cards = this.data.fixedCards.map((card, index) => ({
      ...card,
      highlight: index === this.currentCorrectCard
    }));

    this.setData({
      wrongCount: this.data.wrongCount + 1,
      cards,
      showCards: false,
      feedback: '超时!'
    });

    setTimeout(() => {
      this.setData({ currentTrial: this.data.currentTrial + 1 });
      this.nextTrial();
    }, 800);
  },

  finishTest() {
    app.clearQuestionSeed();
    if (this.gameTimer) clearInterval(this.gameTimer);
    if (this.reactionTimer) clearTimeout(this.reactionTimer);

    const { score, wrongCount, totalTrials } = this.data;
    const rawScore = Math.max(0, score);
    const scaledScore = scoring.rawToScaled('spatial', rawScore);

    app.updateSessionTest('spatial', {
      rawScore,
      scaledScore,
      wrongCount,
      accuracy: totalTrials > 0 ? Math.round((score / totalTrials) * 100) : 0
    });

    testNavigator.navigateNext('spatial', app);
  },

  onUnload() {
    if (this.gameTimer) clearInterval(this.gameTimer);
    if (this.reactionTimer) clearTimeout(this.reactionTimer);
  }
});
