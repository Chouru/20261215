// ==========================================
// 1. 全域變數與遊戲狀態設定
// ==========================================
let bgImgs = [];          // 儲存背景圖（bg_1.png, bg_2.png, bg_3.png）
let heroStopImg;        // 主角靜止圖片（hero_stop.png）
let heroWalkImg;        // 主角行走圖片（hero_walk.png）
let guardImg;           // 關主圖片（guard.png）
let correctSound;       // 答對音效（correct.wav）
let wrongSound;         // 答錯音效（wrong.wav）
let questionRows = [];    // 從 data/questions.csv 讀取的題目清單

// 遊戲階段：'PLAYING'（闖關與答題中）、'EXIT_READY'（答完三關，往最右邊出口走）、'FINISHED'（抵達出口結算）
let gameStage = 'PLAYING';

// 玩家角色狀態
let playerX = 90;
let playerY = 0;
let playerSpeed = 4.2;
let facingRight = true;
let isWalking = false;
let walkFrameTimer = 0;

// 三位關主位置（依序分佈在關卡中，答完才能繼續往右走）
let guards = [
  { x: 320, name: '關主 1', cleared: false, questionIndex: 0 },
  { x: 560, name: '關主 2', cleared: false, questionIndex: 1 },
  { x: 800, name: '關主 3', cleared: false, questionIndex: 2 },
];

// 目前正在互動的關主與題目狀態
let activeGuard = null;
let currentQuestion = null;
let score = 0;
let feedbackMessage = '';
let feedbackTimer = 0;
let clearedNotified = false; // 避免重複送出 postMessage

// 最右邊出口的 X 座標
const EXIT_X = 940;

// ==========================================
// 2. 預載入素材（圖片、音效與題庫 CSV）
// ==========================================
function preload() {
  // 載入三張背景圖（若缺少某張圖也不讓整個遊戲崩潰）
  const bgPaths = [
    'assets/images/bg_1.png',
    'assets/images/bg_2.png',
    'assets/images/bg_3.png',
  ];
  for (const path of bgPaths) {
    loadImage(
      path,
      (img) => bgImgs.push(img),
      () => {}
    );
  }

  // 載入主角與關主精靈圖
  loadImage('assets/images/hero_stop.png', (img) => (heroStopImg = img), () => {});
  loadImage('assets/images/hero_walk.png', (img) => (heroWalkImg = img), () => {});
  loadImage('assets/images/guard.png', (img) => (guardImg = img), () => {});

  // 載入答對與答錯音效（若環境無音效檔可安全略過）
  if (typeof loadSound === 'function') {
    loadSound(
      'assets/sounds/correct.wav',
      (snd) => (correctSound = snd),
      () => {}
    );
    loadSound(
      'assets/sounds/wrong.wav',
      (snd) => (wrongSound = snd),
      () => {}
    );
  }

  // 載入題庫 CSV
  loadTable(
    'data/questions.csv',
    'csv',
    'header',
    (table) => {
      questionRows = table.getRows();
    },
    () => {
      questionRows = [];
    }
  );
}

// ==========================================
// 3. 畫布初始化與題目準備
// ==========================================
function setup() {
  const canvas = createCanvas(windowWidth, windowHeight);
  canvas.parent(document.body);
  textFont('Microsoft JhengHei, PingFang TC, sans-serif');

  playerY = height * 0.72;
  // 確保畫布取得鍵盤焦點，方便直接按方向鍵或數字鍵作答
  if (canvas.elt && typeof canvas.elt.focus === 'function') {
    canvas.elt.setAttribute('tabindex', '0');
    canvas.elt.focus();
  }
}

// 視窗大小改變時自動調整畫布
function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  playerY = height * 0.72;
}

