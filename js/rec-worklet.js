// Віддає звук мікрофона шматками разом із часом першого відліку на годиннику AudioContext
class Tap extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buf = new Float32Array(4096);
    this.n = 0;
    this.live = true;
    this.port.onmessage = () => { this.flush(); this.live = false; this.port.postMessage(null); };
  }

  flush() {
    if (this.n) this.port.postMessage({ at: this.at, y: this.buf.slice(0, this.n) });
    this.n = 0;
  }

  process([input]) {
    const y = input[0];
    if (y) {
      if (!this.n) this.at = currentFrame;
      this.buf.set(y, this.n);
      this.n += y.length;
      if (this.n >= this.buf.length) this.flush();
    }
    return this.live;
  }
}
registerProcessor('tap', Tap);
