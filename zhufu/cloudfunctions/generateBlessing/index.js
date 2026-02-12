const cloud = require('wx-server-sdk');
const { STATIC_BLESSINGS, generateDynamicBlessing } = require('./blessings_data.js');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

// 用于存储用户上次获取的祝福索引（内存缓存，简单避免连续重复）
const userLastBlessingIndex = {};

/**
 * 从词库中获取祝福语 (混合模式：静态精选 + 动态生成)
 */
function pickFromLibrary(length, openid, name, relation) {
  const targetLength = length || 'normal';

  // 1. 尝试从静态精选库获取 (70% 概率)
  // 这样保证用户大部分时间看到的是高质量的人工文案
  if (Math.random() < 0.7) {
    const categoryMap = STATIC_BLESSINGS[targetLength] || STATIC_BLESSINGS['normal'];

    // 关系匹配逻辑
    const relations = (relation || '').split(/[,，\s]+/);
    let subCategoryKey = '_default';
    if (relations.some(r => r.includes('爱人') || r.includes('伴侣'))) subCategoryKey = '爱人';
    else if (relations.some(r => r.includes('领导') || r.includes('老板'))) subCategoryKey = '领导';
    else if (relations.some(r => r.includes('长辈') || r.includes('父母'))) subCategoryKey = '长辈';
    else if (relations.some(r => r.includes('客户') || r.includes('合作'))) subCategoryKey = '客户';
    else if (relations.some(r => r.includes('朋友') || r.includes('闺蜜') || r.includes('兄弟'))) subCategoryKey = '朋友';
    else if (relations.some(r => r.includes('同事'))) subCategoryKey = '同事';

    let candidateList = categoryMap[subCategoryKey];

    // 降级策略
    if (!candidateList || candidateList.length === 0) {
      candidateList = categoryMap['_default'] || [];
      if (candidateList.length === 0) {
        // 再次降级：使用所有分类的并集
        candidateList = Object.values(categoryMap).flat();
      }
    }

    if (candidateList && candidateList.length > 0) {
      // 随机抽取 (带简单去重)
      const listKey = `${openid}_${targetLength}_${subCategoryKey}`;
      const lastIndex = userLastBlessingIndex[listKey];

      let randomIndex;
      let attempts = 0;
      do {
        randomIndex = Math.floor(Math.random() * candidateList.length);
        attempts++;
      } while (randomIndex === lastIndex && attempts < 5 && candidateList.length > 1);

      userLastBlessingIndex[listKey] = randomIndex;
      let template = candidateList[randomIndex];

      // 替换 {target}
      let defaultTarget = '您';
      if (subCategoryKey === '爱人') defaultTarget = '亲爱的';
      if (subCategoryKey === '朋友') defaultTarget = '好友';
      if (subCategoryKey === '领导') defaultTarget = '您';

      const finalTarget = name || defaultTarget;
      return template.replace(/\{target\}/g, finalTarget);
    }
  }

  // 2. 动态生成模式 (30% 概率 或 静态库为空时兜底)
  // 通过算法组合生成，理论上有数万种变化，满足"海量"需求
  return generateDynamicBlessing(targetLength, name, relation);
}

exports.main = async (event, context) => {
  const { name, relation, length } = event;
  const { OPENID } = cloud.getWXContext();

  try {
    // 直接从本地混合库（静态+动态）中获取祝福语
    // 完全移除外部 API 调用，符合小程序审核规范
    const blessing = pickFromLibrary(length, OPENID, name, relation);

    return {
      success: true,
      result: blessing,
      isBackup: false
    };
  } catch (error) {
    console.error('生成失败:', error);
    return {
      success: false,
      error: error.message,
      result: "马年大吉！祝您万事如意，身体健康！" // 终极兜底
    };
  }
};