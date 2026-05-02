App({
  globalData: {
    currentTestSession: null,
    testResults: []
  },

  onLaunch() {
    this.initStorage();
    this.cleanupStaleData();
  },

  cleanupStaleData() {
    try {
      const session = wx.getStorageSync('questionSession');
      if (session && typeof session === 'object') {
        let needClean = false;
        Object.keys(session).forEach(key => {
          if (Array.isArray(session[key]) && session[key].length > 100) {
            needClean = true;
          }
        });
        if (needClean) {
          wx.removeStorageSync('questionSession');
        }
      }
    } catch (e) {}
  },

  initStorage() {
    const keys = ['testHistory', 'userProfile', 'appSettings'];
    keys.forEach(key => {
      if (!wx.getStorageSync(key)) {
        if (key === 'testHistory') {
          wx.setStorageSync(key, []);
        } else if (key === 'appSettings') {
          wx.setStorageSync(key, {
            soundEnabled: true,
            vibrationEnabled: true,
            anonymousMode: true
          });
        } else {
          wx.setStorageSync(key, null);
        }
      }
    });
  },

  getSettings() {
    return wx.getStorageSync('appSettings') || {
      soundEnabled: true,
      vibrationEnabled: true,
      anonymousMode: true
    };
  },

  saveSettings(settings) {
    wx.setStorageSync('appSettings', settings);
  },

  startTestSession(sessionData) {
    const questionBank = require('./utils/questionBank.js');
    questionBank.clearSession();

    this.globalData.currentTestSession = {
      id: Date.now().toString(36) + Math.random().toString(36).substr(2),
      startTime: new Date().toISOString(),
      tests: {},
      ...sessionData
    };
    return this.globalData.currentTestSession;
  },

  getCurrentSession() {
    return this.globalData.currentTestSession;
  },

  initQuestionSeed(testKey) {
    const session = this.globalData.currentTestSession;
    if (session && session.mode === 'pk' && session.sameQuestions && session.questionSeed) {
      const questionBank = require('./utils/questionBank.js');
      const testKeys = ['similarity', 'vocabulary', 'matrix', 'spatial', 'digit', 'gridspan', 'symbol', 'reaction', 'arithmetic', 'twentyfour', 'imgmatch', 'direction'];
      const testIndex = testKeys.indexOf(testKey);
      const seed = session.questionSeed + (testIndex >= 0 ? testIndex * 10000 : 0);
      questionBank.initSeededRandom(seed);
    }
  },

  clearQuestionSeed() {
    const questionBank = require('./utils/questionBank.js');
    questionBank.clearSeededRandom();
  },

  updateSessionTest(testKey, testData) {
    if (this.globalData.currentTestSession) {
      this.globalData.currentTestSession.tests[testKey] = testData;
    }
  },

  finishTestSession() {
    if (this.globalData.currentTestSession) {
      const endTime = new Date();
      this.globalData.currentTestSession.endTime = endTime.toISOString();

      const startTime = new Date(this.globalData.currentTestSession.startTime);
      const duration = Math.round((endTime - startTime) / 1000);
      this.globalData.currentTestSession.duration = duration;

      const scoring = require('./utils/scoring.js');
      const tests = this.globalData.currentTestSession.tests || {};
      const testResults = {};
      Object.keys(tests).forEach(key => {
        const rawScore = tests[key].rawScore || 0;
        testResults[key] = {
          rawScore: rawScore,
          scaledScore: scoring.rawToScaled(key, rawScore)
        };
      });
      const indexScores = scoring.calculateIndexScores(testResults);
      const fullScaleIQ = scoring.calculateFullScaleIQFromIndex(indexScores, testResults);
      this.globalData.currentTestSession.fullScaleIQ = fullScaleIQ;
      this.globalData.currentTestSession.indexScores = indexScores;

      const history = wx.getStorageSync('testHistory') || [];
      history.unshift(this.globalData.currentTestSession);
      if (history.length > 50) {
        history.pop();
      }
      wx.setStorageSync('testHistory', history);
      const result = this.globalData.currentTestSession;
      this.globalData.currentTestSession = null;

      const questionBank = require('./utils/questionBank.js');
      questionBank.clearSession();

      return result;
    }
    return null;
  }
});
