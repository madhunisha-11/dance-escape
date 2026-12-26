class Dancer {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.speed = 260;
    this.state = 'idle'; // 'idle' | 'walking' | 'dancing'
    this.danceMove = 'groove'; // 'groove' | 'spin' | 'moonwalk' | 'drop' | 'flare'
    this.facing = 1; // 1 = right, -1 = left
    this.animTime = 0;
    this.danceTimer = 0;
    this.trail = [];
  }

  setPosition(x, y) {
    this.x = x;
    this.y = y;
  }

  triggerDance(move = 'groove', duration = 0.9) {
    this.state = 'dancing';
    this.danceMove = move;
    this.danceTimer = duration;
  }

  update(dt, input, floorBounds, obstacles = [], doorConfig = null) {
    this.animTime += dt;

    let moveX = 0;
    let moveY = 0;
    if (input.left) moveX -= 1;
    if (input.right) moveX += 1;
    if (input.up) moveY -= 1;
    if (input.down) moveY += 1;

    if (moveX !== 0 && moveY !== 0) {
      const inv = 1 / Math.SQRT2;
      moveX *= inv;
      moveY *= inv;
    }

    this.vx = moveX * this.speed;
    this.vy = moveY * this.speed;

    const prevX = this.x;
    const prevY = this.y;
    const radius = 18;

    // Move X and resolve obstacle collisions
    this.x += this.vx * dt;
    for (const obs of obstacles) {
      if (this.collidesWithRect(this.x, this.y, radius, obs)) {
        this.x = prevX;
        break;
      }
    }

    // Move Y and resolve obstacle collisions
    this.y += this.vy * dt;
    for (const obs of obstacles) {
      if (this.collidesWithRect(this.x, this.y, radius, obs)) {
        this.y = prevY;
        break;
      }
    }

    // Keep dancer within the dance floor boundaries
    this.x = Math.max(floorBounds.left + radius, Math.min(floorBounds.right - radius, this.x));
    let minY = floorBounds.top + radius;
    if (doorConfig && !doorConfig.locked) {
      const inDoorwayX = this.x >= doorConfig.x + radius * 0.5 && this.x <= doorConfig.x + doorConfig.w - radius * 0.5;
      if (inDoorwayX) {
        minY = doorConfig.y;
      }
    }
    this.y = Math.max(minY, Math.min(floorBounds.bottom - 8, this.y));

    if (moveX !== 0) {
      this.facing = moveX > 0 ? 1 : -1;
    }

    if (this.danceTimer > 0) {
      this.danceTimer -= dt;
      this.state = 'dancing';
    } else if (moveX !== 0 || moveY !== 0) {
      this.state = 'walking';
    } else {
      this.state = 'idle';
    }

    // Record neon trail when dancing or moving fast
    if (this.state === 'dancing' || this.state === 'walking') {
      this.trail.push({
        x: this.x,
        y: this.y - 34,
        alpha: this.state === 'dancing' ? 0.55 : 0.25,
        color: this.state === 'dancing' ? '#ff2a85' : '#00f0ff'
      });
      if (this.trail.length > 12) this.trail.shift();
    }

    for (let i = this.trail.length - 1; i >= 0; i--) {
      this.trail[i].alpha -= dt * 1.8;
      if (this.trail[i].alpha <= 0) this.trail.splice(i, 1);
    }
  }

  collidesWithRect(cx, cy, radius, rect) {
    const closestX = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
    const closestY = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
    const dx = cx - closestX;
    const dy = cy - closestY;
    return dx * dx + dy * dy < radius * radius;
  }

  draw(ctx) {
    // Draw neon motion trail
    for (const t of this.trail) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, t.alpha);
      ctx.fillStyle = t.color;
      ctx.shadowColor = t.color;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(t.x, t.y, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const t = this.animTime;
    let bob = 0;
    let tilt = 0;
    let leftLegAngle = 0;
    let rightLegAngle = 0;
    let leftArmAngle = 0.25;
    let rightArmAngle = -0.25;

    if (this.state === 'idle') {
      bob = Math.sin(t * 4) * 3;
      leftArmAngle = 0.2 + Math.sin(t * 4) * 0.08;
      rightArmAngle = -0.2 - Math.sin(t * 4) * 0.08;
    } else if (this.state === 'walking') {
      const walkCycle = t * 11;
      bob = Math.abs(Math.sin(walkCycle)) * -5;
      tilt = 0.08 * this.facing;
      leftLegAngle = Math.sin(walkCycle) * 0.55;
      rightLegAngle = -Math.sin(walkCycle) * 0.55;
      leftArmAngle = -Math.sin(walkCycle) * 0.5;
      rightArmAngle = Math.sin(walkCycle) * 0.5;
    } else if (this.state === 'dancing') {
      const groove = t * 13;
      if (this.danceMove === 'spin') {
        bob = -6 + Math.sin(groove) * 3;
        tilt = (this.danceTimer * 8) % (Math.PI * 2);
        leftArmAngle = -1.4;
        rightArmAngle = 1.4;
      } else if (this.danceMove === 'moonwalk') {
        bob = Math.abs(Math.sin(groove)) * -4;
        tilt = -0.18;
        leftLegAngle = Math.sin(groove) * 0.65;
        rightLegAngle = -Math.sin(groove) * 0.65;
        leftArmAngle = 0.5;
        rightArmAngle = -0.9;
      } else if (this.danceMove === 'drop') {
        bob = 10 + Math.sin(groove * 2) * 4;
        tilt = 0;
        leftLegAngle = 0.45;
        rightLegAngle = -0.45;
        leftArmAngle = 0.8 + Math.sin(groove * 2) * 0.3;
        rightArmAngle = -0.8 - Math.sin(groove * 2) * 0.3;
      } else if (this.danceMove === 'flare') {
        bob = -4;
        tilt = 0.22;
        leftLegAngle = -0.35;
        rightLegAngle = 0.45;
        leftArmAngle = -2.1;
        rightArmAngle = 0.9;
      } else {
        bob = Math.sin(groove * 2) * 7;
        tilt = Math.sin(groove) * 0.16;
        leftLegAngle = Math.sin(groove) * 0.45;
        rightLegAngle = -Math.sin(groove) * 0.45;
        leftArmAngle = -1.2 + Math.sin(groove) * 0.65;
        rightArmAngle = 1.2 - Math.cos(groove) * 0.65;
      }
    }

    ctx.save();
    ctx.translate(this.x, this.y);

    // Floor shadow
    ctx.fillStyle = 'rgba(0, 240, 255, 0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 4, 24, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(0, bob);
    ctx.rotate(tilt);

    // Legs
    this.drawLimb(ctx, -8, -22, leftLegAngle, 24, 6, '#1a1438', '#00f0ff');
    this.drawLimb(ctx, 8, -22, rightLegAngle, 24, 6, '#1a1438', '#00f0ff');

    // Torso (neon cyber-jacket)
    ctx.save();
    ctx.fillStyle = '#24144d';
    ctx.strokeStyle = this.state === 'dancing' ? '#ff2a85' : '#00f0ff';
    ctx.lineWidth = 2.2;
    ctx.shadowColor = ctx.strokeStyle;
    ctx.shadowBlur = 12;
    this.roundRect(ctx, -14, -56, 28, 36, 8);
    ctx.fill();
    ctx.stroke();

    // Jacket chest stripe
    ctx.fillStyle = '#ff2a85';
    ctx.fillRect(-3, -52, 6, 26);
    ctx.restore();

    // Arms
    this.drawLimb(ctx, -15, -50, leftArmAngle, 22, 5, '#2f1c5e', '#ff2a85');
    this.drawLimb(ctx, 15, -50, rightArmAngle, 22, 5, '#2f1c5e', '#ff2a85');

    // Head
    ctx.save();
    ctx.fillStyle = '#f5d0c5';
    ctx.beginPath();
    ctx.arc(0, -70, 12, 0, Math.PI * 2);
    ctx.fill();

    // Neon Visor
    ctx.fillStyle = '#00f0ff';
    ctx.shadowColor = '#00f0ff';
    ctx.shadowBlur = 10;
    this.roundRect(ctx, this.facing > 0 ? -2 : -10, -74, 12, 5, 2.5);
    ctx.fill();

    // Headphones
    ctx.strokeStyle = '#ff2a85';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, -71, 13.5, Math.PI * 1.05, Math.PI * -0.05);
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  drawLimb(ctx, x, y, angle, length, width, fill, glowColor) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = fill;
    ctx.strokeStyle = glowColor;
    ctx.lineWidth = 1.6;
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 6;
    this.roundRect(ctx, -width / 2, 0, width, length, width / 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
}
