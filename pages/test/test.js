const app = getApp();

Page({
  data: {
    mode: 'full',
    totalTests: 12,
    testGroups: [
      {
        dimension: 'vci',
        label: '言语理解',
        icon: '💬',
        color: '#6C5CE7',
        desc: '评估语言概念形成与推理能力',
        tests: [
          { key: 'similarity', label: '相似性判断', path: '/pages/test/similarity/similarity', duration: '1.5分钟', questions: 15 },
          { key: 'vocabulary', label: '词汇理解', path: '/pages/test/vocabulary/vocabulary', duration: '1.5分钟', questions: 15 }
        ]
      },
      {
        dimension: 'pri',
        label: '知觉推理',
        icon: '🧩',
        color: '#00CEC9',
        desc: '评估非言语推理与空间思维能力',
        tests: [
          { key: 'matrix', label: '矩阵推理', path: '/pages/test/matrix/matrix', duration: '2分钟', questions: 16 },
          { key: 'spatial', label: '空间感知', path: '/pages/test/spatial/spatial', duration: '1分钟', questions: 30 }
        ]
      },
      {
        dimension: 'wmi',
        label: '工作记忆',
        icon: '/images/icon_wmi.svg',
        iconType: 'image',
        color: '#FD79A8',
        desc: '评估短时信息存储与处理能力',
        tests: [
          { key: 'digit', label: '数字广度', path: '/pages/test/digit/digit', duration: '1分钟', questions: 16 },
          { key: 'gridspan', label: '九宫格序', path: '/pages/test/gridspan/gridspan', duration: '1分钟', questions: 35 }
        ]
      },
      {
        dimension: 'psi',
        label: '处理速度',
        icon: '⚡',
        color: '#FD9644',
        desc: '评估快速信息处理与决策能力',
        tests: [
          { key: 'symbol', label: '符号搜索', path: '/pages/test/symbol/symbol', duration: '1分钟', questions: 40 },
          { key: 'reaction', label: '反应速度', path: '/pages/test/reaction/reaction', duration: '1分钟', questions: 20 }
        ]
      },
      {
        dimension: 'cpi',
        label: '计算能力',
        icon: '🔢',
        color: '#00B894',
        desc: '评估数学运算与逻辑推理能力',
        tests: [
          { key: 'arithmetic', label: '心算挑战', path: '/pages/test/arithmetic/arithmetic', duration: '1分钟', questions: 15 },
          { key: 'twentyfour', label: '二十四点', path: '/pages/test/twentyfour/twentyfour', duration: '2分钟', questions: 15 }
        ]
      },
      {
        dimension: 'foi',
        label: '专注能力',
        icon: '🎯',
        color: '#E17055',
        desc: '评估注意力集中与视觉辨别能力',
        tests: [
          { key: 'imgmatch', label: '图片识别', path: '/pages/test/imgmatch/imgmatch', duration: '1分钟', questions: 30 },
          { key: 'direction', label: '方向判断', path: '/pages/test/direction/direction', duration: '1分钟', questions: 30 }
        ]
      }
    ],
    quickTests: ['vocabulary', 'matrix', 'digit', 'symbol', 'arithmetic', 'imgmatch'],
    currentTestIndex: 0,
    testSequence: [],
    sessionStarted: false
  },

  onLoad(options) {
    let mode = options.mode || 'full';
    if (!options.mode) {
      const storedMode = wx.getStorageSync('testMode');
      if (storedMode) {
        mode = storedMode;
        wx.removeStorageSync('testMode');
      }
    }
    let testSequence = [];
    this.data.testGroups.forEach(group => {
      group.tests.forEach(test => {
        if (mode === 'quick') {
          if (this.data.quickTests.includes(test.key)) {
            testSequence.push({ ...test, dimension: group.dimension });
          }
        } else {
          testSequence.push({ ...test, dimension: group.dimension });
        }
      });
    });
    this.setData({ mode, testSequence });
  },

  onStartTest() {
    app.startTestSession({ mode: this.data.mode });
    this.setData({ sessionStarted: true });
    this.goToCurrentTest();
  },

  goToCurrentTest() {
    const idx = this.data.currentTestIndex;
    const tests = this.data.testSequence;
    if (idx < tests.length) {
      wx.navigateTo({ url: tests[idx].path });
    }
  },

  onTestComplete(e) {
    const { testKey, rawData, scaledScore } = e.detail;
    app.updateSessionTest(testKey, { rawData, scaledScore });
    const nextIndex = this.data.currentTestIndex + 1;
    if (nextIndex < this.data.testSequence.length) {
      this.setData({ currentTestIndex: nextIndex });
      this.goToCurrentTest();
    } else {
      const result = app.finishTestSession();
      wx.redirectTo({ url: `/pages/result/result?id=${result.id}` });
    }
  },

  onSingleTest(e) {
    const { path, key, dimension } = e.currentTarget.dataset;
    app.startTestSession({ mode: 'single', singleTest: key });
    wx.navigateTo({ url: path });
  }
});
