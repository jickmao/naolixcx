const app = getApp();
const scoring = require('../../../utils/scoring.js');
const util = require('../../../utils/util.js');
const questionBank = require('../../../utils/questionBank.js');
const testNavigator = require('../../../utils/testNavigator.js');

Page({
  data: {
    phase: 'intro',
    currentNumbers: [],
    userExpression: '',
    score: 0,
    timeLeft: 120,
    totalTrials: 0,
    completedTrials: 0,
    progress: 0,
    showFeedback: false,
    isCorrect: false,
    feedbackText: '',
    expressionResult: ''
  },

  onLoad() {
    app.initQuestionSeed('twentyfour');
    this.usedQuestionIds = new Set();
    this.questionPool = [];
    this.poolIndex = 0;
    this.dataLoaded = false;

    try {
      const pool = questionBank.getTwentyFourQuestions(20);
      pool.forEach(q => {
        if (!this.usedQuestionIds.has(q.id)) {
          this.usedQuestionIds.add(q.id);
          this.questionPool.push(q);
        }
      });
      this.dataLoaded = true;
    } catch (e) {
      console.error('twentyfour onLoad error:', e);
      this.dataLoaded = true;
    }
  },

  onStart() {
    this.setData({ phase: 'test' });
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
    const trialIndex = this.data.completedTrials;
    if (trialIndex >= 20) {
      this.finishTest();
      return;
    }

    let question;
    if (this.questionPool && this.poolIndex < this.questionPool.length) {
      question = this.questionPool[this.poolIndex];
      this.poolIndex++;
    } else {
      let difficulty;
      if (trialIndex < 4) difficulty = 1;
      else if (trialIndex < 8) difficulty = 2;
      else if (trialIndex < 12) difficulty = 3;
      else if (trialIndex < 16) difficulty = 4;
      else difficulty = 5;
      try {
        let attempts = 0;
        while (attempts < 30) {
          attempts++;
          question = questionBank.getTwentyFourQuestion(difficulty);
          if (question && !this.usedQuestionIds.has(question.id)) {
            this.usedQuestionIds.add(question.id);
            break;
          }
          question = null;
        }
      } catch (e) {
        console.error('nextTrial getQuestion error:', e);
      }
      if (!question) {
        try {
          question = questionBank.getTwentyFourQuestion(difficulty);
        } catch (e) {
          question = { id: 'tf_fallback_' + trialIndex, numbers: [1, 2, 3, 4], difficulty: difficulty };
        }
      }
    }

    if (!question || !question.numbers) {
      question = { id: 'tf_fallback_' + trialIndex, numbers: [1, 2, 3, 4], difficulty: 1 };
    }

    this.setData({
      currentNumbers: [...question.numbers],
      userExpression: '',
      showFeedback: false,
      expressionResult: '',
      totalTrials: trialIndex + 1,
      progress: Math.round((trialIndex / 20) * 100)
    });
  },

  onInput(e) {
    const char = e.currentTarget.dataset.char;
    const userExpression = this.data.userExpression + char;
    this.setData({ userExpression });
  },

  onDelete() {
    const userExpression = this.data.userExpression.slice(0, -1);
    this.setData({ userExpression, expressionResult: '' });
  },

  onClear() {
    this.setData({ userExpression: '', expressionResult: '' });
  },

  onEquals() {
    const expr = this.data.userExpression.trim();
    if (!expr) return;

    try {
      const result = this.evaluateExpression(expr);
      if (result !== null && !isNaN(result) && isFinite(result)) {
        this.setData({
          expressionResult: '= ' + (Math.round(result * 10000) / 10000)
        });
      } else {
        this.setData({ expressionResult: '计算错误' });
      }
    } catch (e) {
      this.setData({ expressionResult: '格式有误' });
    }
  },

  onSubmit() {
    const expr = this.data.userExpression.trim();

    if (!expr) {
      this.setData({
        showFeedback: true,
        isCorrect: false,
        feedbackText: '请输入算式'
      });
      setTimeout(() => {
        this.setData({ showFeedback: false });
      }, 1000);
      return;
    }

    try {
      const result = this.evaluateExpression(expr);

      if (result === null || isNaN(result) || !isFinite(result)) {
        this.setData({
          showFeedback: true,
          isCorrect: false,
          feedbackText: '表达式无法计算'
        });
        setTimeout(() => {
          this.setData({ showFeedback: false });
        }, 1500);
        return;
      }

      const isCorrect = Math.abs(result - 24) < 0.0001;

      if (isCorrect && !this.checkNumberUsage(expr, this.data.currentNumbers)) {
        this.setData({
          showFeedback: true,
          isCorrect: false,
          feedbackText: '请使用所有4个数字，每个只能用一次'
        });
        setTimeout(() => {
          this.setData({ showFeedback: false });
        }, 1500);
        return;
      }

      const score = isCorrect ? this.data.score + 1 : this.data.score;

      this.setData({
        score,
        showFeedback: true,
        isCorrect,
        feedbackText: isCorrect
          ? '正确! ' + expr + ' = 24'
          : '结果为' + (Math.round(result * 100) / 100) + '，不等于24'
      });

      setTimeout(() => {
        this.setData({
          completedTrials: this.data.completedTrials + 1,
          showFeedback: false,
          expressionResult: ''
        });
        this.nextTrial();
      }, 1500);
    } catch (e) {
      this.setData({
        showFeedback: true,
        isCorrect: false,
        feedbackText: '表达式格式有误'
      });
      setTimeout(() => {
        this.setData({ showFeedback: false });
      }, 1500);
    }
  },

  evaluateExpression(expr) {
    const cleanExpr = expr.replace(/\s/g, '').replace(/×/g, '*').replace(/÷/g, '/');

    if (!/^[\d+\-*/().]+$/.test(cleanExpr)) {
      throw new Error('Invalid characters');
    }

    let balanced = 0;
    for (let i = 0; i < cleanExpr.length; i++) {
      if (cleanExpr[i] === '(') balanced++;
      if (cleanExpr[i] === ')') balanced--;
      if (balanced < 0) throw new Error('Unbalanced');
    }
    if (balanced !== 0) throw new Error('Unbalanced');

    const tokens = this.tokenize(cleanExpr);
    const pos = { value: 0 };
    const result = this.parseExpression(tokens, pos);
    return result;
  },

  tokenize(expr) {
    const tokens = [];
    let i = 0;
    while (i < expr.length) {
      if (expr[i] >= '0' && expr[i] <= '9') {
        let num = '';
        while (i < expr.length && expr[i] >= '0' && expr[i] <= '9') {
          num += expr[i];
          i++;
        }
        tokens.push({ type: 'number', value: parseFloat(num) });
      } else if ('+-*/'.includes(expr[i])) {
        tokens.push({ type: 'operator', value: expr[i] });
        i++;
      } else if (expr[i] === '(') {
        tokens.push({ type: 'lparen' });
        i++;
      } else if (expr[i] === ')') {
        tokens.push({ type: 'rparen' });
        i++;
      } else {
        i++;
      }
    }
    return tokens;
  },

  parseExpression(tokens, pos) {
    let left = this.parseTerm(tokens, pos);
    while (pos.value < tokens.length && tokens[pos.value].type === 'operator' &&
           (tokens[pos.value].value === '+' || tokens[pos.value].value === '-')) {
      const op = tokens[pos.value].value;
      pos.value++;
      const right = this.parseTerm(tokens, pos);
      if (op === '+') left = left + right;
      else left = left - right;
    }
    return left;
  },

  parseTerm(tokens, pos) {
    let left = this.parseFactor(tokens, pos);
    while (pos.value < tokens.length && tokens[pos.value].type === 'operator' &&
           (tokens[pos.value].value === '*' || tokens[pos.value].value === '/')) {
      const op = tokens[pos.value].value;
      pos.value++;
      const right = this.parseFactor(tokens, pos);
      if (op === '*') left = left * right;
      else {
        if (right === 0) throw new Error('Division by zero');
        left = left / right;
      }
    }
    return left;
  },

  parseFactor(tokens, pos) {
    if (pos.value >= tokens.length) throw new Error('Unexpected end');
    if (tokens[pos.value].type === 'number') {
      const val = tokens[pos.value].value;
      pos.value++;
      return val;
    }
    if (tokens[pos.value].type === 'lparen') {
      pos.value++;
      const result = this.parseExpression(tokens, pos);
      if (pos.value >= tokens.length || tokens[pos.value].type !== 'rparen') {
        throw new Error('Missing closing paren');
      }
      pos.value++;
      return result;
    }
    if (tokens[pos.value].type === 'operator' && tokens[pos.value].value === '-') {
      pos.value++;
      return -this.parseFactor(tokens, pos);
    }
    throw new Error('Unexpected token');
  },

  checkNumberUsage(expr, numbers) {
    const cleanExpr = expr.replace(/\s/g, '');
    const exprNums = cleanExpr.match(/\d+/g);
    if (!exprNums || exprNums.length !== numbers.length) return false;

    const sortedExpr = exprNums.map(n => parseInt(n)).sort((a, b) => a - b);
    const sortedGiven = [...numbers].sort((a, b) => a - b);

    for (let i = 0; i < sortedExpr.length; i++) {
      if (sortedExpr[i] !== sortedGiven[i]) return false;
    }
    return true;
  },

  onSkip() {
    this.setData({
      completedTrials: this.data.completedTrials + 1,
      showFeedback: false,
      expressionResult: ''
    });
    this.nextTrial();
  },

  finishTest() {
    app.clearQuestionSeed();
    if (this.gameTimer) clearInterval(this.gameTimer);

    const { score, completedTrials } = this.data;
    const rawScore = score;
    const scaledScore = scoring.rawToScaled('twentyfour', rawScore);

    app.updateSessionTest('twentyfour', {
      rawScore,
      scaledScore,
      totalTrials: completedTrials,
      accuracy: completedTrials > 0 ? Math.round((score / completedTrials) * 100) : 0
    });

    testNavigator.navigateNext('twentyfour', app);
  },

  onUnload() {
    if (this.gameTimer) clearInterval(this.gameTimer);
  }
});
