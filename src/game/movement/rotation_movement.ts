import type { RotationMovementOption } from "./movement_option";
import type { MovementStrategy } from "./movement_strategy";
import type { Block } from "../shape/block";

export class RotationMovement implements MovementStrategy {
  private readonly direction: number;
  private readonly speed: number;

  constructor(option: RotationMovementOption) {
    if (!Number.isFinite(option.speed) || option.speed < 0) {
      throw new RangeError("Rotation speed must be a non-negative number.");
    }

    this.direction = option.direction === "clockwise" ? 1 : -1;
    this.speed = option.speed;
  }

  update(block: Block, deltaSeconds: number): void {
    block.applyContinuousRotation(
      this.direction * this.speed * deltaSeconds,
      this.direction * this.speed
    );
  }
}
