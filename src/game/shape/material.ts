import { RectangleBlock } from "./rectangle_block";
import type { MaterialEffect } from "./block";

export type MaterialStyle = {
  effect: MaterialEffect;
  fillColor: number;
  lineColor: number;
  alpha: number;
};

export const MATERIAL_STYLES: Record<string, MaterialStyle> = {
  DamageMaterial: {
    effect: "damage",
    fillColor: 0xef4444,
    lineColor: 0x991b1b,
    alpha: 1,
  },
  SpeedMaterial: {
    effect: "speed",
    fillColor: 0xfacc15,
    lineColor: 0xca8a04,
    alpha: 1,
  },
  IceMaterial: {
    effect: "ice",
    fillColor: 0x67e8f9,
    lineColor: 0x0891b2,
    alpha: 1,
  },
  TransparentMaterial: {
    effect: "transparent",
    fillColor: 0xffffff,
    lineColor: 0x7dd3fc,
    alpha: 0.12,
  },
  TrampolineMaterial: {
    effect: "trampoline",
    fillColor: 0x22c55e,
    lineColor: 0x15803d,
    alpha: 1,
  },
};

export const getMaterialStyle = (material: unknown): MaterialStyle | null => {
  if (
    typeof material !== "string" ||
    !Object.hasOwn(MATERIAL_STYLES, material)
  ) {
    return null;
  }

  return MATERIAL_STYLES[material];
};

type MaterialOptions = {
  strokeWidth?: number;
  canRotate?: boolean;
  initialAngle?: number;
  hasCollision?: boolean;
};

abstract class MaterialBlock extends RectangleBlock {
  protected constructor(
    x: number,
    y: number,
    width: number,
    height: number,
    materialName: keyof typeof MATERIAL_STYLES,
    options: MaterialOptions = {}
  ) {
    const style = MATERIAL_STYLES[materialName];
    super(
      x,
      y,
      width,
      height,
      options.strokeWidth ?? 5,
      style.fillColor,
      style.lineColor,
      options.canRotate ?? false,
      options.initialAngle ?? 0,
      style.effect === "transparent" ? true : options.hasCollision ?? true
    );
    this.setMaterialEffect(style.effect, style.alpha);
  }
}

export class DamageMaterial extends MaterialBlock {
  constructor(x: number, y: number, width: number, height: number, options?: MaterialOptions) {
    super(x, y, width, height, "DamageMaterial", options);
  }
}

export class SpeedMaterial extends MaterialBlock {
  constructor(x: number, y: number, width: number, height: number, options?: MaterialOptions) {
    super(x, y, width, height, "SpeedMaterial", options);
  }
}

export class IceMaterial extends MaterialBlock {
  constructor(x: number, y: number, width: number, height: number, options?: MaterialOptions) {
    super(x, y, width, height, "IceMaterial", options);
  }
}

export class TransparentMaterial extends MaterialBlock {
  constructor(x: number, y: number, width: number, height: number, options?: MaterialOptions) {
    super(x, y, width, height, "TransparentMaterial", options);
  }
}

export class TrampolineMaterial extends MaterialBlock {
  constructor(x: number, y: number, width: number, height: number, options?: MaterialOptions) {
    super(x, y, width, height, "TrampolineMaterial", options);
  }
}
