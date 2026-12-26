(() => {
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  const overlays = {
    menu: document.getElementById('main-menu'),
    levels: document.getElementById('levels-panel'),
    instructions: document.getElementById('instructions-panel'),
    hud: document.getElementById('game-hud'),
    pause: document.getElementById('pause-panel'),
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
  const btnHudPause = document.getElementById('btn-hud-pause');
  const btnHudSound = document.getElementById('btn-hud-sound');
  const btnPauseResume = document.getElementById('btn-pause-resume');
  const btnPauseRestart = document.getElementById('btn-pause-restart');
  const btnPauseMenu = document.getElementById('btn-pause-menu');
  const hudLevel = document.getElementById('hud-level');
  const hudScore = document.getElementById('hud-score');
  const hudMoves = document.getElementById('hud-moves');
  const hudTimer = document.getElementById('hud-timer');
  const hudHint = document.getElementById('hud-hint');
  const hudProgressFill = document.getElementById('hud-progress-fill');
  const hudProgressText = document.getElementById('hud-progress-text');
  const sequenceBar = document.getElementById('sequence-bar');
  const resultTitle = document.getElementById('result-title');
  const resultSummary = document.getElementById('result-summary');
  const btnResultNext = document.getElementById('btn-result-next');
  const btnResultRetry = document.getElementById('btn-result-retry');
  const btnResultMenu = document.getElementById('btn-result-menu');

  const levelTimeLimits = { '01': null, '02': 35, '03': 30 };
  const levelBpms = { '01': '110 BPM', '02': '128 BPM', '03': '145 BPM' };
  let unlockedLevel = Number(localStorage.getItem('danceEscapeUnlockedLevel') || 1);
  const background = new BackgroundAnimation();
  const arena = new DanceArena();
  const dancer = new Dancer(0, 0);
  const rhythm = new RhythmSequence(4);
  const feedback = new FeedbackSystem();
  const audio = new AudioManager();
  const input = { left: false, right: false, up: false, down: false };
  let isPlaying = false;
  let isPaused = false;
  let currentLevel = '01';
  let completedMoves = 0;
  let timeRemaining = 45;
  let hitCooldown = 0;
  let width = 0;
  let height = 0;
  let lastTime = performance.now();

  function playClickTone(freq = 520) {
    audio.playTone(freq, 0.1, 'sine', 0.08);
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
    if (timeRemaining === null) {
      hudTimer.textContent = 'TRAINING';
      hudTimer.classList.remove('warning');
    } else {
      const secs = Math.max(0, Math.ceil(timeRemaining));
      hudTimer.textContent = `TIME: ${secs}s`;
      hudTimer.classList.toggle('warning', secs <= 10);
    }
    const total = rhythm.sequence.length;
    const done = rhythm.currentIndex;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    hudProgressFill.style.width = `${pct}%`;
    hudProgressText.textContent = `${done} / ${total}`;
  }

  function refreshLevelButtons() {
    document.querySelectorAll('.level-item').forEach((item) => {
      const lvlNum = Number(item.getAttribute('data-level'));
      const key = String(lvlNum).padStart(2, '0');
      const isUnlocked = lvlNum <= unlockedLevel;
      item.disabled = !isUnlocked;
      const bpmEl = item.querySelector('.level-bpm');
      if (bpmEl) {
        bpmEl.textContent = isUnlocked ? levelBpms[key] : 'LOCKED';
      }
    });
  }

  function resetInput() {
    input.left = false;
    input.right = false;
    input.up = false;
    input.down = false;
  }

  function endGame(won) {
    isPlaying = false;
    resetInput();
    audio.stopMusic();
    const lvlNum = Number(currentLevel);
    if (won && lvlNum >= unlockedLevel && lvlNum < 3) {
      unlockedLevel = lvlNum + 1;
      localStorage.setItem('danceEscapeUnlockedLevel', String(unlockedLevel));
      refreshLevelButtons();
    }

    const isFinalVictory = won && lvlNum === 3;
    if (isFinalVictory) {
      feedback.triggerComplete(dancer.x, dancer.y);
      resultTitle.textContent = 'GRAND VICTORY!';
      resultTitle.style.color = '#ffbe0b';
      resultSummary.textContent = `ALL LEVELS CLEARED! • Total Score: ${rhythm.score} • Moves: ${completedMoves}`;
    } else {
      resultTitle.textContent = won ? `LEVEL ${currentLevel} COMPLETE!` : "TIME'S UP!";
      resultTitle.style.color = won ? '#06d6a0' : '#ff2a85';
      const timeText = timeRemaining === null ? 'Training' : `${Math.max(0, Math.ceil(timeRemaining))}s`;
      resultSummary.textContent = `Score: ${rhythm.score} • Moves: ${completedMoves} • Time Left: ${timeText}`;
    }

    const hasNext = won && lvlNum < 3;
    btnResultNext.classList.toggle('hidden', !hasNext);

    if (won) audio.playWin();
    else audio.playLose();
    showOverlay('result');
  }

  function startLevel(lvl) {
    currentLevel = lvl;
    completedMoves = 0;
    rhythm.score = 0;
    isPaused = false;
    resetInput();
    arena.setLevel(lvl);
    background.bpm = arena.bpm;
    const seqLen = lvl === '01' ? 4 : lvl === '02' ? 6 : 8;
    rhythm.setLength(seqLen);
    rhythm.setMoveWindow(lvl === '01' ? null : lvl === '02' ? 2.5 : 2.0);
    timeRemaining = levelTimeLimits[lvl] !== undefined ? levelTimeLimits[lvl] : 45;
    hudHint.innerHTML = timeRemaining === null
      ? 'TRAINING: No timer! Follow the <kbd>&uarr;</kbd><kbd>&darr;</kbd><kbd>&larr;</kbd><kbd>&rarr;</kbd> sequence, then walk (<kbd>WASD</kbd>) to the EXIT.'
      : 'Move: <kbd>WASD</kbd> &bull; Dance Moves: <kbd>&uarr;</kbd><kbd>&darr;</kbd><kbd>&larr;</kbd><kbd>&rarr;</kbd>';
    showOverlay('hud');
    audio.startMusic(arena.bpm);
  }

  function showOverlay(name) {
    isPlaying = name === 'hud';
    if (isPlaying) {
      const startY = currentLevel === '02'
        ? arena.getFloorBounds(width, height).bottom - 28
        : height * 0.72;
      dancer.setPosition(width * 0.5, startY);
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
    const next = !audio.enabled;
    audio.setEnabled(next);
    btnSound.setAttribute('aria-pressed', String(next));
    btnSound.classList.toggle('muted', !next);
    soundIcon.innerHTML = next ? '&#128266;' : '&#128263;';
    soundLabel.textContent = next ? 'SOUND: ON' : 'SOUND: OFF';
    btnHudSound.innerHTML = next ? '&#128266;' : '&#128263;';
    btnHudSound.setAttribute('aria-pressed', String(next));
    if (next) {
      audio.playClick();
      if (isPlaying) audio.startMusic(120);
    }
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

  function pauseGame() {
    if (!isPlaying || isPaused) return;
    isPaused = true;
    audio.stopMusic();
    playClickTone(420);
    overlays.pause.classList.remove('hidden');
    overlays.pause.classList.add('active');
  }

  function resumeGame() {
    if (!isPaused) return;
    isPaused = false;
    playClickTone(600);
    overlays.pause.classList.remove('active');
    overlays.pause.classList.add('hidden');
    audio.startMusic(arena.bpm);
  }

  btnHudSound.addEventListener('click', toggleSound);
  btnHudPause.addEventListener('click', pauseGame);
  btnPauseResume.addEventListener('click', resumeGame);
  btnPauseRestart.addEventListener('click', () => {
    playClickTone(640);
    startLevel(currentLevel);
  });
  btnPauseMenu.addEventListener('click', () => {
    isPaused = false;
    isPlaying = false;
    audio.stopMusic();
    playClickTone(420);
    showOverlay('menu');
  });

  btnHudMenu.addEventListener('click', () => {
    isPaused = false;
    audio.stopMusic();
    playClickTone(420);
    showOverlay('menu');
  });

  btnResultNext.addEventListener('click', () => {
    playClickTone(680);
    const nextLvl = String(Number(currentLevel) + 1).padStart(2, '0');
    startLevel(nextLvl);
  });

  btnResultRetry.addEventListener('click', () => {
    playClickTone(640);
    if (currentLevel === '03' && resultTitle.textContent === 'GRAND VICTORY!') {
      unlockedLevel = 1;
      localStorage.setItem('danceEscapeUnlockedLevel', '1');
      refreshLevelButtons();
      startLevel('01');
    } else {
      startLevel(currentLevel);
    }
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

    if (!isPlaying || isPaused) return;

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
      if (result.status === 'miss') {
        feedback.triggerMiss(dancer.x, dancer.y);
        audio.playWrong();
        sequenceBar.classList.add('error');
        setTimeout(() => sequenceBar.classList.remove('error'), 260);
      } else if (result.status === 'complete') {
        completedMoves += 1;
        arena.unlockDoor();
        feedback.triggerComplete(dancer.x, dancer.y);
        audio.playDoorOpen();
      } else {
        completedMoves += 1;
        feedback.triggerHit(dancer.x, dancer.y, result.rating.label);
        audio.playCorrect(cmd.freq);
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
      const floorBounds = arena.getFloorBounds(width, height);
      const obstacles = arena.getObstacles(width, height);
      const blockers = arena.getMovingBlockers(width, height);
      const exitBounds = arena.getExitBounds(width, height);

      if (!isPaused) {
        if (timeRemaining !== null) {
          timeRemaining -= dt;
          if (rhythm.update(dt) === 'timeout') {
            feedback.triggerMiss(dancer.x, dancer.y);
            audio.playWrong();
            renderSequence();
          }
        }
        updateHUD();

        if (timeRemaining !== null && timeRemaining <= 0) {
          endGame(false);
          requestAnimationFrame(loop);
          return;
        }

        if (hitCooldown > 0) hitCooldown -= dt;

        const doorConfig = currentLevel === '02'
          ? { x: exitBounds.x, w: exitBounds.w, y: exitBounds.y, locked: arena.doorLocked }
          : null;

        arena.update(dt);
        dancer.update(dt, input, floorBounds, obstacles, doorConfig);
        feedback.update(dt);

        if (hitCooldown <= 0) {
          for (const b of blockers) {
            if (dancer.collidesWithRect(dancer.x, dancer.y, 18, b)) {
              hitCooldown = 0.9;
              feedback.triggerMiss(dancer.x, dancer.y);
              audio.playWrong();
              dancer.setPosition(width * 0.5, floorBounds.bottom - 24);
              break;
            }
          }
        }

        if (!arena.doorLocked && dancer.collidesWithRect(dancer.x, dancer.y, 18, exitBounds)) {
          endGame(true);
        }
      }

      arena.draw(ctx, width, height);
      dancer.draw(ctx);
      feedback.draw(ctx);
    }

    requestAnimationFrame(loop);
  }

  refreshLevelButtons();
  resizeCanvas();
  requestAnimationFrame(loop);
})();
