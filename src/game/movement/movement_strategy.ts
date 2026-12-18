import type { Block } from "../shape/block";

export interface MovementStrategy {
  readonly mouseRotation?: boolean;
  update(block: Block, deltaSeconds: number): void;
  reset?(): void;
}
