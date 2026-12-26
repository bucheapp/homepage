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
import { GoalBlock } from "./shape/goal_block";
import {
  DamageMaterial,
  IceMaterial,
  SpeedMaterial,
  TransparentMaterial,
  TrampolineMaterial,
  getMaterialStyle,
} from "./shape/material";
import { TextBlock } from "./shape/text_block";
import type { Model } from "./model";
import { DEBUG_SETTINGS } from "./settings";

export const loadMap = async (isExtraStage = false): Promise<Model[]> => {
  const mapFileName = isExtraStage ? "map_extra.json" : "map.json";
  const response = await fetch(`${import.meta.env.BASE_URL}resource/${mapFileName}`);

  if (!response.ok) {
    throw new Error(`Failed to load ${mapFileName}`);
  }

  const data = await response.json();
  const objects = data["objects"];
  const gameObjects: Model[] = [];
  let checkpointIndex = 0;

  for (const [objectIndex, object] of objects.entries()) {
    const objectName = object["name"];
    const materialStyle =
      getMaterialStyle(object["material"]) ?? getMaterialStyle(objectName);
    const isTransparentMaterial =
      objectName === "TransparentMaterial" ||
      materialStyle?.effect === "transparent";
    if (isTransparentMaterial && !DEBUG_SETTINGS.debug_mode) {
      continue;
    }

    if (objectName === "Text" || objectName === "TextBlock") {
      const text = object["text"] ?? object["value"] ?? objectName;
      const textColor =
        object["fontColor"] ??
        object["textColor"] ??
        object["color"] ??
        object["fillColor"] ??
        "FFFFFF";
      gameObjects.push(
        new TextBlock(
          object["x"],
          object["y"],
          text,
          object["fontSize"] ?? 24,
          object["fontFamily"] ?? object["font"] ?? "Arial",
          typeof textColor === "number"
            ? textColor
            : parseInt(String(textColor).replace(/^#/, ""), 16)
        )
      );
      continue;
    }

    const collisionOption = object["hasCollision"];
    if (
      collisionOption !== undefined &&
      typeof collisionOption !== "boolean"
    ) {
      throw new TypeError(
        `Object ${objectIndex} has an invalid hasCollision value.`
      );
    }
    const hasCollision =
      materialStyle?.effect === "transparent"
        ? true
        : collisionOption ?? true;
    let block: Block;
    const fillColor =
      materialStyle?.fillColor ?? parseInt(object["fillColor"], 16);
    const lineColor =
      materialStyle?.lineColor ?? parseInt(object["lineColor"], 16);

    const materialOptions = {
      strokeWidth: object["strokeWidth"],
      canRotate: object["canRotate"],
      initialAngle: object["initialAngle"],
      hasCollision,
    };

    if (objectName === "DamageMaterial") {
      block = new DamageMaterial(
        object["x"],
        object["y"],
        object["width"],
        object["height"],
        materialOptions
      );
    } else if (objectName === "SpeedMaterial") {
      block = new SpeedMaterial(
        object["x"],
        object["y"],
        object["width"],
        object["height"],
        materialOptions
      );
    } else if (objectName === "IceMaterial") {
      block = new IceMaterial(
        object["x"],
        object["y"],
        object["width"],
        object["height"],
        materialOptions
      );
    } else if (objectName === "TransparentMaterial") {
      block = new TransparentMaterial(
        object["x"],
        object["y"],
        object["width"],
        object["height"],
        materialOptions
      );
    } else if (objectName === "TrampolineMaterial") {
      block = new TrampolineMaterial(
        object["x"],
        object["y"],
        object["width"],
        object["height"],
        materialOptions
      );
    } else if (objectName === "Goal") {
      block = new GoalBlock(
        object["x"],
        object["y"],
        object["canRotate"] ?? false,
        object["initialAngle"] ?? 0
      );
    } else if (objectName == "Flag") {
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
        fillColor,
        lineColor,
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
        fillColor,
        lineColor,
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
        fillColor,
        lineColor,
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
        fillColor,
        lineColor,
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
        fillColor,
        lineColor,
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
        fillColor,
        lineColor,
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
        fillColor,
        lineColor,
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
        fillColor,
        lineColor,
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

    if (materialStyle) {
      block.setMaterialEffect(materialStyle.effect, materialStyle.alpha);
    }

    gameObjects.push(block);
  }

  return gameObjects;
};
