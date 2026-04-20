// Event handling - EventBus

class EventBusImpl {
  constructor() {
    /** @type {Map<string, Set<Function>>} */
    this.handlers = new Map();
  }

  on(event, fn) {
    if (!this.handlers.has(event)) {
      this.handlers.set(event, new Set());
    }
    this.handlers.get(event).add(fn);
  }

  off(event, fn) {
    const bucket = this.handlers.get(event);
    if (!bucket) return;

    bucket.delete(fn);
    if (bucket.size === 0) {
      this.handlers.delete(event);
    }
  }

  emit(event, data) {
    const bucket = this.handlers.get(event);
    if (!bucket) return;

    for (const fn of bucket) {
      fn(data);
    }
  }
}

export const EventBus = new EventBusImpl();
