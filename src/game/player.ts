
import { Container, Graphics, type ContainerChild } from "pixi.js";
import { DEBUG_SETTINGS, GAME_SIZE } from "./settings";
import { Model } from "./model";
import { Block, type ContactSurface } from "./shape/block";

type Vector = {
  x: number;
  y: number;
};

type Contact = {
  block: Block;
  surface: ContactSurface;
  distance: number;
};

const GRAVITY = 900;
const FRICTION = 1.8;
const ROLLING_ACCELERATION = 2 / 3;
const SPEED_MATERIAL_ACCELERATION = 420;
const TRAMPOLINE_BOUNCE_SPEED = 850;
const MAX_PHYSICS_STEP = 1 / 120;

export class Player extends Model {
  protected shape: Container<ContainerChild>;
  private angle: number;
  private radius: number;
  private worldPosition: Vector;
  private readonly initialWorldPosition: Vector;
  private readonly startScreenPosition: Vector;
  private velocity: Vector;
  private angularVelocity: number;

  constructor(startPosition?: Vector) {
    super();

    const blank = GAME_SIZE.height * 0.1;

    this.angle = 0;
    this.velocity = { x: 0, y: 0 };
    this.angularVelocity = 3;

    const width = 45;
    const height = 45;
    this.radius = width / 2;

    const screenX = GAME_SIZE.width / 2;
    const screenY = GAME_SIZE.height - blank - height / 2;
    this.startScreenPosition = { x: screenX, y: screenY };
    const worldPosition = startPosition ?? (DEBUG_SETTINGS.debug_mode
      ? DEBUG_SETTINGS.position
      : { x: screenX, y: screenY });

    this.worldPosition = { ...worldPosition };
    this.initialWorldPosition = { ...worldPosition };
    this.shape = new Container();

    const x = screenX;
    const y = screenY;

    const body = drawPlayer(0, 0, width, height);

    const leftEye = new Graphics()
      .circle(15, 17, 3)
      .fill("black");

    const rightEye = new Graphics()
      .circle(30, 17, 3)
      .fill("black");

    const mouth = new Graphics()
      .moveTo(11, 32)
      .lineTo(width - 11, 32)
      .stroke({
        color: "black",
        width: 3.5,
      });

    this.shape.addChild(body, leftEye, rightEye, mouth);

    this.shape.pivot.set(width / 2, height / 2);

    this.shape.position.set(x, y);
  }

  update(
    deltaSeconds: number,
    blocks: Block[],
    coordinateSpace: Container,
  ): Block[] {
    if (deltaSeconds <= 0) return [];

    const steps = Math.ceil(deltaSeconds / MAX_PHYSICS_STEP);
    const step = deltaSeconds / steps;
    const contactingBlocks = new Set<Block>();

    for (let index = 0; index < steps; index++) {
      let position = this.getWorldPosition();
      const previousContacts = this.getContactsAt(
        blocks,
        coordinateSpace,
        position
      );
      const support = previousContacts.reduce<Contact | null>(
        (current, contact) => {
          if (contact.distance > this.radius + 0.1) return current;
          return current === null || contact.distance > current.distance
            ? contact
            : current;
        },
        null
      );

      if (support) {
        const gravityAlongSurface =
          GRAVITY * support.surface.tangent.y * ROLLING_ACCELERATION;
        const materialAcceleration =
          support.block.getMaterialEffect() === "speed"
            ? SPEED_MATERIAL_ACCELERATION
            : 0;
        this.velocity.x += support.surface.tangent.x
          * (gravityAlongSurface + materialAcceleration) * step;
        this.velocity.y += support.surface.tangent.y
          * (gravityAlongSurface + materialAcceleration) * step;
      } else {
        this.velocity.y += GRAVITY * step;
      }

      position = {
        x: position.x + this.velocity.x * step,
        y: position.y + this.velocity.y * step,
      };

      const resolvedBlocks = new Set<Block>();
      for (let pass = 0; pass < 2; pass++) {
        const contacts = this.getContactsAt(blocks, coordinateSpace, position);

        for (const contact of contacts) {
          if (contact.distance > this.radius) continue;

          const { surface } = contact;
          const penetration = this.radius - contact.distance;
          position.x += surface.normal.x * penetration;
          position.y += surface.normal.y * penetration;

          contactingBlocks.add(contact.block);
          if (resolvedBlocks.has(contact.block)) continue;
          resolvedBlocks.add(contact.block);

          const radiusX = surface.point.x - surface.center.x;
          const radiusY = surface.point.y - surface.center.y;
          const surfaceVelocity = {
            x: -surface.angularVelocity * radiusY,
            y: surface.angularVelocity * radiusX,
          };
          const relativeVelocity = {
            x: this.velocity.x - surfaceVelocity.x,
            y: this.velocity.y - surfaceVelocity.y,
          };
          const normalVelocity =
            relativeVelocity.x * surface.normal.x
            + relativeVelocity.y * surface.normal.y;
          const tangentVelocity =
            relativeVelocity.x * surface.tangent.x
            + relativeVelocity.y * surface.tangent.y;
          const materialEffect = contact.block.getMaterialEffect();
          const adjustedNormalVelocity =
            materialEffect === "trampoline" &&
            surface.normal.y < -0.5 &&
            normalVelocity < 0
              ? TRAMPOLINE_BOUNCE_SPEED
              : surface.normal.y < 0
                ? Math.max(0, normalVelocity)
                : Math.abs(normalVelocity);
          const friction = materialEffect === "ice" ? 0.08 : FRICTION;
          const adjustedTangentVelocity =
            tangentVelocity * Math.exp(-friction * step);

          this.velocity.x = surfaceVelocity.x
            + surface.normal.x * adjustedNormalVelocity
            + surface.tangent.x * adjustedTangentVelocity;
          this.velocity.y = surfaceVelocity.y
            + surface.normal.y * adjustedNormalVelocity
            + surface.tangent.y * adjustedTangentVelocity;
          const rollingAngularVelocity = surface.angularVelocity
            + adjustedTangentVelocity / this.radius;
          const angularFriction = 1 - Math.exp(-friction * step);
          this.angularVelocity +=
            (rollingAngularVelocity - this.angularVelocity) * angularFriction;
        }
      }

      this.worldPosition = position;
      this.integrateRotation(step);
    }

    return Array.from(contactingBlocks);
  }

