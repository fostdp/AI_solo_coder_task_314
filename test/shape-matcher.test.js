const assert = require('assert');

class ShapeMatcher {
  distance(p1, p2) {
    return Math.sqrt((p1.x - p2.x) ** 2 + (p1.y - p2.y) ** 2);
  }

  resample(points, numPoints = 50) {
    if (points.length < 2) return points;
    
    let totalLength = 0;
    for (let i = 1; i < points.length; i++) {
      totalLength += this.distance(points[i - 1], points[i]);
    }
    
    const interval = totalLength / (numPoints - 1);
    const result = [points[0]];
    let currentDist = 0;
    
    for (let i = 1; i < points.length; i++) {
      const dist = this.distance(points[i - 1], points[i]);
      
      while (currentDist + dist >= interval && result.length < numPoints) {
        const ratio = (interval - currentDist) / dist;
        result.push({
          x: points[i - 1].x + ratio * (points[i].x - points[i - 1].x),
          y: points[i - 1].y + ratio * (points[i].y - points[i - 1].y)
        });
        currentDist = 0;
      }
      currentDist += dist;
    }
    
    while (result.length < numPoints) {
      result.push({ ...points[points.length - 1] });
    }
    
    return result;
  }

  normalize(points) {
    if (points.length === 0) return points;
    
    let minX = Infinity, minY = Infinity;
    let maxX = -Infinity, maxY = -Infinity;
    
    for (const p of points) {
      minX = Math.min(minX, p.x);
      minY = Math.min(minY, p.y);
      maxX = Math.max(maxX, p.x);
      maxY = Math.max(maxY, p.y);
    }
    
    const width = maxX - minX || 1;
    const height = maxY - minY || 1;
    const scale = Math.max(width, height);
    
    return points.map(p => ({
      x: (p.x - minX) / scale,
      y: (p.y - minY) / scale
    }));
  }

  dtw(stroke1, stroke2) {
    const n = stroke1.length;
    const m = stroke2.length;
    const dp = Array(n + 1).fill(null).map(() => Array(m + 1).fill(Infinity));
    dp[0][0] = 0;
    
    for (let i = 1; i <= n; i++) {
      for (let j = 1; j <= m; j++) {
        const cost = this.distance(stroke1[i - 1], stroke2[j - 1]);
        dp[i][j] = cost + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
      }
    }
    
    return dp[n][m] / Math.max(n, m);
  }

  angleDifference(stroke1, stroke2) {
    if (stroke1.length < 2 || stroke2.length < 2) return 0;
    
    const getAngle = (stroke) => {
      const dx = stroke[stroke.length - 1].x - stroke[0].x;
      const dy = stroke[stroke.length - 1].y - stroke[0].y;
      return Math.atan2(dy, dx);
    };
    
    let diff = Math.abs(getAngle(stroke1) - getAngle(stroke2));
    if (diff > Math.PI) diff = 2 * Math.PI - diff;
    return diff;
  }

  lengthRatio(stroke1, stroke2) {
    const getLength = (stroke) => {
      let length = 0;
      for (let i = 1; i < stroke.length; i++) {
        length += this.distance(stroke[i - 1], stroke[i]);
      }
      return length;
    };
    
    const len1 = getLength(stroke1);
    const len2 = getLength(stroke2);
    if (len1 === 0 || len2 === 0) return 1;
    
    return Math.min(len1, len2) / Math.max(len1, len2);
  }

  positionMatch(stroke1, stroke2) {
    const center = (stroke) => {
      let sumX = 0, sumY = 0;
      for (const p of stroke) {
        sumX += p.x;
        sumY += p.y;
      }
      return { x: sumX / stroke.length, y: sumY / stroke.length };
    };
    
    const c1 = center(stroke1);
    const c2 = center(stroke2);
    const dist = this.distance(c1, c2);
    const maxDist = 0.7;
    
    return Math.max(0, 1 - dist / maxDist);
  }

  relativePosition(userStroke, allUserStrokes, refStroke, allRefStrokes) {
    const center = (stroke) => {
      let sumX = 0, sumY = 0;
      for (const p of stroke) {
        sumX += p.x;
        sumY += p.y;
      }
      return { x: sumX / stroke.length, y: sumY / stroke.length };
    };
    
    const userCenter = center(userStroke);
    const refCenter = center(refStroke);
    
    const getBoundingBox = (strokes) => {
      let minX = Infinity, minY = Infinity;
      let maxX = -Infinity, maxY = -Infinity;
      for (const stroke of strokes) {
        for (const p of stroke) {
          minX = Math.min(minX, p.x);
          minY = Math.min(minY, p.y);
          maxX = Math.max(maxX, p.x);
          maxY = Math.max(maxY, p.y);
        }
      }
      return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY };
    };
    
