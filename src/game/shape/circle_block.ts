import { Graphics } from "pixi.js";
import { Block } from "./block";

export class CircleBlock extends Block {
  constructor(
    x: number,
    y: number,
    radius: number,
    strokeWidth: number = 5,
    fillColor: number = 0xF5F5F5,
    lineColor: number = 0xD3D3D3,
    canRotate = false,
    initialAngle: number = 0,
    hasCollision = true
  ) {
    const collisionRadius = radius + strokeWidth / 2;

    const graphics = new Graphics()
      .circle(0, 0, radius)
      .fill(fillColor)
      .stroke({
        color: lineColor,
        width: strokeWidth,
      });

    super(
      x + radius,
      y + radius,
      {
        type: "circle",
        radius: collisionRadius,
      },
      graphics,
      canRotate,
      initialAngle,
      hasCollision
    );
  }
}
