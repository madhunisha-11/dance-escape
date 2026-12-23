(() => {
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  const overlays = {
    menu: document.getElementById('main-menu'),
    levels: document.getElementById('levels-panel'),
    instructions: document.getElementById('instructions-panel'),
    hud: document.getElementById('game-hud'),
    result: document.getElementById('result-panel')
  };

  const btnPlay = document.getElementById('btn-play');
  const btnLevels = document.getElementById('btn-levels');
  const btnInstructions = document.getElementById('btn-instructions');
  const btnSound = document.getElementById('btn-sound');
  const soundIcon = document.getElementById('sound-icon');
  const soundLabel = document.getElementById('sound-label');
  const btnLevelsBack = document.getElementById('btn-levels-back');
  const btnInstructionsBack = document.getElementById('btn-instructions-back');
  const btnHudMenu = document.getElementById('btn-hud-menu');
  const hudLevel = document.getElementById('hud-level');
  const hudScore = document.getElementById('hud-score');
  const hudMoves = document.getElementById('hud-moves');
  const hudTimer = document.getElementById('hud-timer');
  const hudProgressFill = document.getElementById('hud-progress-fill');
  const hudProgressText = document.getElementById('hud-progress-text');
  const sequenceBar = document.getElementById('sequence-bar');
  const resultTitle = document.getElementById('result-title');
  const resultSummary = document.getElementById('result-summary');
  const btnResultRetry = document.getElementById('btn-result-retry');
  const btnResultMenu = document.getElementById('btn-result-menu');

  const levelTimeLimits = { '01': 45, '02': 35, '03': 30 };
  const background = new BackgroundAnimation();
  const arena = new DanceArena();
  const dancer = new Dancer(0, 0);
  const rhythm = new RhythmSequence(4);
  const feedback = new FeedbackSystem();
  const input = { left: false, right: false, up: false, down: false };
  let isPlaying = false;
  let currentLevel = '01';
  let completedMoves = 0;
  let timeRemaining = 45;
  let width = 0;
  let height = 0;
  let lastTime = performance.now();
  let soundEnabled = true;
  let audioCtx = null;

  function playClickTone(freq = 520) {
    if (!soundEnabled) return;
    try {
      if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      }
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.12);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.12);
    } catch {
      // Ignore audio errors if blocked by browser autoplay policy
    }
  }

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    background.init(width, height);
    if (!isPlaying) {
      dancer.setPosition(width * 0.5, height * 0.72);
    }
  }

  function renderSequence() {
    sequenceBar.innerHTML = '';
    rhythm.sequence.forEach((cmd, idx) => {
      const step = document.createElement('div');
      step.className = 'seq-step';
      if (idx < rhythm.currentIndex) step.classList.add('done');
      else if (idx === rhythm.currentIndex) step.classList.add('current');
      step.textContent = rhythm.symbols[cmd];
      sequenceBar.appendChild(step);
    });
  }

  function updateHUD() {
    hudLevel.textContent = `LEVEL ${currentLevel}`;
    hudScore.textContent = `SCORE: ${rhythm.score}`;
    hudMoves.textContent = `MOVES: ${completedMoves}`;
    const secs = Math.max(0, Math.ceil(timeRemaining));
    hudTimer.textContent = `TIME: ${secs}s`;
    hudTimer.classList.toggle('warning', secs <= 10);
    const total = rhythm.sequence.length;
    const done = rhythm.currentIndex;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    hudProgressFill.style.width = `${pct}%`;
    hudProgressText.textContent = `${done} / ${total}`;
  }

  function endGame(won) {
    isPlaying = false;
    resultTitle.textContent = won ? 'LEVEL COMPLETE!' : "TIME'S UP!";
    resultTitle.style.color = won ? '#06d6a0' : '#ff2a85';
    resultSummary.textContent = `Score: ${rhythm.score} • Moves: ${completedMoves} • Time Left: ${Math.max(0, Math.ceil(timeRemaining))}s`;
    playClickTone(won ? 980 : 180);
    showOverlay('result');
  }

  function startLevel(lvl) {
    currentLevel = lvl;
    completedMoves = 0;
    rhythm.score = 0;
    timeRemaining = levelTimeLimits[lvl] || 45;
    showOverlay('hud');
  }

  function showOverlay(name) {
    isPlaying = name === 'hud';
    if (isPlaying) {
      dancer.setPosition(width * 0.5, height * 0.72);
      arena.lockDoor();
      rhythm.generate();
      renderSequence();
      updateHUD();
    }
    Object.entries(overlays).forEach(([key, el]) => {
      if (key === name) {
        el.classList.remove('hidden');
        el.classList.add('active');
      } else {
        el.classList.remove('active');
        el.classList.add('hidden');
      }
    });
  }

  function toggleSound() {
    soundEnabled = !soundEnabled;
    btnSound.setAttribute('aria-pressed', String(soundEnabled));
    btnSound.classList.toggle('muted', !soundEnabled);
    soundIcon.innerHTML = soundEnabled ? '&#128266;' : '&#128263;';
    soundLabel.textContent = soundEnabled ? 'SOUND: ON' : 'SOUND: OFF';
    if (soundEnabled) playClickTone(660);
  }

  // Event listeners
  btnPlay.addEventListener('click', () => {
    playClickTone(640);
    startLevel('01');
  });

  btnLevels.addEventListener('click', () => {
    playClickTone(520);
    showOverlay('levels');
  });

  btnInstructions.addEventListener('click', () => {
    playClickTone(520);
    showOverlay('instructions');
  });

  btnSound.addEventListener('click', toggleSound);

  btnLevelsBack.addEventListener('click', () => {
    playClickTone(420);
    showOverlay('menu');
  });

  btnInstructionsBack.addEventListener('click', () => {
    playClickTone(420);
    showOverlay('menu');
  });

  btnHudMenu.addEventListener('click', () => {
    playClickTone(420);
    showOverlay('menu');
  });

  btnResultRetry.addEventListener('click', () => {
    playClickTone(640);
    startLevel(currentLevel);
  });

  btnResultMenu.addEventListener('click', () => {
    playClickTone(420);
    showOverlay('menu');
  });

  document.querySelectorAll('.level-item').forEach((item) => {
    item.addEventListener('click', () => {
      playClickTone(680);
      startLevel(item.getAttribute('data-level').padStart(2, '0'));
    });
  });

  window.addEventListener('resize', resizeCanvas);

  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyA') input.left = true;
    if (e.code === 'KeyD') input.right = true;
    if (e.code === 'KeyW') input.up = true;
    if (e.code === 'KeyS') input.down = true;

    if (!isPlaying) return;

    const danceCommands = {
      ArrowUp: { move: 'spin', label: 'SPIN', freq: 780 },
      ArrowLeft: { move: 'moonwalk', label: 'MOONWALK', freq: 620 },
      ArrowDown: { move: 'drop', label: 'BEAT DROP', freq: 480 },
      ArrowRight: { move: 'flare', label: 'FLARE', freq: 700 }
    };

    if (danceCommands[e.code]) {
      e.preventDefault();
      const cmd = danceCommands[e.code];
      dancer.triggerDance(cmd.move, 0.9);

      const result = rhythm.validateInput(e.code);
      if (result === 'miss') {
        feedback.triggerMiss(dancer.x, dancer.y);
        playClickTone(220);
        sequenceBar.classList.add('error');
        setTimeout(() => sequenceBar.classList.remove('error'), 260);
      } else if (result === 'complete') {
        completedMoves += 1;
        arena.unlockDoor();
        feedback.triggerComplete(dancer.x, dancer.y);
        playClickTone(920);
      } else {
        completedMoves += 1;
        rhythm.score += 25;
        feedback.triggerHit(dancer.x, dancer.y, cmd.label);
        playClickTone(cmd.freq);
      }
      renderSequence();
      updateHUD();
    } else if (e.code === 'Space') {
      e.preventDefault();
      dancer.triggerDance('groove', 1.1);
      hudLevel.textContent = 'MOVE: FREESTYLE';
      playClickTone(760);
    }
  });

  window.addEventListener('keyup', (e) => {
    if (e.code === 'KeyA') input.left = false;
    if (e.code === 'KeyD') input.right = false;
    if (e.code === 'KeyW') input.up = false;
    if (e.code === 'KeyS') input.down = false;
  });

  function loop(now) {
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;

    background.update(dt, width, height);
    background.draw(ctx, width, height);

    if (isPlaying) {
      timeRemaining -= dt;
      updateHUD();

      if (timeRemaining <= 0) {
        endGame(false);
      } else {
        const floorBounds = arena.getFloorBounds(width, height);
        const obstacles = arena.getObstacles(width, height);
        const exitBounds = arena.getExitBounds(width, height);

        arena.update(dt);
        arena.draw(ctx, width, height);
        dancer.update(dt, input, floorBounds, obstacles);
        dancer.draw(ctx);
        feedback.update(dt);
        feedback.draw(ctx);

        if (!arena.doorLocked && dancer.collidesWithRect(dancer.x, dancer.y, 18, exitBounds)) {
          endGame(true);
        }
      }
    }

    requestAnimationFrame(loop);
  }

  resizeCanvas();
  requestAnimationFrame(loop);
})();
