import { Block } from "./block";
import { createPolygon } from "./polygon_utils";

export type ArrowDirection = "right" | "left";

export class ArrowBlock extends Block {
  constructor(
    x: number,
    y: number,
    width: number,
    height: number,
    strokeWidth: number = 5,
    fillColor: number = 0xF5F5F5,
    lineColor: number = 0xD3D3D3,
    direction: ArrowDirection = "right",
    canRotate = true,
    initialAngle: number = 0,
    hasCollision = true
  ) {
    const points = [
      { x: 0, y: height * 0.35 },
      { x: width * 0.58, y: height * 0.35 },
      { x: width * 0.58, y: height * 0.05 },
      { x: width, y: height * 0.5 },
      { x: width * 0.58, y: height * 0.95 },
      { x: width * 0.58, y: height * 0.65 },
      { x: 0, y: height * 0.65 },
    ];

    const directedPoints = direction === "left"
      ? points.map((point) => ({
          x: width - point.x,
          y: point.y,
        }))
      : points;

    const data = createPolygon(directedPoints, strokeWidth, fillColor, lineColor);

    super(
      x + width / 2,
      y + height / 2,
      {
        type: "polygon",
        vertices: data.vertices,
      },
      data.graphics,
      canRotate,
      initialAngle,
      hasCollision
    );
  }
}