    const userBox = getBoundingBox(allUserStrokes);
    const refBox = getBoundingBox(allRefStrokes);
    
    const userRelX = userBox.width > 0 ? (userCenter.x - userBox.minX) / userBox.width : 0.5;
    const userRelY = userBox.height > 0 ? (userCenter.y - userBox.minY) / userBox.height : 0.5;
    const refRelX = refBox.width > 0 ? (refCenter.x - refBox.minX) / refBox.width : 0.5;
    const refRelY = refBox.height > 0 ? (refCenter.y - refBox.minY) / refBox.height : 0.5;
    
    const relDist = Math.sqrt((userRelX - refRelX) ** 2 + (userRelY - refRelY) ** 2);
    
    return Math.max(0, 1 - relDist / 0.8);
  }

  lenientScore(rawScore) {
    const threshold = 0.15;
    const k = 12;
    
    if (rawScore <= threshold) {
      return 100;
    }
    
    const x = (rawScore - threshold) * 2;
    const sigmoid = 1 / (1 + Math.exp(k * (x - 0.5)));
    return Math.round(sigmoid * 100);
  }

  matchStrokes(userStrokes, referenceStrokes) {
    if (userStrokes.length === 0) return [];
    
    const normalizeToRelative = (strokes) => {
      let minX = Infinity, minY = Infinity;
      let maxX = -Infinity, maxY = -Infinity;
      for (const stroke of strokes) {
        for (const p of stroke) {
          minX = Math.min(minX, p.x);
          minY = Math.min(minY, p.y);
          maxX = Math.max(maxX, p.x);
          maxY = Math.max(maxY, p.y);
        }
      }
      const width = maxX - minX || 1;
      const height = maxY - minY || 1;
      const scale = Math.max(width, height);
      
      return strokes.map(stroke => 
        stroke.map(p => ({
          x: (p.x - minX) / scale,
          y: (p.y - minY) / scale
        }))
      );
    };
    
    const userNorm = normalizeToRelative(userStrokes);
    const refNorm = normalizeToRelative(referenceStrokes);
    
    const results = [];
    const usedRef = new Set();
    const usedUser = new Set();
    
    const allScores = [];
    for (let i = 0; i < userNorm.length; i++) {
      for (let j = 0; j < refNorm.length; j++) {
        const userStroke = userNorm[i];
        const refStroke = refNorm[j];
        
        const userResampled = this.resample(userStroke);
        const refResampled = this.resample(refStroke);
        
        const dtwDist = this.dtw(userResampled, refResampled);
        const angleDiff = this.angleDifference(userResampled, refResampled);
        const lenRatio = this.lengthRatio(userResampled, refResampled);
        const relPos = this.relativePosition(userStroke, userNorm, refStroke, refNorm);
        const posMatch = this.positionMatch(userStroke, refStroke);
        
        const dtwScore = this.lenientScore(dtwDist);
        const angleScore = (1 - angleDiff / Math.PI) * 100;
        const lenScore = lenRatio * 100;
        const relPosScore = relPos * 100;
        const posScore = posMatch * 100;
        
        const combinedScore = 
          dtwScore * 0.35 +
          angleScore * 0.25 +
          lenScore * 0.1 +
          relPosScore * 0.2 +
          posScore * 0.1;
        
        allScores.push({
          userIdx: i,
          refIdx: j,
          score: combinedScore,
          details: {
            dtw: dtwScore,
            angle: angleScore,
            length: lenScore,
            relPosition: relPosScore,
            position: posScore
          }
        });
      }
    }
    
    allScores.sort((a, b) => b.score - a.score);
    
    for (const match of allScores) {
      if (usedUser.has(match.userIdx) || usedRef.has(match.refIdx)) continue;
      
      usedUser.add(match.userIdx);
      usedRef.add(match.refIdx);
      
      results.push({
        userStrokeIndex: match.userIdx,
        refStrokeIndex: match.refIdx,
        score: Math.max(0, Math.min(100, match.score)),
        userStroke: userStrokes[match.userIdx],
        refStroke: referenceStrokes[match.refIdx],
        details: match.details
      });
      
      if (results.length >= Math.min(userNorm.length, refNorm.length)) {
        break;
      }
    }
    
    const orderBonus = Math.max(0, 100 - Math.abs(userStrokes.length - referenceStrokes.length) * 15);
    const hasOrderPenalty = results.some((r, idx) => {
      if (idx === 0) return false;
      const prev = results[idx - 1];
      return r.refStrokeIndex < prev.refStrokeIndex;
    });
    
    if (hasOrderPenalty) {
      results.forEach(r => {
        r.score = Math.max(0, r.score - 8);
      });
    }
    
    return results;
  }
}

class MockLocalStorage {
  constructor() {
    this.store = {};
  }
  
