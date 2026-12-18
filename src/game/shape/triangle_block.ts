import { Graphics } from "pixi.js";
import { Block } from "./block";

export class TriangleBlock extends Block {
  constructor(
    x: number,
    y: number,
    width: number,
    height: number,
    strokeWidth: number = 5,
    fillColor: number = 0xF5F5F5,
    lineColor: number = 0xD3D3D3,
    canRotate = true,
    initialAngle: number = 0,
    hasCollision = true
  ) {
    const halfWidth = width / 2;
    const top = -height / 2;
    const bottom = height / 2;

    const collisionOffset = strokeWidth / 2;

    const vertices = [
      { x: 0, y: top - collisionOffset },
      { x: halfWidth + collisionOffset, y: bottom + collisionOffset },
      { x: -halfWidth - collisionOffset, y: bottom + collisionOffset },
    ];

    const graphics = new Graphics()
      .poly(
        [
          0, top,
          halfWidth, bottom,
          -halfWidth, bottom,
        ],
        true
      )
      .fill(fillColor)
      .stroke({
        color: lineColor,
        width: strokeWidth,
      });

    super(
      x + halfWidth,
      y + height / 2,
      {
        type: "polygon",
        vertices,
      },
      graphics,
      canRotate,
      initialAngle,
      hasCollision
    );
  }
}
