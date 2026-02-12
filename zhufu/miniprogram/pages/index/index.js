// index.js
const app = getApp();

// 广告实例（页面级变量）
let interstitialAd = null;
let videoAd = null;

Page({
  data: {
    formData: {
      name: '',
      relation: [], // 改为数组，支持多选
      event: '',
      style: 50,
      length: 'normal' // 默认标准长度
    },
    relations: ['长辈', '领导', '同事', '朋友', '爱人'],
    showModal: false,
    blessingResult: '',
    userCount: '0',
    freeCount: 3 // 免费获取次数
  },

  // 分享给朋友
  onShareAppMessage() {
    return {
      title: '🧧 见字如面：这里的马年祝福语太绝了，你也来试试！',
      path: '/pages/index/index'
    };
  },

  // 分享到朋友圈
  onShareTimeline() {
    return {
      title: '见字如面：我的马年专属祝福精选库'
    };
  },

  onLoad: function () {
    // 随机祝福统计数
    const min = 100000;
    const max = 9999999;
    const randomCount = Math.floor(Math.random() * (max - min + 1)) + min;
    this.setData({
      userCount: randomCount.toLocaleString()
    });

    // 初始化插屏广告
    if (wx.createInterstitialAd) {
      interstitialAd = wx.createInterstitialAd({
        adUnitId: 'adunit-interstitial' // 替换为真实广告单元ID
      });
      interstitialAd.onLoad(() => {
        console.log('插屏广告加载成功');
      });
      interstitialAd.onError((err) => {
        console.error('插屏广告加载失败:', err);
      });
    }

    // 初始化激励视频广告
    if (wx.createRewardedVideoAd) {
      videoAd = wx.createRewardedVideoAd({
        adUnitId: 'adunit-video' // 替换为真实广告单元ID
      });
      videoAd.onLoad(() => {
        console.log('激励视频加载成功');
      });
      videoAd.onError((err) => {
        console.error('激励视频加载失败:', err);
      });
      // 监听视频关闭事件
      videoAd.onClose((res) => {
        if (res && res.isEnded) {
          // 用户看完视频，奖励次数
          this.setData({ freeCount: 3 });
          wx.showToast({
            title: '获取成功！',
            icon: 'success'
          });
          // 自动继续获取
          this.pickBlessing();
        } else {
          wx.showToast({
            title: '需要看完才能获取次数哦',
            icon: 'none'
          });
        }
      });
    }
  },

  // 输入对方称呼
  onNameInput(e) {
    this.setData({
      'formData.name': e.detail.value
    });
  },

  // 选择关系标签 (多选逻辑)
  toggleRelation(e) {
    const { value } = e.currentTarget.dataset;
    let relation = this.data.formData.relation || [];

    if (relation.indexOf(value) > -1) {
      relation = relation.filter(item => item !== value);
    } else {
      relation.push(value);
    }

    this.setData({
      'formData.relation': relation
    });
  },

  // 选择祝福长度
  selectLength(e) {
    const { value } = e.currentTarget.dataset;
    this.setData({
      'formData.length': value
    });
  },

  // 输入夸夸事迹
  onEventInput(e) {
    this.setData({
      'formData.event': e.detail.value
    });
  },

  // 调整语气风格
  onStyleChange(e) {
    this.setData({
      'formData.style': e.detail.value
    });
  },

  // 关闭弹窗 (触发插屏广告)
  closeModal() {
    this.setData({
      showModal: false
    });
    // 展示插屏广告
    if (interstitialAd) {
      interstitialAd.show().catch((err) => {
        console.log('插屏广告展示失败:', err);
      });
    }
  },

  // 复制祝福语
  copyBlessing() {
    wx.setClipboardData({
      data: this.data.blessingResult,
      success: () => {
        wx.showToast({
          title: '已复制到剪贴板',
          icon: 'success'
        });
      }
    });
  },

  // 获取按钮点击 (拦截逻辑)
  onGenerate() {
    const { name, relation } = this.data.formData;

    // 表单校验
    // if (!name) { ... } Removed for anonymous support


    if (relation.length === 0) {
      wx.showToast({
        title: '请至少选择一个关系',
        icon: 'none'
      });
      return;
    }

    // 检查免费次数
    if (this.data.freeCount > 0) {
      // 有免费次数，消耗一次并获取
      this.setData({
        freeCount: this.data.freeCount - 1
      });
      this.pickBlessing();
    } else {
      // 无免费次数，弹出激励视频
      wx.showModal({
        title: '免费次数已用完',
        content: '看一段短视频即可获取 3 次新机会！',
        confirmText: '看视频',
        cancelText: '取消',
        success: (res) => {
          if (res.confirm) {
            // 用户选择看视频
            if (videoAd) {
              videoAd.show().catch(() => {
                // 广告加载失败，降级允许获取
                videoAd.load().then(() => videoAd.show()).catch((err) => {
                  console.error('激励视频展示失败:', err);
                  wx.showToast({
                    title: '广告加载失败，本次免费赠送',
                    icon: 'none'
                  });
                  this.setData({ freeCount: 1 });
                  this.pickBlessing();
                });
              });
            } else {
              // 广告组件不支持，降级
              wx.showToast({
                title: '广告不可用，已赠送次数',
                icon: 'none'
              });
              this.setData({ freeCount: 1 });
              this.pickBlessing();
            }
          }
        }
      });
    }
  },

  // 实际获取祝福语的函数
  pickBlessing() {
    wx.showLoading({
      title: '正在送出祝福...',
      mask: true
    });

    wx.cloud.callFunction({
      name: 'generateBlessing',
      data: {
        name: this.data.formData.name,
        relation: this.data.formData.relation.join(', '),
        event_detail: this.data.formData.event,
        style: this.data.formData.style,
        length: this.data.formData.length
      }
    }).then(res => {
      wx.hideLoading();
      console.log('云函数调用成功:', res);

      if (res.result && res.result.success) {
        this.setData({
          blessingResult: res.result.result,
          showModal: true
        });
      } else {
        wx.showToast({
          title: '获取失败，请重试',
          icon: 'none'
        });
        console.error('获取失败:', res.result);
      }
    }).catch(err => {
      wx.hideLoading();
      console.error('云函数调用异常:', err);
      wx.showToast({
        title: '网络开小差了',
        icon: 'none'
      });
    });
  }
});
