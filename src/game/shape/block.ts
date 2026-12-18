import { Container, type ContainerChild } from "pixi.js";
import { Model } from "../model";
import { MovementController } from "../movement/movement_controller";
import type { MovementStrategy } from "../movement/movement_strategy";

export type Vector = {
  x: number;
  y: number;
};

export type MaterialEffect =
  | "damage"
  | "speed"
  | "ice"
  | "trampoline"
  | "transparent";

export type BlockGeometry =
  | {
      type: "polygon";
      vertices: Vector[];
    }
  | {
      type: "circle";
      radius: number;
    };

export type ContactSurface = {
  point: Vector;
  center: Vector;
  normal: Vector;
  tangent: Vector;
  angularVelocity: number;
};

const MAX_TILT_ANGLE = Math.PI / 6;

export abstract class Block extends Model {
  protected shape: Container<ContainerChild>;

  private geometry: BlockGeometry;
  private angle: number;
  private targetAngle: number;
  private angularVelocity: number;
  private continuousAngle: number;
  private continuousAngularVelocity: number;
  private canRotate: boolean;
  private readonly hasCollision: boolean;
  private readonly initialPosition: Vector;
  private readonly initialAngle: number;
  private movementController: MovementController | null;
  private materialEffect: MaterialEffect | null;

  constructor(
    x: number,
    y: number,
    geometry: BlockGeometry,
    graphics: Container,
    canRotate: boolean = true,
    initialAngle: number = 0,
    hasCollision: boolean = true
  ) {
    super();

    this.geometry = geometry;
    this.angle = initialAngle;
    this.targetAngle = initialAngle;
    this.angularVelocity = 0;
    this.continuousAngle = 0;
    this.continuousAngularVelocity = 0;
    this.canRotate = canRotate;
    this.hasCollision = hasCollision;
    this.initialPosition = { x, y };
    this.initialAngle = initialAngle;
    this.movementController = null;
    this.materialEffect = null;

    this.shape = new Container();
    this.shape.addChild(graphics);
    this.shape.position.set(x, y);
    this.shape.rotation = initialAngle;
  }

  setTargetAngle(angle: number, deltaSeconds: number): void {
    if (!this.canRotate) {
      this.holdAngle();
      return;
    }

    this.targetAngle = Math.max(
      -MAX_TILT_ANGLE,
      Math.min(MAX_TILT_ANGLE, angle)
    );

    const previousAngle = this.angle;
    const smoothing = 1 - Math.exp(-10 * deltaSeconds);

    this.angle += (this.targetAngle - this.angle) * smoothing;

    this.angularVelocity =
      deltaSeconds > 0
        ? (this.angle - previousAngle) / deltaSeconds
        : 0;

    this.shape.rotation = this.angle + this.continuousAngle;
  }

  holdAngle(): void {
    this.targetAngle = this.angle;
    this.angularVelocity = 0;
  }

  calculate(deltaSeconds: number): void {
    this.movementController?.update(this, deltaSeconds);
  }

  reset(): void {
    this.shape.position.set(this.initialPosition.x, this.initialPosition.y);
    this.angle = this.initialAngle;
    this.targetAngle = this.initialAngle;
    this.angularVelocity = 0;
    this.continuousAngle = 0;
    this.continuousAngularVelocity = 0;
    this.shape.rotation = this.initialAngle;
    this.movementController?.reset();
  }

  setMovementOptions(options: MovementStrategy[]): void {
    this.movementController = new MovementController(options);
    this.continuousAngularVelocity = 0;
  }

  getMouseRotationEnabled(): boolean {
    return (
      this.movementController === null ||
      this.movementController.getMouseRotationEnabled()
    );
  }

  applyContinuousRotation(
    deltaRadians: number,
    angularVelocity: number
  ): void {
    if (!this.canRotate) {
      this.continuousAngularVelocity = 0;
      return;
    }

    this.continuousAngle += deltaRadians;
    this.continuousAngularVelocity = angularVelocity;
    this.shape.rotation = this.angle + this.continuousAngle;
  }

  getContactSurface(
    reference: Container,
    position: Vector
  ): ContactSurface {
    const globalPosition = reference.toGlobal(position);
    const localPosition = this.shape.toLocal(globalPosition);

    const localSurface =
      this.geometry.type === "circle"
        ? this.getCircleSurface(localPosition)
        : this.getPolygonSurface(localPosition);

    const pointGlobal = this.shape.toGlobal(localSurface.point);
    const point = reference.toLocal(pointGlobal);

    const normalEndGlobal = this.shape.toGlobal({
      x: localSurface.point.x + localSurface.normal.x,
      y: localSurface.point.y + localSurface.normal.y,
    });

    const normalEnd = reference.toLocal(normalEndGlobal);

    const normalLength = Math.hypot(
      normalEnd.x - point.x,
      normalEnd.y - point.y
    );

    const normal = {
      x: (normalEnd.x - point.x) / normalLength,
      y: (normalEnd.y - point.y) / normalLength,
    };

    const center = reference.toLocal(
      this.shape.toGlobal({ x: 0, y: 0 })
    );

    return {
      point,
      center,
      normal,
      tangent: {
        x: -normal.y,
        y: normal.x,
      },
      angularVelocity:
        this.angularVelocity + this.continuousAngularVelocity,
    };
  }

