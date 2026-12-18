import type { Block } from "../shape/block";
import type { MovementStrategy } from "./movement_strategy";

export class MovementController {
  private readonly strategies: MovementStrategy[];

  constructor(strategies: MovementStrategy[]) {
    this.strategies = [...strategies];
  }

  update(block: Block, deltaSeconds: number): void {
    if (!Number.isFinite(deltaSeconds) || deltaSeconds < 0) {
      return;
    }

    for (const strategy of this.strategies) {
      strategy.update(block, deltaSeconds);
    }
  }

  reset(): void {
    for (const strategy of this.strategies) {
      strategy.reset?.();
    }
  }

  getMouseRotationEnabled(): boolean {
    return this.strategies.some(
      (strategy) => strategy.mouseRotation === true
    );
  }
}