  getContactingBlocks(
    blocks: Block[],
    coordinateSpace: Container
  ): Block[] {
    const position = this.getWorldPosition();
    return this.getContactsAt(blocks, coordinateSpace, position)
      .map((contact) => contact.block);
  }

  rotate(angle: number): void {
    this.angle += angle;
    this.shape.rotation = this.angle;
  }

  setX(x: number): void {
    this.worldPosition.x = x;
  }

  setY(y: number): void {
    this.worldPosition.y = y;
  }

  getX(): number {
    return this.worldPosition.x;
  }

  getY(): number {
    return this.worldPosition.y;
  }

  getRadius(): number {
    return this.radius;
  }

  reset(position: Vector = this.initialWorldPosition): void {
    this.worldPosition = { ...position };
    this.velocity = { x: 0, y: 0 };
    this.angularVelocity = 3;
    this.angle = 0;
    this.shape.rotation = 0;
  }

  resetToStartPosition(): void {
    this.reset(this.startScreenPosition);
  }

  private integrateRotation(deltaSeconds: number): void {
    this.rotate(this.angularVelocity * deltaSeconds);
  }

  getWorldPosition(): Vector {
    return { ...this.worldPosition };
  }

  getScreenPosition(): Vector {
    return { x: this.shape.x, y: this.shape.y };
  }

  private getContactsAt(
    blocks: Block[],
    coordinateSpace: Container,
    position: Vector
  ): Contact[] {
    const contacts: Contact[] = [];

    for (const block of blocks) {
      if (!block.getHasCollision()) continue;

      const surface = block.getContactSurface(coordinateSpace, position);
      const distance = block.getSignedDistance(surface, position);

      if (distance >= -this.radius && distance <= this.radius + 2) {
        contacts.push({ block, surface, distance });
      }
    }

    return contacts;
  }
}

function drawPlayer(
  x: number,
  y: number,
  width: number,
  height: number
): Graphics {
  const graphics = new Graphics();

  const centerX = x + width / 2;
  const centerY = y + height / 2;
  const radiusX = width / 2;
  const radiusY = height / 2;

  graphics
    .ellipse(centerX, centerY, radiusX, radiusY)
    .fill("white");

  const radius = Math.min(radiusX, radiusY) - 1;
  const circumference = Math.PI * 2 * radius;

  const dashLength = 4;
  const gapLength = 4;

  const count = Math.round(
    circumference / (dashLength + gapLength)
  );

  const segmentLength = circumference / count;
  const dashRatio = dashLength / (dashLength + gapLength);

  for (let i = 0; i < count; i++) {
    const startAngle = i * segmentLength / radius;
    const endAngle =
      (i * segmentLength + segmentLength * dashRatio) / radius;

    graphics
      .moveTo(
        centerX + Math.cos(startAngle) * radius,
        centerY + Math.sin(startAngle) * radius
      )
      .arc(centerX, centerY, radius, startAngle, endAngle)
      .stroke({
        color: 0x87CEEB,
        width: 5,
        cap: "round",
      });
  }

  return graphics;
}
