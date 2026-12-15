// 從 importmap 對應的 ./lib/three.module.js 載入 Three.js
import * as THREE from 'three';

// ==========================================
// 1. 場景、相機與渲染器初始化
// ==========================================
const container = document.getElementById('scene-container');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);
scene.fog = new THREE.Fog(0x87ceeb, 26, 68);

const camera = new THREE.PerspectiveCamera(
  60,
  window.innerWidth / window.innerHeight,
  0.1,
  1000
);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
container.appendChild(renderer.domElement);

// ==========================================
// 2. 燈光設定
// ==========================================
scene.add(new THREE.AmbientLight(0xffffff, 0.68));

const dirLight = new THREE.DirectionalLight(0xffffff, 0.9);
dirLight.position.set(16, 28, 18);
dirLight.castShadow = true;
dirLight.shadow.mapSize.width = 2048;
dirLight.shadow.mapSize.height = 2048;
dirLight.shadow.camera.near = 1;
dirLight.shadow.camera.far = 85;
const shadowBound = 25;
dirLight.shadow.camera.left = -shadowBound;
dirLight.shadow.camera.right = shadowBound;
dirLight.shadow.camera.top = shadowBound;
dirLight.shadow.camera.bottom = -shadowBound;
scene.add(dirLight);

// ==========================================
// 3. 40×40 草地與多條道路
// ==========================================
const PLAYER_BOUND = 19.2;

// 40×40 草地
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(40, 40),
  new THREE.MeshStandardMaterial({ color: 0x57ab32 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// 產生柏油路與白色虛線
function createRoad(width, depth, x, z, isHorizontal) {
  const road = new THREE.Mesh(
    new THREE.BoxGeometry(width, 0.04, depth),
    new THREE.MeshStandardMaterial({ color: 0x3b3c42 })
  );
  road.position.set(x, 0.02, z);
  road.receiveShadow = true;
  scene.add(road);

  const lineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const totalLen = isHorizontal ? width : depth;
  const count = Math.floor(totalLen / 2.6);

  for (let i = 0; i < count; i++) {
    const lineGeo = isHorizontal
      ? new THREE.BoxGeometry(1.1, 0.05, 0.14)
      : new THREE.BoxGeometry(0.14, 0.05, 1.1);
    const line = new THREE.Mesh(lineGeo, lineMat);
    const offset = -totalLen / 2 + 1.3 + i * 2.6;
    if (isHorizontal) {
      line.position.set(x + offset, 0.03, z);
    } else {
      line.position.set(x, 0.03, z + offset);
    }
    scene.add(line);
  }
}

createRoad(40, 4.2, 0, 2.5, true);
createRoad(40, 3.6, 0, -11.5, true);
createRoad(4.2, 40, -2.5, 0, false);
createRoad(3.8, 40, 14.5, 0, false);

// ==========================================
// 4. 碰撞箱與邊界檢查
// ==========================================
const colliders = [];

function registerCollider(cx, cz, width, depth) {
  const padX = width / 2 + 0.45;
  const padZ = depth / 2 + 0.45;
  colliders.push({
    minX: cx - padX,
    maxX: cx + padX,
    minZ: cz - padZ,
    maxZ: cz + padZ,
  });
}

function isBlockedAt(x, z) {
  if (x < -PLAYER_BOUND || x > PLAYER_BOUND || z < -PLAYER_BOUND || z > PLAYER_BOUND) {
    return true;
  }
  for (const box of colliders) {
    if (x > box.minX && x < box.maxX && z > box.minZ && z < box.maxZ) {
      return true;
    }
  }
  return false;
}

// ==========================================
// 5. 多棟顏色不同的房子（方塊 + 四角錐屋頂）
// ==========================================
function createHouse(x, z, width, height, depth, wallColor, roofColor, rotY = 0) {
  const house = new THREE.Group();
  house.position.set(x, 0, z);
  house.rotation.y = rotY;

  const wall = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, depth),
    new THREE.MeshStandardMaterial({ color: wallColor })
  );
  wall.position.y = height / 2;
  wall.castShadow = true;
  wall.receiveShadow = true;
  house.add(wall);

  const roofRadius = Math.max(width, depth) * 0.78;
  const roofHeight = height * 0.65;
  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(roofRadius, roofHeight, 4),
    new THREE.MeshStandardMaterial({ color: roofColor })
  );
  roof.position.y = height + roofHeight / 2;
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  house.add(roof);

  scene.add(house);

  const swapped = Math.abs(Math.sin(rotY)) > 0.5;
  registerCollider(x, z, swapped ? depth : width, swapped ? width : depth);
}

