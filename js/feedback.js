class FeedbackSystem {
  constructor() {
    this.popups = [];
    this.particles = [];
    this.rings = [];
  }

  triggerHit(x, y, label = 'NICE!') {
    this.popups.push({
      x,
      y: y - 95,
      text: label,
      color: '#00f0ff',
      alpha: 1,
      vy: -45,
      scale: 1
    });

    for (let i = 0; i < 10; i++) {
      const angle = (Math.PI * 2 * i) / 10 + Math.random() * 0.3;
      const speed = 70 + Math.random() * 90;
      this.particles.push({
        x,
        y: y - 40,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 2.5 + Math.random() * 2.5,
        color: i % 2 === 0 ? '#00f0ff' : '#06d6a0',
        alpha: 1
      });
    }

    this.rings.push({
      x,
      y: y - 36,
      radius: 14,
      maxRadius: 64,
      color: '#00f0ff',
      alpha: 0.85
    });
  }

  triggerMiss(x, y) {
    this.popups.push({
      x,
      y: y - 95,
      text: 'WRONG MOVE!',
      color: '#ff2a85',
      alpha: 1,
      vy: -30,
      scale: 1.05
    });

    this.rings.push({
      x,
      y: y - 36,
      radius: 12,
      maxRadius: 48,
      color: '#ff2a85',
      alpha: 0.75
    });
  }

  triggerComplete(x, y) {
    this.popups.push({
      x,
      y: y - 110,
      text: 'SEQUENCE COMPLETE! +100',
      color: '#ffbe0b',
      alpha: 1,
      vy: -55,
      scale: 1.25
    });

    const colors = ['#06d6a0', '#ffbe0b', '#00f0ff', '#ff2a85'];
    for (let i = 0; i < 24; i++) {
      const angle = (Math.PI * 2 * i) / 24;
      const speed = 110 + Math.random() * 130;
      this.particles.push({
        x,
        y: y - 45,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 3 + Math.random() * 3,
        color: colors[i % colors.length],
        alpha: 1
      });
    }

    this.rings.push({
      x,
      y: y - 40,
      radius: 18,
      maxRadius: 110,
      color: '#06d6a0',
      alpha: 0.95
    });
  }

  update(dt) {
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      p.y += p.vy * dt;
      p.alpha -= dt * 1.1;
      if (p.alpha <= 0) this.popups.splice(i, 1);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.94;
      pt.vy *= 0.94;
      pt.alpha -= dt * 1.5;
      if (pt.alpha <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.radius += (r.maxRadius - r.radius) * Math.min(1, dt * 8);
      r.alpha -= dt * 1.6;
      if (r.alpha <= 0) this.rings.splice(i, 1);
    }
  }

  draw(ctx) {
    for (const r of this.rings) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, r.alpha);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 3;
      ctx.shadowColor = r.color;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (const pt of this.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.alpha);
      ctx.fillStyle = pt.color;
      ctx.shadowColor = pt.color;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const p of this.popups) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.alpha);
      ctx.font = `800 ${Math.round(16 * p.scale)}px Orbitron, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 14;
      ctx.fillText(p.text, p.x, p.y);
      ctx.restore();
    }
  }
}
