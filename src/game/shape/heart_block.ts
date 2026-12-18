import { Block } from "./block";
import { createPolygon } from "./polygon_utils";

export class HeartBlock extends Block {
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
    const vertexCount = 192;

    const points = Array.from(
      { length: vertexCount },
      (_, index) => {
        const t = index * Math.PI * 2 / vertexCount;

        const heartX = 16 * Math.pow(Math.sin(t), 3);

        const heartY =
          13 * Math.cos(t)
          - 5 * Math.cos(2 * t)
          - 2 * Math.cos(3 * t)
          - Math.cos(4 * t);

        return {
          x: heartX / 32 * width,
          y: -heartY / 30 * height,
        };
      }
    );

    const data = createPolygon(points, strokeWidth, fillColor, lineColor);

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