createHouse(-11, -5, 4.6, 3.2, 4.4, 0xf4a261, 0xe76f51, 0);
createHouse(-11, 9, 5.0, 3.4, 4.2, 0xe9c46a, 0x2a9d8f, Math.PI);
createHouse(8.5, 9.5, 4.8, 3.3, 4.6, 0xa8dadc, 0x457b9d, Math.PI);
createHouse(-12, -16.5, 4.2, 3.0, 4.0, 0xf28482, 0x6d597a, 0);

// ==========================================
// 6. 深紫色「GAME 電玩店」與可轉動門板
// ==========================================
const arcadePos = { x: 7.5, z: -4.5 };
const arcadeSize = { w: 7.4, h: 4.6, d: 5.8 };

const arcadeGroup = new THREE.Group();
arcadeGroup.position.set(arcadePos.x, 0, arcadePos.z);
scene.add(arcadeGroup);

const arcadeBody = new THREE.Mesh(
  new THREE.BoxGeometry(arcadeSize.w, arcadeSize.h, arcadeSize.d),
  new THREE.MeshStandardMaterial({ color: 0x3a1463 })
);
arcadeBody.position.y = arcadeSize.h / 2;
arcadeBody.castShadow = true;
arcadeBody.receiveShadow = true;
arcadeGroup.add(arcadeBody);

const arcadeRoof = new THREE.Mesh(
  new THREE.ConeGeometry(5.6, 2.3, 4),
  new THREE.MeshStandardMaterial({ color: 0x220542 })
);
arcadeRoof.position.y = arcadeSize.h + 1.15;
arcadeRoof.rotation.y = Math.PI / 4;
arcadeRoof.castShadow = true;
arcadeGroup.add(arcadeRoof);

// CanvasTexture 霓虹粉紅字招牌「GAME 電玩店」
function createSignTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#140424';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = '#ff2a85';
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, canvas.width - 20, canvas.height - 20);

  ctx.font = 'bold 56px "Microsoft JhengHei", "PingFang TC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = '#ff2a85';
  ctx.shadowBlur = 24;
  ctx.fillStyle = '#ff70c8';
  ctx.fillText('GAME 電玩店', canvas.width / 2, canvas.height / 2);

  return new THREE.CanvasTexture(canvas);
}

const signTex = createSignTexture();
const roofSign = new THREE.Mesh(
  new THREE.BoxGeometry(5.2, 1.45, 0.35),
  new THREE.MeshStandardMaterial({
    map: signTex,
    emissive: 0xff2a85,
    emissiveMap: signTex,
    emissiveIntensity: 0.75,
  })
);
roofSign.position.set(0, arcadeSize.h + 1.1, arcadeSize.d / 2 - 0.55);
roofSign.rotation.x = -0.25;
arcadeGroup.add(roofSign);

// 門洞與繞門邊轉動的門軸
const doorW = 1.6;
const doorH = 2.4;
const doorFrontZ = arcadeSize.d / 2 + 0.02;

const doorwayBack = new THREE.Mesh(
  new THREE.PlaneGeometry(doorW, doorH),
  new THREE.MeshBasicMaterial({ color: 0x090212 })
);
doorwayBack.position.set(0, doorH / 2, doorFrontZ);
arcadeGroup.add(doorwayBack);

const doorHinge = new THREE.Group();
doorHinge.position.set(-doorW / 2, 0, doorFrontZ + 0.04);
arcadeGroup.add(doorHinge);

