const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 4000;

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, 'public')));

const DATA_DIR = path.join(__dirname, 'data');
const RECORDS_FILE = path.join(DATA_DIR, 'practice_records.json');
const CHALLENGE_FILE = path.join(DATA_DIR, 'challenge_records.json');
const PERSONAL_FILE = path.join(DATA_DIR, 'personal_data.json');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

if (!fs.existsSync(RECORDS_FILE)) {
  fs.writeFileSync(RECORDS_FILE, JSON.stringify([]));
}

if (!fs.existsSync(CHALLENGE_FILE)) {
  fs.writeFileSync(CHALLENGE_FILE, JSON.stringify({}));
}

if (!fs.existsSync(PERSONAL_FILE)) {
  fs.writeFileSync(PERSONAL_FILE, JSON.stringify({}));
}

const characterStrokes = {
  '一': { id: 1, pinyin: 'yī', strokes: 1, stroke_data: [[{x: 50, y: 150}, {x: 250, y: 150}]] },
  '二': { id: 2, pinyin: 'èr', strokes: 2, stroke_data: [[{x: 70, y: 100}, {x: 230, y: 100}],[{x: 50, y: 200}, {x: 250, y: 200}]] },
  '三': { id: 3, pinyin: 'sān', strokes: 3, stroke_data: [[{x: 80, y: 80}, {x: 220, y: 80}],[{x: 70, y: 150}, {x: 230, y: 150}],[{x: 50, y: 220}, {x: 250, y: 220}]] },
  '十': { id: 4, pinyin: 'shí', strokes: 2, stroke_data: [[{x: 50, y: 150}, {x: 250, y: 150}],[{x: 150, y: 50}, {x: 150, y: 250}]] },
  '人': { id: 5, pinyin: 'rén', strokes: 2, stroke_data: [[{x: 150, y: 50}, {x: 80, y: 250}],[{x: 150, y: 50}, {x: 220, y: 250}]] },
  '大': { id: 6, pinyin: 'dà', strokes: 3, stroke_data: [[{x: 50, y: 120}, {x: 250, y: 120}],[{x: 150, y: 50}, {x: 80, y: 250}],[{x: 150, y: 50}, {x: 220, y: 250}]] },
  '小': { id: 7, pinyin: 'xiǎo', strokes: 3, stroke_data: [[{x: 150, y: 50}, {x: 150, y: 200}],[{x: 150, y: 120}, {x: 70, y: 220}],[{x: 150, y: 120}, {x: 230, y: 220}]] },
  '口': { id: 8, pinyin: 'kǒu', strokes: 3, stroke_data: [[{x: 80, y: 80}, {x: 80, y: 220}],[{x: 80, y: 80}, {x: 220, y: 80}],[{x: 220, y: 80}, {x: 220, y: 220}, {x: 80, y: 220}]] },
  '日': { id: 9, pinyin: 'rì', strokes: 4, stroke_data: [[{x: 90, y: 70}, {x: 90, y: 230}],[{x: 90, y: 70}, {x: 210, y: 70}],[{x: 210, y: 70}, {x: 210, y: 230}, {x: 90, y: 230}],[{x: 90, y: 150}, {x: 210, y: 150}]] },
  '月': { id: 10, pinyin: 'yuè', strokes: 4, stroke_data: [[{x: 100, y: 50}, {x: 100, y: 230}],[{x: 100, y: 50}, {x: 200, y: 50}, {x: 200, y: 230}, {x: 100, y: 230}],[{x: 100, y: 110}, {x: 200, y: 110}],[{x: 100, y: 170}, {x: 200, y: 170}]] },
  '床': { id: 11, pinyin: 'chuáng', strokes: 7, stroke_data: [[{x: 100, y: 60}, {x: 200, y: 60}],[{x: 150, y: 60}, {x: 150, y: 250}],[{x: 80, y: 100}, {x: 150, y: 100}],[{x: 150, y: 100}, {x: 220, y: 100}],[{x: 80, y: 160}, {x: 150, y: 160}],[{x: 150, y: 160}, {x: 220, y: 160}],[{x: 100, y: 220}, {x: 200, y: 220}]] },
  '前': { id: 12, pinyin: 'qián', strokes: 9, stroke_data: [[{x: 80, y: 50}, {x: 220, y: 50}],[{x: 150, y: 50}, {x: 150, y: 120}],[{x: 100, y: 80}, {x: 200, y: 80}],[{x: 80, y: 140}, {x: 220, y: 140}],[{x: 100, y: 170}, {x: 200, y: 170}],[{x: 100, y: 200}, {x: 200, y: 200}],[{x: 80, y: 230}, {x: 80, y: 260}],[{x: 220, y: 230}, {x: 220, y: 260}],[{x: 80, y: 260}, {x: 220, y: 260}]] },
  '明': { id: 13, pinyin: 'míng', strokes: 8, stroke_data: [[{x: 50, y: 50}, {x: 50, y: 140}],[{x: 50, y: 50}, {x: 120, y: 50}],[{x: 120, y: 50}, {x: 120, y: 140}, {x: 50, y: 140}],[{x: 50, y: 95}, {x: 120, y: 95}],[{x: 150, y: 60}, {x: 250, y: 60}],[{x: 200, y: 60}, {x: 200, y: 200}],[{x: 160, y: 120}, {x: 240, y: 120}],[{x: 160, y: 170}, {x: 240, y: 170}]] },
  '光': { id: 14, pinyin: 'guāng', strokes: 6, stroke_data: [[{x: 100, y: 50}, {x: 200, y: 50}],[{x: 150, y: 50}, {x: 150, y: 130}],[{x: 80, y: 100}, {x: 220, y: 100}],[{x: 150, y: 130}, {x: 150, y: 200}],[{x: 150, y: 160}, {x: 80, y: 240}],[{x: 150, y: 160}, {x: 220, y: 240}]] },
  '疑': { id: 15, pinyin: 'yí', strokes: 14, stroke_data: [[{x: 80, y: 50}, {x: 140, y: 50}],[{x: 110, y: 50}, {x: 110, y: 100}],[{x: 80, y: 80}, {x: 140, y: 80}],[{x: 160, y: 50}, {x: 220, y: 50}],[{x: 190, y: 50}, {x: 190, y: 100}],[{x: 160, y: 80}, {x: 220, y: 80}],[{x: 80, y: 120}, {x: 220, y: 120}],[{x: 150, y: 120}, {x: 150, y: 200}],[{x: 100, y: 160}, {x: 200, y: 160}],[{x: 100, y: 200}, {x: 200, y: 200}],[{x: 150, y: 200}, {x: 150, y: 250}],[{x: 150, y: 220}, {x: 60, y: 280}],[{x: 150, y: 220}, {x: 240, y: 280}],[{x: 150, y: 250}, {x: 150, y: 280}]] },
  '是': { id: 16, pinyin: 'shì', strokes: 9, stroke_data: [[{x: 80, y: 50}, {x: 220, y: 50}],[{x: 150, y: 50}, {x: 150, y: 100}],[{x: 100, y: 80}, {x: 200, y: 80}],[{x: 80, y: 120}, {x: 220, y: 120}],[{x: 150, y: 120}, {x: 150, y: 180}],[{x: 100, y: 150}, {x: 200, y: 150}],[{x: 100, y: 200}, {x: 200, y: 200}],[{x: 100, y: 230}, {x: 200, y: 230}],[{x: 100, y: 260}, {x: 200, y: 260}]] },
  '地': { id: 17, pinyin: 'dì', strokes: 6, stroke_data: [[{x: 60, y: 100}, {x: 60, y: 200}],[{x: 60, y: 100}, {x: 120, y: 100}],[{x: 120, y: 100}, {x: 120, y: 200}, {x: 60, y: 200}],[{x: 150, y: 80}, {x: 150, y: 220}],[{x: 150, y: 150}, {x: 240, y: 80}],[{x: 150, y: 150}, {x: 240, y: 220}]] },
  '上': { id: 18, pinyin: 'shàng', strokes: 3, stroke_data: [[{x: 80, y: 120}, {x: 220, y: 120}],[{x: 150, y: 60}, {x: 150, y: 240}],[{x: 80, y: 220}, {x: 220, y: 220}]] },
  '霜': { id: 19, pinyin: 'shuāng', strokes: 17, stroke_data: [[{x: 80, y: 40}, {x: 220, y: 40}],[{x: 150, y: 40}, {x: 150, y: 90}],[{x: 100, y: 60}, {x: 200, y: 60}],[{x: 80, y: 110}, {x: 220, y: 110}],[{x: 150, y: 110}, {x: 150, y: 150}],[{x: 100, y: 130}, {x: 200, y: 130}],[{x: 80, y: 160}, {x: 80, y: 250}],[{x: 80, y: 160}, {x: 220, y: 160}],[{x: 220, y: 160}, {x: 220, y: 250}, {x: 80, y: 250}],[{x: 150, y: 170}, {x: 150, y: 240}],[{x: 100, y: 195}, {x: 200, y: 195}],[{x: 100, y: 225}, {x: 200, y: 225}]] },
  '举': { id: 20, pinyin: 'jǔ', strokes: 9, stroke_data: [[{x: 100, y: 50}, {x: 200, y: 50}],[{x: 150, y: 50}, {x: 150, y: 100}],[{x: 80, y: 80}, {x: 220, y: 80}],[{x: 100, y: 120}, {x: 100, y: 200}],[{x: 100, y: 120}, {x: 200, y: 120}],[{x: 200, y: 120}, {x: 200, y: 200}],[{x: 100, y: 160}, {x: 200, y: 160}],[{x: 150, y: 200}, {x: 150, y: 260}],[{x: 100, y: 260}, {x: 200, y: 260}]] },
  '头': { id: 21, pinyin: 'tóu', strokes: 5, stroke_data: [[{x: 80, y: 70}, {x: 220, y: 70}],[{x: 150, y: 70}, {x: 150, y: 130}],[{x: 100, y: 100}, {x: 200, y: 100}],[{x: 150, y: 130}, {x: 150, y: 220}],[{x: 150, y: 170}, {x: 80, y: 250}],[{x: 150, y: 170}, {x: 220, y: 250}]] },
  '望': { id: 22, pinyin: 'wàng', strokes: 11, stroke_data: [[{x: 80, y: 50}, {x: 140, y: 50}],[{x: 110, y: 50}, {x: 110, y: 100}],[{x: 80, y: 80}, {x: 140, y: 80}],[{x: 160, y: 50}, {x: 220, y: 50}],[{x: 190, y: 50}, {x: 190, y: 100}],[{x: 160, y: 80}, {x: 220, y: 80}],[{x: 80, y: 120}, {x: 220, y: 120}],[{x: 150, y: 120}, {x: 150, y: 180}],[{x: 100, y: 150}, {x: 200, y: 150}],[{x: 150, y: 180}, {x: 150, y: 250}],[{x: 100, y: 250}, {x: 200, y: 250}]] },
  '低': { id: 23, pinyin: 'dī', strokes: 7, stroke_data: [[{x: 60, y: 80}, {x: 60, y: 220}],[{x: 60, y: 150}, {x: 100, y: 100}],[{x: 130, y: 60}, {x: 230, y: 60}],[{x: 180, y: 60}, {x: 180, y: 120}],[{x: 130, y: 90}, {x: 230, y: 90}],[{x: 130, y: 140}, {x: 230, y: 140}],[{x: 130, y: 180}, {x: 180, y: 180}, {x: 230, y: 240}]] },
  '故': { id: 24, pinyin: 'gù', strokes: 9, stroke_data: [[{x: 80, y: 60}, {x: 160, y: 60}],[{x: 120, y: 60}, {x: 120, y: 140}],[{x: 80, y: 100}, {x: 160, y: 100}],[{x: 80, y: 140}, {x: 160, y: 140}],[{x: 80, y: 180}, {x: 160, y: 180}],[{x: 80, y: 220}, {x: 160, y: 220}],[{x: 190, y: 80}, {x: 190, y: 220}],[{x: 190, y: 150}, {x: 250, y: 100}],[{x: 190, y: 150}, {x: 250, y: 200}]] },
  '乡': { id: 25, pinyin: 'xiāng', strokes: 3, stroke_data: [[{x: 100, y: 60}, {x: 50, y: 150}],[{x: 100, y: 60}, {x: 150, y: 150}],[{x: 100, y: 100}, {x: 100, y: 250}]] }
};

