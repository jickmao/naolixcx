const storage = require('../../utils/storage.js');
const scoring = require('../../utils/scoring.js');
const util = require('../../utils/util.js');

const BRAIN_TRAINING_TIPS = {
  vci: {
    title: '言语理解提升建议',
    tips: [
      '每天阅读30分钟，涉猎不同领域的文章',
      '学习新词汇并尝试在日常对话中使用',
      '练习写作，记录每日思考与感悟',
      '参与辩论或讨论，锻炼逻辑表达'
    ]
  },
  pri: {
    title: '知觉推理提升建议',
    tips: [
      '多做数独、魔方等空间推理游戏',
      '练习几何图形识别与拆解',
      '尝试学习编程，培养结构化思维',
      '玩拼图、积木等空间构建玩具'
    ]
  },
  wmi: {
    title: '工作记忆提升建议',
    tips: [
      '练习正念冥想，提升专注力',
      '进行双任务训练（如边走路边计算）',
      '使用记忆宫殿法记忆信息',
      '保持规律作息，确保充足睡眠'
    ]
  },
  psi: {
    title: '处理速度提升建议',
    tips: [
      '进行限时反应训练游戏',
      '练习快速阅读技巧',
      '减少多任务处理，专注单一任务',
      '保持适度运动，提升大脑活力'
    ]
  },
  cpi: {
    title: '计算能力提升建议',
    tips: [
      '每天进行心算练习，从简单到复杂',
      '学习速算技巧，提高计算效率',
      '玩数学益智游戏，如24点、数独',
      '将数学应用到日常生活中，如预算管理'
    ]
  },
  foi: {
    title: '专注能力提升建议',
    tips: [
      '练习专注力训练，如舒尔特方格',
      '减少干扰源，创造安静的学习环境',
      '进行冥想练习，提升注意力持续时间',
      '规律运动，有氧运动有助于提升专注力'
    ]
  }
};

const getRadarData = (values) => {
  const minVal = 10;
  const maxVal = 190;
  const count = values.length;
  const angles = [];
  for (let i = 0; i < count; i++) {
    angles.push((270 + (360 / count) * i) * Math.PI / 180);
  }
  const points = values.map((v, i) => {
    const ratio = Math.min(Math.max((v - minVal), 0) / (maxVal - minVal), 1);
    const x = 50 + ratio * 40 * Math.cos(angles[i]);
    const y = 50 + ratio * 40 * Math.sin(angles[i]);
    return `${x}% ${y}%`;
  });
  return `polygon(${points.join(', ')})`;
};

