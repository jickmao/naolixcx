const storage = require('../../utils/storage.js');
const scoring = require('../../utils/scoring.js');
const util = require('../../utils/util.js');

Page({
  data: {
    profile: null,
    settings: {
      soundEnabled: true,
      vibrationEnabled: true,
      anonymousMode: true
    },
    aboutVisible: false,
    version: '1.0.0'
  },

  onShow() {
    this.loadData();
  },

  loadData() {
    let profile = storage.getUserProfile();
    const settings = storage.getSettings();

    const history = storage.getTestHistory() || [];
    let bestIQ = 0;
    history.forEach(h => {
      if (h.mode === 'full' || h.mode === 'quick' || h.mode === 'pk') {
        const iq = h.fullScaleIQ || 300;
        if (iq > bestIQ) bestIQ = iq;
      }
    });
    if (bestIQ > 0) {
      profile.bestIQ = bestIQ;
      storage.saveUserProfile(profile);
    }

    this.setData({ profile, settings });
  },

  onToggleSound() {
    const settings = { ...this.data.settings, soundEnabled: !this.data.settings.soundEnabled };
    storage.saveSettings(settings);
    this.setData({ settings });
  },

  onToggleVibration() {
    const settings = { ...this.data.settings, vibrationEnabled: !this.data.settings.vibrationEnabled };
    storage.saveSettings(settings);
    this.setData({ settings });
  },

  onToggleAnonymous() {
    const settings = { ...this.data.settings, anonymousMode: !this.data.settings.anonymousMode };
    storage.saveSettings(settings);
    this.setData({ settings });
  },

  onShowAbout() {
    this.setData({ aboutVisible: !this.data.aboutVisible });
  },

  async onResetData() {
    const confirmed = await util.showConfirm('重置数据', '确定要清除所有数据吗？包括测评记录和个人设置，此操作不可恢复。');
    if (confirmed) {
      storage.clearAllHistory();
      storage.saveUserProfile({
        nickname: '',
        avatar: '',
        totalTests: 0,
        bestIQ: 0,
        streakDays: 0,
        lastTestDate: null
      });
      this.loadData();
      util.showToast('数据已重置');
    }
  },

  onFeedback() {
    wx.navigateToMiniProgram({
      appId: '',
      fail: () => {
        util.showToast('请通过公众号反馈');
      }
    });
  },

  onShareAppMessage() {
    return {
      title: '智趣测评 - 发现你的认知潜能',
      path: '/pages/index/index'
    };
  }
});
