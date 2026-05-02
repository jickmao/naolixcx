const formatTime = date => {
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const hour = date.getHours();
  const minute = date.getMinutes();
  return `${[year, month, day].map(formatNumber).join('-')} ${[hour, minute].map(formatNumber).join(':')}`;
};

const formatDate = date => {
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const day = date.getDate();
  return `${[year, month, day].map(formatNumber).join('-')}`;
};

const formatNumber = n => {
  n = n.toString();
  return n[1] ? n : `0${n}`;
};

const generateId = () => {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
};

const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

const showToast = (title, icon = 'none') => {
  wx.showToast({ title, icon, duration: 2000 });
};

const showConfirm = (title, content) => {
  return new Promise((resolve) => {
    wx.showModal({
      title,
      content,
      success: (res) => resolve(res.confirm)
    });
  });
};

const vibrateShort = () => {
  const settings = wx.getStorageSync('appSettings');
  if (settings && settings.vibrationEnabled) {
    wx.vibrateShort({ type: 'light' });
  }
};

const vibrateLong = () => {
  const settings = wx.getStorageSync('appSettings');
  if (settings && settings.vibrationEnabled) {
    wx.vibrateLong();
  }
};

const formatRelativeTime = (date) => {
  const now = new Date();
  const target = new Date(date);
  const diff = now - target;
  const minute = 60 * 1000;
  const hour = 60 * minute;
  const day = 24 * hour;
  if (diff < minute) return '刚刚';
  if (diff < hour) return Math.floor(diff / minute) + '分钟前';
  if (diff < day) return Math.floor(diff / hour) + '小时前';
  if (diff < 7 * day) return Math.floor(diff / day) + '天前';
  return formatDate(target);
};

const shuffleArray = (arr) => {
  const shuffled = [...arr];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
};

const clamp = (value, min, max) => {
  return Math.min(Math.max(value, min), max);
};

module.exports = {
  formatTime,
  formatDate,
  formatNumber,
  generateId,
  delay,
  showToast,
  showConfirm,
  vibrateShort,
  vibrateLong,
  formatRelativeTime,
  shuffleArray,
  clamp
};