// 取得指定關卡的題目（優先使用 questions.csv，若沒讀到則使用備用題目）
function getQuestionForGuard(guardIdx) {
  const fallbackQuestions = [
    {
      question: '在 Three.js 中，哪一種幾何體邊數設為 4 可以做出四角錐屋頂？',
      options: ['BoxGeometry', 'ConeGeometry', 'SphereGeometry'],
      answer: 2,
    },
    {
      question: '要讓電玩店門板像真門一樣繞著門邊轉開，應該怎麼做？',
      options: ['把門軸放在門邊', '放大門板尺寸', '刪除燈光'],
      answer: 1,
    },
    {
      question: 'p5.js 遊戲走到出口要通知外層小鎮網頁，通常使用哪個 API？',
      options: ['alert()', 'postMessage()', 'localStorage.clear()'],
      answer: 2,
    },
  ];

  if (questionRows && questionRows.length > 0) {
    const row = questionRows[guardIdx % questionRows.length];
    const qText =
      row.get('question') ||
      row.get('題目') ||
      row.obj[Object.keys(row.obj)[0]] ||
      fallbackQuestions[guardIdx % fallbackQuestions.length].question;

    const opts = [
      row.get('option1') || row.get('A') || fallbackQuestions[0].options[0],
      row.get('option2') || row.get('B') || fallbackQuestions[0].options[1],
      row.get('option3') || row.get('C') || fallbackQuestions[0].options[2],
    ];

    const rawAns = String(row.get('answer') || row.get('ans') || row.get('答案') || '1').trim();
    let ansIndex = 1;
    if (rawAns === '2' || rawAns.toUpperCase() === 'B') ansIndex = 2;
    else if (rawAns === '3' || rawAns.toUpperCase() === 'C') ansIndex = 3;
    else if (rawAns === '1' || rawAns.toUpperCase() === 'A') ansIndex = 1;

    return { question: qText, options: opts, answer: ansIndex };
  }

  return fallbackQuestions[guardIdx % fallbackQuestions.length];
}

// ==========================================
// 4. 主繪製迴圈：移動、關主互動、出口判定與畫面渲染
// ==========================================
function draw() {
  drawStageBackground();
  drawExitPortal();
  drawGuards();

  if (gameStage === 'PLAYING' || gameStage === 'EXIT_READY') {
    handlePlayerMovement();
    checkGuardEncounter();
    checkExitReached();
  }

  drawPlayer();
  drawHudAndPrompt();

  // 若正在出題，在畫面上方顯示題目與 1 / 2 / 3 選項
  if (activeGuard && currentQuestion) {
    drawQuestionBox(currentQuestion);
  }

  // 答題回饋訊息計時倒數
  if (feedbackTimer > 0) {
    feedbackTimer -= deltaTime / 1000;
    if (feedbackTimer <= 0) {
      feedbackMessage = '';
    }
  }
}

// 繪製關卡背景（隨進度切換 bg_1 ~ bg_3）
function drawStageBackground() {
  const stageIdx = Math.min(guards.filter((g) => g.cleared).length, bgImgs.length - 1);
  if (bgImgs.length > 0 && bgImgs[stageIdx]) {
    image(bgImgs[stageIdx], 0, 0, width, height);
  } else {
    background(24, 18, 45);
  }

  // 繪製下方地板走道
  noStroke();
  fill(20, 14, 36, 210);
  rect(0, height * 0.72, width, height * 0.28);

  stroke(255, 42, 133);
  strokeWeight(3);
  line(0, height * 0.72, width, height * 0.72);
}

// 繪製最右邊的「出口」
function drawExitPortal() {
  const portalX = mapXToScreen(EXIT_X);
  const portalY = height * 0.72;
  const allCleared = guards.every((g) => g.cleared);

  push();
  translate(portalX, portalY);
  noStroke();
  fill(allCleared ? color(0, 245, 160, 210) : color(120, 120, 140, 140));
  rect(-28, -110, 56, 110, 10);

  fill(255);
  textAlign(CENTER, CENTER);
  textSize(18);
  textStyle(BOLD);
  text('出口', 0, -132);
  pop();
}

