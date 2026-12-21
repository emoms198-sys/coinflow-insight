/** One reversible action on the map. */
export interface Step { undo: () => void | Promise<void>; redo: () => void | Promise<void> }

/** Undo and redo stacks: a new action clears what could be redone. */
export class History {
  private past: Step[] = [];
  private future: Step[] = [];
  constructor(private limit = 100) {}

  push(step: Step) {
    this.past.push(step);
    if (this.past.length > this.limit) this.past.shift();
    this.future = [];
  }

  get canUndo() { return this.past.length > 0; }
  get canRedo() { return this.future.length > 0; }

  // Stacks move at once and the work runs strictly in order, so quick repeated taps cannot reorder steps.
  private queue: Promise<unknown> = Promise.resolve();
  private run(work: () => void | Promise<void>) {
    const done = this.queue.then(work).then(() => true, () => true);
    this.queue = done;
    return done;
  }

  undo(): Promise<boolean> {
    const step = this.past.pop();
    if (!step) return Promise.resolve(false);
    this.future.push(step);
    return this.run(step.undo);
  }

  redo(): Promise<boolean> {
    const step = this.future.pop();
    if (!step) return Promise.resolve(false);
    this.past.push(step);
    return this.run(step.redo);
  }
}