  getItem(key) {
    return this.store[key] || null;
  }
  
  setItem(key, value) {
    this.store[key] = String(value);
  }
  
  removeItem(key) {
    delete this.store[key];
  }
  
  clear() {
    this.store = {};
  }
}

console.log('='.repeat(60));
console.log('字帖临摹纠错应用 - 单元测试');
console.log('='.repeat(60));

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`✅ PASS: ${name}`);
    passed++;
  } catch (e) {
    console.log(`❌ FAIL: ${name}`);
    console.log(`   Error: ${e.message}`);
    failed++;
  }
}

function assertApprox(actual, expected, tolerance = 0.01, msg = '') {
  const diff = Math.abs(actual - expected);
  if (diff > tolerance) {
    throw new Error(`${msg} Expected ${expected}, got ${actual} (diff: ${diff})`);
  }
}

console.log('\n--- 测试1: 基础工具函数 ---\n');

test('distance: 计算两点距离', () => {
  const matcher = new ShapeMatcher();
  const d = matcher.distance({ x: 0, y: 0 }, { x: 3, y: 4 });
  assert.strictEqual(d, 5, '距离应该是5');
});

test('distance: 同一点距离为0', () => {
  const matcher = new ShapeMatcher();
  const d = matcher.distance({ x: 10, y: 10 }, { x: 10, y: 10 });
  assert.strictEqual(d, 0, '同一点距离为0');
});

console.log('\n--- 测试2: 坐标归一化 ---\n');

test('normalize: 归一化后坐标在[0,1]范围', () => {
  const matcher = new ShapeMatcher();
  const points = [
    { x: 100, y: 100 },
    { x: 200, y: 200 },
    { x: 300, y: 150 }
  ];
  const normalized = matcher.normalize(points);
  
  assert.strictEqual(normalized.length, 3, '点数量不变');
  
  for (const p of normalized) {
    assert.ok(p.x >= 0 && p.x <= 1, `x坐标${p.x}应在[0,1]`);
    assert.ok(p.y >= 0 && p.y <= 1, `y坐标${p.y}应在[0,1]`);
  }
});

test('normalize: 最小点映射到(0,0)', () => {
  const matcher = new ShapeMatcher();
  const points = [
    { x: 50, y: 80 },
    { x: 150, y: 180 }
  ];
  const normalized = matcher.normalize(points);
  
  assertApprox(normalized[0].x, 0, 0.001, '最小x应为0');
  assertApprox(normalized[0].y, 0, 0.001, '最小y应为0');
});

test('normalize: 最大范围映射到1', () => {
  const matcher = new ShapeMatcher();
  const points = [
    { x: 0, y: 0 },
    { x: 200, y: 100 }
  ];
  const normalized = matcher.normalize(points);
  
  assertApprox(normalized[1].x, 1, 0.001, '最大x应为1');
});

test('normalize: 空数组安全', () => {
  const matcher = new ShapeMatcher();
  const result = matcher.normalize([]);
  assert.deepStrictEqual(result, [], '空数组返回空数组');
});

test('normalize: 单点安全', () => {
  const matcher = new ShapeMatcher();
  const result = matcher.normalize([{ x: 100, y: 100 }]);
  assert.strictEqual(result.length, 1, '单点返回单点');
});

test('normalize: 不同屏幕尺寸归一化后一致', () => {
  const matcher = new ShapeMatcher();
  
  const phonePoints = [
    { x: 50, y: 75 },
    { x: 250, y: 75 }
  ];
  
  const tabletPoints = [
    { x: 100, y: 150 },
    { x: 500, y: 150 }
  ];
  
  const phoneNorm = matcher.normalize(phonePoints);
  const tabletNorm = matcher.normalize(tabletPoints);
  
  assertApprox(phoneNorm[0].x, tabletNorm[0].x, 0.01, '起始x归一化后一致');
  assertApprox(phoneNorm[1].x, tabletNorm[1].x, 0.01, '结束x归一化后一致');
  assertApprox(phoneNorm[0].y, tabletNorm[0].y, 0.01, 'y归一化后一致');
});

console.log('\n--- 测试3: 重采样 ---\n');

test('resample: 输出固定数量的点', () => {
  const matcher = new ShapeMatcher();
  const points = [
    { x: 0, y: 0 },
    { x: 100, y: 0 }
  ];
  const resampled = matcher.resample(points, 10);
  
  assert.strictEqual(resampled.length, 10, '应输出10个点');
});