const doorPanel = new THREE.Mesh(
  new THREE.BoxGeometry(doorW, doorH, 0.14),
  new THREE.MeshStandardMaterial({ color: 0xff2a85 })
);
doorPanel.position.set(doorW / 2, doorH / 2, 0);
doorPanel.castShadow = true;
doorHinge.add(doorPanel);

registerCollider(arcadePos.x, arcadePos.z, arcadeSize.w, arcadeSize.d);

const doorOutsidePoint = new THREE.Vector3(
  arcadePos.x,
  0,
  arcadePos.z + arcadeSize.d / 2 + 1.05
);
const doorInsidePoint = new THREE.Vector3(
  arcadePos.x,
  0,
  arcadePos.z + arcadeSize.d / 2 - 0.75
);

// ==========================================
// 7. 不同顏色的多棵樹
// ==========================================
function createTree(x, z, crownColor, scale = 1) {
  const tree = new THREE.Group();
  tree.position.set(x, 0, z);
  tree.scale.setScalar(scale);

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.34, 1.6, 10),
    new THREE.MeshStandardMaterial({ color: 0x6f4e37 })
  );
  trunk.position.y = 0.8;
  trunk.castShadow = true;
  tree.add(trunk);

  const leafMat = new THREE.MeshStandardMaterial({ color: crownColor });
  const crown1 = new THREE.Mesh(new THREE.ConeGeometry(1.3, 2.0, 10), leafMat);
  crown1.position.y = 2.2;
  crown1.castShadow = true;

  const crown2 = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.6, 10), leafMat);
  crown2.position.y = 3.2;
  crown2.castShadow = true;

  tree.add(crown1, crown2);
  scene.add(tree);

  registerCollider(x, z, 0.65 * scale, 0.65 * scale);
}

createTree(-6.5, -2.5, 0x2d6a4f, 1.1);
createTree(-16.5, 5.5, 0x40916c, 1.2);
createTree(-6.5, 14.5, 0x52b788, 1.0);
createTree(2.5, 14.5, 0x74c69d, 1.15);
createTree(17.5, 7.5, 0x2b9348, 1.05);
createTree(17.5, -5.5, 0xe9c46a, 1.15);
createTree(16.5, -16.5, 0xe76f51, 1.2);
createTree(3.5, -16.5, 0x38b000, 1.0);
createTree(-16.5, -11.5, 0x80b918, 1.1);

// ==========================================
// 8. 主角（方塊身體、球形頭、圓柱手腳、紅色帽子）
// ==========================================
const player = new THREE.Group();
player.position.set(4.5, 0, 5.5);
player.rotation.y = Math.atan2(arcadePos.x - 4.5, arcadePos.z - 5.5);
scene.add(player);

const bodyMat = new THREE.MeshStandardMaterial({ color: 0x3a86ff });
const headMat = new THREE.MeshStandardMaterial({ color: 0xffcdb2 });
const armMat = new THREE.MeshStandardMaterial({ color: 0xffcdb2 });
const legMat = new THREE.MeshStandardMaterial({ color: 0x1d3557 });
const capMat = new THREE.MeshStandardMaterial({ color: 0xe63946 });

const torso = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.95, 0.46), bodyMat);
torso.position.y = 1.15;
torso.castShadow = true;
player.add(torso);

const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 16), headMat);
head.position.y = 1.98;
head.castShadow = true;
player.add(head);

const capCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.37, 0.24, 16), capMat);
capCrown.position.y = 2.31;
capCrown.castShadow = true;

const capBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.05, 16), capMat);
capBrim.position.set(0, 2.21, 0.13);
capBrim.castShadow = true;
player.add(capCrown, capBrim);

function createLimbPivot(radius, length, material) {
  const pivot = new THREE.Group();
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 12), material);
  cyl.position.y = -length / 2;
  cyl.castShadow = true;
  pivot.add(cyl);
  return pivot;
}

