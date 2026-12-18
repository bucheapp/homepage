import { HorizontalMovement } from "./movement/horizontal_movement";
import type { HorizontalMovementOption, RotationMovementOption, VerticalMovementOption } from "./movement/movement_option";
import type { MovementStrategy } from "./movement/movement_strategy";
import { RotationMovement } from "./movement/rotation_movement";
import { VerticalMovement } from "./movement/vertical_movement";
import { ArrowBlock } from "./shape/arrow_block";
import { Block } from "./shape/block";
import { CircleBlock } from "./shape/circle_block";
import { HeartBlock } from "./shape/heart_block";
import { HexagonBlock } from "./shape/hexagon_block";
import { PentagonBlock } from "./shape/pentagon_block";
import { RectangleBlock } from "./shape/rectangle_block";
import { StarBlock } from "./shape/star_block";
import { TriangleBlock } from "./shape/triangle_block";
import { Flag } from "./shape/flag";

export const loadMap = async (): Promise<Block[]> => {
  const response = await fetch(
    `${import.meta.env.BASE_URL}resource/map.json`
  );

  if (!response.ok) {
    throw new Error("Failed to load map.json");
  }

  const data = await response.json();
  const objects = data["objects"];
  const blocks: Block[] = [];
  let checkpointIndex = 0;

  for (const [objectIndex, object] of objects.entries()) {
    const collisionOption = object["hasCollision"];
    if (
      collisionOption !== undefined &&
      typeof collisionOption !== "boolean"
    ) {
      throw new TypeError(
        `Object ${objectIndex} has an invalid hasCollision value.`
      );
    }
    const hasCollision = collisionOption ?? true;
    let block: Block;

    if (object["name"] == "Flag") {
      block = new Flag(
        object["x"],
        object["y"],
        object["canRotate"] ?? false,
        object["initialAngle"] ?? 0,
        false,
        ++checkpointIndex
      );
    } else if (object["name"] == "Rectangle") {
      block = new RectangleBlock(
        object["x"],
        object["y"],
        object["width"],
        object["height"],
        object["strokeWidth"],
        parseInt(object["fillColor"], 16),
        parseInt(object["lineColor"], 16),
        object["canRotate"],
        object["initialAngle"],
        hasCollision
      );
    } else if (object["name"] == "Triangle") {
      block = new TriangleBlock(
        object["x"],
        object["y"],
        object["width"],
        object["height"],
        object["strokeWidth"],
        parseInt(object["fillColor"], 16),
        parseInt(object["lineColor"], 16),
        object["canRotate"],
        object["initialAngle"],
        hasCollision
      );
    } else if (object["name"] == "Pentagon") {
      block = new PentagonBlock(
        object["x"],
        object["y"],
        object["width"],
        object["height"],
        object["strokeWidth"],
        parseInt(object["fillColor"], 16),
        parseInt(object["lineColor"], 16),
        object["canRotate"],
        object["initialAngle"],
        hasCollision
      );
    } else if (object["name"] == "Hexagon") {
      block = new HexagonBlock(
        object["x"],
        object["y"],
        object["width"],
        object["height"],
        object["strokeWidth"],
        parseInt(object["fillColor"], 16),
        parseInt(object["lineColor"], 16),
        object["canRotate"],
        object["initialAngle"],
        hasCollision
      );
    } else if (object["name"] == "Circle") {
      block = new CircleBlock(
        object["x"],
        object["y"],
        object["radius"],
        object["strokeWidth"],
        parseInt(object["fillColor"], 16),
        parseInt(object["lineColor"], 16),
        object["canRotate"],
        object["initialAngle"],
        hasCollision
      );
    } else if (object["name"] == "Arrow") {
      block = new ArrowBlock(
        object["x"],
        object["y"],
        object["width"],
        object["height"],
        object["strokeWidth"],
        parseInt(object["fillColor"], 16),
        parseInt(object["lineColor"], 16),
        object["direction"],
        object["canRotate"],
        object["initialAngle"],
        hasCollision
      );
    } else if (object["name"] == "Heart") {
      block = new HeartBlock(
        object["x"],
        object["y"],
        object["width"],
        object["height"],
        object["strokeWidth"],
        parseInt(object["fillColor"], 16),
        parseInt(object["lineColor"], 16),
        object["canRotate"],
        object["initialAngle"],
        hasCollision
      );
    } else if (object["name"] == "Star") {
      block = new StarBlock(
        object["x"],
        object["y"],
        object["width"],
        object["height"],
        object["strokeWidth"],
        parseInt(object["fillColor"], 16),
        parseInt(object["lineColor"], 16),
        object["canRotate"],
        object["pointCount"],
        object["innerRadiusRatio"],
        object["initialAngle"],
        hasCollision
      );
    } else {
      block = new RectangleBlock(
        0, 0, 100, 100, 5, 0xF5F5F5, 0xD3D3D3, true, 0, hasCollision
      );
    }

    const movements = object["movements"];

    if (movements) {
      const movementStrategies: MovementStrategy[] = [];

      for (const movement of movements) {
        let movementStrategy: MovementStrategy;

        if (movement["name"] == "HorizontalMovement") {
          const option: HorizontalMovementOption = {
            distance: movement["distance"],
            return: movement["return"],
            speed: movement["speed"],
            mouseRotation: movement["mouseRotation"]
          };

          movementStrategy = new HorizontalMovement(
            option
          );
        } else if (movement["name"] == "VerticalMovement") {
          const option: VerticalMovementOption = {
            distance: movement["distance"],
            return: movement["return"],
            speed: movement["speed"],
            mouseRotation: movement["mouseRotation"]
          };

          movementStrategy = new VerticalMovement(
            option
          );
        } else if (movement["name"] == "RotationMovement") {
          const option: RotationMovementOption = {
            direction: movement["direction"],
            speed: movement["speed"]
          }

          movementStrategy = new RotationMovement(
            option
          );
        } else {
          const option: HorizontalMovementOption = {
            distance: 100,
            return: true,
            speed: 10,
            mouseRotation: true
          };

          movementStrategy = new HorizontalMovement(
            option
          );
        }

        movementStrategies.push(
          movementStrategy
        );
      }

      block.setMovementOptions(movementStrategies);
    }

    blocks.push(
      block
    );
  }

  return blocks;
};
