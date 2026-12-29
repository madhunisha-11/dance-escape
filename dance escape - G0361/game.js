(() => {
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  const W = 1280;
  const H = 720;
  canvas.width = W;
  canvas.height = H;

  // HUD & Screen Elements
  const hud = document.getElementById('hud');
  const hudLevel = document.getElementById('hud-level');
  const hudScore = document.getElementById('hud-score');
  const hudCombo = document.getElementById('hud-combo');
  const hudTimer = document.getElementById('hud-timer');
  const hudEscapeFill = document.getElementById('hud-escape-fill');

  const screenStart = document.getElementById('screen-start');
  const screenLevelClear = document.getElementById('screen-level-clear');
  const screenWin = document.getElementById('screen-win');
  const screenLose = document.getElementById('screen-lose');

  const levelClearTitle = document.getElementById('level-clear-title');
  const levelClearStats = document.getElementById('level-clear-stats');
  const winStats = document.getElementById('win-stats');
  const loseStats = document.getElementById('lose-stats');

  const btnStart = document.getElementById('btn-start');
  const btnNextLevel = document.getElementById('btn-next-level');
  const btnWinRestart = document.getElementById('btn-win-restart');
  const btnRetryLevel = document.getElementById('btn-retry-level');
  const btnLoseRestart = document.getElementById('btn-lose-restart');
  const btnRestart = document.getElementById('btn-restart');
  const btnMute = document.getElementById('btn-mute');

  // 4 Rhythm Lanes
  const LANES = [
    { key: 'ArrowLeft', alt: 'a', label: '←', color: '#ff2e93', x: 460 },
    { key: 'ArrowDown', alt: 's', label: '↓', color: '#00f0ff', x: 580 },
    { key: 'ArrowUp',   alt: 'w', label: '↑', color: '#ffd166', x: 700 },
    { key: 'ArrowRight',alt: 'd', label: '→', color: '#a259ff', x: 820 },
  ];
  const TARGET_Y = 590;
  const SPAWN_Y = -40;

  // Exactly 2 Playable Levels
  const LEVELS = [
    {
      id: 1,
      name: 'Neon Warmup',
      bpm: 92,
      duration: Infinity, // Training mode: no time pressure
      noteSpeed: 260,
      targetEscape: 100,
      doubleChance: 0.0,
      hitWindow: 68,
      perfectWindow: 28,
      accent: '#00f0ff',
    },
    {
      id: 2,
      name: 'Midnight Fever',
      bpm: 128,
      duration: 40,
      noteSpeed: 420,
      targetEscape: 100,
      doubleChance: 0.25,
      hitWindow: 52,
      perfectWindow: 22,
      accent: '#ff2e93',
    },
  ];

  // Game State
  let state = 'start'; // 'start' | 'playing' | 'levelClear' | 'win' | 'lose'
  let currentLevelIdx = 0;
  let score = 0;
  let levelStartScore = 0;
  let combo = 0;
  let maxCombo = 0;
  let hits = 0;
  let misses = 0;
  let escapeProgress = 0;
  let timeLeft = 0;
  let notes = [];
  let blockers = [];
  let particles = [];
  let popups = [];
  let laneFlash = [0, 0, 0, 0];
  let beatPulse = 0;
  let beatTimer = 0;
  let spawnTimer = 0;
  let dancerBounce = 0;
  let dancerPose = 0;
  const player = {
    baseX: 140,
    baseY: 540,
    x: 140,
    y: 540,
    targetX: 140,
    targetY: 540,
    pose: 'idle', // 'idle' | 'left' | 'down' | 'up' | 'right' | 'miss'
    poseTimer: 0,
    actionColor: '#00f0ff',
    glow: 0,
    tilt: 0,
    scaleY: 1,
    hitCooldown: 0,
  };
  let muted = false;
  let lastTime = 0;
  const activeKeys = [false, false, false, false];
  const sequence = {
    steps: [],
    index: 0,
    spawnIdx: 0,
    completedCount: 0,
    feedback: null, // 'good' | 'wrong' | null
    feedbackTimer: 0,
  };
  const door = {
    state: 'locked', // 'locked' | 'unlocking' | 'open'
    openAmount: 0,
    unlockTimer: 0,
  };

  // Web Audio API Synthesizer
  let audioCtx = null;
  function ensureAudio() {
    if (!audioCtx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (AudioContext) audioCtx = new AudioContext();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
  }

  function playTone(freq, duration, type = 'sine', gainVal = 0.12) {
    if (muted || !audioCtx) return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  let beatStep = 0;
  function playBeatSound(isAccent) {
    if (muted || !audioCtx) return;
    const now = audioCtx.currentTime;

    // Kick drum
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isAccent ? 135 : 98, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.11);
    gain.gain.setValueAtTime(isAccent ? 0.18 : 0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.12);

    // Synthwave bassline loop
    const bassNotes = [110, 110, 130.81, 146.83, 110, 110, 164.81, 146.83];
    const bassFreq = bassNotes[beatStep % bassNotes.length];
    beatStep++;
    const bassOsc = audioCtx.createOscillator();
    const bassGain = audioCtx.createGain();
    bassOsc.type = 'sawtooth';
    bassOsc.frequency.setValueAtTime(bassFreq, now);
    bassGain.gain.setValueAtTime(0.045, now);
    bassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    bassOsc.connect(bassGain);
    bassGain.connect(audioCtx.destination);
    bassOsc.start(now);
    bassOsc.stop(now + 0.19);
  }

  function showOnlyScreen(screen) {
    [screenStart, screenLevelClear, screenWin, screenLose].forEach((el) => {
      el.classList.add('hidden');
    });
    if (screen) screen.classList.remove('hidden');
  }

  function generateSequence(levelId) {
    if (levelId === 1) {
      // Gradually introduce patterns in Level 1 training
      const trainingStages = [
        [0, 3],       // Step 1: simple 2-move left/right
        [0, 1, 2],    // Step 2: 3-move intro
        [0, 1, 2, 3], // Step 3: full 4-move sequence
        [3, 2, 1, 0], // Step 4: reverse 4-move sequence
      ];
      const idx = Math.min(sequence.completedCount, trainingStages.length - 1);
      sequence.steps = [...trainingStages[idx]];
      sequence.index = 0;
      sequence.spawnIdx = 0;
      return;
    }

    const patternsL2 = [
      [0, 1, 2, 3, 2],
      [3, 1, 0, 2, 3],
      [0, 3, 2, 1, 0],
      [1, 3, 0, 2, 1],
    ];
    const chosen = patternsL2[Math.floor(Math.random() * patternsL2.length)];
    sequence.steps = [...chosen];
    sequence.index = 0;
    sequence.spawnIdx = 0;
  }

  function startLevel(idx, resetScore = false) {
    ensureAudio();
    currentLevelIdx = idx;
    const lvl = LEVELS[currentLevelIdx];
    if (resetScore) {
      score = 0;
      levelStartScore = 0;
      maxCombo = 0;
    } else {
      levelStartScore = score;
    }
    combo = 0;
    hits = 0;
    misses = 0;
    escapeProgress = 0;
    timeLeft = lvl.duration;
    notes = [];
    blockers =
      lvl.id === 2
        ? [
            { x: 420, y: 250, w: 120, h: 16, vx: 190, minX: 395, maxX: 885, kind: 'highway' },
            { x: 720, y: 380, w: 120, h: 16, vx: -220, minX: 395, maxX: 885, kind: 'highway' },
            { x: 60, y: 545, w: 54, h: 18, vx: 135, minX: 40, maxX: 350, kind: 'stage' },
          ]
        : [];
    player.hitCooldown = 0;
    particles = [];
    popups = [];
    laneFlash = [0, 0, 0, 0];
    beatTimer = 0;
    spawnTimer = 0;
    // Seed first visible note immediately
    notes.push({ lane: sequence.steps[0] ?? 0, y: 120 });
    player.x = player.baseX;
    player.y = player.baseY;
    player.targetX = player.baseX;
    player.targetY = player.baseY;
    player.pose = 'idle';
    player.poseTimer = 0;
    player.actionColor = lvl.accent;
    player.glow = 0;
    player.tilt = 0;
    player.scaleY = 1;
    sequence.completedCount = 0;
    generateSequence(lvl.id);
    door.state = 'locked';
    door.openAmount = 0;
    door.unlockTimer = 0;
    state = 'playing';

    hud.classList.remove('hidden');
    showOnlyScreen(null);
    updateHUD();
  }

  function updateHUD() {
    const lvl = LEVELS[currentLevelIdx];
    hudLevel.textContent = `${lvl.id} / ${LEVELS.length}`;
    hudScore.textContent = score.toLocaleString();
    hudCombo.textContent = `${combo}x`;
    hudTimer.textContent = Number.isFinite(timeLeft) ? `${Math.ceil(timeLeft)}s` : '∞';
    const pct = Math.max(0, Math.min(100, (escapeProgress / lvl.targetEscape) * 100));
    hudEscapeFill.style.width = `${pct}%`;
  }

  function spawnParticles(x, y, color, count = 14) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const speed = 90 + Math.random() * 190;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
        color,
        size: 3 + Math.random() * 4,
      });
    }
  }

  function addPopup(x, y, text, color) {
    popups.push({ x, y, text, color, life: 0.65 });
  }

  function handleLaneInput(laneIdx) {
    if (state !== 'playing') return;
    laneFlash[laneIdx] = 1;
    dancerPose = (laneIdx % 4) + 1;
    dancerBounce = 1;

    const poseNames = ['left', 'down', 'up', 'right'];
    const poseOffsets = [
      { dx: -24, dy: -4, tilt: -0.18, scaleY: 1.0 },
      { dx: 0, dy: 14, tilt: 0, scaleY: 0.88 },
      { dx: 0, dy: -22, tilt: 0, scaleY: 1.1 },
      { dx: 24, dy: -4, tilt: 0.18, scaleY: 1.0 },
    ];

    // Find closest note in this lane near TARGET_Y
    let bestIdx = -1;
    let bestDist = Infinity;
    for (let i = 0; i < notes.length; i++) {
      const n = notes[i];
      if (n.lane !== laneIdx) continue;
      const dist = Math.abs(n.y - TARGET_Y);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }

    const lane = LANES[laneIdx];
    const lvl = LEVELS[currentLevelIdx];

    // Always perform visible directional dance movement on key press
    player.pose = poseNames[laneIdx];
    player.poseTimer = 0.28;
    player.targetX = player.baseX + poseOffsets[laneIdx].dx;
    player.targetY = player.baseY + poseOffsets[laneIdx].dy;
    player.tilt = poseOffsets[laneIdx].tilt;
    player.scaleY = poseOffsets[laneIdx].scaleY;
    player.actionColor = lane.color;
    player.glow = 1;

    if (bestIdx !== -1 && bestDist <= lvl.hitWindow) {
      const hitNote = notes[bestIdx];
      const deltaY = hitNote.y - TARGET_Y;
      notes.splice(bestIdx, 1);
      hits++;
      combo++;
      if (combo > maxCombo) maxCombo = combo;

      const mult = Math.min(4, 1 + Math.floor(combo / 6));
      if (bestDist <= lvl.perfectWindow) {
        score += 100 * mult;
        escapeProgress += 6.5;
        addPopup(lane.x, TARGET_Y - 35, 'PERFECT!', '#00f0ff');
        playTone(587.33, 0.14, 'sine', 0.14);
      } else {
        score += 60 * mult;
        escapeProgress += 4.5;
        const timingLabel = deltaY < 0 ? 'GOOD (EARLY)' : 'GOOD (LATE)';
        addPopup(lane.x, TARGET_Y - 35, timingLabel, '#ffd166');
        playTone(440, 0.12, 'sine', 0.1);
      }
      spawnParticles(lane.x, TARGET_Y, lane.color, 16);

      // Advance ordered dance sequence
      if (laneIdx === sequence.steps[sequence.index]) {
        sequence.index++;
        sequence.feedback = 'good';
        sequence.feedbackTimer = 0.25;
        if (sequence.index >= sequence.steps.length) {
          sequence.completedCount++;
          escapeProgress += 12;
          score += 250 * mult;
          addPopup(player.x, player.y - 95, 'SEQUENCE COMPLETE! +12%', '#2ed573');
          playTone(783.99, 0.2, 'triangle', 0.16);
          generateSequence(LEVELS[currentLevelIdx].id);
        }
      } else {
        sequence.index = 0;
        sequence.feedback = 'wrong';
        sequence.feedbackTimer = 0.35;
        addPopup(player.x, player.y - 95, 'WRONG STEP!', '#ff9f43');
        playTone(210, 0.14, 'sawtooth', 0.09);
      }
    } else {
      combo = 0;
      misses++;
      escapeProgress = Math.max(0, escapeProgress - 2.5);
      addPopup(lane.x, TARGET_Y - 35, 'MISS', '#ff4757');
      playTone(150, 0.15, 'sawtooth', 0.08);
      player.pose = 'miss';
      player.poseTimer = 0.25;
      player.actionColor = '#ff4757';
      player.glow = 0.6;
    }

    checkLevelEnd();
    updateHUD();
  }

  function checkLevelEnd() {
    const lvl = LEVELS[currentLevelIdx];
    if (escapeProgress >= lvl.targetEscape && door.state === 'locked') {
      door.state = 'unlocking';
      door.unlockTimer = 0.85;
      const timeBonus = Number.isFinite(timeLeft) ? Math.ceil(timeLeft) * 10 : 0;
      const doorBonus = 500 + timeBonus;
      score += doorBonus;
      addPopup(268, 130, `DOOR OPENED! +${doorBonus}`, '#2ed573');
      playTone(880, 0.25, 'triangle', 0.16);
      spawnParticles(268, 203, '#2ed573', 24);
      updateHUD();
    }
  }

  function triggerLose(reason = "Time's Up!") {
    state = 'lose';
    const totalJudged = hits + misses;
    const acc = totalJudged > 0 ? Math.round((hits / totalJudged) * 100) : 0;
    loseStats.textContent = `${reason} • Level ${LEVELS[currentLevelIdx].id} • Score: ${score.toLocaleString()} • Escape: ${Math.floor(escapeProgress)}% • Accuracy: ${acc}%`;
    showOnlyScreen(screenLose);
  }

  function rectsOverlap(a, b) {
    return (
      a.x < b.x + b.w &&
      a.x + a.w > b.x &&
      a.y < b.y + b.h &&
      a.y + a.h > b.y
    );
  }

  function clampPlayerToEnvironment() {
    // Keep player inside playable stage bounds (x: 28..366, y: 86..692)
    const minX = 68;
    const maxX = 326;
    const minY = 140;
    const maxY = 542; // Grounded on PLAYER PAD

    player.x = Math.max(minX, Math.min(maxX, player.x));
    player.y = Math.max(minY, Math.min(maxY, player.y));

    // Prevent passing through locked door
    if (door.state === 'locked') {
      const playerBox = { x: player.x - 24, y: player.y - 60, w: 48, h: 130 };
      const doorBox = { x: 236, y: 148, w: 64, h: 110 };
      if (rectsOverlap(playerBox, doorBox)) {
        player.x = Math.min(player.x, doorBox.x - 26);
      }
    }
  }

  function update(dt) {
    if (state !== 'playing') return;
    const lvl = LEVELS[currentLevelIdx];

    if (door.state === 'unlocking') {
      door.openAmount = Math.min(1, door.openAmount + dt * 1.6);
      door.unlockTimer -= dt;
      if (door.unlockTimer <= 0) {
        door.state = 'open';
        if (currentLevelIdx < LEVELS.length - 1) {
          state = 'levelClear';
          levelClearTitle.textContent = `LEVEL ${lvl.id} COMPLETE!`;
          levelClearStats.textContent = `Status: Door Unlocked (100%) • Sequences: ${sequence.completedCount} • Score: ${score.toLocaleString()} • Max Combo: ${maxCombo}x`;
          showOnlyScreen(screenLevelClear);
        } else {
          state = 'win';
          const totalJudged = hits + misses;
          const acc = totalJudged > 0 ? Math.round((hits / totalJudged) * 100) : 100;
          winStats.textContent = `All 2 Levels Cleared! • Final Score: ${score.toLocaleString()} • Accuracy: ${acc}% • Max Combo: ${maxCombo}x • Sequences: ${sequence.completedCount}`;
          showOnlyScreen(screenWin);
        }
      }
      return;
    }

    if (Number.isFinite(timeLeft)) {
      timeLeft -= dt;
      if (timeLeft <= 0) {
        timeLeft = 0;
        updateHUD();
        triggerLose("Time's Up!");
        return;
      }
      // Defeat if rhythm accuracy collapses in Level 2
      const totalJudged = hits + misses;
      if (totalJudged >= 12 && hits / totalJudged < 0.3) {
        updateHUD();
        triggerLose('Rhythm Accuracy Too Low!');
        return;
      }
    }

    // Beat pulse
    const beatInterval = 60 / lvl.bpm;
    beatTimer += dt;
    if (beatTimer >= beatInterval) {
      beatTimer -= beatInterval;
      beatPulse = 1;
      playBeatSound(Math.random() < 0.25);
    }
    beatPulse = Math.max(0, beatPulse - dt * 3.5);
    dancerBounce = Math.max(0, dancerBounce - dt * 4);

    // Smooth player character animation & positioning
    if (player.poseTimer > 0) {
      player.poseTimer -= dt;
      if (player.poseTimer <= 0) {
        player.pose = 'idle';
        player.targetX = player.baseX;
        player.targetY = player.baseY;
        player.tilt = 0;
        player.scaleY = 1;
      }
    }
    const lerpRate = Math.min(1, dt * 16);
    player.x += (player.targetX - player.x) * lerpRate;
    player.y += (player.targetY - player.y) * lerpRate;
    clampPlayerToEnvironment();
    player.glow = Math.max(0, player.glow - dt * 3.2);
    if (sequence.feedbackTimer > 0) {
      sequence.feedbackTimer -= dt;
      if (sequence.feedbackTimer <= 0) sequence.feedback = null;
    }

    // Spawn notes following the ordered dance sequence
    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnTimer = beatInterval * (lvl.id === 1 ? 1 : 0.75);
      const laneA = sequence.steps[sequence.spawnIdx % sequence.steps.length];
      sequence.spawnIdx++;
      notes.push({ lane: laneA, y: SPAWN_Y });
      if (Math.random() < lvl.doubleChance) {
        const laneB = (laneA + 1 + Math.floor(Math.random() * 3)) % 4;
        notes.push({ lane: laneB, y: SPAWN_Y });
      }
    }

    // Move notes
    for (let i = notes.length - 1; i >= 0; i--) {
      notes[i].y += lvl.noteSpeed * dt;
      if (notes[i].y > TARGET_Y + 75) {
        const missedLane = notes[i].lane;
        notes.splice(i, 1);
        combo = 0;
        misses++;
        escapeProgress = Math.max(0, escapeProgress - 2);
        addPopup(LANES[missedLane].x, TARGET_Y - 25, 'MISS', '#ff4757');
      }
    }

    // Move Level 2 blockers & check player collision
    if (player.hitCooldown > 0) player.hitCooldown -= dt;
    const playerBox = { x: player.x - 20, y: player.y - 50, w: 40, h: 110 };

    blockers.forEach((b) => {
      b.x += b.vx * dt;
      if (b.x < b.minX) {
        b.x = b.minX;
        b.vx = Math.abs(b.vx);
      } else if (b.x + b.w > b.maxX) {
        b.x = b.maxX - b.w;
        b.vx = -Math.abs(b.vx);
      }

      if (b.kind === 'stage' && player.hitCooldown <= 0 && rectsOverlap(playerBox, b)) {
        player.hitCooldown = 0.85;
        combo = 0;
        escapeProgress = Math.max(0, escapeProgress - 8);
        player.pose = 'miss';
        player.poseTimer = 0.3;
        player.actionColor = '#ff4757';
        player.glow = 1;
        addPopup(player.x, player.y - 75, 'BLOCKER HIT! -8%', '#ff4757');
        playTone(130, 0.2, 'sawtooth', 0.12);
      }
    });

    // Decay lane flashes
    for (let i = 0; i < 4; i++) {
      laneFlash[i] = Math.max(0, laneFlash[i] - dt * 5);
    }

    // Update particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    // Update popups
    for (let i = popups.length - 1; i >= 0; i--) {
      popups[i].y -= 35 * dt;
      popups[i].life -= dt;
      if (popups[i].life <= 0) popups.splice(i, 1);
    }

    updateHUD();
  }

  function drawBackground() {
    const lvl = LEVELS[currentLevelIdx];
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#09051a');
    grad.addColorStop(0.6, '#150b33');
    grad.addColorStop(1, '#240b36');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Beat-synced spotlights across full canvas
    ctx.save();
    ctx.globalAlpha = 0.1 + beatPulse * 0.08;
    ctx.fillStyle = lvl.accent;
    ctx.beginPath();
    ctx.moveTo(220, 0);
    ctx.lineTo(40, H);
    ctx.lineTo(420, H);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ff2e93';
    ctx.beginPath();
    ctx.moveTo(1060, 0);
    ctx.lineTo(860, H);
    ctx.lineTo(1240, H);
    ctx.closePath();
    ctx.fill();

    // Full-width neon disco floor grid
    ctx.globalAlpha = 0.18 + beatPulse * 0.08;
    ctx.strokeStyle = lvl.accent;
    ctx.lineWidth = 1.5;
    for (let y = 590; y <= H; y += 26) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
    for (let x = 0; x <= W; x += 80) {
      ctx.beginPath();
      ctx.moveTo(x, 590);
      ctx.lineTo(x + (x - W / 2) * 0.25, H);
      ctx.stroke();
    }
    ctx.restore();

    // Equalizer bars on sides
    const barCount = 8;
    for (let i = 0; i < barCount; i++) {
      const h = 35 + Math.sin(performance.now() * 0.006 + i) * 25 + beatPulse * 45;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(0, 240, 255, 0.25)' : 'rgba(255, 46, 147, 0.25)';
      ctx.fillRect(40 + i * 24, H - h - 30, 14, h);
      ctx.fillRect(W - 60 - i * 24, H - h - 30, 14, h);
    }
  }

  function drawDancer() {
    const idleBob = Math.sin(performance.now() * 0.008) * 4;
    const cx = player.x;
    const cy = player.y - dancerBounce * 10 + (player.pose === 'idle' ? idleBob : 0);
    const color = player.pose === 'idle' ? '#00f0ff' : player.actionColor;

    ctx.save();
    ctx.globalAlpha = 1;
    ctx.translate(cx, cy);
    ctx.rotate(player.tilt);
    ctx.scale(1, player.scaleY);

    // Action feedback aura
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.14 + player.glow * 0.28 + beatPulse * 0.08;
    ctx.beginPath();
    ctx.arc(0, 0, 62 + player.glow * 18 + beatPulse * 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Stylized 2D neon dancer
    ctx.strokeStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 12 + player.glow * 12;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Head & Visor
    ctx.beginPath();
    ctx.arc(0, -54, 17, 0, Math.PI * 2);
    ctx.stroke();

    // Torso
    ctx.beginPath();
    ctx.moveTo(0, -35);
    ctx.lineTo(0, 22);
    ctx.stroke();

    // Pose-specific arms & legs
    let lArm = [-34, -8];
    let rArm = [34, -8];
    let lLeg = [-20, 70];
    let rLeg = [20, 70];

    if (player.pose === 'left') {
      lArm = [-46, -28];
      rArm = [22, -4];
      lLeg = [-30, 68];
      rLeg = [12, 70];
    } else if (player.pose === 'right') {
      lArm = [-22, -4];
      rArm = [46, -28];
      lLeg = [-12, 70];
      rLeg = [30, 68];
    } else if (player.pose === 'up') {
      lArm = [-30, -52];
      rArm = [30, -52];
      lLeg = [-14, 72];
      rLeg = [14, 72];
    } else if (player.pose === 'down') {
      lArm = [-38, 8];
      rArm = [38, 8];
      lLeg = [-28, 62];
      rLeg = [28, 62];
    } else if (player.pose === 'miss') {
      lArm = [-24, 12];
      rArm = [24, 12];
    }

    ctx.beginPath();
    ctx.moveTo(lArm[0], lArm[1]);
    ctx.lineTo(0, -20);
    ctx.lineTo(rArm[0], rArm[1]);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, 22);
    ctx.lineTo(lLeg[0], lLeg[1]);
    ctx.moveTo(0, 22);
    ctx.lineTo(rLeg[0], rLeg[1]);
    ctx.stroke();

    // Training tip banner for Level 1
    if (LEVELS[currentLevelIdx].id === 1) {
      ctx.fillStyle = 'rgba(0, 240, 255, 0.14)';
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.4)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY + 180, boxW, 56, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#00f0ff';
      ctx.font = '800 11px Segoe UI, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('TRAINING MODE • NO TIME LIMIT', boxX + 14, boxY + 200);
      ctx.fillStyle = '#e2e6ff';
      ctx.font = '600 11.5px Segoe UI, sans-serif';
      ctx.fillText('Match the glowing arrow to unlock the door!', boxX + 14, boxY + 220);
    } else {
      const totalJudged = hits + misses;
      const acc = totalJudged > 0 ? Math.round((hits / totalJudged) * 100) : 100;
      ctx.fillStyle = 'rgba(255, 46, 147, 0.14)';
      ctx.strokeStyle = 'rgba(255, 46, 147, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY + 180, boxW, 56, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ff2e93';
      ctx.font = '800 11px Segoe UI, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('TIMING CHALLENGE • TIGHT WINDOW', boxX + 14, boxY + 200);
      ctx.fillStyle = '#e2e6ff';
      ctx.font = '600 11.5px Segoe UI, sans-serif';
      ctx.fillText(`Rhythm Accuracy: ${acc}% • Dodge stage blockers!`, boxX + 14, boxY + 220);
    }

    ctx.restore();
  }

  function drawControlsGuide() {
    ctx.save();
    const boxX = 925;
    const boxY = 250;
    const boxW = 325;
    const boxH = 165;

    ctx.fillStyle = 'rgba(14, 10, 34, 0.72)';
    ctx.strokeStyle =
      sequence.feedback === 'good'
        ? '#2ed573'
        : sequence.feedback === 'wrong'
        ? '#ff9f43'
        : 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = sequence.feedback ? 3 : 2;
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxW, boxH, 12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#b2b6d8';
    ctx.font = '800 11px Segoe UI, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('MOVEMENT CONTROLS', boxX + 16, boxY + 24);

    const items = [
      { label: '← / A', name: 'LEFT', color: LANES[0].color },
      { label: '↓ / S', name: 'DOWN', color: LANES[1].color },
      { label: '↑ / W', name: 'UP', color: LANES[2].color },
      { label: '→ / D', name: 'RIGHT', color: LANES[3].color },
    ];

    items.forEach((item, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = boxX + 18 + col * 150;
      const y = boxY + 46 + row * 54;
      const isPressed = activeKeys[idx];

      ctx.fillStyle = isPressed ? item.color : 'rgba(255, 255, 255, 0.06)';
      ctx.strokeStyle = item.color;
      ctx.lineWidth = isPressed ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.roundRect(x, y, 136, 40, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isPressed ? '#09061a' : '#ffffff';
      ctx.font = '800 13px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${item.label}  ${item.name}`, x + 68, y + 20);
    });

    // Training tip banner for Level 1
    if (LEVELS[currentLevelIdx].id === 1) {
      ctx.fillStyle = 'rgba(0, 240, 255, 0.14)';
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.4)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY + 180, boxW, 56, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#00f0ff';
      ctx.font = '800 11px Segoe UI, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('TRAINING MODE • NO TIME LIMIT', boxX + 14, boxY + 200);
      ctx.fillStyle = '#e2e6ff';
      ctx.font = '600 11.5px Segoe UI, sans-serif';
      ctx.fillText('Match the glowing arrow to unlock the door!', boxX + 14, boxY + 220);
    } else {
      const totalJudged = hits + misses;
      const acc = totalJudged > 0 ? Math.round((hits / totalJudged) * 100) : 100;
      ctx.fillStyle = 'rgba(255, 46, 147, 0.14)';
      ctx.strokeStyle = 'rgba(255, 46, 147, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY + 180, boxW, 56, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ff2e93';
      ctx.font = '800 11px Segoe UI, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('TIMING CHALLENGE • TIGHT WINDOW', boxX + 14, boxY + 200);
      ctx.fillStyle = '#e2e6ff';
      ctx.font = '600 11.5px Segoe UI, sans-serif';
      ctx.fillText(`Rhythm Accuracy: ${acc}% • Dodge stage blockers!`, boxX + 14, boxY + 220);
    }

    ctx.restore();
  }

  function drawStageEnvironment() {
    const lvl = LEVELS[currentLevelIdx];
    const progress = Math.max(0, Math.min(1, escapeProgress / lvl.targetEscape));
    const isLevel2 = lvl.id === 2;
    const primary = isLevel2 ? '#ff2e93' : '#00f0ff';
    const secondary = isLevel2 ? '#ffd166' : '#a259ff';

    // Left Stage Zone Backdrop
    ctx.save();
    ctx.fillStyle = 'rgba(14, 10, 34, 0.65)';
    ctx.fillRect(28, 86, 338, 606);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 2;
    ctx.strokeRect(28, 86, 338, 606);

    // Glowing Pathway connecting Player Area -> Platforms -> Locked Door
    const pathPoints = isLevel2
      ? [
          { x: 140, y: 615 },
          { x: 265, y: 505 },
          { x: 135, y: 390 },
          { x: 270, y: 260 },
        ]
      : [
          { x: 140, y: 615 },
          { x: 255, y: 465 },
          { x: 145, y: 345 },
          { x: 270, y: 260 },
        ];

    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.beginPath();
    pathPoints.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
    ctx.stroke();

    // Lit pathway progress
    ctx.strokeStyle = primary;
    ctx.shadowColor = primary;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    const totalSegs = pathPoints.length - 1;
    const progSeg = progress * totalSegs;
    ctx.moveTo(pathPoints[0].x, pathPoints[0].y);
    for (let i = 0; i < totalSegs; i++) {
      if (progSeg >= i + 1) {
        ctx.lineTo(pathPoints[i + 1].x, pathPoints[i + 1].y);
      } else if (progSeg > i) {
        const t = progSeg - i;
        const nx = pathPoints[i].x + (pathPoints[i + 1].x - pathPoints[i].x) * t;
        const ny = pathPoints[i].y + (pathPoints[i + 1].y - pathPoints[i].y) * t;
        ctx.lineTo(nx, ny);
        break;
      }
    }
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Platforms
    const platforms = isLevel2
      ? [
          { x: 55, y: 612, w: 170, h: 18, label: 'PLAYER PAD' },
          { x: 195, y: 500, w: 140, h: 14 },
          { x: 65, y: 385, w: 140, h: 14 },
          { x: 195, y: 258, w: 145, h: 16, label: 'EXIT STAGE' },
        ]
      : [
          { x: 55, y: 612, w: 170, h: 18, label: 'PLAYER PAD' },
          { x: 185, y: 460, w: 145, h: 14 },
          { x: 75, y: 340, w: 140, h: 14 },
          { x: 195, y: 258, w: 145, h: 16, label: 'EXIT STAGE' },
        ];

    platforms.forEach((plat) => {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.fillRect(plat.x, plat.y, plat.w, plat.h);
      ctx.fillStyle = secondary;
      ctx.fillRect(plat.x, plat.y, plat.w, 4);
      if (plat.label) {
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        ctx.font = '700 10px Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(plat.label, plat.x + plat.w / 2, plat.y + plat.h + 14);
      }
    });

    // Locked / Unlocking / Opened Escape Door
    const doorX = 236;
    const doorY = 148;
    const doorW = 64;
    const doorH = 110;
    const isUnlocking = door.state === 'unlocking';
    const isOpen = door.state === 'open';
    const doorColor = isOpen ? '#2ed573' : isUnlocking ? '#ffd166' : '#ff4757';

    ctx.fillStyle = isOpen
      ? 'rgba(46, 213, 115, 0.35)'
      : isUnlocking
      ? 'rgba(255, 209, 102, 0.25)'
      : 'rgba(255, 71, 87, 0.16)';
    ctx.strokeStyle = doorColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(doorX, doorY, doorW, doorH, [12, 12, 0, 0]);
    ctx.fill();
    ctx.stroke();

    // Sliding door panels animation
    const slide = door.openAmount * (doorW / 2 - 4);
    ctx.fillStyle = 'rgba(20, 16, 48, 0.9)';
    ctx.fillRect(doorX + 3, doorY + 4, doorW / 2 - 3 - slide, doorH - 6);
    ctx.fillRect(doorX + doorW / 2 + slide, doorY + 4, doorW / 2 - 3 - slide, doorH - 6);

    // Door Lock Icon & Status
    ctx.fillStyle = doorColor;
    ctx.font = '800 12px Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    const statusLabel = isOpen ? '🔓 OPEN' : isUnlocking ? '⚡ UNLOCKING' : '🔒 LOCKED';
    ctx.fillText(statusLabel, doorX + doorW / 2, doorY - 10);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 13px Segoe UI, sans-serif';
    ctx.fillText(`${Math.floor(progress * 100)}%`, doorX + doorW / 2, doorY + doorH / 2 + 4);

    // Training tip banner for Level 1
    if (LEVELS[currentLevelIdx].id === 1) {
      ctx.fillStyle = 'rgba(0, 240, 255, 0.14)';
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.4)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY + 180, boxW, 56, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#00f0ff';
      ctx.font = '800 11px Segoe UI, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('TRAINING MODE • NO TIME LIMIT', boxX + 14, boxY + 200);
      ctx.fillStyle = '#e2e6ff';
      ctx.font = '600 11.5px Segoe UI, sans-serif';
      ctx.fillText('Match the glowing arrow to unlock the door!', boxX + 14, boxY + 220);
    } else {
      const totalJudged = hits + misses;
      const acc = totalJudged > 0 ? Math.round((hits / totalJudged) * 100) : 100;
      ctx.fillStyle = 'rgba(255, 46, 147, 0.14)';
      ctx.strokeStyle = 'rgba(255, 46, 147, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY + 180, boxW, 56, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ff2e93';
      ctx.font = '800 11px Segoe UI, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('TIMING CHALLENGE • TIGHT WINDOW', boxX + 14, boxY + 200);
      ctx.fillStyle = '#e2e6ff';
      ctx.font = '600 11.5px Segoe UI, sans-serif';
      ctx.fillText(`Rhythm Accuracy: ${acc}% • Dodge stage blockers!`, boxX + 14, boxY + 220);
    }

    ctx.restore();
  }

  function drawControlsGuide() {
    ctx.save();
    const boxX = 925;
    const boxY = 250;
    const boxW = 325;
    const boxH = 165;

    ctx.fillStyle = 'rgba(14, 10, 34, 0.72)';
    ctx.strokeStyle =
      sequence.feedback === 'good'
        ? '#2ed573'
        : sequence.feedback === 'wrong'
        ? '#ff9f43'
        : 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = sequence.feedback ? 3 : 2;
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxW, boxH, 12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#b2b6d8';
    ctx.font = '800 11px Segoe UI, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('MOVEMENT CONTROLS', boxX + 16, boxY + 24);

    const items = [
      { label: '← / A', name: 'LEFT', color: LANES[0].color },
      { label: '↓ / S', name: 'DOWN', color: LANES[1].color },
      { label: '↑ / W', name: 'UP', color: LANES[2].color },
      { label: '→ / D', name: 'RIGHT', color: LANES[3].color },
    ];

    items.forEach((item, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = boxX + 18 + col * 150;
      const y = boxY + 46 + row * 54;
      const isPressed = activeKeys[idx];

      ctx.fillStyle = isPressed ? item.color : 'rgba(255, 255, 255, 0.06)';
      ctx.strokeStyle = item.color;
      ctx.lineWidth = isPressed ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.roundRect(x, y, 136, 40, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isPressed ? '#09061a' : '#ffffff';
      ctx.font = '800 13px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${item.label}  ${item.name}`, x + 68, y + 20);
    });

    // Training tip banner for Level 1
    if (LEVELS[currentLevelIdx].id === 1) {
      ctx.fillStyle = 'rgba(0, 240, 255, 0.14)';
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.4)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY + 180, boxW, 56, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#00f0ff';
      ctx.font = '800 11px Segoe UI, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('TRAINING MODE • NO TIME LIMIT', boxX + 14, boxY + 200);
      ctx.fillStyle = '#e2e6ff';
      ctx.font = '600 11.5px Segoe UI, sans-serif';
      ctx.fillText('Match the glowing arrow to unlock the door!', boxX + 14, boxY + 220);
    } else {
      const totalJudged = hits + misses;
      const acc = totalJudged > 0 ? Math.round((hits / totalJudged) * 100) : 100;
      ctx.fillStyle = 'rgba(255, 46, 147, 0.14)';
      ctx.strokeStyle = 'rgba(255, 46, 147, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY + 180, boxW, 56, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ff2e93';
      ctx.font = '800 11px Segoe UI, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('TIMING CHALLENGE • TIGHT WINDOW', boxX + 14, boxY + 200);
      ctx.fillStyle = '#e2e6ff';
      ctx.font = '600 11.5px Segoe UI, sans-serif';
      ctx.fillText(`Rhythm Accuracy: ${acc}% • Dodge stage blockers!`, boxX + 14, boxY + 220);
    }

    ctx.restore();
  }

  function drawMovementSequence() {
    // Ordered dance sequence panel on the right side
    ctx.save();
    const boxX = 925;
    const boxY = 110;
    const boxW = 325;
    const boxH = 120;

    ctx.fillStyle = 'rgba(14, 10, 34, 0.72)';
    ctx.strokeStyle =
      sequence.feedback === 'good'
        ? '#2ed573'
        : sequence.feedback === 'wrong'
        ? '#ff9f43'
        : 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = sequence.feedback ? 3 : 2;
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxW, boxH, 12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#b2b6d8';
    ctx.font = '800 11px Segoe UI, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`DANCE SEQUENCE  •  CLEARED: ${sequence.completedCount}`, boxX + 16, boxY + 24);

    const stepCount = sequence.steps.length;
    const spacing = stepCount > 4 ? 58 : 70;
    const startX = boxX + (boxW - (stepCount - 1) * spacing) / 2;

    sequence.steps.forEach((laneIdx, idx) => {
      const lane = LANES[laneIdx];
      const cx = startX + idx * spacing;
      const cy = boxY + 72;
      const isDone = idx < sequence.index;
      const isCurrent = idx === sequence.index;

      ctx.beginPath();
      ctx.arc(cx, cy, isCurrent ? 22 + beatPulse * 3 : 20, 0, Math.PI * 2);
      if (isDone) {
        ctx.fillStyle = '#2ed573';
        ctx.fill();
        ctx.strokeStyle = '#2ed573';
      } else if (isCurrent) {
        ctx.fillStyle = lane.color;
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
      } else {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
        ctx.fill();
        ctx.strokeStyle = lane.color;
      }
      ctx.lineWidth = isCurrent ? 3 : 2;
      ctx.stroke();

      ctx.fillStyle = isDone ? '#09061a' : '#ffffff';
      ctx.font = 'bold 18px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(isDone ? '✓' : lane.label, cx, cy);
    });

    // Training tip banner for Level 1
    if (LEVELS[currentLevelIdx].id === 1) {
      ctx.fillStyle = 'rgba(0, 240, 255, 0.14)';
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.4)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY + 180, boxW, 56, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#00f0ff';
      ctx.font = '800 11px Segoe UI, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('TRAINING MODE • NO TIME LIMIT', boxX + 14, boxY + 200);
      ctx.fillStyle = '#e2e6ff';
      ctx.font = '600 11.5px Segoe UI, sans-serif';
      ctx.fillText('Match the glowing arrow to unlock the door!', boxX + 14, boxY + 220);
    } else {
      const totalJudged = hits + misses;
      const acc = totalJudged > 0 ? Math.round((hits / totalJudged) * 100) : 100;
      ctx.fillStyle = 'rgba(255, 46, 147, 0.14)';
      ctx.strokeStyle = 'rgba(255, 46, 147, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY + 180, boxW, 56, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ff2e93';
      ctx.font = '800 11px Segoe UI, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('TIMING CHALLENGE • TIGHT WINDOW', boxX + 14, boxY + 200);
      ctx.fillStyle = '#e2e6ff';
      ctx.font = '600 11.5px Segoe UI, sans-serif';
      ctx.fillText(`Rhythm Accuracy: ${acc}% • Dodge stage blockers!`, boxX + 14, boxY + 220);
    }

    ctx.restore();
  }

  function drawControlsGuide() {
    ctx.save();
    const boxX = 925;
    const boxY = 250;
    const boxW = 325;
    const boxH = 165;

    ctx.fillStyle = 'rgba(14, 10, 34, 0.72)';
    ctx.strokeStyle =
      sequence.feedback === 'good'
        ? '#2ed573'
        : sequence.feedback === 'wrong'
        ? '#ff9f43'
        : 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = sequence.feedback ? 3 : 2;
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxW, boxH, 12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#b2b6d8';
    ctx.font = '800 11px Segoe UI, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('MOVEMENT CONTROLS', boxX + 16, boxY + 24);

    const items = [
      { label: '← / A', name: 'LEFT', color: LANES[0].color },
      { label: '↓ / S', name: 'DOWN', color: LANES[1].color },
      { label: '↑ / W', name: 'UP', color: LANES[2].color },
      { label: '→ / D', name: 'RIGHT', color: LANES[3].color },
    ];

    items.forEach((item, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = boxX + 18 + col * 150;
      const y = boxY + 46 + row * 54;
      const isPressed = activeKeys[idx];

      ctx.fillStyle = isPressed ? item.color : 'rgba(255, 255, 255, 0.06)';
      ctx.strokeStyle = item.color;
      ctx.lineWidth = isPressed ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.roundRect(x, y, 136, 40, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isPressed ? '#09061a' : '#ffffff';
      ctx.font = '800 13px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${item.label}  ${item.name}`, x + 68, y + 20);
    });

    // Training tip banner for Level 1
    if (LEVELS[currentLevelIdx].id === 1) {
      ctx.fillStyle = 'rgba(0, 240, 255, 0.14)';
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.4)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY + 180, boxW, 56, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#00f0ff';
      ctx.font = '800 11px Segoe UI, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('TRAINING MODE • NO TIME LIMIT', boxX + 14, boxY + 200);
      ctx.fillStyle = '#e2e6ff';
      ctx.font = '600 11.5px Segoe UI, sans-serif';
      ctx.fillText('Match the glowing arrow to unlock the door!', boxX + 14, boxY + 220);
    } else {
      const totalJudged = hits + misses;
      const acc = totalJudged > 0 ? Math.round((hits / totalJudged) * 100) : 100;
      ctx.fillStyle = 'rgba(255, 46, 147, 0.14)';
      ctx.strokeStyle = 'rgba(255, 46, 147, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY + 180, boxW, 56, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ff2e93';
      ctx.font = '800 11px Segoe UI, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('TIMING CHALLENGE • TIGHT WINDOW', boxX + 14, boxY + 200);
      ctx.fillStyle = '#e2e6ff';
      ctx.font = '600 11.5px Segoe UI, sans-serif';
      ctx.fillText(`Rhythm Accuracy: ${acc}% • Dodge stage blockers!`, boxX + 14, boxY + 220);
    }

    ctx.restore();
  }

  function drawLanes() {
    // Highway backdrop
    ctx.fillStyle = 'rgba(10, 8, 26, 0.72)';
    ctx.fillRect(390, 0, 500, H);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 2;
    ctx.strokeRect(390, 0, 500, H);

    // Target zone bar
    ctx.fillStyle = `rgba(0, 240, 255, ${0.08 + beatPulse * 0.08})`;
    ctx.fillRect(390, TARGET_Y - 34, 500, 68);

    LANES.forEach((lane, idx) => {
      // Lane guide line
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.beginPath();
      ctx.moveTo(lane.x, 0);
      ctx.lineTo(lane.x, H);
      ctx.stroke();

      // Target receptor circle
      const flash = laneFlash[idx];
      ctx.save();
      ctx.beginPath();
      ctx.arc(lane.x, TARGET_Y, 32 + flash * 6, 0, Math.PI * 2);
      ctx.fillStyle = flash > 0 ? lane.color : 'rgba(255, 255, 255, 0.06)';
      ctx.globalAlpha = flash > 0 ? 0.35 + flash * 0.4 : 1;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.lineWidth = 3;
      ctx.strokeStyle = lane.color;
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 24px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(lane.label, lane.x, TARGET_Y);
      ctx.restore();
    });
  }

  function drawNotes() {
    notes.forEach((n) => {
      const lane = LANES[n.lane];
      ctx.save();
      ctx.beginPath();
      ctx.arc(lane.x, n.y, 26, 0, Math.PI * 2);
      ctx.fillStyle = lane.color;
      ctx.shadowColor = lane.color;
      ctx.shadowBlur = 16;
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 22px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(lane.label, lane.x, n.y);
      ctx.restore();
    });
  }

  function drawEffects() {
    particles.forEach((p) => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    popups.forEach((pop) => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pop.life / 0.65);
      ctx.fillStyle = pop.color;
      ctx.font = '900 20px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    });
  }

  function drawBlockers() {
    if (!blockers.length) return;
    ctx.save();
    blockers.forEach((b) => {
      ctx.fillStyle = 'rgba(255, 46, 147, 0.85)';
      ctx.shadowColor = '#ff2e93';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.roundRect(b.x, b.y, b.w, b.h, 8);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.font = '800 9px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(b.kind === 'stage' ? '⚠ AVOID' : 'LASER BLOCKER', b.x + b.w / 2, b.y + b.h / 2);
    });
    ctx.restore();
  }

  function render() {
    drawBackground();
    drawStageEnvironment();
    drawLanes();
    drawDancer();
    drawMovementSequence();
    drawControlsGuide();
    drawNotes();
    drawBlockers();
    drawEffects();
  }

  function loop(timestamp) {
    const dt = Math.min(0.05, (timestamp - lastTime) / 1000 || 0);
    lastTime = timestamp;
    update(dt);
    render();
    lastTime = performance.now();
  requestAnimationFrame(loop);
  }

  // Input Listeners
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const keyLower = e.key.toLowerCase();
    const laneIdx = LANES.findIndex((l) => l.key === e.key || l.alt === keyLower);
    if (laneIdx !== -1) {
      e.preventDefault();
      activeKeys[laneIdx] = true;
      handleLaneInput(laneIdx);
    }
  });

  window.addEventListener('keyup', (e) => {
    const keyLower = e.key.toLowerCase();
    const laneIdx = LANES.findIndex((l) => l.key === e.key || l.alt === keyLower);
    if (laneIdx !== -1) {
      activeKeys[laneIdx] = false;
    }
  });

  btnStart.addEventListener('click', () => startLevel(0, true));
  document.querySelectorAll('.level-card').forEach((card) => {
    card.addEventListener('click', () => {
      const idx = Number(card.dataset.level) || 0;
      startLevel(idx, true);
    });
  });
  btnNextLevel.addEventListener('click', () => startLevel(1, false));
  btnWinRestart.addEventListener('click', () => startLevel(0, true));
  function restartCurrentLevel() {
    score = levelStartScore;
    startLevel(currentLevelIdx, false);
  }

  btnRetryLevel.addEventListener('click', restartCurrentLevel);
  btnLoseRestart.addEventListener('click', () => startLevel(0, true));
  btnRestart.addEventListener('click', restartCurrentLevel);

  btnMute.addEventListener('click', () => {
    muted = !muted;
    btnMute.textContent = muted ? '🔇' : '🔊';
  });

  lastTime = performance.now();
  requestAnimationFrame(loop);
})();
