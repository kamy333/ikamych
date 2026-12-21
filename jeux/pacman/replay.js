"use strict";

// Version 1. Coordinates are stored in 1/256-tile units. The high bits of X
// hold the facing and dormant flag. See PacmanReplays::valid for the wire format.
const PacmanReplay = (() => {
  const FRAME_BYTES = 29;
  const MAX_FRAMES = 48000;
  const FACINGS = ["up", "left", "down", "right"];
  const COLLISION = 16;

  class Recorder {
    constructor() {
      this.bytes = new Uint8Array(1200 * FRAME_BYTES);
      this.frames = new DataView(this.bytes.buffer);
      this.count = 0;
      this.clock = 0;
      this.last = -Infinity;
      this.interval = 50;
      this.complete = true;
    }

    advance(milliseconds) {
      this.clock += milliseconds;
    }

    checkpoint() {
      return {data:this.encode(),clock:this.clock,last:this.last,interval:this.interval};
    }

    static resume(saved) {
      const recorder=new Recorder();
      if (!saved?.data) { recorder.complete=false; return recorder; }
      const raw=atob(saved.data.slice(2));
      if (!raw.length || raw.length%FRAME_BYTES || raw.length>MAX_FRAMES*FRAME_BYTES) throw Error('Invalid replay');
      recorder.bytes=Uint8Array.from(raw,c=>c.charCodeAt(0));
      recorder.frames=new DataView(recorder.bytes.buffer);
      recorder.count=raw.length/FRAME_BYTES;
      recorder.clock=saved.clock;
      recorder.last=saved.last;
      recorder.interval=saved.interval;
      return recorder;
    }

    compact() {
      let kept = 1;
      let previousLevel = 1;
      for (let index = 1; index < this.count; index++) {
        const offset = index * FRAME_BYTES;
        const level = this.frames.getUint16(offset + 8, true);
        const important = this.frames.getUint8(offset + 10) & COLLISION || this.frames.getUint16(offset + 11, true);
        if (important || level !== previousLevel || index % 2 === 0 || index === this.count - 1) {
          this.bytes.copyWithin(kept * FRAME_BYTES, offset, offset + FRAME_BYTES);
          kept++;
        }
        previousLevel = level;
      }
      this.count = kept;
      this.interval *= 2;
    }

    capture(readState, { dot = 0, collision = false, force = false } = {}) {
      if (!this.complete || (!force && this.clock < this.last + this.interval)) return;
      if (this.count === MAX_FRAMES) this.compact();
      if (this.count === MAX_FRAMES || this.clock > 0xffffffff) {
        this.complete = false;
        return;
      }
      const offset = this.count * FRAME_BYTES;
      if (offset === this.bytes.length) {
        const larger = new Uint8Array(Math.min(this.bytes.length * 2, MAX_FRAMES * FRAME_BYTES));
        larger.set(this.bytes);
        this.bytes = larger;
        this.frames = new DataView(larger.buffer);
      }
      const { score, level, lives, power, ghosts, actors } = readState();
      const flags = lives | (power ? 4 : 0) | (ghosts ? 8 : 0) | (collision ? COLLISION : 0);
      this.frames.setUint32(offset, Math.round(this.clock), true);
      this.frames.setUint32(offset + 4, score, true);
      this.frames.setUint16(offset + 8, level, true);
      this.frames.setUint8(offset + 10, flags);
      this.frames.setUint16(offset + 11, dot, true);
      actors.forEach(({ x, y, facing, dormant }, index) => {
        const packedX = Math.round(x * 256) % (27 * 256) | (FACINGS.indexOf(facing) << 13) | (dormant ? 32768 : 0);
        this.frames.setUint16(offset + 13 + index * 4, packedX, true);
        this.frames.setUint16(offset + 15 + index * 4, Math.round(y * 256), true);
      });
      this.count++;
      this.last = this.clock;
    }

    // Keep enough overlapping frames to bridge a missed poll, bounded even
    // during long games. A bit per tile lets a viewer join at any point.
    liveSnapshot(dots) {
      const last = (this.count - 1) * FRAME_BYTES;
      const level = this.frames.getUint16(last + 8, true);
      let first = last;
      while (first > 0 && last - first < 47 * FRAME_BYTES) {
        const previous = first - FRAME_BYTES;
        if (this.frames.getUint16(previous + 8, true) !== level || this.last - this.frames.getUint32(previous, true) > 1400) break;
        first = previous;
      }
      const remaining = new Uint8Array(58);
      for (const key of dots.keys()) remaining[key >> 3] |= 1 << (key & 7);
      return {
        frames: "1:" + btoa(String.fromCharCode(...this.bytes.subarray(first, last + FRAME_BYTES))),
        dots: btoa(String.fromCharCode(...remaining))
      };
    }

    encode() {
      if (!this.complete) return null;
      const chunks = [];
      const length = this.count * FRAME_BYTES;
      for (let offset = 0; offset < length; offset += 24576) {
        chunks.push(String.fromCharCode(...this.bytes.subarray(offset, Math.min(offset + 24576, length))));
      }
      return "1:" + btoa(chunks.join(""));
    }
  }

  function decode(recording, live = false) {
    if (typeof recording !== "string" || !recording.startsWith("1:")) throw new Error("Unknown replay version");
    const raw = atob(recording.slice(2));
    const count = raw.length / FRAME_BYTES;
    if (!Number.isInteger(count) || count < (live ? 1 : 2) || count > (live ? 48 : MAX_FRAMES)) throw new Error("Invalid replay length");
    const frames = new DataView(Uint8Array.from(raw, char => char.charCodeAt(0)).buffer);
    const time = index => frames.getUint32(index * FRAME_BYTES, true);
    const dot = index => frames.getUint16(index * FRAME_BYTES + 11, true);
    const levelStart = [];
    let lastCollision = 0;
    for (let index = 0; index < count; index++) {
      const offset = index * FRAME_BYTES;
      const level = frames.getUint16(offset + 8, true);
      levelStart[level] ??= index;
      if (frames.getUint8(offset + 10) & COLLISION) lastCollision = time(index);
    }

    return {
      start: time(0), duration: time(count - 1), count, lastCollision, levelStart, dot,
      indexAt(milliseconds) {
        let low = 0;
        let high = count;
        while (low + 1 < high) {
          const middle = Math.floor((low + high) / 2);
          if (time(middle) <= milliseconds) low = middle;
          else high = middle;
        }
        return low;
      },
      frame(index) {
        const offset = index * FRAME_BYTES;
        const flags = frames.getUint8(offset + 10);
        const actors = Array.from({ length: 4 }, (_, actor) => {
          const packedX = frames.getUint16(offset + 13 + actor * 4, true);
          return {
            x: (packedX & 8191) / 256 - .5,
            y: frames.getUint16(offset + 15 + actor * 4, true) / 256 - .5,
            facing: FACINGS[(packedX >> 13) & 3],
            respawn: packedX >> 15
          };
        });
        return {
          score: frames.getUint32(offset + 4, true), level: frames.getUint16(offset + 8, true), lives: flags & 3,
          power: Boolean(flags & 4), ghosts: Boolean(flags & 8), collision: Boolean(flags & COLLISION), actors
        };
      }
    };
  }

  return { Recorder, decode };
})();