Page({
  data: {
    result: null,
    displayMode: 'full',
    fullScaleIQ: 300,
    iqLevel: null,
    indexScores: {},
    radarValues: [],
    radarClipPath: '',
    testDetails: [],
    dimensionAnalysis: [],
    percentileRank: null,
    brainTrainingTips: [],
    strongestDimension: null,
    weakestDimension: null,
    encouragement: '',
    singleTestKey: '',
    singleTestScore: 0,
    singleTestPercentile: 0,
    singleTestLevel: null,
    singleWrongQuestion: null,
    wrongQuestions: [],
    recentTrend: [],
    pkMode: false,
    pkType: '',
    pkComparison: null,
    showLeaderboard: false,
    leaderboardTab: 'day',
    leaderboardList: [],
    myRank: -1
  },

  onLoad(options) {
    if (options.id) {
      this.loadResultById(options.id);
    } else {
      this.loadLatestResult();
    }
  },

  loadResultById(id) {
    const history = storage.getTestHistory();
    const result = history.find(h => h.id === id);
    if (result) {
      this.processResult(result);
    } else {
      this.loadLatestResult();
    }
  },

  loadLatestResult() {
    const result = storage.getLatestResult();
    if (result) {
      this.processResult(result);
    }
  },

  processResult(result) {
    const tests = result.tests || {};
    const mode = result.mode || 'single';
    const testKeys = Object.keys(tests);

    const testResults = {};
    Object.keys(tests).forEach(key => {
      const rawScore = tests[key].rawScore || 0;
      testResults[key] = {
        rawScore: rawScore,
        scaledScore: scoring.rawToScaled(key, rawScore)
      };
    });

    const indexScores = scoring.calculateIndexScores(testResults);

    if (mode === 'pk') {
      this.processPKResult(result, testResults, indexScores);
    } else if (mode === 'single' && testKeys.length === 1) {
      this.processSingleTestResult(result, testKeys[0], testResults);
    } else if (mode === 'dimension' && testKeys.length <= 2) {
      this.processDimensionResult(result, testKeys, testResults, indexScores);
    } else {
      this.processFullResult(result, testResults, indexScores);
    }
  },

  processPKResult(result, testResults, indexScores) {
    const pkType = result.pkType || 'quick';
    const pkId = result.pkId || '';
    const pkDimKey = result.pkDimKey || '';

    let fullScaleIQ = 300;
    let iqLevel = { label: '中等', color: '#636E72' };
    let totalScaledScore = 0;

    if (pkType === 'dimension') {
      const dimTests = scoring.DIMENSION_TESTS[pkDimKey] || [];
      dimTests.forEach(key => {
        if (testResults[key]?.scaledScore !== undefined) {
          totalScaledScore += testResults[key].scaledScore;
        }
      });
    } else {
      fullScaleIQ = scoring.calculateFullScaleIQ(testResults);
      iqLevel = scoring.getIQLevel(fullScaleIQ);
    }

    let myUserId = wx.getStorageSync('pk_userId');
    if (!myUserId) {
      myUserId = 'u_' + Date.now().toString(36) + Math.random().toString(36).substr(2, 4);
      wx.setStorageSync('pk_userId', myUserId);
    }

    storage.savePKResult(pkId, {
      userId: myUserId,
      pkId,
      pkType,
      pkDimKey,
      fullScaleIQ: pkType === 'dimension' ? 0 : fullScaleIQ,
      totalScaledScore: pkType === 'dimension' ? totalScaledScore : 0,
      iqLevel: pkType === 'dimension' ? '' : iqLevel.label,
      indexScores,
      testResults: Object.keys(testResults).map(key => ({
        key,
        label: scoring.getTestLabel(key),
        rawScore: testResults[key].rawScore,
        scaledScore: testResults[key].scaledScore,
        percentile: scoring.getTestPercentile(testResults[key].scaledScore)
      })),
      duration: result.duration || 0,
      saveTime: new Date().toISOString()
    });

    if (pkType === 'full') {
      storage.addToLeaderboard({
        iq: fullScaleIQ,
        level: iqLevel.label,
        type: pkType
      });
    }

    const pkResults = storage.getPKResults(pkId);
    let pkComparison = null;
    if (pkResults.length >= 2) {
      pkComparison = this.buildPKComparison(pkResults, pkType, pkDimKey);
    }

    const dimKeys = Object.keys(scoring.DIMENSION_TESTS);
    const testCount = Object.keys(testResults).length;
    const isFull = pkType === 'full' && testCount >= 12;
    const isQuick = pkType === 'quick' && testCount >= 6;

    let radarValues = [];
    let radarClipPath = '';
    let dimensionAnalysis = [];
    let testDetails = [];
    let strongestDimension = null;
    let weakestDimension = null;

    if (isFull || isQuick) {
      radarValues = dimKeys.map(dim => indexScores[dim]);
      radarClipPath = getRadarData(radarValues);

      const allTestKeys = [
        'similarity', 'vocabulary', 'matrix', 'spatial',
        'digit', 'gridspan', 'symbol', 'reaction',
        'arithmetic', 'twentyfour', 'imgmatch', 'direction'
      ];

      testDetails = allTestKeys
        .filter(key => testResults[key]?.scaledScore !== undefined)
        .map(key => {
          const dimKey = scoring.getDimensionForTest(key);
          const dimInfo = scoring.DIMENSION_INFO[dimKey] || {};
          return {
            key: key,
            label: scoring.getTestLabel(key),
            dimension: scoring.getDimensionLabel(dimKey),
            color: dimInfo.color || '#999',
            rawScore: testResults[key].rawScore,
            scaledScore: testResults[key].scaledScore,
            percentile: scoring.getTestPercentile(testResults[key].scaledScore)
          };
        });

      dimensionAnalysis = dimKeys.map((dim, i) => {
        const info = scoring.DIMENSION_INFO[dim];
        const dimScore = indexScores[dim];
        const dimIQ = scoring.getDimensionIQ(dimScore);
        const dimPercentile = scoring.getDimensionPercentile(dimScore);
        const angle = (270 + (360 / dimKeys.length) * i) * Math.PI / 180;
        const radarR = 220;
        const radarX = Math.round(radarR * Math.cos(angle));
        const radarY = Math.round(radarR * Math.sin(angle));
        const minVal = 10;
        const maxVal = 190;
        const ratio = Math.min(Math.max((dimScore - minVal), 0) / (maxVal - minVal), 1);
        const valueR = ratio * 200;
        const valueX = Math.round(valueR * Math.cos(angle));
        const valueY = Math.round(valueR * Math.sin(angle));
        return {
          key: dim,
          label: info.label,
          icon: info.icon,
          iconType: info.iconType || '',
          color: info.color,
          desc: info.desc,
          score: dimScore,
          rawDimScore: dimScore,
          level: scoring.getIQLevel(dimIQ),
          percentile: dimPercentile,
          radarX: radarX,
          radarY: radarY,
          valueX: valueX,
          valueY: valueY
        };
      });

      const sorted = [...dimensionAnalysis].sort((a, b) => b.score - a.score);
      strongestDimension = sorted[0];
      weakestDimension = sorted[sorted.length - 1];
    }

    this.setData({
      result,
      displayMode: 'pk',
      pkMode: true,
      pkType,
      fullScaleIQ: pkType === 'dimension' ? totalScaledScore : fullScaleIQ,
      iqLevel: pkType === 'dimension' ? { label: '标准分总分', color: '#636E72' } : iqLevel,
      indexScores,
      radarValues,
      radarClipPath,
      testDetails,
      dimensionAnalysis,
      strongestDimension,
      weakestDimension,
      percentileRank: pkType === 'dimension' ? 50 : scoring.getPercentileRank(fullScaleIQ),
      pkComparison,
      encouragement: scoring.getEncouragement()
    });

    storage.updateUserStats(fullScaleIQ, 'pk');
  },

  buildPKComparison(pkResults, pkType, pkDimKey) {
    if (pkResults.length < 2) return null;

    const uniqueMap = {};
    pkResults.forEach(r => {
      const uid = r.userId || 'unknown';
      if (pkType === 'dimension') {
        const score = r.totalScaledScore || 0;
        if (!uniqueMap[uid] || score > (uniqueMap[uid].totalScaledScore || 0)) {
          uniqueMap[uid] = r;
        }
      } else {
        if (!uniqueMap[uid] || (r.fullScaleIQ || 0) > (uniqueMap[uid].fullScaleIQ || 0)) {
          uniqueMap[uid] = r;
        }
      }
    });
    const unique = Object.values(uniqueMap);
    if (unique.length < 2) return null;

    let sorted;
    if (pkType === 'dimension') {
      sorted = [...unique].sort((a, b) => (b.totalScaledScore || 0) - (a.totalScaledScore || 0));
    } else {
      sorted = [...unique].sort((a, b) => (b.fullScaleIQ || 300) - (a.fullScaleIQ || 300));
    }
    const winner = sorted[0];
    const loser = sorted[1];

    let dimCompare = [];
    let testCompare = [];

    if (pkType === 'dimension' && pkDimKey) {
      const dimInfo = scoring.DIMENSION_INFO[pkDimKey];
      const dimTests = scoring.DIMENSION_TESTS[pkDimKey] || [];
      const wTotal = winner.totalScaledScore || 0;
      const lTotal = loser.totalScaledScore || 0;
      dimCompare = [{
        key: pkDimKey,
        label: dimInfo ? dimInfo.label : pkDimKey,
        color: dimInfo ? dimInfo.color : '#999',
        winnerScore: wTotal,
        loserScore: lTotal,
        diff: wTotal - lTotal
      }];

      const wTests = winner.testResults || [];
      const lTests = loser.testResults || [];
      dimTests.forEach(key => {
        const wTest = wTests.find(t => t.key === key);
        const lTest = lTests.find(t => t.key === key);
        testCompare.push({
          key,
          label: scoring.getTestLabel(key),
          winnerScore: wTest ? wTest.scaledScore : '-',
          loserScore: lTest ? lTest.scaledScore : '-',
          diff: (wTest ? wTest.scaledScore : 0) - (lTest ? lTest.scaledScore : 0)
        });
      });
    } else {
      const dimKeys = Object.keys(scoring.DIMENSION_TESTS);
      dimCompare = dimKeys.map(dim => {
        const wScore = winner.indexScores ? (winner.indexScores[dim] || 100) : 100;
        const lScore = loser.indexScores ? (loser.indexScores[dim] || 100) : 100;
        const info = scoring.DIMENSION_INFO[dim];
        return {
          key: dim,
          label: info.label,
          color: info.color,
          winnerScore: wScore,
          loserScore: lScore,
          diff: wScore - lScore
        };
      });

      const wTests = winner.testResults || [];
      const lTests = loser.testResults || [];
      const allKeys = new Set([...wTests.map(t => t.key), ...lTests.map(t => t.key)]);
      allKeys.forEach(key => {
        const wTest = wTests.find(t => t.key === key);
        const lTest = lTests.find(t => t.key === key);
        testCompare.push({
          key,
          label: scoring.getTestLabel(key),
          winnerScore: wTest ? wTest.scaledScore : '-',
          loserScore: lTest ? lTest.scaledScore : '-',
          diff: (wTest ? wTest.scaledScore : 0) - (lTest ? lTest.scaledScore : 0)
        });
      });
    }

    if (pkType === 'dimension') {
      return {
        winner: {
          iq: winner.totalScaledScore || 0,
          level: '',
          duration: winner.duration || 0
        },
        loser: {
          iq: loser.totalScaledScore || 0,
          level: '',
          duration: loser.duration || 0
        },
        iqDiff: (winner.totalScaledScore || 0) - (loser.totalScaledScore || 0),
        dimCompare,
        testCompare,
        isDimensionPK: true
      };
    }

    return {
      winner: {
        iq: winner.fullScaleIQ || 300,
        level: winner.iqLevel || '中等',
        duration: winner.duration || 0
      },
      loser: {
        iq: loser.fullScaleIQ || 300,
        level: loser.iqLevel || '中等',
        duration: loser.duration || 0
      },
      iqDiff: (winner.fullScaleIQ || 300) - (loser.fullScaleIQ || 300),
      dimCompare,
      testCompare,
      isDimensionPK: false
    };
  },

  processSingleTestResult(result, testKey, testResults) {
    const scaledScore = testResults[testKey].scaledScore;
    const percentile = scoring.getTestPercentile(scaledScore);
    const level = scoring.getTestLevel(scaledScore);
    const dimKey = scoring.getDimensionForTest(testKey);

    const recentTrend = this.getRecentTestTrend(testKey);

    const wrongQuestion = this.extractWrongQuestion(result, testKey);

    this.setData({
      result,
      displayMode: 'single',
      singleTestKey: testKey,
      singleTestScore: scaledScore,
      singleTestPercentile: percentile,
      singleTestLevel: level,
      singleWrongQuestion: wrongQuestion,
      recentTrend,
      encouragement: scoring.getEncouragement()
    });

    storage.updateUserStats(300, 'single');
  },

  processDimensionResult(result, testKeys, testResults, indexScores) {
    const dimKey = scoring.getDimensionForTest(testKeys[0]);
    const dimScore = indexScores[dimKey] || 100;
    const dimPercentile = scoring.getDimensionPercentile(dimScore);
    const dimLevel = scoring.getIQLevel(scoring.getDimensionIQ(dimScore));

    const testDetails = testKeys.map(key => {
      const dimInfo = scoring.DIMENSION_INFO[dimKey] || {};
      return {
        key: key,
        label: scoring.getTestLabel(key),
        dimension: scoring.getDimensionLabel(dimKey),
        color: dimInfo.color || '#999',
        rawScore: testResults[key].rawScore,
        scaledScore: testResults[key].scaledScore,
        percentile: scoring.getTestPercentile(testResults[key].scaledScore)
      };
    });

    const recentTrend = this.getRecentDimensionTrend(dimKey);

    const wrongQuestions = [];
    testKeys.forEach(key => {
      const wq = this.extractWrongQuestion(result, key);
      if (wq) wrongQuestions.push({ testKey: key, testLabel: scoring.getTestLabel(key), ...wq });
    });

    this.setData({
      result,
      displayMode: 'dimension',
      dimScore,
      dimLevel,
      dimPercentile,
      testDetails,
      wrongQuestions,
      recentTrend,
      encouragement: scoring.getEncouragement()
    });

    storage.updateUserStats(300, 'dimension');
  },

  processFullResult(result, testResults, indexScores) {
    const testCount = Object.keys(testResults).length;
    const isComplete = (result.mode === 'full' && testCount >= 12) || (result.mode === 'quick' && testCount >= 6);

    let fullScaleIQ = 300;
    fullScaleIQ = scoring.calculateFullScaleIQ(testResults);

    const iqLevel = scoring.getIQLevel(fullScaleIQ);
    const percentileRank = scoring.getPercentileRank(fullScaleIQ);

    const dimKeys = Object.keys(scoring.DIMENSION_TESTS);
    const radarValues = dimKeys.map(dim => indexScores[dim]);
    const radarClipPath = getRadarData(radarValues);

    const allTestKeys = [
      'similarity', 'vocabulary', 'matrix', 'spatial',
      'digit', 'gridspan', 'symbol', 'reaction',
      'arithmetic', 'twentyfour', 'imgmatch', 'direction'
    ];

    const testDetails = allTestKeys
      .filter(key => testResults[key]?.scaledScore !== undefined)
      .map(key => {
        const dimKey = scoring.getDimensionForTest(key);
        const dimInfo = scoring.DIMENSION_INFO[dimKey] || {};
        return {
          key: key,
          label: scoring.getTestLabel(key),
          dimension: scoring.getDimensionLabel(dimKey),
          color: dimInfo.color || '#999',
          rawScore: testResults[key].rawScore,
          scaledScore: testResults[key].scaledScore,
          percentile: scoring.getTestPercentile(testResults[key].scaledScore)
        };
      });

    const dimensionAnalysis = dimKeys.map((dim, i) => {
      const info = scoring.DIMENSION_INFO[dim];
      const dimScore = indexScores[dim];
      const dimIQ = scoring.getDimensionIQ(dimScore);
      const dimPercentile = scoring.getDimensionPercentile(dimScore);
      const angle = (270 + (360 / dimKeys.length) * i) * Math.PI / 180;
      const radarR = 220;
      const radarX = Math.round(radarR * Math.cos(angle));
      const radarY = Math.round(radarR * Math.sin(angle));
      const minVal = 10;
      const maxVal = 190;
      const ratio = Math.min(Math.max((dimScore - minVal), 0) / (maxVal - minVal), 1);
      const valueR = ratio * 200;
      const valueX = Math.round(valueR * Math.cos(angle));
      const valueY = Math.round(valueR * Math.sin(angle));
      return {
        key: dim,
        label: info.label,
        icon: info.icon,
        iconType: info.iconType || '',
        color: info.color,
        desc: info.desc,
        score: dimScore,
        rawDimScore: dimScore,
        level: scoring.getIQLevel(dimIQ),
        percentile: dimPercentile,
        radarX: radarX,
        radarY: radarY,
        valueX: valueX,
        valueY: valueY
      };
    });

    const sorted = [...dimensionAnalysis].sort((a, b) => b.score - a.score);
    const strongestDimension = sorted[0];
    const weakestDimension = sorted[sorted.length - 1];

    const brainTrainingTips = [];
    if (weakestDimension) {
      const tips = BRAIN_TRAINING_TIPS[weakestDimension.key];
      if (tips) {
        brainTrainingTips.push({
          dimension: weakestDimension.label,
          ...tips
        });
      }
    }
    if (strongestDimension && strongestDimension.key !== weakestDimension?.key) {
      const secondWeakest = sorted[sorted.length - 2];
      if (secondWeakest) {
        const tips = BRAIN_TRAINING_TIPS[secondWeakest.key];
        if (tips) {
          brainTrainingTips.push({
            dimension: secondWeakest.label,
            ...tips
          });
        }
      }
    }

    const wrongQuestion = this.extractWrongQuestion(result, allTestKeys.find(k => testResults[k]));

    this.setData({
      result,
      displayMode: isComplete ? 'full' : 'partial',
      fullScaleIQ,
      iqLevel,
      indexScores,
      radarValues,
      radarClipPath,
      testDetails,
      dimensionAnalysis,
      percentileRank,
      brainTrainingTips,
      strongestDimension,
      weakestDimension,
      singleWrongQuestion: wrongQuestion,
      encouragement: scoring.getEncouragement()
    });

    storage.updateUserStats(fullScaleIQ, result.mode || 'full');
  },

  getRecentTestTrend(testKey) {
    const history = storage.getTestHistory();
    const results = history.filter(h => h.tests && h.tests[testKey]).slice(0, 10).reverse();
    return results.map((h, i) => {
      const rawScore = h.tests[testKey].rawScore || 0;
      const scaledScore = scoring.rawToScaled(testKey, rawScore);
      return {
        index: i + 1,
        score: scaledScore,
        date: this.formatDateShort(h.saveTime || h.startTime)
      };
    });
  },

  getRecentDimensionTrend(dimKey) {
    const history = storage.getTestHistory();
    const dimTests = scoring.DIMENSION_TESTS[dimKey] || [];
    const results = history.filter(h => {
      return dimTests.some(t => h.tests && h.tests[t]);
    }).slice(0, 10).reverse();

    return results.map((h, i) => {
      const testResults = {};
      dimTests.forEach(t => {
        if (h.tests && h.tests[t]) {
          testResults[t] = {
            rawScore: h.tests[t].rawScore || 0,
            scaledScore: scoring.rawToScaled(t, h.tests[t].rawScore || 0)
          };
        }
      });
      const indexScores = scoring.calculateIndexScores(testResults);
      const dimScore = indexScores[dimKey] || 100;
      return {
        index: i + 1,
        score: dimScore,
        date: this.formatDateShort(h.saveTime || h.startTime)
      };
    });
  },

  extractWrongQuestion(result, testKey) {
    if (!testKey || !result || !result.tests) return null;
    const testData = result.tests[testKey];
    if (!testData || !testData.wrongQuestions || testData.wrongQuestions.length === 0) return null;
    const wrongs = testData.wrongQuestions;
    const selected = wrongs[Math.floor(Math.random() * wrongs.length)];
    return selected;
  },

  formatDateShort(isoString) {
    if (!isoString) return '';
    const d = new Date(isoString);
    return `${d.getMonth() + 1}/${d.getDate()}`;
  },

  onRetake() {
    wx.setStorageSync('testMode', 'full');
    wx.switchTab({ url: '/pages/test/test' });
  },

  onShare() {
    wx.showShareMenu({
      withShareTicket: true,
      menus: ['shareAppMessage', 'shareTimeline']
    });
  },

  onShowLeaderboard() {
    const leaderboardList = storage.getLeaderboard('day');
    const myRank = storage.getMyRank('day');
    this.setData({
      showLeaderboard: true,
      leaderboardTab: 'day',
      leaderboardList,
      myRank
    });
  },

  onCloseLeaderboard() {
    this.setData({ showLeaderboard: false });
  },

  onLeaderboardTabChange(e) {
    const tab = e.currentTarget.dataset.tab;
    const leaderboardList = storage.getLeaderboard(tab);
    const myRank = storage.getMyRank(tab);
    this.setData({
      leaderboardTab: tab,
      leaderboardList,
      myRank
    });
  },

  onShareAppMessage() {
    const result = this.data.result;
    if (result && result.mode === 'pk') {
      const pkId = result.pkId || '';
      const pkType = result.pkType || 'quick';
      const pkDimKey = result.pkDimKey || '';
      const sameQuestions = result.sameQuestions ? 1 : 0;
      const questionSeed = result.questionSeed || 0;
      let path = `/pages/index/index?pkId=${pkId}&pkType=${pkType}&sameQuestions=${sameQuestions}&questionSeed=${questionSeed}&pkResultBack=1`;
      if (pkDimKey) path += `&pkDimKey=${pkDimKey}`;

      const myData = {
        i: this.data.fullScaleIQ,
        l: this.data.iqLevel ? this.data.iqLevel.label : '',
        d: {},
        t: [],
        ts: 0
      };
      if (this.data.indexScores) {
        Object.keys(this.data.indexScores).forEach(dim => {
          myData.d[dim] = this.data.indexScores[dim];
        });
      }
      if (this.data.testDetails) {
        myData.t = this.data.testDetails.map(td => ({
          k: td.key,
          s: td.scaledScore
        }));
      }
      if (pkType === 'dimension') {
        myData.ts = this.data.fullScaleIQ;
      }
      try {
        const encoded = encodeURIComponent(JSON.stringify(myData));
        if (path.length + encoded.length < 1800) {
          path += `&pkData=${encoded}`;
        }
      } catch (e) {}

      if (pkType === 'full') {
        const lb = storage.getLeaderboard('year');
        const topEntries = lb.slice(0, 20).map(e => ({
          i: e.iq,
          l: e.level,
          t: e.timestamp
        }));
        try {
          const lbEncoded = encodeURIComponent(JSON.stringify(topEntries));
          if (path.length + lbEncoded.length < 1800) {
            path += `&lb=${lbEncoded}`;
          }
        } catch (e) {}
      }

      let typeLabel = '快速测评';
      if (pkType === 'full') typeLabel = '完整测评';
      else if (pkType === 'dimension') typeLabel = '维度测评';

      return {
        title: `我的脑力PK成绩：${this.data.fullScaleIQ}！${typeLabel}模式，来挑战我吧！`,
        path: path
      };
    }
    return {
      title: `我的脑力值测评结果：${this.data.fullScaleIQ} - ${this.data.iqLevel?.label || ''}`,
      path: `/pages/result/result?id=${this.data.result ? this.data.result.id : ''}`
    };
  },

  onShareTimeline() {
    return {
      title: `我的脑力值测评结果：${this.data.fullScaleIQ} - ${this.data.iqLevel?.label || ''}`,
      query: `id=${this.data.result ? this.data.result.id : ''}`
    };
  },

  onSaveImage() {
    util.showToast('结果已自动保存到历史记录');
  }
});
