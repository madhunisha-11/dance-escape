class RhythmSequence {
  constructor(length = 4) {
    this.length = length;
    this.commands = ['ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight'];
    this.symbols = {
      ArrowUp: '↑',
      ArrowLeft: '←',
      ArrowDown: '↓',
      ArrowRight: '→'
    };
    this.sequence = [];
    this.currentIndex = 0;
    this.score = 0;
    this.moveElapsed = 0;
    this.moveWindow = null; // null = no per-move limit (training)
    this.generate();
  }

  setMoveWindow(seconds) {
    this.moveWindow = seconds;
    this.moveElapsed = 0;
  }

  update(dt) {
    if (this.moveWindow === null || this.currentIndex === 0) return null;
    this.moveElapsed += dt;
    if (this.moveElapsed >= this.moveWindow) {
      this.currentIndex = 0;
      this.moveElapsed = 0;
      return 'timeout';
    }
    return null;
  }

  setLength(length) {
    this.length = length;
    this.generate();
  }

  generate() {
    this.sequence = [];
    for (let i = 0; i < this.length; i++) {
      let cmd = this.commands[Math.floor(Math.random() * this.commands.length)];
      if (this.length >= 8 && i > 0 && cmd === this.sequence[i - 1]) {
        const others = this.commands.filter((c) => c !== this.sequence[i - 1]);
        cmd = others[Math.floor(Math.random() * others.length)];
      }
      this.sequence.push(cmd);
    }
    this.currentIndex = 0;
    this.moveElapsed = 0;
  }

  getTimingRating() {
    if (this.moveElapsed < 0.75) return { label: 'PERFECT!', bonus: 50 };
    if (this.moveElapsed < 1.5) return { label: 'GOOD!', bonus: 25 };
    return { label: 'OK!', bonus: 10 };
  }

  validateInput(code) {
    if (!this.commands.includes(code)) return null;

    if (code === this.sequence[this.currentIndex]) {
      const rating = this.getTimingRating();
      this.moveElapsed = 0;
      this.currentIndex += 1;
      if (this.currentIndex >= this.sequence.length) {
        this.score += 100 + rating.bonus;
        this.generate();
        return { status: 'complete', rating };
      }
      this.score += rating.bonus;
      return { status: 'hit', rating };
    } else {
      this.currentIndex = 0;
      this.moveElapsed = 0;
      return { status: 'miss', rating: null };
    }
  }
}
