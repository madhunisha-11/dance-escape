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
    this.generate();
  }

  setLength(length) {
    this.length = length;
    this.generate();
  }

  generate() {
    this.sequence = [];
    for (let i = 0; i < this.length; i++) {
      const cmd = this.commands[Math.floor(Math.random() * this.commands.length)];
      this.sequence.push(cmd);
    }
    this.currentIndex = 0;
  }

  validateInput(code) {
    if (!this.commands.includes(code)) return null;

    if (code === this.sequence[this.currentIndex]) {
      this.currentIndex += 1;
      if (this.currentIndex >= this.sequence.length) {
        this.score += 100;
        this.generate();
        return 'complete';
      }
      return 'hit';
    } else {
      this.currentIndex = 0;
      return 'miss';
    }
  }
}