const leftArmPivot = createLimbPivot(0.11, 0.7, armMat);
leftArmPivot.position.set(-0.5, 1.55, 0);
player.add(leftArmPivot);

const rightArmPivot = createLimbPivot(0.11, 0.7, armMat);
rightArmPivot.position.set(0.5, 1.55, 0);
player.add(rightArmPivot);

const leftLegPivot = createLimbPivot(0.13, 0.7, legMat);
leftLegPivot.position.set(-0.2, 0.7, 0);
player.add(leftLegPivot);

const rightLegPivot = createLimbPivot(0.13, 0.7, legMat);
rightLegPivot.position.set(0.2, 0.7, 0);
player.add(rightLegPivot);

// ==========================================
// 9. 輸入控制（鍵盤、手機按鈕、點擊地面移動）
// ==========================================
const inputState = { up: false, down: false, left: false, right: false };
let walkTarget = null;

window.addEventListener('keydown', (e) => {
  if (gameState !== 'PLAYING') return;
  switch (e.code) {
    case 'ArrowUp':
    case 'KeyW':
      inputState.up = true;
      walkTarget = null;
      break;
    case 'ArrowDown':
    case 'KeyS':
      inputState.down = true;
      walkTarget = null;
      break;
    case 'ArrowLeft':
    case 'KeyA':
      inputState.left = true;
      walkTarget = null;
      break;
    case 'ArrowRight':
    case 'KeyD':
      inputState.right = true;
      walkTarget = null;
      break;
    case 'KeyE':
      triggerOpenDoor();
      break;
  }
});

window.addEventListener('keyup', (e) => {
  switch (e.code) {
    case 'ArrowUp':
    case 'KeyW':
      inputState.up = false;
      break;
    case 'ArrowDown':
    case 'KeyS':
      inputState.down = false;
      break;
    case 'ArrowLeft':
    case 'KeyA':
      inputState.left = false;
      break;
    case 'ArrowRight':
    case 'KeyD':
      inputState.right = false;
      break;
  }
});

function bindDirectionButton(buttonId, dirKey) {
  const btn = document.getElementById(buttonId);
  const press = (e) => {
    e.preventDefault();
    e.stopPropagation();
    inputState[dirKey] = true;
    walkTarget = null;
    btn.classList.add('pressed');
  };
  const release = (e) => {
    e.preventDefault();
    e.stopPropagation();
    inputState[dirKey] = false;
    btn.classList.remove('pressed');
  };

  btn.addEventListener('touchstart', press, { passive: false });
  btn.addEventListener('touchend', release);
  btn.addEventListener('touchcancel', release);
  btn.addEventListener('mousedown', press);
  btn.addEventListener('mouseup', release);
  btn.addEventListener('mouseleave', release);
}

bindDirectionButton('btn-up', 'up');
bindDirectionButton('btn-down', 'down');
bindDirectionButton('btn-left', 'left');
bindDirectionButton('btn-right', 'right');

document.getElementById('btn-action').addEventListener('click', (e) => {
  e.stopPropagation();
  triggerOpenDoor();
});

const raycaster = new THREE.Raycaster();
const ndcPointer = new THREE.Vector2();

renderer.domElement.addEventListener('pointerdown', (e) => {
  if (gameState !== 'PLAYING') return;
  ndcPointer.x = (e.clientX / window.innerWidth) * 2 - 1;
  ndcPointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(ndcPointer, camera);
  const hits = raycaster.intersectObject(ground);
  if (hits.length > 0) {
    const pt = hits[0].point;
    walkTarget = new THREE.Vector3(
      THREE.MathUtils.clamp(pt.x, -PLAYER_BOUND, PLAYER_BOUND),
      0,
      THREE.MathUtils.clamp(pt.z, -PLAYER_BOUND, PLAYER_BOUND)
    );
  }
});

// ==========================================
// 10. 狀態機與 p5.js iframe 溝通
// ==========================================
let gameState = 'PLAYING'; // 'PLAYING' | 'ENTERING' | 'IN_GAME' | 'EXITING'
let phaseTimer = 0;
let currentDoorAngle = 0;
let targetDoorAngle = 0;
let limbPhase = 0;

