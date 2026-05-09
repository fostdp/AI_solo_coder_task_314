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

class CalligraphyApp {
  constructor() {
    this.matcher = new ShapeMatcher();
    this.characters = [];
    this.currentCharacter = null;
    this.currentCharacterChar = null;
    this.strokes = [];
    this.currentStroke = [];
    this.isDrawing = false;
    this.strokeHistory = [];
    this.referenceCanvasSize = 300;
    this.voiceEnabled = true;
    this.userId = 'default';
    this.currentTab = 'practice';
    this.challengeData = null;
    this.weakChars = new Set();
    
    this.initTabs();
    this.initCanvases();
    this.initEvents();
    this.loadCharacters();
    this.loadOverallStats();
    this.loadSavedProgress();
    this.loadDailyChallenge();
    this.loadPersonalData();
  }

  initTabs() {
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', () => this.switchTab(btn.dataset.tab));
    });
  }

  switchTab(tabName) {
    this.currentTab = tabName;
    
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
    });
    
    document.querySelectorAll('.tab-content').forEach(content => {
      content.classList.toggle('active', content.id === `tab-${tabName}`);
    });
    
    if (tabName === 'challenge') {
      this.loadDailyChallenge();
      this.loadLeaderboard();
    } else if (tabName === 'personal') {
      this.loadPersonalData();
    }
  }

  initCanvases() {
    this.refCanvas = document.getElementById('reference-canvas');
    this.drawCanvas = document.getElementById('drawing-canvas');
    this.devCanvas = document.getElementById('deviation-canvas');
    
    this.refCtx = this.refCanvas.getContext('2d');
    this.drawCtx = this.drawCanvas.getContext('2d');
    this.devCtx = this.devCanvas.getContext('2d');
    
    this.resizeCanvases();
    window.addEventListener('resize', () => this.resizeCanvases());
  }

  resizeCanvases() {
    const container = this.drawCanvas.parentElement;
    const size = Math.min(container.clientWidth, container.clientHeight);
    const dpr = window.devicePixelRatio || 1;
    
    [this.refCanvas, this.drawCanvas, this.devCanvas].forEach(canvas => {
      canvas.width = size * dpr;
      canvas.height = size * dpr;
      const ctx = canvas.getContext('2d');
      ctx.scale(dpr, dpr);
    });
    
    this.canvasSize = size;
    this.scale = size / this.referenceCanvasSize;
    this.redraw();
  }

  initEvents() {
    const canvas = this.drawCanvas;
    
    canvas.addEventListener('mousedown', e => this.startDraw(e));
    canvas.addEventListener('mousemove', e => this.draw(e));
    canvas.addEventListener('mouseup', () => this.endDraw());
    canvas.addEventListener('mouseleave', () => this.endDraw());
    
    canvas.addEventListener('touchstart', e => {
      e.preventDefault();
      this.startDraw(e.touches[0]);
    }, { passive: false });
    
    canvas.addEventListener('touchmove', e => {
      e.preventDefault();
      this.draw(e.touches[0]);
    }, { passive: false });
    
    canvas.addEventListener('touchend', () => this.endDraw());
    
    document.getElementById('btn-clear').addEventListener('click', () => this.clear());
    document.getElementById('btn-undo').addEventListener('click', () => this.undo());
    document.getElementById('btn-submit').addEventListener('click', () => this.submit());
    
    const voiceToggle = document.getElementById('ai-voice-toggle');
    if (voiceToggle) {
      voiceToggle.addEventListener('change', (e) => {
        this.voiceEnabled = e.target.checked;
        if (this.voiceEnabled) {
          this.speak('语音指导已开启');
        }
      });
    }
    
    window.addEventListener('beforeunload', () => this.saveProgress());
  }

  speak(text) {
    if (!this.voiceEnabled) return;
    
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'zh-CN';
      utterance.rate = 1.0;
      utterance.pitch = 1.0;
      window.speechSynthesis.speak(utterance);
    } catch (err) {
      console.warn('Speech synthesis not available:', err);
    }
  }

  setAiMessage(text) {
    const msgEl = document.getElementById('ai-message');
    if (msgEl) {
      msgEl.textContent = text;
    }
  }

  async loadCharacters() {
    try {
      const response = await fetch('/api/characters');
      this.characters = await response.json();
      this.renderCharacterGrid();
    } catch (err) {
      console.error('Failed to load characters:', err);
    }
  }

  renderCharacterGrid() {
    const grid = document.getElementById('char-grid');
    if (!grid) return;
    grid.innerHTML = '';
    
    this.characters.forEach(char => {
      const btn = document.createElement('button');
      btn.className = 'char-btn';
      if (this.weakChars.has(char.char)) {
        btn.classList.add('weak');
      }
      if (this.currentCharacterChar === char.char) {
        btn.classList.add('active');
      }
      btn.textContent = char.char;
      btn.addEventListener('click', () => this.selectCharacter(char));
      grid.appendChild(btn);
    });
  }

  async selectCharacter(char) {
    try {
      this.saveProgress();
      
      const response = await fetch(`/api/characters/${char.id}`);
      this.currentCharacter = await response.json();
      this.currentCharacterChar = char.char;
      
      document.getElementById('char-info').textContent = 
        `${char.char} (${char.pinyin}) - ${char.strokes} 笔`;
      
      this.renderCharacterGrid();
      
      this.clear();
      this.loadCharacterProgress();
      this.drawReference();
      this.loadCharacterStats();
      
      this.setAiMessage(`现在练习"${char.char}"字，共${char.strokes}笔。注意笔顺和力度！`);
      this.speak(`现在练习${char.char}字，共${char.strokes}笔`);
    } catch (err) {
      console.error('Failed to load character:', err);
    }
  }

  drawReference() {
    const ctx = this.refCtx;
    ctx.clearRect(0, 0, this.canvasSize, this.canvasSize);
    
    if (!this.currentCharacter) return;
    
    ctx.strokeStyle = '#3498db';
    ctx.lineWidth = 3 * this.scale;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    
    this.currentCharacter.stroke_data.forEach((stroke, idx) => {
      if (stroke.length < 2) return;
      ctx.beginPath();
      ctx.moveTo(stroke[0].x * this.scale, stroke[0].y * this.scale);
      for (let i = 1; i < stroke.length; i++) {
        ctx.lineTo(stroke[i].x * this.scale, stroke[i].y * this.scale);
      }
      ctx.stroke();
    });
  }

  startDraw(e) {
    if (!this.currentCharacter) {
      this.setAiMessage('请先选择一个汉字开始练习');
      return;
    }
    
    this.isDrawing = true;
    this.currentStroke = [this.getPos(e)];
    this.clearDeviation();
    
    const nextStrokeIndex = this.strokes.length + 1;
    this.setAiMessage(`正在写第${nextStrokeIndex}笔，注意书写平稳`);
  }

  draw(e) {
    if (!this.isDrawing) return;
    
    const pos = this.getPos(e);
    this.currentStroke.push(pos);
    this.redraw();
  }

  endDraw() {
    if (!this.isDrawing) return;
    
    this.isDrawing = false;
    if (this.currentStroke.length > 2) {
      const features = this.detectWritingFeatures(this.currentStroke);
      this.strokes.push([...this.currentStroke]);
      this.strokeHistory.push([...this.strokes]);
      if (this.strokeHistory.length > 20) {
        this.strokeHistory.shift();
      }
      this.saveProgress();
      
      const strokeIndex = this.strokes.length;
      const feedback = this.getStrokeFeedback(features, strokeIndex);
      this.setAiMessage(feedback.text);
      this.speak(feedback.speech);
    }
    this.currentStroke = [];
    this.redraw();
  }

  detectWritingFeatures(stroke) {
    if (stroke.length < 3) return { speed: 'normal', pressure: 'normal' };
    
    let totalDistance = 0;
    let totalTime = 0;
    let maxSpeed = 0;
    
    for (let i = 1; i < stroke.length; i++) {
      totalDistance += this.matcher.distance(stroke[i - 1], stroke[i]);
    }
    
    const speed = totalDistance / stroke.length;
    
    const first = stroke[0];
    const last = stroke[stroke.length - 1];
    const strokeLength = this.matcher.distance(first, last);
    const strokeFullLength = totalDistance;
    const curvature = strokeLength > 0 ? Math.abs(1 - strokeLength / (strokeFullLength || 1)) : 0;
    
    let pressureIndicator = 'normal';
    if (stroke.length > 100) {
      pressureIndicator = 'heavy';
    } else if (stroke.length < 20) {
      pressureIndicator = 'light';
    }
    
    let speedIndicator = 'normal';
    if (speed > 15) {
      speedIndicator = 'fast';
    } else if (speed < 3) {
      speedIndicator = 'slow';
    }
    
    return {
      speed: speedIndicator,
      pressure: pressureIndicator,
      curvature,
      numPoints: stroke.length
    };
  }

  getStrokeFeedback(features, strokeIndex) {
    const messages = [];
    const speechParts = [];
    
    if (features.speed === 'fast') {
      messages.push('写得有点快，请放慢速度');
      speechParts.push('请放慢速度');
    } else if (features.speed === 'slow') {
      messages.push('书写平稳，继续保持');
      speechParts.push('继续保持');
    } else {
      messages.push('书写速度适中');
    }
    
    if (features.pressure === 'light') {
      messages.push('力度稍轻，可以稍重一点');
      speechParts.push('力度可以稍重一点');
    } else if (features.pressure === 'heavy') {
      messages.push('力度饱满，很好');
      speechParts.push('很好');
    }
    
    if (this.currentCharacter && strokeIndex > this.currentCharacter.strokes) {
      messages.push('注意：笔画已经写完了，不需要额外的笔画');
      speechParts.push('注意不要多写');
    }
    
    const text = `第${strokeIndex}笔。${messages.join('，')}`;
    const speech = speechParts.length > 0 ? `第${strokeIndex}笔，${speechParts.join('，')}` : '';
    
    return { text, speech };
  }

  getPos(e) {
    const rect = this.drawCanvas.getBoundingClientRect();
    const displayX = (e.clientX || e.pageX) - rect.left;
    const displayY = (e.clientY || e.pageY) - rect.top;
    
    return {
      x: displayX / this.scale,
      y: displayY / this.scale
    };
  }

  redraw() {
    const ctx = this.drawCtx;
    ctx.clearRect(0, 0, this.canvasSize, this.canvasSize);
    
    this.strokes.forEach(stroke => this.drawStroke(ctx, stroke, '#2c3e50'));
    
    if (this.currentStroke.length > 0) {
      this.drawStroke(ctx, this.currentStroke, '#2c3e50');
    }
  }

  drawStroke(ctx, points, color) {
    if (points.length < 2) return;
    
    ctx.strokeStyle = color;
    ctx.lineWidth = 4 * this.scale;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    
    ctx.beginPath();
    ctx.moveTo(points[0].x * this.scale, points[0].y * this.scale);
    for (let i = 1; i < points.length; i++) {
      ctx.lineTo(points[i].x * this.scale, points[i].y * this.scale);
    }
    ctx.stroke();
  }

  clear() {
    this.strokes = [];
    this.currentStroke = [];
    this.strokeHistory = [];
    this.drawCtx.clearRect(0, 0, this.canvasSize, this.canvasSize);
    this.clearDeviation();
    const resultPanel = document.getElementById('result-panel');
    if (resultPanel) resultPanel.classList.remove('show');
    this.saveProgress();
    this.setAiMessage('画布已清空，重新开始');
  }

  undo() {
    if (this.strokeHistory.length > 0) {
      this.strokeHistory.pop();
      if (this.strokeHistory.length > 0) {
        this.strokes = JSON.parse(JSON.stringify(this.strokeHistory[this.strokeHistory.length - 1]));
      } else {
        this.strokes = [];
      }
      this.redraw();
    } else if (this.strokes.length > 0) {
      this.strokes.pop();
      this.redraw();
    }
    this.clearDeviation();
    this.saveProgress();
    this.setAiMessage('已撤销上一笔');
  }

  clearDeviation() {
    this.devCtx.clearRect(0, 0, this.canvasSize, this.canvasSize);
    const resultPanel = document.getElementById('result-panel');
    if (resultPanel) resultPanel.classList.remove('show');
  }

  submit() {
    if (!this.currentCharacter) {
      alert('请先选择一个汉字');
      return;
    }
    
    if (this.strokes.length === 0) {
      alert('请先书写笔画');
      return;
    }
    
    const results = this.matcher.matchStrokes(
      this.strokes,
      this.currentCharacter.stroke_data
    );
    
    this.showResults(results);
    this.saveResults(results);
  }

  showResults(results) {
    const totalScore = results.length > 0 
      ? Math.round(results.reduce((sum, r) => sum + r.score, 0) / results.length)
      : 0;
    
    const scoreValue = document.getElementById('score-value');
    scoreValue.textContent = totalScore;
    scoreValue.className = 'score-value';
    
    let aiComment = '';
    let aiSpeech = '';
    
    if (totalScore >= 90) {
      scoreValue.classList.add('score-excellent');
      document.getElementById('score-label').textContent = '太棒了！非常标准';
      aiComment = '太棒了！写得非常标准，继续保持！';
      aiSpeech = '太棒了，写得非常标准';
    } else if (totalScore >= 80) {
      scoreValue.classList.add('score-excellent');
      document.getElementById('score-label').textContent = '写得很好';
      aiComment = '写得很好！稍加注意会更完美。';
      aiSpeech = '写得很好，继续加油';
    } else if (totalScore >= 70) {
      scoreValue.classList.add('score-good');
      document.getElementById('score-label').textContent = '很不错，继续加油';
      aiComment = '不错哦！注意一些细节会更好。';
      aiSpeech = '不错，注意一些细节';
    } else if (totalScore >= 60) {
      scoreValue.classList.add('score-good');
      document.getElementById('score-label').textContent = '还可以，再练一练';
      aiComment = '还可以。建议多参考字帖，注意笔画的位置和方向。';
      aiSpeech = '还可以，多参考字帖练习';
    } else {
      scoreValue.classList.add('score-poor');
      document.getElementById('score-label').textContent = '多参考字帖练习';
      aiComment = '需要多练习。注意观察字帖，一笔一笔慢慢来。';
      aiSpeech = '需要多练习，慢慢来';
    }
    
    this.setAiMessage(aiComment);
    this.speak(aiSpeech);
    
    this.drawDeviation(results);
    this.renderStrokeAnalysis(results);
    document.getElementById('result-panel').classList.add('show');
  }

  drawDeviation(results) {
    const ctx = this.devCtx;
    ctx.clearRect(0, 0, this.canvasSize, this.canvasSize);
    
    results.forEach(result => {
      const isGood = result.score >= 60;
      const color = isGood ? 'rgba(46, 204, 113, 0.8)' : 'rgba(231, 76, 60, 0.8)';
      const stroke = result.userStroke;
      
      if (stroke.length < 2) return;
      
      ctx.strokeStyle = color;
      ctx.lineWidth = 5 * this.scale;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      
      ctx.beginPath();
      ctx.moveTo(stroke[0].x * this.scale, stroke[0].y * this.scale);
      for (let i = 1; i < stroke.length; i++) {
        ctx.lineTo(stroke[i].x * this.scale, stroke[i].y * this.scale);
      }
      ctx.stroke();
      
      if (!isGood) {
        ctx.font = `bold ${14 * this.scale}px sans-serif`;
        ctx.fillStyle = '#e74c3c';
        ctx.fillText(
          `第${result.refStrokeIndex + 1}笔`,
          stroke[0].x * this.scale - 20 * this.scale,
          stroke[0].y * this.scale - 10 * this.scale
        );
      }
    });
  }

  renderStrokeAnalysis(results) {
    const list = document.getElementById('stroke-list');
    list.innerHTML = '';
    
    if (results.length === 0) {
      list.innerHTML = '<p style="color:#7f8c8d;text-align:center;">暂无笔画分析</p>';
      return;
    }
    
    results.sort((a, b) => a.refStrokeIndex - b.refStrokeIndex);
    
    results.forEach((result, idx) => {
      const isGood = result.score >= 60;
      const item = document.createElement('div');
      item.className = 'stroke-item';
      
      let deviationText = '';
      const details = result.details;
      
      const issues = [];
      if (details.dtw < 55) issues.push('形状');
      if (details.angle < 50) issues.push('方向');
      if (details.relPosition < 55) issues.push('位置');
      if (details.length < 55) issues.push('长度');
      
      if (issues.length > 0) {
        deviationText = `${issues.join('、')}需要改进`;
      } else if (result.score >= 80) {
        deviationText = '非常标准';
      } else {
        deviationText = '书写良好';
      }
      
      item.innerHTML = `
        <div class="stroke-num ${isGood ? 'good' : 'issue'}">${result.refStrokeIndex + 1}</div>
        <span class="deviation-text">${deviationText}</span>
        <div class="progress-bar">
          <div class="progress-fill ${isGood ? 'good' : 'issue'}" style="width: ${Math.max(0, result.score)}%"></div>
        </div>
      `;
      list.appendChild(item);
    });
    
    const expectedStrokes = this.currentCharacter.strokes;
    const actualStrokes = this.strokes.length;
    if (actualStrokes !== expectedStrokes) {
      const warning = document.createElement('div');
      warning.className = 'stroke-item';
      warning.style.background = '#fff3cd';
      const diff = actualStrokes > expectedStrokes ? '多' : '少';
      warning.innerHTML = `
        <div class="stroke-num issue">!</div>
        <span class="deviation-text">笔画${diff}了 (${actualStrokes}/${expectedStrokes})</span>
      `;
      list.insertBefore(warning, list.firstChild);
    }
  }

  async saveResults(results) {
    if (!this.currentCharacter) return;
    
    const totalScore = results.length > 0 
      ? results.reduce((sum, r) => sum + r.score, 0) / results.length
      : 0;
    
    try {
      await fetch('/api/practice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          character_id: this.currentCharacter.id,
          character_char: this.currentCharacterChar,
          user_id: this.userId,
          score: totalScore,
          stroke_count: this.strokes.length,
          total_strokes: this.currentCharacter.strokes,
          user_strokes: this.strokes,
          deviations: results.map(r => ({
            refIndex: r.refStrokeIndex,
            score: r.score,
            details: r.details
          }))
        })
      });
      
      this.loadCharacterStats();
      this.loadOverallStats();
      
      if (this.challengeData) {
        this.submitChallengeScore(totalScore);
      }
    } catch (err) {
      console.error('Failed to save practice record:', err);
    }
  }

  saveProgress() {
    if (!this.currentCharacter) return;
    
    try {
      const progress = {
        characterId: this.currentCharacter.id,
        characterChar: this.currentCharacterChar,
        strokes: this.strokes,
        strokeHistory: this.strokeHistory,
        timestamp: Date.now()
      };
      localStorage.setItem('calligraphy_progress', JSON.stringify(progress));
    } catch (err) {
      console.warn('Failed to save progress:', err);
    }
  }

  loadSavedProgress() {
    try {
      const saved = localStorage.getItem('calligraphy_progress');
      if (!saved) return;
      
      const progress = JSON.parse(saved);
      const oneDay = 24 * 60 * 60 * 1000;
      
      if (Date.now() - progress.timestamp > oneDay) {
        localStorage.removeItem('calligraphy_progress');
        return;
      }
      
      this.savedProgress = progress;
    } catch (err) {
      console.warn('Failed to load progress:', err);
    }
  }

  loadCharacterProgress() {
    if (!this.currentCharacter) return;
    
    try {
      const saved = localStorage.getItem('calligraphy_progress');
      if (!saved) return;
      
      const progress = JSON.parse(saved);
      if (progress.characterId === this.currentCharacter.id && progress.strokes.length > 0) {
        this.strokes = progress.strokes;
        this.strokeHistory = progress.strokeHistory || [];
        this.redraw();
        return true;
      }
    } catch (err) {
      console.warn('Failed to load character progress:', err);
    }
    return false;
  }

  async loadCharacterStats() {
    if (!this.currentCharacter) return;
    
    try {
      const response = await fetch(`/api/stats/character/${this.currentCharacter.id}`);
      const stats = await response.json();
      console.log('Character stats:', stats);
    } catch (err) {
      console.error('Failed to load character stats:', err);
    }
  }

  async loadOverallStats() {
    try {
      const response = await fetch('/api/stats/overall');
      const stats = await response.json();
      
      const totalEl = document.getElementById('stat-total');
      const avgEl = document.getElementById('stat-average');
      const bestEl = document.getElementById('stat-best');
      
      if (totalEl) totalEl.textContent = stats.total || 0;
      if (avgEl) avgEl.textContent = stats.average || 0;
      if (bestEl) bestEl.textContent = stats.best || 0;
    } catch (err) {
      console.error('Failed to load overall stats:', err);
    }
  }

  async loadDailyChallenge() {
    try {
      const response = await fetch(`/api/challenge/daily?user_id=${this.userId}`);
      this.challengeData = await response.json();
      this.renderChallenge();
    } catch (err) {
      console.error('Failed to load daily challenge:', err);
    }
  }

  renderChallenge() {
    if (!this.challengeData) return;
    
    const { poem, progress, date } = this.challengeData;
    
    const dateEl = document.getElementById('challenge-date');
    if (dateEl) dateEl.textContent = date;
    
    const titleEl = document.getElementById('poem-title');
    if (titleEl) titleEl.textContent = poem.title;
    
    const textEl = document.getElementById('poem-text');
    if (textEl) textEl.innerHTML = poem.content.replace(/[，。]/g, '<br>');
    
    const progressText = document.getElementById('challenge-progress-text');
    const progressFill = document.getElementById('challenge-progress-fill');
    
    if (progressText && progressFill) {
      const total = poem.characters.length;
      const completed = progress.completedChars.length;
      progressText.textContent = `${completed}/${total}`;
      progressFill.style.width = total > 0 ? `${(completed / total) * 100}%` : '0%';
    }
    
    this.renderPracticeChars();
  }

  renderPracticeChars() {
    const container = document.getElementById('practice-chars');
    if (!container || !this.challengeData) return;
    
    container.innerHTML = '';
    
    const { poem, progress } = this.challengeData;
    
    poem.characters.forEach(char => {
      const btn = document.createElement('div');
      btn.className = 'practice-char';
      
      if (progress.completedChars.includes(char)) {
        btn.classList.add('completed');
      }
      
      if (this.currentCharacterChar === char) {
        btn.classList.add('current');
      }
      
      btn.textContent = char;
      btn.addEventListener('click', () => this.practiceChallengeChar(char));
      container.appendChild(btn);
    });
  }

  async practiceChallengeChar(char) {
    try {
      const response = await fetch(`/api/characters/by-char/${char}`);
      const charData = await response.json();
      
      this.currentCharacter = charData;
      this.currentCharacterChar = char;
      
      document.getElementById('char-info').textContent = 
        `${char} - ${charData.strokes} 笔`;
      
      this.switchTab('practice');
      this.clear();
      this.drawReference();
      
      this.setAiMessage(`挑战练习"${char}"字，共${charData.strokes}笔，加油！`);
      this.speak(`现在练习${char}字`);
      
      this.renderCharacterGrid();
    } catch (err) {
      console.error('Failed to load challenge character:', err);
    }
  }

  async submitChallengeScore(score) {
    if (!this.challengeData || !this.currentCharacterChar) return;
    
    try {
      await fetch('/api/challenge/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          character_id: this.currentCharacter.id,
          character_char: this.currentCharacterChar,
          user_id: this.userId,
          score: score
        })
      });
      
      this.loadDailyChallenge();
    } catch (err) {
      console.error('Failed to submit challenge score:', err);
    }
  }

  async loadLeaderboard() {
    try {
      const response = await fetch(`/api/challenge/leaderboard?user_id=${this.userId}`);
      const data = await response.json();
      this.renderLeaderboard(data.leaderboard);
    } catch (err) {
      console.error('Failed to load leaderboard:', err);
    }
  }

  renderLeaderboard(leaderboard) {
    const container = document.getElementById('leaderboard-list');
    if (!container) return;
    
    container.innerHTML = '';
    
    if (leaderboard.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-emoji">🏆</div>
          <div>暂无排名，快来挑战吧！</div>
        </div>
      `;
      return;
    }
    
    leaderboard.forEach((item, idx) => {
      const div = document.createElement('div');
      div.className = `leaderboard-item${item.isMe ? ' my-rank' : ''}`;
      
      let rankClass = 'rank-other';
      if (item.rank === 1) rankClass = 'rank-1';
      else if (item.rank === 2) rankClass = 'rank-2';
      else if (item.rank === 3) rankClass = 'rank-3';
      
      div.innerHTML = `
        <div class="leaderboard-rank ${rankClass}">${item.rank}</div>
        <span style="font-size:1.5rem;margin-right:10px;">${item.avatar}</span>
        <div class="leaderboard-info">
          <div class="leaderboard-name">${item.name}</div>
          <div style="font-size:0.8rem;color:#999;">完成${item.completed}字</div>
        </div>
        <div class="leaderboard-score">${item.score}分</div>
      `;
      
      container.appendChild(div);
    });
  }

  async loadPersonalData() {
    await Promise.all([
      this.loadWeakChars(),
      this.loadRecommendations(),
      this.loadHistory()
    ]);
  }

  async loadWeakChars() {
    try {
      const response = await fetch(`/api/personal/weak-chars?user_id=${this.userId}`);
      const data = await response.json();
      this.renderWeakChars(data.weakChars);
      
      this.weakChars = new Set(data.weakChars.map(wc => wc.char));
      this.renderCharacterGrid();
    } catch (err) {
      console.error('Failed to load weak chars:', err);
    }
  }

  renderWeakChars(weakChars) {
    const container = document.getElementById('weak-list');
    if (!container) return;
    
    if (weakChars.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-emoji">👍</div>
          <div>暂时没有易错字，继续保持！</div>
        </div>
      `;
      return;
    }
    
    container.innerHTML = '';
    
    weakChars.forEach(wc => {
      const div = document.createElement('div');
      div.className = 'weak-item';
      div.style.cursor = 'pointer';
      div.innerHTML = `
        <div class="weak-item-char">${wc.char}</div>
        <div class="weak-item-score">平均分${wc.avgScore}分</div>
      `;
      div.addEventListener('click', () => this.practiceWeakChar(wc.char));
      container.appendChild(div);
    });
  }

  async loadRecommendations() {
    try {
      const response = await fetch(`/api/personal/recommendations?user_id=${this.userId}`);
      const data = await response.json();
      this.renderRecommendations(data.recommendations);
    } catch (err) {
      console.error('Failed to load recommendations:', err);
    }
  }

  renderRecommendations(recommendations) {
    const container = document.getElementById('recommendation-list');
    if (!container) return;
    
    if (recommendations.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-emoji">📝</div>
          <div>多练习一些字，我会为你推荐针对性内容</div>
        </div>
      `;
      return;
    }
    
    container.innerHTML = '';
    
    recommendations.forEach(rec => {
      const div = document.createElement('div');
      div.className = 'recommendation-item';
      div.innerHTML = `
        <div class="recommendation-char">${rec.char}</div>
        <div class="recommendation-info">
          <div class="recommendation-text">${rec.title}</div>
          <div class="recommendation-desc">${rec.desc}</div>
        </div>
        <span style="color:#3498db;">→</span>
      `;
      div.addEventListener('click', () => this.practiceRecChar(rec));
      container.appendChild(div);
    });
  }

  async loadHistory() {
    try {
      const response = await fetch(`/api/personal/history?user_id=${this.userId}&limit=20`);
      const data = await response.json();
      this.renderHistory(data.history);
    } catch (err) {
      console.error('Failed to load history:', err);
    }
  }

  renderHistory(history) {
    const container = document.getElementById('practice-history');
    if (!container) return;
    
    if (history.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-emoji">✨</div>
          <div>还没有练习记录</div>
        </div>
      `;
      return;
    }
    
    container.innerHTML = '';
    
    history.forEach(item => {
      const date = new Date(item.created_at);
      const dateStr = `${date.getMonth() + 1}/${date.getDate()} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
      
      const div = document.createElement('div');
      div.className = 'history-item';
      div.style.cursor = 'pointer';
      
      const scoreClass = item.score >= 60 ? 'good' : 'poor';
      
      div.innerHTML = `
        <div class="history-char">${item.char}</div>
        <div class="history-info">
          <div class="history-score ${scoreClass}">${Math.round(item.score)}分</div>
          <div class="history-date">${dateStr}</div>
        </div>
      `;
      div.addEventListener('click', () => this.practiceWeakChar(item.char));
      container.appendChild(div);
    });
  }

  async practiceWeakChar(char) {
    const charInfo = this.characters.find(c => c.char === char);
    if (charInfo) {
      await this.selectCharacter(charInfo);
      this.switchTab('practice');
    }
  }

  async practiceRecChar(rec) {
    const charInfo = { id: rec.charId, char: rec.char, pinyin: '', strokes: 0 };
    const fullCharInfo = this.characters.find(c => c.char === rec.char) || charInfo;
    await this.selectCharacter(fullCharInfo);
    this.switchTab('practice');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  new CalligraphyApp();
});
