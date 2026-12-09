const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const scoreEl = document.getElementById('score');
const coinsEl = document.getElementById('coins');
const livesEl = document.getElementById('lives');
const progressEl = document.getElementById('progress');
const overlay = document.getElementById('overlay');
const overlayBox = overlay.querySelector('.overlay-box');
const overlayTitle = document.getElementById('overlay-title');
const overlayMessage = document.getElementById('overlay-message');
const finalScoreEl = document.getElementById('final-score');
const restartBtn = document.getElementById('restart-btn');

// Configurações do mundo
const GRAVITY = 0.55;
const FRICTION = 0.82;
const MAP_WIDTH = 3200;
const GROUND_Y = 420;

// Estado do jogo
let gameState = 'playing'; // 'playing' | 'gameover' | 'victory'
let score = 0;
let coinCount = 0;
let lives = 3;
let cameraX = 0;
let keys = {};
let fireCooldown = 0;

// Web Audio API para sons retro simples (sem arquivos externos)
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
function playSound(freq, duration, type = 'square') {
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
  gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + duration);
}

// Jogador (Mario)
let player = {};
let fireballs = [];
let powerups = [];
let enemies = [];
let coins = [];
let platforms = [];
let pipes = [];
let flagPole = { x: 3120, y: 180, width: 10, height: 240 };