const promptEl = document.getElementById('prompt-text');
const clearBannerEl = document.getElementById('clear-banner');
const fadeOverlayEl = document.getElementById('fade-overlay');
const gameFrameEl = document.getElementById('game-frame');

function isNearDoor() {
  return player.position.distanceTo(doorOutsidePoint) <= 2.0;
}

function triggerOpenDoor() {
  if (gameState !== 'PLAYING' || !isNearDoor()) return;
  inputState.up = inputState.down = inputState.left = inputState.right = false;
  walkTarget = null;
  promptEl.classList.add('hidden');
  clearBannerEl.classList.add('hidden');
  gameState = 'ENTERING';
  phaseTimer = 0;
  targetDoorAngle = -Math.PI * 0.56;
}

function openP5Game() {
  gameState = 'IN_GAME';
  gameFrameEl.src = 'game/index.html';
  gameFrameEl.classList.add('active');
  gameFrameEl.onload = () => {
    gameFrameEl.focus();
    if (gameFrameEl.contentWindow) {
      gameFrameEl.contentWindow.focus();
    }
  };
}

window.addEventListener('message', (event) => {
  const payload = event.data;
  if (payload && payload.type === 'game-cleared') {
    const score = typeof payload.score === 'number' ? payload.score : 0;
    onGameCleared(score);
  }
});

function onGameCleared(score) {
  gameFrameEl.classList.remove('active');
  gameFrameEl.src = '';
  player.position.copy(doorInsidePoint);
  player.position.y = 0;
  player.rotation.y = 0;
  currentDoorAngle = -Math.PI * 0.56;
  targetDoorAngle = -Math.PI * 0.56;
  fadeOverlayEl.classList.remove('active');
  gameState = 'EXITING';
  phaseTimer = 0;
  clearBannerEl.textContent = `闖關完成！得分 ${score} / 3`;
  clearBannerEl.classList.remove('hidden');
}

// ==========================================
// 11. 主迴圈與相機跟隨
// ==========================================
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  currentDoorAngle = THREE.MathUtils.lerp(currentDoorAngle, targetDoorAngle, dt * 8);
  doorHinge.rotation.y = currentDoorAngle;

  if (gameState === 'PLAYING') {
    updateFreeWalk(dt);
  } else if (gameState === 'ENTERING') {
    updateEnterArcade(dt);
  } else if (gameState === 'EXITING') {
    updateExitArcade(dt);
  }

  updateCamera(dt);
  renderer.render(scene, camera);
}

function updateFreeWalk(dt) {
  const moveSpeed = 5.5;
  const turnSpeed = 3.2;
  let moving = false;

  if (inputState.left) player.rotation.y += turnSpeed * dt;
  if (inputState.right) player.rotation.y -= turnSpeed * dt;

  let forwardFactor = 0;
  if (inputState.up) forwardFactor += 1;
  if (inputState.down) forwardFactor -= 1;

  if (forwardFactor !== 0) {
    const dx = Math.sin(player.rotation.y) * forwardFactor * moveSpeed * dt;
    const dz = Math.cos(player.rotation.y) * forwardFactor * moveSpeed * dt;
    moving = moveWithCollision(dx, dz);
  } else if (walkTarget) {
    const deltaVec = new THREE.Vector3().subVectors(walkTarget, player.position);
    deltaVec.y = 0;
    const dist = deltaVec.length();
    if (dist > 0.2) {
      player.rotation.y = Math.atan2(deltaVec.x, deltaVec.z);
      const step = Math.min(dist, moveSpeed * dt);
      deltaVec.normalize();
      moving = moveWithCollision(deltaVec.x * step, deltaVec.z * step);
      if (!moving) walkTarget = null;
    } else {
      walkTarget = null;
    }
  }

  animateLimbs(moving, dt);
  if (isNearDoor()) {
    promptEl.classList.remove('hidden');
  } else {
    promptEl.classList.add('hidden');
  }
}

