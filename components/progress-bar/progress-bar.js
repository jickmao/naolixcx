Component({
  properties: {
    percent: {
      type: Number,
      value: 0
    },
    height: {
      type: Number,
      value: 12
    },
    color: {
      type: String,
      value: '#6C5CE7'
    },
    bgColor: {
      type: String,
      value: '#F0F0F0'
    },
    showText: {
      type: Boolean,
      value: true
    },
    animated: {
      type: Boolean,
      value: true
    }
  },

  data: {
    width: '0%'
  },

  observers: {
    'percent': function(val) {
      const percent = Math.min(Math.max(val, 0), 100);
      this.setData({
        width: percent + '%'
      });
    }
  },

  lifetimes: {
    attached() {
      const percent = Math.min(Math.max(this.data.percent, 0), 100);
      this.setData({ width: percent + '%' });
    }
  }
});
