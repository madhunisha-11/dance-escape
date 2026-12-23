class DanceArena {
  constructor() {
    this.time = 0;
    this.bpm = 110;
    this.level = '01';
    this.tileColors = ['#ff2a85', '#00f0ff', '#9d4edd', '#ffbe0b', '#06d6a0'];
    this.doorLocked = true;
    this.doorOpenProgress = 0;
  }

  setLevel(lvl) {
    this.level = lvl;
    if (lvl === '02') {
      this.bpm = 128;
      this.tileColors = ['#ff0055', '#7b2cbf', '#ffbe0b', '#3a86ff'];
    } else if (lvl === '03') {
      this.bpm = 145;
      this.tileColors = ['#00f5d4', '#f15bb5', '#fee440', '#9b5de5'];
    } else {
      this.bpm = 110;
      this.tileColors = ['#ff2a85', '#00f0ff', '#9d4edd', '#ffbe0b', '#06d6a0'];
    }
  }

  lockDoor() {
    this.doorLocked = true;
    this.doorOpenProgress = 0;
  }

  unlockDoor() {
    this.doorLocked = false;
  }

  update(dt) {
    this.time += dt;
    const target = this.doorLocked ? 0 : 1;
    this.doorOpenProgress += (target - this.doorOpenProgress) * Math.min(1, dt * 4);
  }

  getFloorBounds(width, height) {
    const marginX = Math.max(40, width * 0.08);
    const topY = height * 0.38;
    const bottomY = height - 42;
    return {
      left: marginX,
      right: width - marginX,
      top: topY,
      bottom: bottomY,
      width: width - marginX * 2,
      height: bottomY - topY
    };
  }

  getObstacles(width, height) {
    const floor = this.getFloorBounds(width, height);
    if (this.level === '02' || this.level === '03') {
      return [
        { x: floor.left + floor.width * 0.22 - 18, y: floor.top + floor.height * 0.3 - 18, w: 36, h: 36 },
        { x: floor.left + floor.width * 0.78 - 18, y: floor.top + floor.height * 0.3 - 18, w: 36, h: 36 },
        { x: floor.left + floor.width * 0.5 - 20, y: floor.top + floor.height * 0.55 - 20, w: 40, h: 40 },
        { x: floor.left + floor.width * 0.28 - 18, y: floor.top + floor.height * 0.78 - 18, w: 36, h: 36 },
        { x: floor.left + floor.width * 0.72 - 18, y: floor.top + floor.height * 0.78 - 18, w: 36, h: 36 }
      ];
    }
    return [
      {
        x: floor.left + floor.width * 0.25 - 18,
        y: floor.top + floor.height * 0.35 - 18,
        w: 36,
        h: 36
      },
      {
        x: floor.left + floor.width * 0.75 - 18,
        y: floor.top + floor.height * 0.65 - 18,
        w: 36,
        h: 36
      }
    ];
  }

  getMovingBlockers(width, height) {
    if (this.level !== '02' && this.level !== '03') return [];
    const floor = this.getFloorBounds(width, height);
    const speed = this.level === '03' ? 2.4 : 1.7;
    const x1 = floor.left + (Math.sin(this.time * speed) * 0.5 + 0.5) * (floor.width - 44);
    const x2 = floor.left + (Math.cos(this.time * speed * 1.15) * 0.5 + 0.5) * (floor.width - 44);
    const blockers = [
      { x: x1, y: floor.top + floor.height * 0.42 - 14, w: 44, h: 28 },
      { x: x2, y: floor.top + floor.height * 0.68 - 14, w: 44, h: 28 }
    ];
    if (this.level === '03') {
      const y3 = floor.top + (Math.sin(this.time * 2.1) * 0.5 + 0.5) * (floor.height - 36);
      blockers.push({ x: floor.left + floor.width * 0.5 - 18, y: y3, w: 36, h: 36 });

      // Figure-8 / pattern-shifting blocker
      const orbitX = floor.left + (Math.sin(this.time * 1.6) * 0.4 + 0.5) * (floor.width - 36);
      const orbitY = floor.top + (Math.sin(this.time * 3.2) * 0.35 + 0.5) * (floor.height - 36);
      blockers.push({ x: orbitX, y: orbitY, w: 34, h: 34 });
    }
    return blockers;
  }

  getExitBounds(width, height) {
    const floor = this.getFloorBounds(width, height);
    const doorW = 74;
    return {
      x: floor.left + floor.width * 0.5 - doorW * 0.5,
      y: floor.top - 10,
      w: doorW,
      h: 24
    };
  }

  draw(ctx, width, height) {
    const beatPhase = (this.time * (this.bpm / 60)) % 1;
    const pulse = Math.pow(1 - beatPhase, 3);
    const floor = this.getFloorBounds(width, height);

    this.drawSpotlights(ctx, width, height, pulse);
    this.drawFloorTiles(ctx, floor, pulse);
    this.drawObstacles(ctx, this.getObstacles(width, height), pulse);
    this.drawMovingBlockers(ctx, this.getMovingBlockers(width, height), pulse);
    this.drawDecorations(ctx, floor, pulse);
    this.drawExitDoor(ctx, floor, pulse);
  }

  drawObstacles(ctx, obstacles, pulse) {
    for (const obs of obstacles) {
      ctx.save();
      ctx.fillStyle = '#1b0f3a';
      ctx.strokeStyle = '#ffbe0b';
      ctx.lineWidth = 2.5;
      ctx.shadowColor = '#ffbe0b';
      ctx.shadowBlur = 10 + pulse * 6;
      ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
      ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);
      ctx.restore();
    }
  }

  drawSpotlights(ctx, width, height, pulse) {
    const lights = [
      { x: width * 0.15, color: 'rgba(0, 240, 255, 0.12)', angle: Math.sin(this.time * 1.3) * 0.25 },
      { x: width * 0.5, color: 'rgba(255, 42, 133, 0.12)', angle: Math.cos(this.time * 1.1) * 0.2 },
      { x: width * 0.85, color: 'rgba(157, 78, 221, 0.12)', angle: -Math.sin(this.time * 1.3) * 0.25 }
    ];

    for (const light of lights) {
      ctx.save();
      ctx.translate(light.x, 0);
      ctx.rotate(light.angle);
      const grad = ctx.createLinearGradient(0, 0, 0, height * 0.85);
      grad.addColorStop(0, light.color);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-24, 0);
      ctx.lineTo(24, 0);
      ctx.lineTo(150 + pulse * 30, height * 0.85);
      ctx.lineTo(-150 - pulse * 30, height * 0.85);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  drawFloorTiles(ctx, floor, pulse) {
    const cols = 10;
    const rows = 6;
    const tileW = floor.width / cols;
    const tileH = floor.height / rows;
    const beatStep = Math.floor(this.time * (this.bpm / 60));

    ctx.save();
    // Arena base
    ctx.fillStyle = 'rgba(12, 8, 30, 0.82)';
    ctx.fillRect(floor.left, floor.top, floor.width, floor.height);

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const colorIdx = (r + c + beatStep) % this.tileColors.length;
        const isLit = (r + c + beatStep) % 2 === 0;
        const alpha = isLit ? 0.18 + pulse * 0.22 : 0.06;

        ctx.fillStyle = this.hexToRgba(this.tileColors[colorIdx], alpha);
        ctx.fillRect(
          floor.left + c * tileW + 2,
          floor.top + r * tileH + 2,
          tileW - 4,
          tileH - 4
        );
      }
    }

    // Glowing arena border
    ctx.strokeStyle = '#00f0ff';
    ctx.lineWidth = 3;
    ctx.shadowColor = '#00f0ff';
    ctx.shadowBlur = 14;
    ctx.strokeRect(floor.left, floor.top, floor.width, floor.height);
    ctx.restore();
  }

  drawMovingBlockers(ctx, blockers, pulse) {
    for (const b of blockers) {
      ctx.save();
      ctx.fillStyle = '#3a0618';
      ctx.strokeStyle = '#ff0055';
      ctx.lineWidth = 2.5;
      ctx.shadowColor = '#ff0055';
      ctx.shadowBlur = 14 + pulse * 6;
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeRect(b.x, b.y, b.w, b.h);
      ctx.restore();
    }
  }

  drawDecorations(ctx, floor, pulse) {
    // Left & Right Neon Speakers
    const speakerW = 34;
    const speakerH = 68;
    const positions = [
      { x: floor.left - speakerW - 12, y: floor.top + 20 },
      { x: floor.right + 12, y: floor.top + 20 },
      { x: floor.left - speakerW - 12, y: floor.bottom - speakerH - 10 },
      { x: floor.right + 12, y: floor.bottom - speakerH - 10 }
    ];

    for (const pos of positions) {
      ctx.save();
      ctx.fillStyle = '#140e2e';
      ctx.strokeStyle = '#ff2a85';
      ctx.lineWidth = 2;
      ctx.fillRect(pos.x, pos.y, speakerW, speakerH);
      ctx.strokeRect(pos.x, pos.y, speakerW, speakerH);

      // Woofer cones pulsing to the beat
      const coneR = 9 + pulse * 3;
      ctx.fillStyle = '#00f0ff';
      ctx.beginPath();
      ctx.arc(pos.x + speakerW / 2, pos.y + 22, coneR, 0, Math.PI * 2);
      ctx.arc(pos.x + speakerW / 2, pos.y + 48, coneR * 0.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawExitDoor(ctx, floor, pulse) {
    const doorW = 74;
    const doorH = 86;
    const doorX = floor.left + floor.width * 0.5 - doorW * 0.5;
    const doorY = floor.top - doorH + 4;
    const isLocked = this.doorLocked;
    const accent = isLocked ? '#ff2a85' : '#06d6a0';

    ctx.save();
    // Doorway glow
    const glowGrad = ctx.createLinearGradient(doorX, doorY, doorX, doorY + doorH + 40);
    glowGrad.addColorStop(0, isLocked ? 'rgba(255, 42, 133, 0.25)' : `rgba(6, 214, 160, ${0.45 + pulse * 0.25})`);
    glowGrad.addColorStop(1, 'rgba(6, 214, 160, 0)');
    ctx.fillStyle = glowGrad;
    ctx.fillRect(doorX - 16, doorY, doorW + 32, doorH + 40);

    // Door frame
    ctx.fillStyle = '#0b1d26';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 16;
    ctx.fillRect(doorX, doorY, doorW, doorH);
    ctx.strokeRect(doorX, doorY, doorW, doorH);

    // Inner portal light (brightens as door opens)
    ctx.fillStyle = isLocked
      ? 'rgba(255, 42, 133, 0.14)'
      : `rgba(6, 214, 160, ${0.25 + this.doorOpenProgress * 0.55})`;
    ctx.fillRect(doorX + 6, doorY + 6, doorW - 12, doorH - 10);

    // Sliding double door panels
    const panelW = (doorW - 12) / 2;
    const slide = panelW * this.doorOpenProgress;
    ctx.fillStyle = '#181036';
    ctx.fillRect(doorX + 6, doorY + 6, panelW - slide, doorH - 10);
    ctx.fillRect(doorX + 6 + panelW + slide, doorY + 6, panelW - slide, doorH - 10);

    // Lock bar when locked
    if (isLocked) {
      ctx.strokeStyle = '#ff2a85';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(doorX + 14, doorY + doorH * 0.5);
      ctx.lineTo(doorX + doorW - 14, doorY + doorH * 0.5);
      ctx.stroke();
    }

    // EXIT / LOCKED sign
    ctx.fillStyle = accent;
    ctx.font = 'bold 14px Orbitron, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(isLocked ? 'LOCKED' : 'EXIT', doorX + doorW / 2, doorY - 10);
    ctx.restore();
  }

  hexToRgba(hex, alpha) {
    const clean = hex.replace('#', '');
    const r = parseInt(clean.substring(0, 2), 16);
    const g = parseInt(clean.substring(2, 4), 16);
    const b = parseInt(clean.substring(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
}
