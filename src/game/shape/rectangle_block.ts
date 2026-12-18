import { Graphics } from "pixi.js";
import { Block } from "./block";

export class RectangleBlock extends Block {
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
    const halfHeight = height / 2;

    const collisionHalfWidth = halfWidth + strokeWidth / 2;
    const collisionHalfHeight = halfHeight + strokeWidth / 2;

    const vertices = [
      { x: -collisionHalfWidth, y: -collisionHalfHeight },
      { x: collisionHalfWidth, y: -collisionHalfHeight },
      { x: collisionHalfWidth, y: collisionHalfHeight },
      { x: -collisionHalfWidth, y: collisionHalfHeight },
    ];

    const graphics = new Graphics()
      .rect(
        -halfWidth,
        -halfHeight,
        width,
        height
      )
      .fill(fillColor)
      .stroke({
        color: lineColor,
        width: strokeWidth,
      });

    super(
      x + halfWidth,
      y + halfHeight,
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