const charactersArray = Object.entries(characterStrokes).map(([char, info]) => ({
  id: info.id,
  char,
  pinyin: info.pinyin,
  strokes: info.strokes
}));

const poems = [
  {
    id: 1,
    title: '静夜思',
    author: '李白',
    content: '床前明月光，疑是地上霜。举头望明月，低头思故乡。',
    characters: ['床', '前', '明', '月', '光', '疑', '是', '地', '上', '霜', '举', '头', '望', '明', '月', '低', '头', '思', '故', '乡']
  },
  {
    id: 2,
    title: '春晓',
    author: '孟浩然',
    content: '春眠不觉晓，处处闻啼鸟。夜来风雨声，花落知多少。',
    characters: ['春', '眠', '不', '觉', '晓', '处', '处', '闻', '啼', '鸟', '夜', '来', '风', '雨', '声', '花', '落', '知', '多', '少']
  },
  {
    id: 3,
    title: '登鹳雀楼',
    author: '王之涣',
    content: '白日依山尽，黄河入海流。欲穷千里目，更上一层楼。',
    characters: ['白', '日', '依', '山', '尽', '黄', '河', '入', '海', '流', '欲', '穷', '千', '里', '目', '更', '上', '一', '层', '楼']
  },
  {
    id: 4,
    title: '悯农',
    author: '李绅',
    content: '锄禾日当午，汗滴禾下土。谁知盘中餐，粒粒皆辛苦。',
    characters: ['锄', '禾', '日', '当', '午', '汗', '滴', '禾', '下', '土', '谁', '知', '盘', '中', '餐', '粒', '粒', '皆', '辛', '苦']
  },
  {
    id: 5,
    title: '咏鹅',
    author: '骆宾王',
    content: '鹅鹅鹅，曲项向天歌。白毛浮绿水，红掌拨清波。',
    characters: ['鹅', '鹅', '鹅', '曲', '项', '向', '天', '歌', '白', '毛', '浮', '绿', '水', '红', '掌', '拨', '清', '波']
  }
];

