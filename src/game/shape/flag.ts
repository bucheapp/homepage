import { Container, Graphics } from "pixi.js";
import { Block } from "./block";

export class Flag extends Block {
  private readonly banner: Graphics;
  private readonly checkpointId: number;
  private active = false;

  constructor(
    x: number,
    y: number,
    canRotate = false,
    initialAngle = 0,
    hasCollision = true,
    checkpointId = 0
  ) {
    const vertices = [
      { x: -1.5, y: 0 },
      { x: 1.5, y: 0 },
      { x: 1.5, y: -28 },
      { x: 38, y: -40 },
      { x: 1.5, y: -52 },
      { x: -1.5, y: -52 },
    ];

    const graphics = new Container();
    const pole = new Graphics()
      .rect(-1.5, -52, 3, 52)
      .fill(0xf5f5f5)
      .rect(-6, -1.5, 12, 3)
      .fill(0xd3d3d3);
    const banner = new Graphics();

    graphics.addChild(pole, banner);

    super(
      x,
      y,
      { type: "polygon", vertices },
      graphics,
      canRotate,
      initialAngle,
      hasCollision
    );

    this.banner = banner;
    this.checkpointId = checkpointId;
    this.setActive(false);
  }

  getCheckpointId(): number {
    return this.checkpointId;
  }

  getCheckpointPosition(playerRadius: number): { x: number; y: number } {
    const position = this.getShape().position;
    return { x: position.x, y: position.y - playerRadius };
  }

  setActive(active: boolean): void {
    this.active = active;
    this.banner.clear()
      .poly([1.5, -52, 38, -40, 1.5, -28], true)
      .fill(active ? 0x22c55e : 0xef4444)
      .stroke({ color: 0xf5f5f5, width: 2 });
  }

  isActive(): boolean {
    return this.active;
  }
}