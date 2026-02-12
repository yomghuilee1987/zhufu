const fs = require('fs');
const path = require('path');
const { STATIC_BLESSINGS, generateDynamicBlessing } = require('./blessings_data.js');

// 模拟云函数环境
const cloud = {
    DYNAMIC_CURRENT_ENV: 'local-env',
    init: () => console.log('Cloud init'),
    getWXContext: () => ({ OPENID: 'mock-openid' })
};

// 直接引入 index.js 中的 main 函数逻辑
// 由于 index.js 引用了 wx-server-sdk，我们在本地环境无法直接 require index.js
// 除非我们 mock 模块加载。
// 更简单的方法是：直接测试 blessings_data.js 的生成逻辑，或者
// 构造一个简单的 wrapper 来测试核心逻辑。

console.log("=== 开始本地祝福语生成测试 ===");

// 模拟 index.js 中的 pickFromLibrary 逻辑
function mockPickFromLibrary(length, openid, name, relation) {
    const targetLength = length || 'normal';

    // 1. 尝试从静态精选库获取 (70% 概率)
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

        if (!candidateList || candidateList.length === 0) {
            candidateList = categoryMap['_default'] || [];
            if (candidateList.length === 0) {
                candidateList = Object.values(categoryMap).flat();
            }
        }

        if (candidateList && candidateList.length > 0) {
            const randomIndex = Math.floor(Math.random() * candidateList.length);
            let template = candidateList[randomIndex];

            let defaultTarget = '您';
            if (subCategoryKey === '爱人') defaultTarget = '亲爱的';
            if (subCategoryKey === '朋友') defaultTarget = '好友';
            if (subCategoryKey === '领导') defaultTarget = '您';

            const finalTarget = name || defaultTarget;
            return template.replace(/\{target\}/g, finalTarget);
        }
    }

    // 2. 动态生成模式
    return generateDynamicBlessing(targetLength, name, relation);
}

// Test Cases
const testCases = [
    { name: "张三", relation: "领导", length: "normal" },
    { name: "", relation: "爱人", length: "normal" }, // 测试默认称呼
    { name: "李四", relation: "朋友", length: "short" },
    { name: "王五", relation: "同事", length: "long" }
];

testCases.forEach((tc, index) => {
    console.log(`\n--- 测试用例 ${index + 1}: ${JSON.stringify(tc)} ---`);
    const result = mockPickFromLibrary(tc.length, 'mock-openid', tc.name, tc.relation);
    console.log(`生成结果: ${result}`);
});

console.log("\n=== 测试结束 ===");
