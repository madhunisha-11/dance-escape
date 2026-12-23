class BackgroundAnimation {
  constructor() {
    this.particles = [];
    this.time = 0;
    this.bpm = 120;
    this.barCount = 32;
  }

  init(width, height) {
    this.particles = [];
    const count = Math.min(70, Math.floor((width * height) / 18000));
    for (let i = 0; i < count; i++) {
      this.particles.push(this.createParticle(width, height, true));
    }
  }

  createParticle(width, height, randomY = false) {
    const colors = ['#00f0ff', '#ff2a85', '#9d4edd'];
    return {
      x: Math.random() * width,
      y: randomY ? Math.random() * height : height + 20,
      radius: 1.5 + Math.random() * 3,
      speedY: 0.4 + Math.random() * 1.1,
      drift: (Math.random() - 0.5) * 0.4,
      alpha: 0.25 + Math.random() * 0.55,
      color: colors[Math.floor(Math.random() * colors.length)]
    };
  }

  update(dt, width, height) {
    this.time += dt;

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      p.y -= p.speedY * (dt * 60);
      p.x += p.drift * (dt * 60);

      if (p.y < -20) {
        this.particles[i] = this.createParticle(width, height, false);
      }
    }
  }

  draw(ctx, width, height) {
    // Deep synthwave gradient
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, '#070514');
    bgGrad.addColorStop(0.55, '#12082b');
    bgGrad.addColorStop(1, '#1d0a38');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Beat pulse (0 to 1)
    const beatPhase = (this.time * (this.bpm / 60)) % 1;
    const pulse = Math.pow(1 - beatPhase, 3);

    // Horizon glow
    const horizonY = height * 0.62;
    const glow = ctx.createRadialGradient(
      width * 0.5,
      horizonY,
      10,
      width * 0.5,
      horizonY,
      Math.max(width, height) * 0.55
    );
    glow.addColorStop(0, `rgba(255, 42, 133, ${0.22 + pulse * 0.14})`);
    glow.addColorStop(0.5, `rgba(157, 78, 221, ${0.12 + pulse * 0.06})`);
    glow.addColorStop(1, 'rgba(7, 5, 20, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    // Perspective dance floor grid
    this.drawGrid(ctx, width, height, horizonY, pulse);

    // Subtle equalizer bars at the bottom
    this.drawEqualizer(ctx, width, height, pulse);

    // Floating neon particles
    for (const p of this.particles) {
      ctx.save();
      ctx.globalAlpha = p.alpha * (0.75 + pulse * 0.25);
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawGrid(ctx, width, height, horizonY, pulse) {
    ctx.save();
    ctx.strokeStyle = `rgba(0, 240, 255, ${0.18 + pulse * 0.12})`;
    ctx.lineWidth = 1;

    const centerX = width * 0.5;
    const numVertical = 16;
    for (let i = -numVertical; i <= numVertical; i++) {
      const topX = centerX + i * 28;
      const bottomX = centerX + i * 130;
      ctx.beginPath();
      ctx.moveTo(topX, horizonY);
      ctx.lineTo(bottomX, height);
      ctx.stroke();
    }

    // Moving horizontal lines
    const speed = 0.85;
    const offset = (this.time * speed) % 1;
    const rows = 10;
    for (let r = 0; r < rows; r++) {
      const t = (r + offset) / rows;
      const y = horizonY + Math.pow(t, 2) * (height - horizonY);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawEqualizer(ctx, width, height, pulse) {
    ctx.save();
    const barWidth = width / this.barCount;
    for (let i = 0; i < this.barCount; i++) {
      const wave = Math.sin(this.time * 4 + i * 0.45) * 0.5 + 0.5;
      const barHeight = (18 + wave * 42) * (0.7 + pulse * 0.5);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(0, 240, 255, 0.14)' : 'rgba(255, 42, 133, 0.14)';
      ctx.fillRect(i * barWidth + 2, height - barHeight, barWidth - 4, barHeight);
    }
    ctx.restore();
  }
}