test('resample: 重采样后保持形状特征', () => {
  const matcher = new ShapeMatcher();
  const points = [
    { x: 50, y: 150 },
    { x: 250, y: 150 }
  ];
  const resampled = matcher.resample(points, 10);
  
  assert.strictEqual(resampled.length, 10, '输出10个点');
  assertApprox(resampled[0].x, 50, 0.001, '起点x');
  assertApprox(resampled[0].y, 150, 0.001, '起点y');
  
  for (const p of resampled) {
    assertApprox(p.y, 150, 0.001, '所有点y坐标保持水平');
  }
});

test('resample: 太少的点安全处理', () => {
  const matcher = new ShapeMatcher();
  const result = matcher.resample([{ x: 0, y: 0 }], 50);
  assert.strictEqual(result.length, 1, '单点返回单点');
});

console.log('\n--- 测试4: DTW动态时间规整 ---\n');

test('dtw: 相同序列距离为0', () => {
  const matcher = new ShapeMatcher();
  const seq1 = [{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 2 }];
  const seq2 = [{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 2 }];
  
  const d = matcher.dtw(seq1, seq2);
  assert.strictEqual(d, 0, '相同序列DTW距离为0');
});

test('dtw: 水平偏移有正距离', () => {
  const matcher = new ShapeMatcher();
  const seq1 = [{ x: 0, y: 0 }, { x: 1, y: 0 }];
  const seq2 = [{ x: 1, y: 0 }, { x: 2, y: 0 }];
  
  const d = matcher.dtw(seq1, seq2);
  assert.ok(d > 0, '不同序列有正距离');
});

test('dtw: 支持不同长度序列', () => {
  const matcher = new ShapeMatcher();
  const seq1 = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }];
  const seq2 = [{ x: 0, y: 0 }, { x: 2, y: 0 }];
  
  const d = matcher.dtw(seq1, seq2);
  assert.ok(d >= 0, '不同长度序列可以计算');
});

console.log('\n--- 测试5: Sigmoid宽松评分 ---\n');

test('lenientScore: 完美匹配给100分', () => {
  const matcher = new ShapeMatcher();
  const score = matcher.lenientScore(0);
  assert.strictEqual(score, 100, '0距离给100分');
});

test('lenientScore: 小偏差给高分', () => {
  const matcher = new ShapeMatcher();
  const score = matcher.lenientScore(0.1);
  assert.ok(score >= 90, `小偏差(0.1)应给高分，实际: ${score}`);
});

test('lenientScore: 中等偏差适中分', () => {
  const matcher = new ShapeMatcher();
  const score = matcher.lenientScore(0.35);
  assert.ok(score >= 60 && score <= 85, `中等偏差应适中，实际: ${score}`);
});

test('lenientScore: 大偏差给低分', () => {
  const matcher = new ShapeMatcher();
  const score = matcher.lenientScore(0.5);
  assert.ok(score <= 30, `大偏差(0.5)应给低分，实际: ${score}`);
});

test('lenientScore: 评分在0-100范围', () => {
  const matcher = new ShapeMatcher();
  for (let i = 0; i <= 1; i += 0.05) {
    const score = matcher.lenientScore(i);
    assert.ok(score >= 0 && score <= 100, `评分${score}应在0-100`);
  }
});

test('lenientScore: 小误差几乎不扣分(Sigmoid特性)', () => {
  const matcher = new ShapeMatcher();
  
  const perfect = matcher.lenientScore(0);
  const smallError = matcher.lenientScore(0.1);
  
  assert.strictEqual(perfect, 100, '完美100分');
  assert.ok(perfect - smallError <= 10, `小误差扣分应少，差: ${perfect - smallError}`);
});

console.log('\n--- 测试6: 笔画匹配算法 ---\n');

test('matchStrokes: 空笔画返回空', () => {
  const matcher = new ShapeMatcher();
  const result = matcher.matchStrokes([], [[{ x: 0, y: 0 }, { x: 1, y: 1 }]]);
  assert.deepStrictEqual(result, [], '空用户笔画返回空');
});

test('matchStrokes: 相同笔画高分匹配', () => {
  const matcher = new ShapeMatcher();
  
  const userStroke = [
    { x: 50, y: 150 },
    { x: 150, y: 150 },
    { x: 250, y: 150 }
  ];
  
  const refStroke = [
    { x: 50, y: 150 },
    { x: 250, y: 150 }
  ];
  
  const results = matcher.matchStrokes([userStroke], [refStroke]);
  
  assert.strictEqual(results.length, 1, '应匹配1笔');
  assert.ok(results[0].score >= 70, `相同笔画应高分，实际: ${results[0].score}`);
  assert.strictEqual(results[0].refStrokeIndex, 0, '应匹配第1笔');
});

