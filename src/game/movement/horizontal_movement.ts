import type { HorizontalMovementOption } from "./movement_option";
import type { MovementStrategy } from "./movement_strategy";
import type { Block } from "../shape/block";

export class HorizontalMovement implements MovementStrategy {
  readonly mouseRotation: boolean;

  private readonly distance: number;
  private readonly returnToStart: boolean;
  private readonly speed: number;
  private previousOffset = 0;
  private travelledDistance = 0;

  constructor(option: HorizontalMovementOption) {
    if (!Number.isFinite(option.distance)) {
      throw new RangeError("Horizontal distance must be a finite number.");
    }
    if (!Number.isFinite(option.speed) || option.speed < 0) {
      throw new RangeError("Horizontal speed must be a non-negative number.");
    }

    this.distance = option.distance;
    this.returnToStart = option.return;
    this.speed = option.speed;
    this.mouseRotation = option.mouseRotation ?? false;
  }

  update(block: Block, deltaSeconds: number): void {
    const shape = block.getShape();
    const length = Math.abs(this.distance);
    if (length === 0 || this.speed === 0 || deltaSeconds === 0) {
      return;
    }

    const direction = Math.sign(this.distance);
    let offset: number;

    if (this.returnToStart) {
      this.travelledDistance =
        (this.travelledDistance + this.speed * deltaSeconds) %
        (length * 2);
      const positionOnPath =
        this.travelledDistance <= length
          ? this.travelledDistance
          : length * 2 - this.travelledDistance;
      offset = direction * positionOnPath;
    } else {
      this.travelledDistance = Math.min(
        length,
        this.travelledDistance + this.speed * deltaSeconds
      );
      offset = direction * this.travelledDistance;
    }

    shape.x += offset - this.previousOffset;
    this.previousOffset = offset;
  }

  reset(): void {
    this.previousOffset = 0;
    this.travelledDistance = 0;
  }
}