function initGame() {
  gameState = 'playing';
  score = 0;
  coinCount = 0;
  lives = 3;
  cameraX = 0;
  fireCooldown = 0;

  player = {
    x: 80,
    y: GROUND_Y - 40,
    width: 32,
    height: 40,
    vx: 0,
    vy: 0,
    speed: 4.5,
    jumpPower: -12.5,
    onGround: false,
    facing: 1, // 1 = direita, -1 = esquerda
    invulnerable: 0,
    isBig: false,
    hasFire: false
  };

  fireballs = [];
  powerups = [];

  // Mapa: Chão com buracos (fossos)
  platforms = [
    // Chão principal em segmentos
    { x: 0, y: GROUND_Y, width: 900, height: 60, type: 'ground' },
    { x: 1020, y: GROUND_Y, width: 750, height: 60, type: 'ground' },
    { x: 1900, y: GROUND_Y, width: 650, height: 60, type: 'ground' },
    { x: 2670, y: GROUND_Y, width: 530, height: 60, type: 'ground' },

    // Blocos flutuantes e plataformas
    { x: 200, y: 310, width: 36, height: 32, type: 'question', used: false },
    { x: 260, y: 310, width: 120, height: 32, type: 'brick' },
    { x: 460, y: 240, width: 36, height: 32, type: 'question', used: false },
    { x: 500, y: 240, width: 60, height: 32, type: 'brick' },
    { x: 910, y: 340, width: 100, height: 24, type: 'brick' },
    { x: 1180, y: 300, width: 140, height: 32, type: 'brick' },
    { x: 1450, y: 230, width: 36, height: 32, type: 'question', used: false },
    { x: 1490, y: 230, width: 64, height: 32, type: 'brick' },
    { x: 1780, y: 330, width: 110, height: 24, type: 'brick' },
    { x: 2050, y: 290, width: 160, height: 32, type: 'brick' },
    { x: 2350, y: 260, width: 36, height: 32, type: 'question', used: false },
    { x: 2560, y: 330, width: 100, height: 24, type: 'brick' },
    { x: 2720, y: 300, width: 36, height: 32, type: 'question', used: false }
  ];

  // Sorteia aleatoriamente o conteúdo de cada bloco amarelo (?)
  const rewards = ['mushroom', 'flower', 'coin'];
  for (const p of platforms) {
    if (p.type === 'question') {
      p.reward = rewards[Math.floor(Math.random() * rewards.length)];
    }
  }

  // Canos verdes
  pipes = [
    { x: 580, y: GROUND_Y - 60, width: 48, height: 60 },
    { x: 1350, y: GROUND_Y - 80, width: 48, height: 80 },
    { x: 2250, y: GROUND_Y - 70, width: 48, height: 70 }
  ];

  // Power-ups (Cogumelo vermelho e Flor vermelha)
  for (const pu of powerups) {
    if (pu.type === 'mushroom') {
      ctx.fillStyle = '#ffe0bd';
      ctx.fillRect(pu.x + 7, pu.y + 14, 14, 14);
      ctx.fillStyle = '#e52521';
      ctx.beginPath();
      ctx.arc(pu.x + 14, pu.y + 14, 14, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(pu.x + 9, pu.y + 8, 3, 0, Math.PI * 2);
      ctx.arc(pu.x + 19, pu.y + 8, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (pu.type === 'flower') {
      ctx.fillStyle = '#43b047';
      ctx.fillRect(pu.x + 12, pu.y + 14, 4, 14);
      ctx.fillStyle = '#e52521';
      ctx.beginPath();
      ctx.arc(pu.x + 14, pu.y + 10, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fbd000';
      ctx.beginPath();
      ctx.arc(pu.x + 14, pu.y + 10, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Moedas pelo mapa
  coins = [
    { x: 290, y: 265, collected: false },
    { x: 330, y: 265, collected: false },
    { x: 495, y: 195, collected: false },
    { x: 950, y: 295, collected: false },
    { x: 1220, y: 255, collected: false },
    { x: 1260, y: 255, collected: false },
    { x: 1485, y: 185, collected: false },
    { x: 2100, y: 245, collected: false },
    { x: 2140, y: 245, collected: false },
    { x: 2820, y: 255, collected: false }
  ];

  // Inimigos (Goombas e Koopas)
  enemies = [
    { x: 400, y: GROUND_Y - 32, width: 32, height: 32, vx: -1.5, type: 'goomba', alive: true, minX: 250, maxX: 550 },
    { x: 740, y: GROUND_Y - 32, width: 32, height: 32, vx: -1.8, type: 'goomba', alive: true, minX: 640, maxX: 860 },
    { x: 1120, y: GROUND_Y - 36, width: 32, height: 36, vx: -2.0, type: 'koopa', alive: true, minX: 1030, maxX: 1320 },
    { x: 1550, y: GROUND_Y - 32, width: 32, height: 32, vx: -1.8, type: 'goomba', alive: true, minX: 1420, maxX: 1730 },
    { x: 2000, y: GROUND_Y - 36, width: 32, height: 36, vx: -2.2, type: 'koopa', alive: true, minX: 1910, maxX: 2220 },
    { x: 2380, y: GROUND_Y - 32, width: 32, height: 32, vx: -2.0, type: 'goomba', alive: true, minX: 2310, maxX: 2520 },
    // Boss Final Gigante (7x o tamanho do personagem: 280px de altura)
    { x: 2880, y: GROUND_Y - 280, width: 170, height: 280, vx: -1.6, type: 'boss', alive: true, hp: 15, maxHp: 15, minX: 2680, maxX: 3080 }
  ];

  overlay.classList.add('hidden');
  overlayBox.classList.remove('victory');
  updateHUD();
}

function updateHUD() {
  scoreEl.textContent = String(score).padStart(6, '0');
  coinsEl.textContent = String(coinCount).padStart(2, '0');
  livesEl.textContent = lives;
  const pct = Math.min(100, Math.max(0, Math.floor((player.x / flagPole.x) * 100)));
  progressEl.textContent = `${pct}%`;
}

// Controles
window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
    e.preventDefault();
  }
  keys[e.code] = true;
});

window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
});

restartBtn.addEventListener('click', initGame);

function shootFireball() {
  if (!player.hasFire || fireCooldown > 0) return;
  fireballs.push({
    x: player.facing === 1 ? player.x + player.width : player.x - 12,
    y: player.y + 14,
    radius: 7,
    vx: player.facing * 8,
    vy: 0
  });
  fireCooldown = 18;
  playSound(520, 0.08, 'triangle');
}

function rectsCollide(a, b) {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

function damagePlayer() {
  if (player.invulnerable > 0) return;
  if (player.isBig || player.hasFire) {
    player.isBig = false;
    player.hasFire = false;
    player.width = 32;
    player.height = 40;
    player.invulnerable = 90;
    player.vy = -7;
    playSound(200, 0.2, 'sawtooth');
    return;
  }
  lives--;
  playSound(180, 0.25, 'sawtooth');
  updateHUD();
  if (lives <= 0) {
    endGame(false);
  } else {
    player.invulnerable = 90;
    player.vy = -8;
  }
}

function endGame(victory) {
  gameState = victory ? 'victory' : 'gameover';
  if (victory) {
    score += 500;
    overlayBox.classList.add('victory');
    overlayTitle.textContent = 'FASE CONCLUÍDA!';
    overlayMessage.textContent = 'Você derrotou os inimigos e chegou ao castelo!';
    playSound(660, 0.15);
    setTimeout(() => playSound(880, 0.3), 150);
  } else {
    overlayBox.classList.remove('victory');
    overlayTitle.textContent = 'FIM DE JOGO';
    overlayMessage.textContent = 'Você perdeu todas as vidas ou caiu no fosso!';
  }
  updateHUD();
  finalScoreEl.textContent = score;
  overlay.classList.remove('hidden');
}

function update() {
  if (gameState !== 'playing') return;

  if (fireCooldown > 0) fireCooldown--;
  if (player.invulnerable > 0) player.invulnerable--;

  // Movimento horizontal
  if (keys['ArrowLeft']) {
    player.vx = -player.speed;
    player.facing = -1;
  } else if (keys['ArrowRight']) {
    player.vx = player.speed;
    player.facing = 1;
  } else {
    player.vx *= FRICTION;
  }

  // Pulo
  if (keys['ArrowUp'] && player.onGround) {
    player.vy = player.jumpPower;
    player.onGround = false;
    playSound(380, 0.12);
  }

  // Tiro com Espaço
  if (keys['Space']) {
    shootFireball();
  }

  // Física do jogador
  player.vy += GRAVITY;
  player.x += player.vx;
  if (player.x < 0) player.x = 0;
  if (player.x + player.width > MAP_WIDTH) player.x = MAP_WIDTH - player.width;

  // Colisão horizontal com plataformas e canos
  const solids = [...platforms, ...pipes];
  for (const s of solids) {
    if (rectsCollide(player, s)) {
      if (player.vx > 0) player.x = s.x - player.width;
      else if (player.vx < 0) player.x = s.x + s.width;
      player.vx = 0;
    }
  }

  player.y += player.vy;
  player.onGround = false;

  // Colisão vertical com plataformas e canos
  for (const s of solids) {
    if (rectsCollide(player, s)) {
      if (player.vy > 0) {
        player.y = s.y - player.height;
        player.vy = 0;
        player.onGround = true;
      } else if (player.vy < 0) {
        player.y = s.y + s.height;
        player.vy = 0;
        if (s.type === 'question' && !s.used) {
          s.used = true;
          if (s.reward === 'coin') {
            coinCount++;
            score += 100;
            playSound(880, 0.08);
            updateHUD();
          } else {
            powerups.push({
              x: s.x + 4,
              y: s.y - 28,
              width: 28,
              height: 28,
              vx: s.reward === 'mushroom' ? 1.8 : 0,
              vy: 0,
              type: s.reward
            });
            playSound(640, 0.12);
          }
        }
      }
    }
  }

  // Queda no fosso
  if (player.y > canvas.height + 40) {
    lives = 0;
    updateHUD();
    endGame(false);
    return;
  }

  // Atualiza câmera seguindo o jogador
  cameraX = player.x - canvas.width / 3;
  if (cameraX < 0) cameraX = 0;
  if (cameraX > MAP_WIDTH - canvas.width) cameraX = MAP_WIDTH - canvas.width;

  // Atualiza bolas de fogo
  for (let i = fireballs.length - 1; i >= 0; i--) {
    const fb = fireballs[i];
    fb.x += fb.vx;
    fb.vy += 0.35;
    fb.y += fb.vy;

    // Quica no chão
    for (const s of solids) {
      if (
        fb.x + fb.radius > s.x &&
        fb.x - fb.radius < s.x + s.width &&
        fb.y + fb.radius > s.y &&
        fb.y - fb.radius < s.y + s.height
      ) {
        if (fb.vy > 0 && fb.y - fb.radius < s.y) {
          fb.y = s.y - fb.radius;
          fb.vy = -5.5;
        } else {
          fireballs.splice(i, 1);
          break;
        }
      }
    }

    if (fb && (fb.x < cameraX - 50 || fb.x > cameraX + canvas.width + 50 || fb.y > canvas.height)) {
      fireballs.splice(i, 1);
    }
  }

  // Atualiza power-ups (cogumelo e flor)
  for (let i = powerups.length - 1; i >= 0; i--) {
    const pu = powerups[i];
    if (pu.type === 'mushroom') {
      pu.vy += GRAVITY * 0.6;
      pu.x += pu.vx;
      pu.y += pu.vy;
      for (const s of solids) {
        if (rectsCollide(pu, s)) {
          if (pu.vy > 0 && pu.y + pu.height - pu.vy <= s.y + 8) {
            pu.y = s.y - pu.height;
            pu.vy = 0;
          } else {
            pu.vx *= -1;
          }
        }
      }
    }

    if (rectsCollide(player, pu)) {
      if (pu.type === 'mushroom') {
        if (!player.isBig) {
          player.isBig = true;
          player.y -= 12;
          player.width = 40;
          player.height = 52;
        }
        score += 200;
        playSound(720, 0.15);
      } else if (pu.type === 'flower') {
        player.hasFire = true;
        score += 250;
        playSound(820, 0.15);
      }
      powerups.splice(i, 1);
      updateHUD();
    }
  }

  // Colisão de moedas
  for (const c of coins) {
    if (!c.collected && rectsCollide(player, { x: c.x, y: c.y, width: 20, height: 24 })) {
      c.collected = true;
      coinCount++;
      score += 50;
      playSound(880, 0.08);
      updateHUD();
    }
  }

  // Atualiza inimigos e combate
  for (const enemy of enemies) {
    if (!enemy.alive) continue;

    enemy.x += enemy.vx;
    if (enemy.x <= enemy.minX || enemy.x + enemy.width >= enemy.maxX) {
      enemy.vx *= -1;
    }

    // Bola de fogo acerta inimigo
    for (let i = fireballs.length - 1; i >= 0; i--) {
      const fb = fireballs[i];
      const fbRect = { x: fb.x - fb.radius, y: fb.y - fb.radius, width: fb.radius * 2, height: fb.radius * 2 };
      if (rectsCollide(fbRect, enemy)) {
        fireballs.splice(i, 1);
        if (enemy.type === 'boss') {
          enemy.hp--;
          score += 100;
          playSound(260, 0.1);
          if (enemy.hp <= 0) {
            enemy.alive = false;
            score += 300;
          }
        } else {
          enemy.alive = false;
          score += 100;
          playSound(240, 0.12);
        }
        updateHUD();
      }
    }

    if (!enemy.alive) continue;

    // Jogador encosta no inimigo
    if (rectsCollide(player, enemy)) {
      // Pisar em cima do inimigo
      if (player.vy > 0 && player.y + player.height - player.vy <= enemy.y + 12) {
        player.vy = -9;
        if (enemy.type === 'boss') {
          enemy.hp--;
          score += 100;
          if (enemy.hp <= 0) {
            enemy.alive = false;
            score += 300;
          }
        } else {
          enemy.alive = false;
          score += 100;
        }
        playSound(300, 0.1);
        updateHUD();
      } else {
        damagePlayer();
      }
    }
  }

  // Chegada na bandeira (fim do mapa)
  if (rectsCollide(player, flagPole)) {
    endGame(true);
    return;
  }

  updateHUD();
}

function drawBackground() {
  // Céu
  ctx.fillStyle = '#5c94fc';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Nuvens (paralaxe leve)
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 8; i++) {
    const cx = ((i * 450 - cameraX * 0.4) % (MAP_WIDTH)) + 80;
    const cy = 60 + (i % 3) * 35;
    ctx.beginPath();
    ctx.arc(cx, cy, 20, 0, Math.PI * 2);
    ctx.arc(cx + 22, cy - 8, 24, 0, Math.PI * 2);
    ctx.arc(cx + 46, cy, 20, 0, Math.PI * 2);
    ctx.fill();
  }

  // Colinas verdes ao fundo
  ctx.fillStyle = '#43b047';
  for (let i = 0; i < 6; i++) {
    const hx = i * 600 - cameraX * 0.6;
    ctx.beginPath();
    ctx.arc(hx + 120, GROUND_Y, 90, Math.PI, 0);
    ctx.fill();
  }
}

function draw() {
  drawBackground();

  ctx.save();
  ctx.translate(-cameraX, 0);

  // Plataformas e chão
  for (const p of platforms) {
    if (p.type === 'ground') {
      ctx.fillStyle = '#c84c0c';
      ctx.fillRect(p.x, p.y, p.width, p.height);
      ctx.fillStyle = '#43b047';
      ctx.fillRect(p.x, p.y, p.width, 10);
    } else if (p.type === 'brick') {
      ctx.fillStyle = '#b85d19';
      ctx.fillRect(p.x, p.y, p.width, p.height);
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 2;
      ctx.strokeRect(p.x, p.y, p.width, p.height);
    } else if (p.type === 'question') {
      ctx.fillStyle = p.used ? '#8b5a2b' : '#fbd000';
      ctx.fillRect(p.x, p.y, p.width, p.height);
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 2;
      ctx.strokeRect(p.x, p.y, p.width, p.height);
      if (!p.used) {
        ctx.fillStyle = '#000';
        ctx.font = 'bold 20px Courier New';
        ctx.fillText('?', p.x + p.width / 2 - 6, p.y + 23);
      }
    }
  }

  // Canos
  for (const pipe of pipes) {
    ctx.fillStyle = '#00a800';
    ctx.fillRect(pipe.x, pipe.y, pipe.width, pipe.height);
    ctx.fillStyle = '#00d800';
    ctx.fillRect(pipe.x - 4, pipe.y, pipe.width + 8, 16);
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 2;
    ctx.strokeRect(pipe.x, pipe.y, pipe.width, pipe.height);
    ctx.strokeRect(pipe.x - 4, pipe.y, pipe.width + 8, 16);
  }

  // Bandeira e Castelo no fim do mapa
  ctx.fillStyle = '#fff';
  ctx.fillRect(flagPole.x, flagPole.y, flagPole.width, flagPole.height);
  ctx.fillStyle = '#e52521';
  ctx.beginPath();
  ctx.moveTo(flagPole.x + 10, flagPole.y + 10);
  ctx.lineTo(flagPole.x + 55, flagPole.y + 28);
  ctx.lineTo(flagPole.x + 10, flagPole.y + 46);
  ctx.fill();

  // Castelo
  ctx.fillStyle = '#9e9e9e';
  ctx.fillRect(3080, GROUND_Y - 90, 90, 90);
  ctx.fillStyle = '#000';
  ctx.fillRect(3110, GROUND_Y - 45, 30, 45);

  // Power-ups (Cogumelo vermelho e Flor vermelha)
  for (const pu of powerups) {
    if (pu.type === 'mushroom') {
      ctx.fillStyle = '#ffe0bd';
      ctx.fillRect(pu.x + 7, pu.y + 14, 14, 14);
      ctx.fillStyle = '#e52521';
      ctx.beginPath();
      ctx.arc(pu.x + 14, pu.y + 14, 14, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(pu.x + 9, pu.y + 8, 3, 0, Math.PI * 2);
      ctx.arc(pu.x + 19, pu.y + 8, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (pu.type === 'flower') {
      ctx.fillStyle = '#43b047';
      ctx.fillRect(pu.x + 12, pu.y + 14, 4, 14);
      ctx.fillStyle = '#e52521';
      ctx.beginPath();
      ctx.arc(pu.x + 14, pu.y + 10, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fbd000';
      ctx.beginPath();
      ctx.arc(pu.x + 14, pu.y + 10, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Moedas
  for (const c of coins) {
    if (c.collected) continue;
    ctx.fillStyle = '#fbd000';
    ctx.beginPath();
    ctx.ellipse(c.x + 10, c.y + 12, 9, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c88a00';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Inimigos
  for (const enemy of enemies) {
    if (!enemy.alive) continue;
    if (enemy.type === 'goomba') {
      ctx.fillStyle = '#8b4513';
      ctx.fillRect(enemy.x, enemy.y, enemy.width, enemy.height);
      ctx.fillStyle = '#fff';
      ctx.fillRect(enemy.x + 6, enemy.y + 8, 6, 6);
      ctx.fillRect(enemy.x + 20, enemy.y + 8, 6, 6);
    } else if (enemy.type === 'koopa') {
      ctx.fillStyle = '#00a800';
      ctx.fillRect(enemy.x, enemy.y, enemy.width, enemy.height);
      ctx.fillStyle = '#fbd000';
      ctx.fillRect(enemy.x + 4, enemy.y + 24, enemy.width - 8, 12);
    } else if (enemy.type === 'boss') {
      // Boss gigante inspirado no Luiz Inácio Lula da Silva
      // Terno escuro
      ctx.fillStyle = '#1f2937';
      ctx.fillRect(enemy.x + 15, enemy.y + 105, enemy.width - 30, 175);
      // Camisa branca e gravata vermelha
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(enemy.x + 68, enemy.y + 105, 34, 80);
      ctx.fillStyle = '#e52521';
      ctx.fillRect(enemy.x + 79, enemy.y + 112, 12, 70);
      // Faixa presidencial verde e amarela
      ctx.strokeStyle = '#43b047';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(enemy.x + 25, enemy.y + 110);
      ctx.lineTo(enemy.x + enemy.width - 25, enemy.y + 230);
      ctx.stroke();
      ctx.strokeStyle = '#fbd000';
      ctx.lineWidth = 5;
      ctx.stroke();
      // Cabeça
      ctx.fillStyle = '#f1c27d';
      ctx.fillRect(enemy.x + 35, enemy.y + 22, 100, 85);
      // Cabelo grisalho
      ctx.fillStyle = '#d1d5db';
      ctx.fillRect(enemy.x + 30, enemy.y + 6, 110, 24);
      // Barba grisalha
      ctx.fillStyle = '#d1d5db';
      ctx.fillRect(enemy.x + 35, enemy.y + 72, 100, 35);
      // Olhos
      ctx.fillStyle = '#000';
      ctx.fillRect(enemy.x + 56, enemy.y + 46, 12, 12);
      ctx.fillRect(enemy.x + 102, enemy.y + 46, 12, 12);
      // Barra de vida do Boss
      ctx.fillStyle = '#000';
      ctx.fillRect(enemy.x + 10, enemy.y - 22, enemy.width - 20, 12);
      ctx.fillStyle = '#e52521';
      ctx.fillRect(enemy.x + 12, enemy.y - 20, ((enemy.width - 24) * enemy.hp) / enemy.maxHp, 8);
    }
  }

  // Bolas de fogo
  for (const fb of fireballs) {
    ctx.fillStyle = '#ff6d00';
    ctx.beginPath();
    ctx.arc(fb.x, fb.y, fb.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fbd000';
    ctx.beginPath();
    ctx.arc(fb.x, fb.y, fb.radius - 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Jogador (Mario)
  if (player.invulnerable % 10 < 6) {
    // Corpo (macacão azul + camisa vermelha)
    ctx.fillStyle = '#e52521';
    ctx.fillRect(player.x, player.y, player.width, 18);
    ctx.fillStyle = '#0055d4';
    ctx.fillRect(player.x + 2, player.y + 18, player.width - 4, 22);
    // Boné e rosto
    ctx.fillStyle = '#ffcc99';
    ctx.fillRect(player.x + 6, player.y + 6, player.width - 12, 10);
    // Olho indicando direção
    ctx.fillStyle = '#000';
    const eyeX = player.facing === 1 ? player.x + 20 : player.x + 8;
    ctx.fillRect(eyeX, player.y + 8, 4, 4);
  }

  ctx.restore();
}

function gameLoop() {
  update();
  draw();
  requestAnimationFrame(gameLoop);
}

initGame();
gameLoop();