test('matchStrokes: 垂直笔画与水平笔画有折扣', () => {
  const matcher = new ShapeMatcher();
  
  const userStroke = [
    { x: 150, y: 50 },
    { x: 150, y: 250 }
  ];
  
  const refStroke = [
    { x: 50, y: 150 },
    { x: 250, y: 150 }
  ];
  
  const sameDirection = matcher.matchStrokes([refStroke], [refStroke]);
  const differentDirection = matcher.matchStrokes([userStroke], [refStroke]);
  
  assert.ok(differentDirection[0].score < sameDirection[0].score, 
    `方向不同应扣分，方向相同: ${sameDirection[0].score}, 方向不同: ${differentDirection[0].score}`);
});

console.log('\n--- 测试7: 笔顺倒插笔检测 ---\n');

test('matchStrokes: 正确顺序匹配', () => {
  const matcher = new ShapeMatcher();
  
  const userStrokes = [
    [{ x: 50, y: 100 }, { x: 250, y: 100 }],
    [{ x: 50, y: 200 }, { x: 250, y: 200 }]
  ];
  
  const refStrokes = [
    [{ x: 70, y: 100 }, { x: 230, y: 100 }],
    [{ x: 50, y: 200 }, { x: 250, y: 200 }]
  ];
  
  const results = matcher.matchStrokes(userStrokes, refStrokes);
  
  assert.strictEqual(results.length, 2, '应匹配2笔');
  
  const avgScore = results.reduce((s, r) => s + r.score, 0) / results.length;
  assert.ok(avgScore >= 70, `正确顺序应高分，平均: ${avgScore}`);
});

test('matchStrokes: 倒插笔仍能正确匹配笔画', () => {
  const matcher = new ShapeMatcher();
  
  const userStrokes = [
    [{ x: 50, y: 200 }, { x: 250, y: 200 }],
    [{ x: 50, y: 100 }, { x: 250, y: 100 }]
  ];
  
  const refStrokes = [
    [{ x: 70, y: 100 }, { x: 230, y: 100 }],
    [{ x: 50, y: 200 }, { x: 250, y: 200 }]
  ];
  
  const results = matcher.matchStrokes(userStrokes, refStrokes);
  
  assert.strictEqual(results.length, 2, '倒插笔仍应匹配2笔');
  
  const matchedRefIndices = results.map(r => r.refStrokeIndex).sort();
  assert.deepStrictEqual(matchedRefIndices, [0, 1], '应正确匹配到两笔');
});

test('matchStrokes: 倒插笔只有轻微扣分', () => {
  const matcher = new ShapeMatcher();
  
  const stroke1 = [{ x: 50, y: 100 }, { x: 250, y: 100 }];
  const stroke2 = [{ x: 50, y: 200 }, { x: 250, y: 200 }];
  
  const correctOrder = matcher.matchStrokes([stroke1, stroke2], [stroke1, stroke2]);
  const reversedOrder = matcher.matchStrokes([stroke2, stroke1], [stroke1, stroke2]);
  
  const correctAvg = correctOrder.reduce((s, r) => s + r.score, 0) / correctOrder.length;
  const reversedAvg = reversedOrder.reduce((s, r) => s + r.score, 0) / reversedOrder.length;
  
  const diff = correctAvg - reversedAvg;
  assert.ok(diff >= 0 && diff <= 15, `倒插笔扣分应轻微(0-15分)，实际差: ${diff}`);
  assert.ok(reversedAvg >= 50, `倒插笔仍应及格，实际: ${reversedAvg}`);
});

console.log('\n--- 测试8: 角度检测 ---\n');

test('angleDifference: 相同角度差为0', () => {
  const matcher = new ShapeMatcher();
  const s1 = [{ x: 0, y: 0 }, { x: 100, y: 0 }];
  const s2 = [{ x: 50, y: 50 }, { x: 150, y: 50 }];
  
  const diff = matcher.angleDifference(s1, s2);
  assert.strictEqual(diff, 0, '相同方向角度差为0');
});

test('angleDifference: 垂直笔画角度差90度', () => {
  const matcher = new ShapeMatcher();
  const horizontal = [{ x: 0, y: 0 }, { x: 100, y: 0 }];
  const vertical = [{ x: 0, y: 0 }, { x: 0, y: 100 }];
  
  const diff = matcher.angleDifference(horizontal, vertical);
  assertApprox(diff, Math.PI / 2, 0.01, '横竖差π/2');
});

test('angleDifference: 反向笔画角度差180度', () => {
  const matcher = new ShapeMatcher();
  const leftToRight = [{ x: 0, y: 0 }, { x: 100, y: 0 }];
  const rightToLeft = [{ x: 100, y: 0 }, { x: 0, y: 0 }];
  
  const diff = matcher.angleDifference(leftToRight, rightToLeft);
  assertApprox(diff, Math.PI, 0.01, '反向差π');
});

console.log('\n--- 测试9: 长度比例 ---\n');