const mockUsers = [
  { id: 'user_001', name: '小明', avatar: '🧒' },
  { id: 'user_002', name: '小红', avatar: '👧' },
  { id: 'user_003', name: '小华', avatar: '👦' },
  { id: 'user_004', name: '小丽', avatar: '👩' },
  { id: 'user_005', name: '小强', avatar: '👨' },
  { id: 'user_006', name: '小芳', avatar: '👧' },
  { id: 'user_007', name: '小伟', avatar: '🧑' },
  { id: 'user_008', name: '小美', avatar: '👩' }
];

function readRecords() {
  try {
    const data = fs.readFileSync(RECORDS_FILE, 'utf-8');
    return JSON.parse(data);
  } catch {
    return [];
  }
}

function saveRecords(records) {
  fs.writeFileSync(RECORDS_FILE, JSON.stringify(records, null, 2));
}

function readChallengeRecords() {
  try {
    const data = fs.readFileSync(CHALLENGE_FILE, 'utf-8');
    return JSON.parse(data);
  } catch {
    return {};
  }
}

function saveChallengeRecords(records) {
  fs.writeFileSync(CHALLENGE_FILE, JSON.stringify(records, null, 2));
}

function readPersonalData() {
  try {
    const data = fs.readFileSync(PERSONAL_FILE, 'utf-8');
    return JSON.parse(data);
  } catch {
    return {};
  }
}

