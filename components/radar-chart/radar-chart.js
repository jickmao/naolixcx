Component({
  properties: {
    values: {
      type: Array,
      value: [0, 0, 0, 0]
    },
    labels: {
      type: Array,
      value: ['言语理解', '知觉推理', '工作记忆', '处理速度']
    },
    maxValue: {
      type: Number,
      value: 160
    },
    size: {
      type: Number,
      value: 300
    }
  },

  data: {
    polygonPath: 'polygon(50% 50%, 50% 50%, 50% 50%, 50% 50%)'
  },

  observers: {
    'values': function(val) {
      this.updatePolygon();
    }
  },

  lifetimes: {
    attached() {
      this.updatePolygon();
    }
  },

  methods: {
    updatePolygon() {
      const values = this.data.values || [0, 0, 0, 0];
      const maxValue = this.data.maxValue || 160;
      
      // 计算四个方向的百分比 (上、右、下、左)
      // CSS polygon: 从顶部开始顺时针
      const top = 50 - ((values[0] || 0) / maxValue) * 50;
      const right = 50 + ((values[1] || 0) / maxValue) * 50;
      const bottom = 50 + ((values[2] || 0) / maxValue) * 50;
      const left = 50 - ((values[3] || 0) / maxValue) * 50;
      
      const polygonPath = `polygon(50% ${top}%, ${right}% 50%, 50% ${bottom}%, ${left}% 50%)`;
      
      this.setData({ polygonPath });
    }
  }
});