test('lengthRatio: 相同长度比例为1', () => {
  const matcher = new ShapeMatcher();
  const s1 = [{ x: 0, y: 0 }, { x: 100, y: 0 }];
  const s2 = [{ x: 50, y: 50 }, { x: 150, y: 50 }];
  
  const ratio = matcher.lengthRatio(s1, s2);
  assert.strictEqual(ratio, 1, '相同长度比例为1');
});

test('lengthRatio: 一半长度比例为0.5', () => {
  const matcher = new ShapeMatcher();
  const long = [{ x: 0, y: 0 }, { x: 100, y: 0 }];
  const short = [{ x: 0, y: 0 }, { x: 50, y: 0 }];
  
  const ratio = matcher.lengthRatio(long, short);
  assert.strictEqual(ratio, 0.5, '一半长度比例为0.5');
});

console.log('\n--- 测试10: 位置匹配 ---\n');

test('positionMatch: 相同位置匹配度高', () => {
  const matcher = new ShapeMatcher();
  const s1 = [
    { x: 0.4, y: 0.4 },
    { x: 0.6, y: 0.4 }
  ];
  const s2 = [
    { x: 0.42, y: 0.42 },
    { x: 0.62, y: 0.42 }
  ];
  
  const match = matcher.positionMatch(s1, s2);
  assert.ok(match >= 0.9, `相近位置匹配度高，实际: ${match}`);
});

test('positionMatch: 远距离匹配度低', () => {
  const matcher = new ShapeMatcher();
  const s1 = [
    { x: 50, y: 50 },
    { x: 100, y: 50 }
  ];
  const s2 = [
    { x: 250, y: 250 },
    { x: 300, y: 250 }
  ];
  
  const match = matcher.positionMatch(s1, s2);
  assert.ok(match <= 0.5, `远距离匹配度低，实际: ${match}`);
});

console.log('\n--- 测试11: 相对位置(抗偏移) ---\n');

test('relativePosition: 整体偏移后相对位置应匹配', () => {
  const matcher = new ShapeMatcher();
  
  const allUser = [
    [{ x: 70, y: 70 }, { x: 130, y: 70 }],
    [{ x: 70, y: 170 }, { x: 130, y: 170 }]
  ];
  
  const allRef = [
    [{ x: 50, y: 50 }, { x: 150, y: 50 }],
    [{ x: 50, y: 150 }, { x: 150, y: 150 }]
  ];
  
  const match = matcher.relativePosition(allUser[0], allUser, allRef[0], allRef);
  assert.ok(match >= 0.8, `整体偏移后相对位置仍匹配，实际: ${match}`);
});

console.log('\n--- 测试12: 评分边界条件 ---\n');

test('评分边界: 分数在0-100范围', () => {
  const matcher = new ShapeMatcher();
  
  const testCases = [
    [[{ x: 0, y: 0 }], [{ x: 0, y: 0 }]],
    [[{ x: 0, y: 0 }, { x: 1000, y: 1000 }], [{ x: 0, y: 1000 }, { x: 1000, y: 0 }]],
    [[{ x: 50, y: 50 }, { x: 100, y: 100 }], [{ x: 150, y: 150 }, { x: 200, y: 200 }]]
  ];
  
  for (const [user, ref] of testCases) {
    if (user[0] && ref[0] && user.length > 1 && ref.length > 1) {
      const results = matcher.matchStrokes([user], [ref]);
      if (results.length > 0) {
        const score = results[0].score;
        assert.ok(score >= 0 && score <= 100, `分数${score}应在0-100`);
      }
    }
  }
});

test('评分边界: 极端情况下不崩溃', () => {
  const matcher = new ShapeMatcher();
  
  assert.doesNotThrow(() => {
    matcher.matchStrokes([], []);
    matcher.matchStrokes([[{ x: 0, y: 0 }]], [[{ x: 1, y: 1 }]]);
    matcher.matchStrokes(
      [[{ x: 0, y: 0 }, { x: 999999, y: 999999 }]],
      [[{ x: 0, y: 0 }, { x: 1, y: 1 }]]
    );
  }, '极端情况不应崩溃');
});

test('评分边界: 分数不超过100', () => {
  const matcher = new ShapeMatcher();
  
  const perfect = matcher.matchStrokes(
    [[{ x: 50, y: 150 }, { x: 250, y: 150 }]],
    [[{ x: 50, y: 150 }, { x: 250, y: 150 }]]
  );
  
  assert.ok(perfect[0].score <= 100, `分数不应超过100，实际: ${perfect[0].score}`);
});

test('评分边界: 分数不低于0', () => {
  const matcher = new ShapeMatcher();
  
  const terrible = matcher.matchStrokes(
    [[{ x: 0, y: 0 }, { x: 300, y: 300 }]],
    [[{ x: 0, y: 150 }, { x: 300, y: 150 }]]
  );
  
  if (terrible.length > 0) {
    assert.ok(terrible[0].score >= 0, `分数不应低于0，实际: ${terrible[0].score}`);
  }
});

