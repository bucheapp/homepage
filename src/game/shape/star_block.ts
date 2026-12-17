import { Block } from "./block";
import { createPolygon } from "./polygon_utils";

export class StarBlock extends Block {
  constructor(
    x: number,
    y: number,
    width: number,
    height: number,
    strokeWidth: number = 5,
    fillColor: number = 0xF5F5F5,
    lineColor: number = 0xD3D3D3,
    canRotate = true,
    pointCount = 5,
    innerRadiusRatio = 0.45,
    initialAngle: number = 0,
    hasCollision = true
  ) {
    const radiusX = width / 2;
    const radiusY = height / 2;

    const points = Array.from(
      { length: pointCount * 2 },
      (_, index) => {
        const angle =
          -Math.PI / 2 + index * Math.PI / pointCount;

        const radius =
          index % 2 === 0
            ? 1
            : innerRadiusRatio;

        return {
          x: radiusX * radius * Math.cos(angle),
          y: radiusY * radius * Math.sin(angle),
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
