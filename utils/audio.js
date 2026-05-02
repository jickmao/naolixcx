const AUDIO_URLS = {
  bgm: 'https://music.163.com/song/media/outer/url?id=1293886119.mp3',
  tick: 'https://www.soundjay.com/clock/clock-ticking-1.mp3',
  correct: 'https://www.soundjay.com/buttons/button-3.mp3',
  wrong: 'https://www.soundjay.com/buttons/button-10.mp3',
  finish: 'https://www.soundjay.com/misc/small-bell-ring-01a.mp3'
};

let bgmPlayer = null;
let tickPlayer = null;

const playBGM = () => {
  if (!bgmPlayer) {
    bgmPlayer = wx.createInnerAudioContext();
    bgmPlayer.src = AUDIO_URLS.bgm;
    bgmPlayer.loop = true;
    bgmPlayer.volume = 0.3;
    bgmPlayer.onError((err) => {
      console.log('BGM播放失败:', err);
    });
  }
  bgmPlayer.play();
};

const stopBGM = () => {
  if (bgmPlayer) {
    bgmPlayer.stop();
    bgmPlayer.destroy();
    bgmPlayer = null;
  }
};

const pauseBGM = () => {
  if (bgmPlayer) {
    bgmPlayer.pause();
  }
};

const resumeBGM = () => {
  if (bgmPlayer) {
    bgmPlayer.play();
  }
};

const playTick = () => {
  if (!tickPlayer) {
    tickPlayer = wx.createInnerAudioContext();
    tickPlayer.src = AUDIO_URLS.tick;
    tickPlayer.loop = true;
    tickPlayer.volume = 0.5;
  }
  tickPlayer.play();
};

const stopTick = () => {
  if (tickPlayer) {
    tickPlayer.stop();
    tickPlayer.destroy();
    tickPlayer = null;
  }
};

const playCorrect = () => {
  const player = wx.createInnerAudioContext();
  player.src = AUDIO_URLS.correct;
  player.volume = 0.5;
  player.onEnded(() => {
    player.destroy();
  });
  player.play();
};

const playWrong = () => {
  const player = wx.createInnerAudioContext();
  player.src = AUDIO_URLS.wrong;
  player.volume = 0.5;
  player.onEnded(() => {
    player.destroy();
  });
  player.play();
};

const playFinish = () => {
  const player = wx.createInnerAudioContext();
  player.src = AUDIO_URLS.finish;
  player.volume = 0.6;
  player.onEnded(() => {
    player.destroy();
  });
  player.play();
};

module.exports = {
  playBGM,
  stopBGM,
  pauseBGM,
  resumeBGM,
  playTick,
  stopTick,
  playCorrect,
  playWrong,
  playFinish
};
