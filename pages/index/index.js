const storage = require('../../utils/storage.js');
const scoring = require('../../utils/scoring.js');

const ALL_TESTS = [
  { key: 'digit', path: '/pages/test/digit/digit' },
  { key: 'matrix', path: '/pages/test/matrix/matrix' },
  { key: 'symbol', path: '/pages/test/symbol/symbol' },
  { key: 'arithmetic', path: '/pages/test/arithmetic/arithmetic' },
  { key: 'similarity', path: '/pages/test/similarity/similarity' },
  { key: 'vocabulary', path: '/pages/test/vocabulary/vocabulary' },
  { key: 'reaction', path: '/pages/test/reaction/reaction' },
  { key: 'gridspan', path: '/pages/test/gridspan/gridspan' },
  { key: 'twentyfour', path: '/pages/test/twentyfour/twentyfour' },
  { key: 'imgmatch', path: '/pages/test/imgmatch/imgmatch' },
  { key: 'direction', path: '/pages/test/direction/direction' },
  { key: 'spatial', path: '/pages/test/spatial/spatial' }
];

const DIMENSIONS = [
  { key: 'vci', tests: ['vocabulary', 'similarity'] },
  { key: 'pri', tests: ['matrix', 'spatial'] },
  { key: 'wmi', tests: ['digit', 'gridspan'] },
  { key: 'psi', tests: ['symbol', 'reaction'] },
  { key: 'cpi', tests: ['arithmetic', 'twentyfour'] },
  { key: 'foi', tests: ['imgmatch', 'direction'] }
];

