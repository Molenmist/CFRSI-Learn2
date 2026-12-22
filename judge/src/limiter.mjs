export class QueueFullError extends Error {}

/** At most `max` tasks run at once; up to `maxQueue` more wait. Beyond that, work is refused immediately. */
export class Limiter {
  constructor(max, maxQueue) {
    this.max = max;
    this.maxQueue = maxQueue;
    this.running = 0;
    this.waiting = [];
  }
  async run(task) {
    if (this.running >= this.max) {
      if (this.waiting.length >= this.maxQueue) throw new QueueFullError('Judge is busy.');
      await new Promise((resolve) => this.waiting.push(resolve));
    } else {
      this.running++;
    }
    try {
      return await task();
    } finally {
      const next = this.waiting.shift();
      if (next) next(); // hand the slot straight to the next waiter
      else this.running--;
    }
  }
}