function savePersonalData(data) {
  fs.writeFileSync(PERSONAL_FILE, JSON.stringify(data, null, 2));
}

function getTodayKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function getTodayPoem() {
  const today = new Date();
  const dayOfYear = Math.floor((today - new Date(today.getFullYear(), 0, 0)) / 86400000);
  return poems[dayOfYear % poems.length];
}

function getCharId(char) {
  if (characterStrokes[char]) {
    return characterStrokes[char].id;
  }
  return Object.keys(characterStrokes).length + char.charCodeAt(0);
}

app.get('/api/characters', (req, res) => {
  res.json(charactersArray);
});

app.get('/api/characters/:id', (req, res) => {
  const id = parseInt(req.params.id);
  const charInfo = charactersArray.find(c => c.id === id);
  if (!charInfo) {
    return res.status(404).json({ error: 'Character not found' });
  }
  const fullData = characterStrokes[charInfo.char];
  res.json(fullData);
});

app.get('/api/characters/by-char/:char', (req, res) => {
  const char = req.params.char;
  if (!characterStrokes[char]) {
    return res.status(404).json({ error: 'Character not found' });
  }
  res.json(characterStrokes[char]);
});

app.post('/api/practice', (req, res) => {
  try {
    const { character_id, score, stroke_count, total_strokes, user_strokes, deviations, user_id, character_char } = req.body;
    const records = readRecords();
    const record = {
      id: records.length + 1,
      character_id,
      character_char,
      user_id: user_id || 'default',
      score,
      stroke_count,
      total_strokes,
      user_strokes: user_strokes || [],
      deviations: deviations || [],
      created_at: new Date().toISOString()
    };
    records.push(record);
    saveRecords(records);
    
    const personalData = readPersonalData();
    const userId = user_id || 'default';
    if (!personalData[userId]) {
      personalData[userId] = { weakChars: {}, recentPractice: [] };
    }
    
    if (character_char && score < 65) {
      if (!personalData[userId].weakChars[character_char]) {
        personalData[userId].weakChars[character_char] = {
          char: character_char,
          count: 1,
          avgScore: score,
          lastPractice: record.created_at
        };
      } else {
        const wc = personalData[userId].weakChars[character_char];
        wc.count++;
        wc.avgScore = Math.round((wc.avgScore * (wc.count - 1) + score) / wc.count);
        wc.lastPractice = record.created_at;
      }
    }
    
    if (character_char) {
      personalData[userId].recentPractice.unshift({
        char: character_char,
        score,
        created_at: record.created_at
      });
      if (personalData[userId].recentPractice.length > 50) {
        personalData[userId].recentPractice.pop();
      }
    }
    
    savePersonalData(personalData);
    
    res.json({ id: record.id, success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/stats/character/:character_id', (req, res) => {
  const characterId = parseInt(req.params.character_id);
  const records = readRecords().filter(r => r.character_id === characterId).slice(-50);
  
  if (records.length === 0) {
    return res.json({ average: 0, best: 0, total: 0, history: [] });
  }
  
  const scores = records.map(r => r.score);
  res.json({
    average: Math.round(scores.reduce((a, b) => a + b, 0) / scores.length),
    best: Math.max(...scores),
    total: records.length,
    history: records.map(r => ({ score: r.score, created_at: r.created_at }))
  });
});

app.get('/api/stats/overall', (req, res) => {
  const userId = 'default';
  const records = readRecords().filter(r => r.user_id === userId).slice(-100);
  
  if (records.length === 0) {
    return res.json({ average: 0, best: 0, total: 0, uniqueChars: 0, history: [] });
  }
  
  const scores = records.map(r => r.score);
  const charIdMap = {};
  for (const [char, info] of Object.entries(characterStrokes)) {
    charIdMap[info.id] = char;
  }
  const uniqueChars = new Set(records.map(r => charIdMap[r.character_id]));
  
  res.json({
    average: Math.round(scores.reduce((a, b) => a + b, 0) / scores.length),
    best: Math.max(...scores),
    total: records.length,
    uniqueChars: uniqueChars.size,
    history: records.map(r => ({
      score: r.score,
      created_at: r.created_at,
      char: charIdMap[r.character_id]
    }))
  });
});

app.get('/api/challenge/daily', (req, res) => {
  const poem = getTodayPoem();
  const todayKey = getTodayKey();
  const userId = req.query.user_id || 'default';
  const challengeRecords = readChallengeRecords();
  
  const userProgress = challengeRecords[todayKey]?.[userId] || {
    completedChars: [],
    scores: {},
    totalScore: 0
  };
  
  const availableChars = poem.characters.filter(c => characterStrokes[c]);
  const uniqueChars = [...new Set(availableChars)];
  
  res.json({
    date: todayKey,
    poem: {
      id: poem.id,
      title: poem.title,
      author: poem.author,
      content: poem.content,
      characters: uniqueChars
    },
    progress: userProgress
  });
});

app.post('/api/challenge/submit', (req, res) => {
  try {
    const { character_id, score, user_id, character_char } = req.body;
    const todayKey = getTodayKey();
    const userId = user_id || 'default';
    
    const challengeRecords = readChallengeRecords();
    if (!challengeRecords[todayKey]) {
      challengeRecords[todayKey] = {};
    }
    if (!challengeRecords[todayKey][userId]) {
      challengeRecords[todayKey][userId] = {
        completedChars: [],
        scores: {},
        totalScore: 0
      };
    }
    
    const userProgress = challengeRecords[todayKey][userId];
    
    if (character_char) {
      const oldScore = userProgress.scores[character_char] || 0;
      userProgress.scores[character_char] = Math.max(oldScore, score);
      
      if (!userProgress.completedChars.includes(character_char) && score >= 60) {
        userProgress.completedChars.push(character_char);
      }
      
      const allScores = Object.values(userProgress.scores);
      userProgress.totalScore = allScores.length > 0 
        ? Math.round(allScores.reduce((a, b) => a + b, 0) / allScores.length)
        : 0;
    }
    
    saveChallengeRecords(challengeRecords);
    
    res.json({ success: true, progress: userProgress });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/challenge/leaderboard', (req, res) => {
  const todayKey = getTodayKey();
  const challengeRecords = readChallengeRecords();
  const userId = req.query.user_id || 'default';
  
  const todayRecords = challengeRecords[todayKey] || {};
  
  const leaderboard = [];
  
  for (const [uid, data] of Object.entries(todayRecords)) {
    if (data.totalScore > 0) {
      const mockUser = mockUsers[Math.abs(uid.charCodeAt(0) + uid.length) % mockUsers.length];
      leaderboard.push({
        user_id: uid,
        name: uid === 'default' ? '你' : mockUser?.name || `用户${uid.slice(-4)}`,
        avatar: uid === 'default' ? '😊' : mockUser?.avatar || '👤',
        score: data.totalScore,
        completed: data.completedChars.length,
        isMe: uid === userId
      });
    }
  }
  
  if (!leaderboard.find(l => l.user_id === userId)) {
    leaderboard.push({
      user_id: userId,
      name: '你',
      avatar: '😊',
      score: 0,
      completed: 0,
      isMe: true
    });
  }
  
  const mockScores = [95, 88, 82, 78, 75, 72, 68, 65];
  mockUsers.forEach((user, idx) => {
    if (!leaderboard.find(l => l.user_id === user.id)) {
      leaderboard.push({
        user_id: user.id,
        name: user.name,
        avatar: user.avatar,
        score: mockScores[idx] || 60,
        completed: Math.floor(Math.random() * 10) + 5,
        isMe: false
      });
    }
  });
  
  leaderboard.sort((a, b) => b.score - a.score);
  
  const finalLeaderboard = leaderboard.map((item, idx) => ({
    ...item,
    rank: idx + 1
  }));
  
  res.json({
    date: todayKey,
    leaderboard: finalLeaderboard
  });
});

app.get('/api/personal/weak-chars', (req, res) => {
  const userId = req.query.user_id || 'default';
  const personalData = readPersonalData();
  const userData = personalData[userId] || { weakChars: {} };
  
  const weakCharsList = Object.values(userData.weakChars || {})
    .filter(wc => wc.count >= 1)
    .sort((a, b) => a.avgScore - b.avgScore)
    .slice(0, 10);
  
  res.json({
    weakChars: weakCharsList
  });
});

app.get('/api/personal/recommendations', (req, res) => {
  const userId = req.query.user_id || 'default';
  const personalData = readPersonalData();
  const userData = personalData[userId] || { weakChars: {}, recentPractice: [] };
  
  const recommendations = [];
  const weakChars = Object.values(userData.weakChars || {})
    .sort((a, b) => a.avgScore - b.avgScore)
    .slice(0, 3);
  
  for (const wc of weakChars) {
    if (characterStrokes[wc.char]) {
      recommendations.push({
        type: 'weak',
        char: wc.char,
        charId: characterStrokes[wc.char].id,
        title: '易错字复习',
        desc: `平均分${wc.avgScore}分，建议多练习`,
        priority: 1
      });
    }
  }
  
  const recentChars = new Set((userData.recentPractice || []).map(p => p.char));
  const availableChars = charactersArray.filter(c => !recentChars.has(c.char)).slice(0, 3);
  
  for (const charInfo of availableChars) {
    recommendations.push({
      type: 'new',
      char: charInfo.char,
      charId: charInfo.id,
      title: '新字学习',
      desc: '扩展你的汉字库',
      priority: 2
    });
  }
  
  recommendations.sort((a, b) => a.priority - b.priority);
  
  res.json({
    recommendations: recommendations.slice(0, 5)
  });
});

app.get('/api/personal/history', (req, res) => {
  const userId = req.query.user_id || 'default';
  const limit = parseInt(req.query.limit) || 20;
  const records = readRecords()
    .filter(r => r.user_id === userId)
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .slice(0, limit);
  
  const charIdMap = {};
  for (const [char, info] of Object.entries(characterStrokes)) {
    charIdMap[info.id] = char;
  }
  
  const history = records.map(r => ({
    id: r.id,
    char: r.character_char || charIdMap[r.character_id] || '?',
    score: r.score,
    created_at: r.created_at
  }));
  
  res.json({ history });
});

app.listen(PORT, () => {
  console.log(`AI书法老师应用运行在 http://localhost:${PORT}`);
});