/** Keyboard-wedge readers produce printable keys in a short burst followed by Enter. */
export class WedgeScanner {
  private text = '';
  private last = 0;
  private started = 0;
  constructor(private readonly maxGap = 65, private readonly minLength = 3) {}
  feed(key: string, timestamp: number, modifier = false): string | null {
    if (modifier) { this.reset(); return null; }
    if (key === 'Enter') {
      const result = this.text.length >= this.minLength && timestamp - this.last <= this.maxGap && timestamp - this.started <= this.text.length * this.maxGap ? this.text.trim().toUpperCase() : null;
      this.reset();
      return result;
    }
    if (key.length !== 1) { this.reset(); return null; }
    if (timestamp - this.last > this.maxGap) { this.text = ''; this.started = timestamp; }
    if (!this.text) this.started = timestamp;
    this.text += key;
    this.last = timestamp;
    if (this.text.length > 64) this.reset();
    return null;
  }
  reset(): void { this.text = ''; this.last = 0; this.started = 0; }
}
