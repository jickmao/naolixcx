const HISTORY_KEY = 'testHistory';
const PROFILE_KEY = 'userProfile';
const SETTINGS_KEY = 'appSettings';
const PK_DATA_KEY = 'pkData';
const LEADERBOARD_KEY = 'leaderboard';

const getTestHistory = () => {
  return wx.getStorageSync(HISTORY_KEY) || [];
};

const saveTestResult = (result) => {
  const history = getTestHistory();
  history.unshift({
    ...result,
    id: result.id || Date.now().toString(36) + Math.random().toString(36).substr(2),
    saveTime: new Date().toISOString()
  });
  if (history.length > 50) {
    history.pop();
  }
  wx.setStorageSync(HISTORY_KEY, history);
  return result;
};

const deleteTestResult = (id) => {
  const history = getTestHistory();
  const filtered = history.filter(h => h.id !== id);
  wx.setStorageSync(HISTORY_KEY, filtered);
};

const clearAllHistory = () => {
  wx.setStorageSync(HISTORY_KEY, []);
};

const getLatestResult = () => {
  const history = getTestHistory();
  return history.length > 0 ? history[0] : null;
};

const getResultsByDimension = (dimension) => {
  const history = getTestHistory();
  return history.filter(h => h.dimension === dimension);
};

const getUserProfile = () => {
  return wx.getStorageSync(PROFILE_KEY) || {
    nickname: '',
    avatar: '',
    totalTests: 0,
    bestIQ: 0,
    streakDays: 0,
    lastTestDate: null
  };
};

const saveUserProfile = (profile) => {
  wx.setStorageSync(PROFILE_KEY, profile);
};

const updateUserStats = (newIQ, mode) => {
  const profile = getUserProfile();
  profile.totalTests = (profile.totalTests || 0) + 1;
  if ((mode === 'full' || mode === 'quick' || mode === 'pk') && newIQ > (profile.bestIQ || 0)) {
    profile.bestIQ = newIQ;
  }
  const today = new Date().toDateString();
  if (profile.lastTestDate) {
    const lastDate = new Date(profile.lastTestDate).toDateString();
    if (lastDate !== today) {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      if (lastDate === yesterday.toDateString()) {
        profile.streakDays = (profile.streakDays || 0) + 1;
      } else {
        profile.streakDays = 1;
      }
    }
  } else {
    profile.streakDays = 1;
  }
  profile.lastTestDate = new Date().toISOString();
  saveUserProfile(profile);
  return profile;
};

const getSettings = () => {
  return wx.getStorageSync(SETTINGS_KEY) || {
    soundEnabled: true,
    vibrationEnabled: true,
    anonymousMode: true
  };
};

const saveSettings = (settings) => {
  wx.setStorageSync(SETTINGS_KEY, settings);
};

const savePKResult = (pkId, result) => {
  const pkData = wx.getStorageSync(PK_DATA_KEY) || {};
  if (!pkData[pkId]) {
    pkData[pkId] = [];
  }
  if (!Array.isArray(pkData[pkId])) {
    pkData[pkId] = [pkData[pkId]];
  }
  const exists = pkData[pkId].findIndex(r => r.userId === result.userId);
  if (exists >= 0) {
    pkData[pkId][exists] = { ...result, saveTime: new Date().toISOString() };
  } else {
    pkData[pkId].push({ ...result, saveTime: new Date().toISOString() });
  }
  wx.setStorageSync(PK_DATA_KEY, pkData);
};

const getPKResult = (pkId) => {
  const pkData = wx.getStorageSync(PK_DATA_KEY) || {};
  return pkData[pkId] || null;
};

const getPKResults = (pkId) => {
  const pkData = wx.getStorageSync(PK_DATA_KEY) || {};
  const entry = pkData[pkId];
  if (!entry) return [];
  if (Array.isArray(entry)) return entry;
  return [entry];
};

const addToLeaderboard = (entry) => {
  const leaderboard = wx.getStorageSync(LEADERBOARD_KEY) || [];

  if (entry.fromShare) {
    const exists = leaderboard.find(e =>
      e.iq === entry.iq && e.timestamp === entry.timestamp
    );
    if (exists) return;

    leaderboard.push({
      ...entry,
      userId: 'shared_' + Date.now().toString(36) + Math.random().toString(36).substr(2, 4)
    });
  } else {
    const userId = wx.getStorageSync('leaderboard_userId') || Date.now().toString(36) + Math.random().toString(36).substr(2, 6);
    wx.setStorageSync('leaderboard_userId', userId);

    leaderboard.push({
      ...entry,
      userId,
      timestamp: entry.timestamp || new Date().toISOString()
    });
  }

  leaderboard.sort((a, b) => b.iq - a.iq);

  if (leaderboard.length > 500) {
    leaderboard.length = 500;
  }

  wx.setStorageSync(LEADERBOARD_KEY, leaderboard);
};

const getLeaderboard = (period) => {
  const leaderboard = wx.getStorageSync(LEADERBOARD_KEY) || [];
  const now = new Date();
  let cutoff;

  if (period === 'day') {
    cutoff = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  } else if (period === 'week') {
    const day = now.getDay() || 7;
    cutoff = new Date(now.getFullYear(), now.getMonth(), now.getDate() - day + 1);
  } else if (period === 'month') {
    cutoff = new Date(now.getFullYear(), now.getMonth(), 1);
  } else {
    cutoff = new Date(now.getFullYear(), 0, 1);
  }

  const filtered = leaderboard.filter(e => new Date(e.timestamp) >= cutoff);

  const uniqueMap = {};
  filtered.forEach(e => {
    if (!uniqueMap[e.userId] || e.iq > uniqueMap[e.userId].iq) {
      uniqueMap[e.userId] = e;
    }
  });

  const unique = Object.values(uniqueMap).sort((a, b) => b.iq - a.iq);
  return unique.slice(0, 100);
};

const getMyRank = (period) => {
  const userId = wx.getStorageSync('leaderboard_userId');
  if (!userId) return -1;
  const lb = getLeaderboard(period);
  const idx = lb.findIndex(e => e.userId === userId);
  return idx >= 0 ? idx + 1 : -1;
};

module.exports = {
  getTestHistory,
  saveTestResult,
  deleteTestResult,
  clearAllHistory,
  getLatestResult,
  getResultsByDimension,
  getUserProfile,
  saveUserProfile,
  updateUserStats,
  getSettings,
  saveSettings,
  savePKResult,
  getPKResult,
  getPKResults,
  addToLeaderboard,
  getLeaderboard,
  getMyRank
};
