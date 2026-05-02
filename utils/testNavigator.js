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

const getNextTestPath = (currentTestKey, mode) => {
  let sequence;
  if (mode === 'full') {
    sequence = wx.getStorageSync('fullTestSequence') || ALL_TESTS.map(t => t.key);
  } else if (mode === 'quick') {
    sequence = wx.getStorageSync('quickTestSequence') || [];
  } else if (mode === 'dimension') {
    sequence = wx.getStorageSync('dimensionTestSequence') || [];
  } else if (mode === 'pk') {
    sequence = wx.getStorageSync('pkTestSequence') || [];
  } else {
    return null;
  }

  const currentIndex = sequence.indexOf(currentTestKey);
  if (currentIndex === -1 || currentIndex >= sequence.length - 1) {
    return null;
  }

  const nextKey = sequence[currentIndex + 1];
  const nextTest = ALL_TESTS.find(t => t.key === nextKey);
  return nextTest ? nextTest.path : null;
};

const navigateNext = (currentTestKey, app) => {
  const session = app.getCurrentSession();
  if (!session || session.mode === 'single') {
    const result = app.finishTestSession();
    if (result) {
      wx.redirectTo({ url: `/pages/result/result?id=${result.id}` });
    }
    return;
  }

  const nextPath = getNextTestPath(currentTestKey, session.mode);
  if (nextPath) {
    wx.redirectTo({ url: nextPath });
  } else {
    const result = app.finishTestSession();
    if (result) {
      wx.redirectTo({ url: `/pages/result/result?id=${result.id}` });
    }
  }
};

module.exports = {
  getNextTestPath,
  navigateNext
};
