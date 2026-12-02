class GameVoiceCapture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.samples = new Float32Array(2048);
    this.written = 0;
  }

  process(inputs) {
    const frame = inputs[0]?.[0];
    if (!frame) return true;

    for (let start = 0; start < frame.length;) {
      const length = Math.min(frame.length - start, this.samples.length - this.written);
      this.samples.set(frame.subarray(start, start + length), this.written);
      this.written += length;
      start += length;
      if (this.written === this.samples.length) {
        this.port.postMessage(this.samples, [this.samples.buffer]);
        this.samples = new Float32Array(2048);
        this.written = 0;
      }
    }

    return true;
  }
}

registerProcessor('ikamy-game-voice', GameVoiceCapture);