function moveWithCollision(dx, dz) {
  let didMove = false;
  const nextX = player.position.x + dx;
  if (!isBlockedAt(nextX, player.position.z)) {
    player.position.x = nextX;
    didMove = true;
  }
  const nextZ = player.position.z + dz;
  if (!isBlockedAt(player.position.x, nextZ)) {
    player.position.z = nextZ;
    didMove = true;
  }
  return didMove;
}

function updateEnterArcade(dt) {
  phaseTimer += dt;
  if (phaseTimer > 0.35) {
    const toInside = new THREE.Vector3().subVectors(doorInsidePoint, player.position);
    toInside.y = 0;
    if (toInside.length() > 0.08) {
      player.rotation.y = Math.atan2(toInside.x, toInside.z);
      toInside.normalize();
      player.position.addScaledVector(toInside, 3.2 * dt);
      animateLimbs(true, dt);
    }
  }
  if (phaseTimer > 0.85) {
    fadeOverlayEl.classList.add('active');
  }
  if (phaseTimer >= 1.45) {
    animateLimbs(false, dt);
    openP5Game();
  }
}

function updateExitArcade(dt) {
  phaseTimer += dt;
  if (phaseTimer < 0.75) {
    const exitTarget = new THREE.Vector3(doorOutsidePoint.x, 0, doorOutsidePoint.z + 0.7);
    const toExit = new THREE.Vector3().subVectors(exitTarget, player.position);
    toExit.y = 0;
    if (toExit.length() > 0.08) {
      player.rotation.y = Math.atan2(toExit.x, toExit.z);
      toExit.normalize();
      player.position.addScaledVector(toExit, 4.2 * dt);
    }
    animateLimbs(true, dt, 1.35);
  } else if (phaseTimer < 1.55) {
    const jumpT = (phaseTimer - 0.75) / 0.8;
    player.position.y = Math.sin(jumpT * Math.PI) * 1.1;
    leftArmPivot.rotation.x = THREE.MathUtils.lerp(leftArmPivot.rotation.x, -2.85, dt * 12);
    rightArmPivot.rotation.x = THREE.MathUtils.lerp(rightArmPivot.rotation.x, -2.85, dt * 12);
    leftLegPivot.rotation.x = 0;
    rightLegPivot.rotation.x = 0;
  } else {
    player.position.y = 0;
    targetDoorAngle = 0;
    animateLimbs(false, dt);
    gameState = 'PLAYING';
  }
}

function animateLimbs(isMoving, dt, speedScale = 1) {
  if (isMoving) {
    limbPhase += dt * 10 * speedScale;
    const swing = Math.sin(limbPhase) * 0.65;
    leftArmPivot.rotation.x = swing;
    rightArmPivot.rotation.x = -swing;
    leftLegPivot.rotation.x = -swing;
    rightLegPivot.rotation.x = swing;
  } else {
    leftArmPivot.rotation.x = THREE.MathUtils.lerp(leftArmPivot.rotation.x, 0, dt * 10);
    rightArmPivot.rotation.x = THREE.MathUtils.lerp(rightArmPivot.rotation.x, 0, dt * 10);
    leftLegPivot.rotation.x = THREE.MathUtils.lerp(leftLegPivot.rotation.x, 0, dt * 10);
    rightLegPivot.rotation.x = THREE.MathUtils.lerp(rightLegPivot.rotation.x, 0, dt * 10);
  }
}

function updateCamera(dt) {
  const followDist = 6.2;
  const followHeight = 3.8;
  const desiredX = player.position.x - Math.sin(player.rotation.y) * followDist;
  const desiredZ = player.position.z - Math.cos(player.rotation.y) * followDist;
  const desiredY = player.position.y + followHeight;

  camera.position.lerp(new THREE.Vector3(desiredX, desiredY, desiredZ), dt * 6);
  camera.lookAt(player.position.x, player.position.y + 1.4, player.position.z);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

animate();