// 繪製三位關主
function drawGuards() {
  for (const g of guards) {
    const sx = mapXToScreen(g.x);
    const sy = height * 0.72;

    push();
    translate(sx, sy);

    if (guardImg) {
      imageMode(CENTER);
      image(guardImg, 0, -45, 64, 90);
    } else {
      noStroke();
      fill(g.cleared ? '#4cc9f0' : '#ffbe0b');
      rect(-22, -85, 44, 85, 8);
    }

    // 關主頭頂標籤
    fill(255);
    textAlign(CENTER, CENTER);
    textSize(15);
    textStyle(BOLD);
    text(g.cleared ? `${g.name} ✓` : `${g.name} ?`, 0, -104);
    pop();
  }
}

// 處理主角左右移動（鍵盤 ←/→ 或 A/D）
function handlePlayerMovement() {
  // 正在答題時暫停走動，避免誤觸移動
  if (activeGuard) {
    isWalking = false;
    return;
  }

  let moveX = 0;
  if (keyIsDown(LEFT_ARROW) || keyIsDown(65)) {
    moveX -= playerSpeed;
    facingRight = false;
  }
  if (keyIsDown(RIGHT_ARROW) || keyIsDown(68)) {
    moveX += playerSpeed;
    facingRight = true;
  }

  // 若尚未答完三位關主，限制不能超越第一位尚未通關的關主
  const nextGuard = guards.find((g) => !g.cleared);
  let maxAllowedX = EXIT_X + 20;
  if (nextGuard) {
    maxAllowedX = nextGuard.x - 24;
  }

  playerX = constrain(playerX + moveX, 40, maxAllowedX);
  isWalking = moveX !== 0;
}

// 檢查是否走到尚未通關的關主面前並觸發題目（已補齊中斷的條件與大括號）
function checkGuardEncounter() {
  if (activeGuard) return;

  for (const g of guards) {
    if (!g.cleared && abs(playerX - (g.x - 36)) < 28) {
      activeGuard = g;
      currentQuestion = getQuestionForGuard(g.questionIndex);
      break;
    }
  }
}

// 檢查是否答完三位關主並走到最右邊的「出口」
function checkExitReached() {
  const allCleared = guards.every((g) => g.cleared);
  if (allCleared && playerX >= EXIT_X - 24 && !clearedNotified) {
    clearedNotified = true;
    gameStage = 'FINISHED';
    notifyParentGameCleared(score);
  }
}

// 通知外層 3D 小鎮網頁遊戲已破關並傳回得分
function notifyParentGameCleared(finalScore) {
  const message = {
    type: 'game-cleared',
    score: finalScore,
  };

  if (window.parent && window.parent !== window) {
    window.parent.postMessage(message, '*');
  }
}

// 繪製主角（使用 hero_walk.png / hero_stop.png，若無圖片則畫簡易替代角色）
function drawPlayer() {
  const sx = mapXToScreen(playerX);
  const sy = playerY;

  if (isWalking) {
    walkFrameTimer += deltaTime / 1000;
  } else {
    walkFrameTimer = 0;
  }

  const bobOffset = isWalking ? sin(walkFrameTimer * 14) * 5 : 0;

  push();
  translate(sx, sy + bobOffset);
  if (!facingRight) {
    scale(-1, 1);
  }

  if (isWalking && heroWalkImg) {
    imageMode(CENTER);
    image(heroWalkImg, 0, -45, 68, 92);
  } else if (heroStopImg) {
    imageMode(CENTER);
    image(heroStopImg, 0, -45, 68, 92);
  } else {
    noStroke();
    fill('#ff2a85');
    rect(-20, -85, 40, 85, 8);
  }
  pop();
}

