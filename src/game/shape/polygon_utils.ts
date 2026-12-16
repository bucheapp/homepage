import { Graphics } from "pixi.js";
import type { Vector } from "./block";

export type PolygonData = {
  vertices: Vector[];
  graphics: Graphics;
};

export function createPolygon(
  points: Vector[],
  strokeWidth = 5,
  fillColor = 0xF5F5F5,
  lineColor = 0xD3D3D3
): PolygonData {
  let area = 0;
  let centerX = 0;
  let centerY = 0;

  for (let i = 0; i < points.length; i++) {
    const current = points[i];
    const next = points[(i + 1) % points.length];

    const cross =
      current.x * next.y - next.x * current.y;

    area += cross;
    centerX += (current.x + next.x) * cross;
    centerY += (current.y + next.y) * cross;
  }

  if (Math.abs(area) < 1e-8) {
    throw new Error("Polygon area must not be zero.");
  }

  centerX /= 3 * area;
  centerY /= 3 * area;

  const vertices = points.map((point) => ({
    x: point.x - centerX,
    y: point.y - centerY,
  }));

  const flatPoints = vertices.flatMap((point) => [
    point.x,
    point.y,
  ]);

  const graphics = new Graphics()
    .poly(flatPoints, true)
    .fill(fillColor)
    .stroke({
      color: lineColor,
      width: strokeWidth,
      join: "round",
    });

  return {
    vertices,
    graphics,
  };
}