console.log('\n--- 测试13: 多笔画复杂场景 ---\n');

test('复杂字: "十"字横竖两笔正确识别', () => {
  const matcher = new ShapeMatcher();
  
  const refStrokes = [
    [{ x: 50, y: 150 }, { x: 250, y: 150 }],
    [{ x: 150, y: 50 }, { x: 150, y: 250 }]
  ];
  
  const userStrokes = [
    [{ x: 60, y: 145 }, { x: 240, y: 155 }],
    [{ x: 145, y: 55 }, { x: 155, y: 245 }]
  ];
  
  const results = matcher.matchStrokes(userStrokes, refStrokes);
  
  assert.strictEqual(results.length, 2, '应匹配2笔');
  
  const horizontalMatch = results.find(r => r.refStrokeIndex === 0);
  const verticalMatch = results.find(r => r.refStrokeIndex === 1);
  
  assert.ok(horizontalMatch, '应匹配到横笔');
  assert.ok(verticalMatch, '应匹配到竖笔');
  assert.ok(horizontalMatch.score >= 70, `横笔应高分: ${horizontalMatch.score}`);
  assert.ok(verticalMatch.score >= 70, `竖笔应高分: ${verticalMatch.score}`);
});

test('复杂字: 交叉笔画也能正确区分', () => {
  const matcher = new ShapeMatcher();
  
  const refStrokes = [
    [{ x: 50, y: 150 }, { x: 250, y: 150 }],
    [{ x: 150, y: 50 }, { x: 150, y: 250 }]
  ];
  
  const userStrokes = [
    [{ x: 145, y: 55 }, { x: 155, y: 245 }],
    [{ x: 60, y: 145 }, { x: 240, y: 155 }]
  ];
  
  const results = matcher.matchStrokes(userStrokes, refStrokes);
  
  const matchedIndices = new Set(results.map(r => r.refStrokeIndex));
  assert.strictEqual(matchedIndices.size, 2, '两笔都应被匹配');
});

test('复杂字: 多笔画平均分应合理', () => {
  const matcher = new ShapeMatcher();
  
  const refStrokes = [
    [{ x: 70, y: 80 }, { x: 230, y: 80 }],
    [{ x: 70, y: 150 }, { x: 230, y: 150 }],
    [{ x: 50, y: 220 }, { x: 250, y: 220 }]
  ];
  
  const userStrokes = [
    [{ x: 80, y: 85 }, { x: 220, y: 85 }],
    [{ x: 75, y: 155 }, { x: 225, y: 155 }],
    [{ x: 60, y: 225 }, { x: 240, y: 225 }]
  ];
  
  const results = matcher.matchStrokes(userStrokes, refStrokes);
  
  assert.strictEqual(results.length, 3, '应匹配3笔');
  
  const avgScore = results.reduce((s, r) => s + r.score, 0) / 3;
  assert.ok(avgScore >= 60, `多笔画书写应合理分数，平均: ${avgScore}`);
});

console.log('\n--- 测试14: localStorage模拟(进度保存) ---\n');

test('localStorage模拟: 保存和读取字符串', () => {
  const storage = new MockLocalStorage();
  
  storage.setItem('test', 'hello');
  assert.strictEqual(storage.getItem('test'), 'hello', '应能读取保存的值');
});

test('localStorage模拟: 保存和读取JSON', () => {
  const storage = new MockLocalStorage();
  
  const data = { strokes: [[{ x: 1, y: 2 }]], characterId: 1 };
  storage.setItem('progress', JSON.stringify(data));
  
  const loaded = JSON.parse(storage.getItem('progress'));
  assert.deepStrictEqual(loaded, data, 'JSON应正确保存');
});

test('localStorage模拟: 不存在的键返回null', () => {
  const storage = new MockLocalStorage();
  assert.strictEqual(storage.getItem('nonexistent'), null, '不存在的键返回null');
});

test('localStorage模拟: 删除键后返回null', () => {
  const storage = new MockLocalStorage();
  storage.setItem('temp', 'value');
  storage.removeItem('temp');
  assert.strictEqual(storage.getItem('temp'), null, '删除后应返回null');
});

test('localStorage模拟: clear清除所有', () => {
  const storage = new MockLocalStorage();
  storage.setItem('a', '1');
  storage.setItem('b', '2');
  storage.clear();
  assert.strictEqual(storage.getItem('a'), null, 'clear后应无数据');
  assert.strictEqual(storage.getItem('b'), null, 'clear后应无数据');
});