// 繪製左上角關卡進度與下方操作提示
function drawHudAndPrompt() {
  const clearedCount = guards.filter((g) => g.cleared).length;

  push();
  noStroke();
  fill(15, 10, 30, 210);
  rect(18, 18, 250, 56, 10);

  fill('#ff70c8');
  textAlign(LEFT, CENTER);
  textSize(18);
  textStyle(BOLD);
  text(`關主進度：${clearedCount} / 3 得分：${score}`, 32, 46);

  // 提示文字
  textAlign(CENTER, CENTER);
  textSize(18);
  fill('#ffffff');
  if (feedbackMessage) {
    text(feedbackMessage, width / 2, height - 36);
  } else if (gameStage === 'FINISHED') {
    text('已抵達出口，正在返回 3D 小鎮...', width / 2, height - 36);
  } else if (clearedCount >= 3) {
    text('三位關主都通過了！請往最右邊的「出口」前進！', width / 2, height - 36);
  } else {
    text('按 ← → 或 A D 往右走，遇到關主回答題目（按鍵盤 1、2、3 或點擊選項）', width / 2, height - 36);
  }
  pop();
}

// 繪製題目視窗
function drawQuestionBox(qData) {
  const boxW = min(width - 60, 680);
  const boxH = 250;
  const bx = (width - boxW) / 2;
  const by = 48;

  push();
  fill(18, 12, 38, 240);
  stroke('#ff2a85');
  strokeWeight(3);
  rect(bx, by, boxW, boxH, 16);

  noStroke();
  fill('#ffd166');
  textAlign(LEFT, TOP);
  textSize(18);
  textStyle(BOLD);
  text(`${activeGuard.name} 的挑戰：`, bx + 24, by + 18);

  fill('#ffffff');
  textSize(20);
  text(qData.question, bx + 24, by + 48, boxW - 48, 54);

  // 繪製三個選項按鈕（1、2、3）
  for (let i = 0; i < 3; i++) {
    const oy = by + 114 + i * 40;
    const ow = boxW - 48;
    const oh = 32;

    fill(42, 28, 74);
    stroke('#72efdd');
    strokeWeight(1.5);
    rect(bx + 24, oy, ow, oh, 8);

    noStroke();
    fill('#ffffff');
    textSize(16);
    textAlign(LEFT, CENTER);
    text(`(${i + 1}) ${qData.options[i] || ''}`, bx + 36, oy + oh / 2);
  }
  pop();
}

// 處理答題結果
function submitAnswer(choiceNum) {
  if (!activeGuard || !currentQuestion) return;

  if (choiceNum === currentQuestion.answer) {
    score += 1;
    feedbackMessage = '答對了！可以繼續往前走！';
    if (correctSound && typeof correctSound.play === 'function') {
      correctSound.play();
    }
  } else {
    feedbackMessage = `答錯了！正確答案是 (${currentQuestion.answer})`;
    if (wrongSound && typeof wrongSound.play === 'function') {
      wrongSound.play();
    }
  }

  feedbackTimer = 2.0;
  activeGuard.cleared = true;
  activeGuard = null;
  currentQuestion = null;

  if (guards.every((g) => g.cleared)) {
    gameStage = 'EXIT_READY';
  }
}

// 鍵盤作答（1、2、3）
function keyPressed() {
  if (!activeGuard || !currentQuestion) return;

  if (key === '1') submitAnswer(1);
  else if (key === '2') submitAnswer(2);
  else if (key === '3') submitAnswer(3);
}

// 滑鼠點擊選項作答
function mousePressed() {
  if (!activeGuard || !currentQuestion) return;

  const boxW = min(width - 60, 680);
  const bx = (width - boxW) / 2;
  const by = 48;
  const ow = boxW - 48;
  const oh = 32;

  for (let i = 0; i < 3; i++) {
    const oy = by + 114 + i * 40;
    if (mouseX >= bx + 24 && mouseX <= bx + 24 + ow && mouseY >= oy && mouseY <= oy + oh) {
      submitAnswer(i + 1);
      break;
    }
  }
}

// 隨著主角前進，讓畫面鏡頭平順跟隨
function mapXToScreen(worldX) {
  const cameraOffsetX = constrain(playerX - width * 0.35, 0, max(0, EXIT_X - width + 140));
  return worldX - cameraOffsetX;
}