const storage = require('../../utils/storage.js');
const scoring = require('../../utils/scoring.js');
const util = require('../../utils/util.js');

Page({
  data: {
    viewMode: 'day', // day, month, year
    history: [],
    isEmpty: true,
    iqTrend: [],
    // 层级导航
    currentYear: null,
    currentMonth: null,
    // 统计数据
    statsData: [],
    dailyRecords: [],
    breadcrumb: [],
    expandedDays: {}
  },

  onShow() {
    this.loadHistory();
  },

  onReady() {
    this.drawTrendChart();
  },

  // 绘制折线图
  drawTrendChart() {
    const { iqTrend } = this.data;
    if (iqTrend.length < 2) return;

    const query = wx.createSelectorQuery();
    query.select('#trendCanvas')
      .fields({ node: true, size: true })
      .exec((res) => {
        if (!res[0]) return;
        const canvas = res[0].node;
        const ctx = canvas.getContext('2d');
        const dpr = wx.getSystemInfoSync().pixelRatio;
        canvas.width = res[0].width * dpr;
        canvas.height = res[0].height * dpr;
        ctx.scale(dpr, dpr);

        const width = res[0].width;
        const height = res[0].height;
        const padding = { top: 20, right: 20, bottom: 30, left: 40 };
        const chartWidth = width - padding.left - padding.right;
        const chartHeight = height - padding.top - padding.bottom;

        ctx.clearRect(0, 0, width, height);

        const scores = iqTrend.map(item => item.iq);
        const minScore = Math.min(...scores) - 10;
        const maxScore = Math.max(...scores) + 10;
        const scoreRange = maxScore - minScore || 1;

        // 绘制网格线
        ctx.strokeStyle = '#E8E8E8';
        ctx.lineWidth = 1;
        for (let i = 0; i <= 4; i++) {
          const y = padding.top + (chartHeight / 4) * i;
          ctx.beginPath();
          ctx.moveTo(padding.left, y);
          ctx.lineTo(padding.left + chartWidth, y);
          ctx.stroke();

          ctx.fillStyle = '#999';
          ctx.font = '10px sans-serif';
          ctx.textAlign = 'right';
          const label = Math.round(maxScore - (scoreRange / 4) * i);
          ctx.fillText(label.toString(), padding.left - 8, y + 4);
        }

        const points = iqTrend.map((item, index) => {
          const x = padding.left + (chartWidth / (iqTrend.length - 1)) * index;
          const y = padding.top + chartHeight - ((item.iq - minScore) / scoreRange) * chartHeight;
          return { x, y, iq: item.iq };
        });

        // 绘制折线
        ctx.strokeStyle = '#6C5CE7';
        ctx.lineWidth = 2;
        ctx.beginPath();
        points.forEach((point, index) => {
          if (index === 0) {
            ctx.moveTo(point.x, point.y);
          } else {
            ctx.lineTo(point.x, point.y);
          }
        });
        ctx.stroke();

        // 绘制数据点
        points.forEach(point => {
          ctx.fillStyle = '#6C5CE7';
          ctx.beginPath();
          ctx.arc(point.x, point.y, 4, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#fff';
          ctx.beginPath();
          ctx.arc(point.x, point.y, 2, 0, Math.PI * 2);
          ctx.fill();
        });

        // X轴标签
        ctx.fillStyle = '#999';
        ctx.font = '10px sans-serif';
        ctx.textAlign = 'center';
        points.forEach((point, index) => {
          if (index % 2 === 0 || iqTrend.length <= 6) {
            ctx.fillText(iqTrend[index].date, point.x, height - 8);
          }
        });
      });
  },

  loadHistory() {
    const history = storage.getTestHistory();
    const isEmpty = history.length === 0;

    if (isEmpty) {
      this.setData({ isEmpty: true });
      return;
    }

    // 最近10次趋势数据
    const iqTrend = history.slice(0, 10).reverse().map((h, i) => ({
      index: i + 1,
      iq: h.fullScaleIQ || 300,
      date: this.formatDateShort(h.saveTime || h.startTime)
    }));

    history.forEach(h => {
      if (!h.fullScaleIQ) {
        const tests = h.tests || {};
        const testResults = {};
        Object.keys(tests).forEach(key => {
          const rawScore = tests[key].rawScore || 0;
          testResults[key] = {
            rawScore: rawScore,
            scaledScore: scoring.rawToScaled(key, rawScore)
          };
        });
        h.fullScaleIQ = scoring.calculateFullScaleIQ(testResults);
      }
    });

    this.setData({
      history,
      isEmpty: false,
      iqTrend
    }, () => {
      this.drawTrendChart();
      this.loadStatsData();
    });
  },

  formatDateShort(isoString) {
    if (!isoString) return '';
    const d = new Date(isoString);
    return `${d.getMonth() + 1}/${d.getDate()}`;
  },

  formatDateYMD(isoString) {
    if (!isoString) return '';
    const d = new Date(isoString);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  },

  formatYearMonth(isoString) {
    if (!isoString) return '';
    const d = new Date(isoString);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  },

  getYear(isoString) {
    if (!isoString) return '';
    return new Date(isoString).getFullYear().toString();
  },

  // 格式化时长
  formatDuration(seconds) {
    if (!seconds) return '0秒';
    if (seconds < 60) return `${seconds}秒`;
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    if (secs === 0) return `${mins}分`;
    return `${mins}分${secs}秒`;
  },

  loadStatsData() {
    const { viewMode, currentYear, currentMonth, history } = this.data;

    if (viewMode === 'day') {
      // 按日视图：直接显示每日测试记录
      this.loadDailyRecords(history);
      return;
    }

    // 年/月视图：显示汇总统计
    let filteredHistory = history;
    if (viewMode === 'month' && currentYear) {
      filteredHistory = history.filter(h => this.getYear(h.saveTime || h.startTime) === currentYear);
    }

    const groups = this.groupByTime(filteredHistory, viewMode);
    const statsData = Object.keys(groups).sort().reverse().map(key => {
      const items = groups[key];
      const scores = items.map(h => h.fullScaleIQ || 100);
      const totalSeconds = items.reduce((sum, h) => sum + (h.duration || 0), 0);

      // 根据视图模式选择时间单位
      let totalTimeStr;
      if (viewMode === 'year') {
        totalTimeStr = this.formatDays(totalSeconds); // 每年以天为单位
      } else if (viewMode === 'month') {
        totalTimeStr = this.formatHours(totalSeconds); // 每月以小时为单位
      } else {
        totalTimeStr = this.formatMinutes(totalSeconds); // 每日以分钟为单位
      }

      return {
        key,
        label: this.getLabelByMode(key, viewMode),
        count: items.length,
        average: Math.round(scores.reduce((a, b) => a + b, 0) / scores.length),
        min: Math.min(...scores),
        max: Math.max(...scores),
        totalTimeStr
      };
    });

    const breadcrumb = [];
    if (currentYear) breadcrumb.push({ label: currentYear + '年', mode: 'year', value: currentYear });
    if (currentMonth) breadcrumb.push({ label: currentMonth + '月', mode: 'month', value: currentMonth });

    this.setData({ statsData, dailyRecords: [], breadcrumb });
  },

  // 加载每日记录
  loadDailyRecords(history) {
    const groups = {};
    history.forEach(h => {
      const dateKey = this.formatDateYMD(h.saveTime || h.startTime);
      if (!groups[dateKey]) groups[dateKey] = [];
      groups[dateKey].push(h);
    });

    const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    const dailyRecords = Object.keys(groups).sort().reverse().map(dateKey => {
      const records = groups[dateKey].map(h => {
        const d = new Date(h.saveTime || h.startTime);
        let modeText;
        let displayScore;
        if (h.mode === 'full') {
          modeText = '完整测评';
          displayScore = h.fullScaleIQ || 300;
        } else if (h.mode === 'quick') {
          modeText = '快速测评';
          displayScore = h.fullScaleIQ || 300;
        } else if (h.mode === 'dimension') {
          const testKeys = Object.keys(h.tests || {});
          const dimKey = testKeys.length > 0 ? scoring.getDimensionForTest(testKeys[0]) : '';
          modeText = dimKey ? scoring.getDimensionLabel(dimKey) + '测试' : '维度测试';
          const testResults = {};
          testKeys.forEach(key => {
            const rawScore = (h.tests[key] || {}).rawScore || 0;
            testResults[key] = { rawScore, scaledScore: scoring.rawToScaled(key, rawScore) };
          });
          const indexScores = scoring.calculateIndexScores(testResults);
          displayScore = dimKey ? (indexScores[dimKey] || 100) : 100;
        } else if (h.mode === 'pk') {
          const pkTypeMap = { full: '完整PK', quick: '快速PK', dimension: '维度PK' };
          modeText = pkTypeMap[h.pkType] || '脑力PK';
          displayScore = h.fullScaleIQ || 300;
        } else {
          const testKeys = Object.keys(h.tests || {});
          const testKey = testKeys[0] || '';
          modeText = testKey ? scoring.getTestLabel(testKey) : '单项测试';
          const rawScore = (h.tests[testKey] || {}).rawScore || 0;
          displayScore = scoring.rawToScaled(testKey, rawScore);
        }
        return {
          ...h,
          timeStr: `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`,
          modeText,
          displayScore,
          iqLevel: h.mode === 'single' || h.mode === 'dimension'
            ? scoring.getTestLevel(displayScore)
            : scoring.getIQLevel(displayScore),
          durationStr: this.formatDuration(h.duration || 0)
        };
      });

      const scores = records.map(r => r.displayScore || 300);
      const totalSeconds = records.reduce((sum, r) => sum + (r.duration || 0), 0);
      const d = new Date(dateKey);

      return {
        date: dateKey,
        dayLabel: `${d.getMonth() + 1}月${d.getDate()}日`,
        weekday: weekdays[d.getDay()],
        records,
        average: Math.round(scores.reduce((a, b) => a + b, 0) / scores.length),
        min: Math.min(...scores),
        max: Math.max(...scores),
        totalTime: Math.round(totalSeconds / 60), // 每日以分钟为单位
        totalTimeStr: this.formatMinutes(totalSeconds),
        expanded: this.data.expandedDays[dateKey] || false
      };
    });

    this.setData({ dailyRecords, statsData: [] });
  },

  // 格式化分钟为可读字符串
  formatMinutes(totalSeconds) {
    const mins = Math.round(totalSeconds / 60);
    if (mins < 60) return `${mins}分`;
    const hours = Math.floor(mins / 60);
    const remainingMins = mins % 60;
    if (remainingMins === 0) return `${hours}小时`;
    return `${hours}小时${remainingMins}分`;
  },

  // 格式化小时为可读字符串
  formatHours(totalSeconds) {
    const hours = Math.round(totalSeconds / 3600 * 10) / 10;
    if (hours < 24) return `${hours}小时`;
    const days = Math.floor(hours / 24);
    const remainingHours = Math.round(hours % 24 * 10) / 10;
    if (remainingHours === 0) return `${days}天`;
    return `${days}天${remainingHours}小时`;
  },

  // 格式化天为可读字符串
  formatDays(totalSeconds) {
    const days = Math.round(totalSeconds / 86400 * 10) / 10;
    return `${days}天`;
  },

  groupByTime(history, mode) {
    const groups = {};
    history.forEach(h => {
      const time = h.saveTime || h.startTime;
      let key;
      if (mode === 'year') {
        key = this.getYear(time);
      } else if (mode === 'month') {
        key = this.formatYearMonth(time);
      } else {
        key = this.formatDateYMD(time);
      }
      if (!groups[key]) groups[key] = [];
      groups[key].push(h);
    });
    return groups;
  },

  getLabelByMode(key, mode) {
    if (mode === 'year') return key + '年';
    if (mode === 'month') {
      const [year, month] = key.split('-');
      return year + '年' + month + '月';
    }
    const [year, month, day] = key.split('-');
    return month + '月' + day + '日';
  },

  onSwitchMode(e) {
    const mode = e.currentTarget.dataset.mode;
    this.setData({
      viewMode: mode,
      currentYear: mode === 'year' ? null : this.data.currentYear,
      currentMonth: mode === 'day' ? this.data.currentMonth : null
    }, () => {
      this.loadStatsData();
    });
  },

  onStatItemTap(e) {
    const { index } = e.currentTarget.dataset;
    const item = this.data.statsData[index];
    if (!item) return;

    const { viewMode } = this.data;
    if (viewMode === 'year') {
      this.setData({
        viewMode: 'month',
        currentYear: item.key
      }, () => this.loadStatsData());
    } else if (viewMode === 'month') {
      const [year, month] = item.key.split('-');
      this.setData({
        viewMode: 'day',
        currentYear: year,
        currentMonth: month
      }, () => this.loadStatsData());
    }
  },

  onBreadcrumbTap(e) {
    const { mode } = e.currentTarget.dataset;
    if (mode === 'root') {
      this.setData({
        viewMode: 'year',
        currentYear: null,
        currentMonth: null
      }, () => this.loadStatsData());
    } else if (mode === 'year') {
      this.setData({
        viewMode: 'month',
        currentMonth: null
      }, () => this.loadStatsData());
    }
  },

  // 展开/收起每日记录
  onToggleDaily(e) {
    const { date } = e.currentTarget.dataset;
    const expandedDays = { ...this.data.expandedDays };
    expandedDays[date] = !expandedDays[date];
    this.setData({ expandedDays });

    // 更新dailyRecords中的expanded状态
    const dailyRecords = this.data.dailyRecords.map(item => ({
      ...item,
      expanded: item.date === date ? !item.expanded : item.expanded
    }));
    this.setData({ dailyRecords });
  },

  onViewDetail(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({ url: `/pages/result/result?id=${id}` });
  },

  async onDeleteItem(e) {
    const id = e.currentTarget.dataset.id;
    const confirmed = await util.showConfirm('确认删除', '确定要删除这条测评记录吗？');
    if (confirmed) {
      storage.deleteTestResult(id);
      this.loadHistory();
      util.showToast('已删除');
    }
  },

  async onClearAll() {
    const confirmed = await util.showConfirm('清空记录', '确定要清空所有测评记录吗？此操作不可恢复。');
    if (confirmed) {
      storage.clearAllHistory();
      this.loadHistory();
      util.showToast('已清空');
    }
  },

  onShareAppMessage() {
    return {
      title: '智趣测评 - 追踪你的认知进步',
      path: '/pages/index/index'
    };
  }
});