test('进度保存: 24小时内有效', () => {
  const now = Date.now();
  const oneHourAgo = now - 60 * 60 * 1000;
  const twoDaysAgo = now - 48 * 60 * 60 * 1000;
  
  const oneDay = 24 * 60 * 60 * 1000;
  
  assert.ok(now - oneHourAgo <= oneDay, '1小时内应有效');
  assert.ok(now - twoDaysAgo > oneDay, '2天前应过期');
});

test('进度保存: 笔画数据完整保存', () => {
  const storage = new MockLocalStorage();
  
  const progress = {
    characterId: 1,
    characterChar: '一',
    strokes: [
      [{ x: 50, y: 150 }, { x: 150, y: 150 }, { x: 250, y: 150 }]
    ],
    strokeHistory: [
      [[{ x: 50, y: 150 }, { x: 250, y: 150 }]]
    ],
    timestamp: Date.now()
  };
  
  storage.setItem('calligraphy_progress', JSON.stringify(progress));
  
  const loaded = JSON.parse(storage.getItem('calligraphy_progress'));
  assert.strictEqual(loaded.characterId, 1, '字符ID应保存');
  assert.strictEqual(loaded.characterChar, '一', '字符应保存');
  assert.strictEqual(loaded.strokes.length, 1, '笔画应保存');
  assert.strictEqual(loaded.strokes[0].length, 3, '笔画点应完整');
});

test('进度保存: 相同字符恢复进度', () => {
  const storage = new MockLocalStorage();
  
  const savedProgress = {
    characterId: 2,
    characterChar: '二',
    strokes: [
      [{ x: 70, y: 100 }, { x: 230, y: 100 }],
      [{ x: 50, y: 200 }, { x: 250, y: 200 }]
    ],
    timestamp: Date.now()
  };
  
  storage.setItem('calligraphy_progress', JSON.stringify(savedProgress));
  
  const loaded = JSON.parse(storage.getItem('calligraphy_progress'));
  assert.strictEqual(loaded.characterId, 2, '应恢复相同字符ID');
  assert.strictEqual(loaded.strokes.length, 2, '应恢复2笔');
});

console.log('\n--- 测试15: 综合匹配测试 ---\n');

test('综合: "一"字横笔正确书写高分', () => {
  const matcher = new ShapeMatcher();
  
  const ref = [[{ x: 50, y: 150 }, { x: 250, y: 150 }]];
  const user = [[{ x: 60, y: 145 }, { x: 150, y: 150 }, { x: 240, y: 155 }]];
  
  const results = matcher.matchStrokes(user, ref);
  
  assert.strictEqual(results.length, 1);
  assert.ok(results[0].score >= 80, `正确的"一"字应高分: ${results[0].score}`);
});

test('综合: "二"字两横正确顺序', () => {
  const matcher = new ShapeMatcher();
  
  const ref = [
    [{ x: 70, y: 100 }, { x: 230, y: 100 }],
    [{ x: 50, y: 200 }, { x: 250, y: 200 }]
  ];
  
  const user = [
    [{ x: 80, y: 95 }, { x: 220, y: 105 }],
    [{ x: 60, y: 195 }, { x: 240, y: 205 }]
  ];
  
  const results = matcher.matchStrokes(user, ref);
  
  assert.strictEqual(results.length, 2);
  const avg = results.reduce((s, r) => s + r.score, 0) / 2;
  assert.ok(avg >= 75, `正确的"二"字应高分，平均: ${avg}`);
});

test('综合: 笔画数量不匹配警告', () => {
  const matcher = new ShapeMatcher();
  
  const ref = [
    [{ x: 70, y: 100 }, { x: 230, y: 100 }],
    [{ x: 50, y: 200 }, { x: 250, y: 200 }]
  ];
  
  const user = [
    [{ x: 80, y: 95 }, { x: 220, y: 105 }]
  ];
  
  const results = matcher.matchStrokes(user, ref);
  
  assert.strictEqual(results.length, 1, '只匹配用户写的1笔');
});

test('综合: 部分笔画写得好也能得分', () => {
  const matcher = new ShapeMatcher();
  
  const ref = [
    [{ x: 70, y: 100 }, { x: 230, y: 100 }],
    [{ x: 50, y: 200 }, { x: 250, y: 200 }]
  ];
  
  const user = [
    [{ x: 75, y: 100 }, { x: 225, y: 100 }],
    [{ x: 150, y: 50 }, { x: 150, y: 250 }]
  ];
  
  const results = matcher.matchStrokes(user, ref);
  
  const goodStroke = results.find(r => r.score >= 70);
  assert.ok(goodStroke, '至少有一笔应得高分');
});

console.log('\n' + '='.repeat(60));
console.log(`测试完成: ${passed} 通过, ${failed} 失败`);
console.log('='.repeat(60));

process.exit(failed > 0 ? 1 : 0);