  private getCircleSurface(position: Vector): {
    point: Vector;
    normal: Vector;
  } {
    if (this.geometry.type !== "circle") {
      throw new Error("Circle geometry is required.");
    }

    const distance = Math.hypot(position.x, position.y);

    const normal =
      distance > 0
        ? {
            x: position.x / distance,
            y: position.y / distance,
          }
        : {
            x: 0,
            y: -1,
          };

    return {
      point: {
        x: normal.x * this.geometry.radius,
        y: normal.y * this.geometry.radius,
      },
      normal,
    };
  }

  private getPolygonSurface(position: Vector): {
    point: Vector;
    normal: Vector;
  } {
    if (this.geometry.type !== "polygon") {
      throw new Error("Polygon geometry is required.");
    }

    const vertices = this.geometry.vertices;

    let signedArea = 0;

    for (let i = 0; i < vertices.length; i++) {
      const current = vertices[i];
      const next = vertices[(i + 1) % vertices.length];

      signedArea +=
        current.x * next.y - next.x * current.y;
    }

    const isCounterClockwise = signedArea > 0;

    let inside = false;
    let nearestPoint: Vector = { x: 0, y: 0 };
    let nearestNormal: Vector = { x: 0, y: -1 };
    let nearestDistance = Infinity;

    for (
      let i = 0, j = vertices.length - 1;
      i < vertices.length;
      j = i++
    ) {
      const a = vertices[j];
      const b = vertices[i];

      const intersects =
        (a.y > position.y) !== (b.y > position.y) &&
        position.x <
          ((b.x - a.x) * (position.y - a.y)) /
            (b.y - a.y) +
            a.x;

      if (intersects) {
        inside = !inside;
      }

      const edgeX = b.x - a.x;
      const edgeY = b.y - a.y;

      const edgeLengthSquared =
        edgeX * edgeX + edgeY * edgeY;

      if (edgeLengthSquared === 0) {
        continue;
      }

      const projection = Math.max(
        0,
        Math.min(
          1,
          ((position.x - a.x) * edgeX +
            (position.y - a.y) * edgeY) /
            edgeLengthSquared
        )
      );

      const closestPoint = {
        x: a.x + edgeX * projection,
        y: a.y + edgeY * projection,
      };

      const distance = Math.hypot(
        position.x - closestPoint.x,
        position.y - closestPoint.y
      );

      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearestPoint = closestPoint;

        const edgeLength = Math.sqrt(edgeLengthSquared);

        nearestNormal = isCounterClockwise
          ? {
              x: edgeY / edgeLength,
              y: -edgeX / edgeLength,
            }
          : {
              x: -edgeY / edgeLength,
              y: edgeX / edgeLength,
            };
      }
    }

    if (!inside && nearestDistance > 0.000001) {
      const directionX = position.x - nearestPoint.x;
      const directionY = position.y - nearestPoint.y;

      nearestNormal = {
        x: directionX / nearestDistance,
        y: directionY / nearestDistance,
      };
    }

    return {
      point: nearestPoint,
      normal: nearestNormal,
    };
  }

  getSignedDistance(
    surface: ContactSurface,
    position: Vector
  ): number {
    return (
      (position.x - surface.point.x) * surface.normal.x +
      (position.y - surface.point.y) * surface.normal.y
    );
  }

  getDistanceToBoundary(
    reference: Container,
    position: Vector
  ): number {
    const globalPosition = reference.toGlobal(position);
    const localPosition = this.shape.toLocal(globalPosition);

    if (this.geometry.type === "circle") {
      return Math.abs(
        Math.hypot(localPosition.x, localPosition.y) -
          this.geometry.radius
      );
    }

    const surface = this.getPolygonSurface(localPosition);

    return Math.hypot(
      localPosition.x - surface.point.x,
      localPosition.y - surface.point.y
    );
  }

  getCanRotate(): boolean {
    return this.canRotate;
  }

  getHasCollision(): boolean {
    return this.hasCollision;
  }

  getMaterialEffect(): MaterialEffect | null {
    return this.materialEffect;
  }

  setMaterialEffect(effect: MaterialEffect, alpha = 1): void {
    this.shape.alpha = effect === "transparent" ? alpha : 1;
    this.materialEffect = effect;
  }
}