Page({
  data: {
    hasHistory: false,
    latestIQ: 0,
    iqLevel: null,
    profile: null,
    showPKModal: false,
    pkSameQuestions: true,
    selectedPKDimIndex: -1,
    dimensions: [
      { key: 'vci', label: '言语理解', icon: '💬', color: '#6C5CE7', desc: '词汇理解与相似性判断', tests: ['vocabulary', 'similarity'] },
      { key: 'pri', label: '知觉推理', icon: '🧩', color: '#00CEC9', desc: '矩阵推理与空间感知', tests: ['matrix', 'spatial'] },
      { key: 'wmi', label: '工作记忆', icon: '/images/icon_wmi.svg', iconType: 'image', color: '#FD79A8', desc: '数字广度与九宫格序', tests: ['digit', 'gridspan'] },
      { key: 'psi', label: '处理速度', icon: '⚡', color: '#FD9644', desc: '符号搜索与反应速度', tests: ['symbol', 'reaction'] },
      { key: 'cpi', label: '计算能力', icon: '🔢', color: '#00B894', desc: '心算挑战与二十四点', tests: ['arithmetic', 'twentyfour'] },
      { key: 'foi', label: '专注能力', icon: '🎯', color: '#E17055', desc: '图片识别与方向判断', tests: ['imgmatch', 'direction'] }
    ],
    tips: [
      '保持专注，避免分心',
      '测试环境应安静舒适',
      '不要过度思考，相信直觉',
      '每次测试结果仅供参考'
    ],
    currentTip: ''
  },

  onLoad(options) {
    const tipIndex = Math.floor(Math.random() * this.data.tips.length);
    this.setData({ currentTip: this.data.tips[tipIndex] });

    if (options && options.pkId) {
      const sameQuestions = options.sameQuestions === '1';
      const questionSeed = parseInt(options.questionSeed) || 0;
      const pkType = options.pkType || 'quick';
      const pkDimKey = options.pkDimKey || '';
      const isResultBack = options.pkResultBack === '1';

      if (options.lb) {
        try {
          const lbEntries = JSON.parse(decodeURIComponent(options.lb));
          if (Array.isArray(lbEntries) && lbEntries.length > 0) {
            lbEntries.forEach(entry => {
              if (entry.i && entry.t) {
                storage.addToLeaderboard({
                  iq: entry.i,
                  level: entry.l || '中等',
                  type: 'full',
                  fromShare: true,
                  timestamp: entry.t
                });
              }
            });
          }
        } catch (e) {
          console.error('Leaderboard merge error', e);
        }
      }

      if (options.pkData) {
        try {
          const challengerData = JSON.parse(decodeURIComponent(options.pkData));
          const pkData = wx.getStorageSync('pkData') || {};
          if (!pkData[options.pkId]) {
            pkData[options.pkId] = [];
          }
          if (!Array.isArray(pkData[options.pkId])) {
            pkData[options.pkId] = [pkData[options.pkId]];
          }

          const challengerUserId = 'challenger_' + Date.now().toString(36);
          const testResults = (challengerData.t || []).map(t => ({
            key: t.k,
            label: scoring.getTestLabel(t.k),
            rawScore: 0,
            scaledScore: t.s || 0,
            percentile: scoring.getTestPercentile(t.s || 0)
          }));

          const entry = {
            userId: challengerUserId,
            pkId: options.pkId,
            pkType,
            pkDimKey,
            fullScaleIQ: challengerData.i || 300,
            totalScaledScore: challengerData.ts || 0,
            iqLevel: challengerData.l || '中等',
            indexScores: challengerData.d || {},
            testResults,
            duration: 0,
            saveTime: new Date().toISOString()
          };

          const exists = pkData[options.pkId].findIndex(r => r.userId !== wx.getStorageSync('pk_userId'));
          if (exists >= 0) {
            pkData[options.pkId][exists] = entry;
          } else {
            pkData[options.pkId].push(entry);
          }
          wx.setStorageSync('pkData', pkData);
        } catch (e) {
          console.error('PK data parse error', e);
        }
      }

      if (isResultBack) {
        const myUserId = wx.getStorageSync('pk_userId');
        const pkData = wx.getStorageSync('pkData') || {};
        const pkResults = pkData[options.pkId] || [];
        const myResult = pkResults.find(r => r.userId === myUserId);
        if (myResult) {
          const history = storage.getTestHistory();
          const myHistory = history.find(h => h.pkId === options.pkId);
          if (myHistory) {
            wx.redirectTo({ url: `/pages/result/result?id=${myHistory.id}` });
            return;
          }
        }
        wx.showModal({
          title: 'PK结果已更新',
          content: '对手的PK成绩已收到，查看对比结果？',
          confirmText: '查看结果',
          cancelText: '稍后再说',
          success: (res) => {
            if (res.confirm) {
              const history = storage.getTestHistory();
              const pkHistory = history.find(h => h.pkId === options.pkId);
              if (pkHistory) {
                wx.redirectTo({ url: `/pages/result/result?id=${pkHistory.id}` });
              }
            }
          }
        });
      } else {
        wx.showModal({
          title: '脑力PK挑战',
          content: '你的好友邀请你进行脑力PK！接受挑战？',
          confirmText: '接受挑战',
          cancelText: '稍后再说',
          success: (res) => {
            if (res.confirm) {
              this.onJoinPK({ pkId: options.pkId, sameQuestions, questionSeed, pkType, pkDimKey });
            }
          }
        });
      }
    }
  },

  onShow() {
    this.loadHomeData();
  },

  loadHomeData() {
    const history = storage.getTestHistory();
    const profile = storage.getUserProfile();

    let latestIQ = 300;
    let iqLevel = null;
    let hasHistory = false;

    const fullQuickHistory = (history || []).filter(h => h.mode === 'full' || h.mode === 'quick');
    if (fullQuickHistory.length > 0) {
      const latest = fullQuickHistory[0];
      latestIQ = latest.fullScaleIQ || 300;
      iqLevel = scoring.getIQLevel(latestIQ);
      hasHistory = true;
    }

    this.setData({
      hasHistory,
      latestIQ,
      iqLevel,
      profile
    });
  },

  onStartFullTest() {
    const app = getApp();
    app.startTestSession({ mode: 'full' });
    wx.setStorageSync('fullTestSequence', ALL_TESTS.map(t => t.key));
    wx.navigateTo({ url: ALL_TESTS[0].path });
  },

  onStartQuickTest() {
    const app = getApp();
    app.startTestSession({ mode: 'quick' });

    const quickTests = DIMENSIONS.map(dim => {
      const randomIndex = Math.floor(Math.random() * dim.tests.length);
      return dim.tests[randomIndex];
    });

    const testSequence = quickTests.map(key => ALL_TESTS.find(t => t.key === key));
    wx.setStorageSync('quickTestSequence', testSequence.map(t => t.key));
    wx.navigateTo({ url: testSequence[0].path });
  },

  onStartDimensionTest(e) {
    const index = e.currentTarget.dataset.index;
    const dimension = this.data.dimensions[index];
    if (!dimension || !dimension.tests) return;

    const app = getApp();
    app.startTestSession({ mode: 'dimension' });

    const dimTestKeys = dimension.tests;
    wx.setStorageSync('dimensionTestSequence', dimTestKeys);

    const firstTest = ALL_TESTS.find(t => t.key === dimTestKeys[0]);
    if (firstTest) {
      wx.navigateTo({ url: firstTest.path });
    }
  },

  onViewLatestResult() {
    const history = storage.getTestHistory();
    const fullQuickResult = (history || []).find(h => h.mode === 'full' || h.mode === 'quick');
    if (fullQuickResult) {
      wx.navigateTo({ url: `/pages/result/result?id=${fullQuickResult.id}` });
    }
  },

  onStartPK() {
    this.setData({ showPKModal: true, selectedPKDimIndex: -1 });
  },

  onClosePKModal() {
    this.setData({ showPKModal: false });
  },

  onPKSameQuestionsChange(e) {
    this.setData({ pkSameQuestions: e.detail.value === 'same' });
  },

  onPKDimSelect(e) {
    const index = e.currentTarget.dataset.index;
    this.setData({ selectedPKDimIndex: index });
  },

  onPKStart(e) {
    const pkType = e.currentTarget.dataset.type;
    const sameQuestions = this.data.pkSameQuestions;
    const pkId = Date.now().toString(36) + Math.random().toString(36).substr(2, 6);
    const questionSeed = sameQuestions ? Math.floor(Math.random() * 1000000) : 0;

    if (sameQuestions) {
      wx.setStorageSync('pk_questionSeed_' + pkId, questionSeed);
    }

    let pkDimKey = '';
    let testSequence = [];

    if (pkType === 'full') {
      testSequence = ALL_TESTS.map(t => t.key);
    } else if (pkType === 'quick') {
      const quickTests = DIMENSIONS.map(dim => {
        const randomIndex = Math.floor(Math.random() * dim.tests.length);
        return dim.tests[randomIndex];
      });
      testSequence = quickTests;
    } else if (pkType === 'dimension') {
      const dimIndex = this.data.selectedPKDimIndex;
      if (dimIndex < 0) {
        wx.showToast({ title: '请选择一个维度', icon: 'none' });
        return;
      }
      const dim = this.data.dimensions[dimIndex];
      pkDimKey = dim.key;
      testSequence = dim.tests;
    }

    const app = getApp();
    app.startTestSession({ mode: 'pk', pkId, sameQuestions, questionSeed, pkType, pkDimKey });

    wx.setStorageSync('pkTestSequence', testSequence);
    wx.setStorageSync('pk_currentId', pkId);
    wx.setStorageSync('pk_currentType', pkType);
    wx.setStorageSync('pk_currentDimKey', pkDimKey);

    this.setData({ showPKModal: false });

    const firstTest = ALL_TESTS.find(t => t.key === testSequence[0]);
    if (firstTest) {
      wx.navigateTo({ url: firstTest.path });
    }
  },

  onJoinPK(e) {
    const pkId = e.pkId || '';
    const sameQuestions = e.sameQuestions || false;
    const questionSeed = e.questionSeed || 0;
    const pkType = e.pkType || 'quick';
    const pkDimKey = e.pkDimKey || '';

    const app = getApp();
    app.startTestSession({ mode: 'pk', pkId, sameQuestions, questionSeed, pkType, pkDimKey });

    let testSequence = [];
    if (pkType === 'full') {
      testSequence = ALL_TESTS.map(t => t.key);
    } else if (pkType === 'quick') {
      const quickTests = DIMENSIONS.map(dim => {
        const randomIndex = Math.floor(Math.random() * dim.tests.length);
        return dim.tests[randomIndex];
      });
      testSequence = quickTests;
    } else if (pkType === 'dimension') {
      const dim = DIMENSIONS.find(d => d.key === pkDimKey);
      testSequence = dim ? dim.tests : [];
    }

    wx.setStorageSync('pkTestSequence', testSequence);
    wx.setStorageSync('pk_currentId', pkId);
    wx.setStorageSync('pk_currentType', pkType);
    wx.setStorageSync('pk_currentDimKey', pkDimKey);

    const firstTest = ALL_TESTS.find(t => t.key === testSequence[0]);
    if (firstTest) {
      wx.navigateTo({ url: firstTest.path });
    }
  },

  onShareAppMessage() {
    const pkId = wx.getStorageSync('pk_currentId');
    const pkType = wx.getStorageSync('pk_currentType') || 'quick';
    const pkDimKey = wx.getStorageSync('pk_currentDimKey') || '';

    if (pkId) {
      const questionSeed = wx.getStorageSync('pk_questionSeed_' + pkId) || 0;
      const isSameQuestions = questionSeed > 0;
      wx.removeStorageSync('pk_currentId');
      wx.removeStorageSync('pk_currentType');
      wx.removeStorageSync('pk_currentDimKey');

      let typeLabel = '快速测评';
      if (pkType === 'full') typeLabel = '完整测评';
      else if (pkType === 'dimension') typeLabel = '维度测评';

      let path = `/pages/index/index?pkId=${pkId}&sameQuestions=${isSameQuestions ? 1 : 0}&questionSeed=${questionSeed}&pkType=${pkType}`;
      if (pkDimKey) path += `&pkDimKey=${pkDimKey}`;

      return {
        title: `来和我PK脑力值！${typeLabel}模式，看看谁更强！`,
        path: path
      };
    }
    return {
      title: '智趣测评 - 发现你的认知潜能',
      path: '/pages/index/index'
    };
  }
});
