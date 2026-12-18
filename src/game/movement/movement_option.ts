export type RotationMovementOption = {
  direction: "clockwise" | "counterclockwise";
  speed: number;
};

export type HorizontalMovementOption = {
  distance: number;
  return: boolean;
  speed: number;
  mouseRotation?: boolean;
};

export type VerticalMovementOption = {
  distance: number;
  return: boolean;
  speed: number;
  mouseRotation?: boolean;
};
