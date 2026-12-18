import { Container, Graphics } from "pixi.js";
import { Block } from "./block";

const FLAG_SIZE = 48;
const FLAG_WIDTH = 80;

export class GoalBlock extends Block {
  constructor(x: number, y: number, canRotate = false, initialAngle = 0) {
    const vertices = [
      { x: -2, y: -90 },
      { x: FLAG_WIDTH + 2, y: -90 },
      { x: FLAG_WIDTH + 2, y: 0 },
      { x: -2, y: 0 },
    ];

    const graphics = new Container();

    const pole = new Graphics()
      .rect(-2, -90, 4, 90)
      .fill(0xf5f5f5);

    const flag = new Graphics();
    const cellWidth = FLAG_WIDTH / 6;
    const cellHeight = FLAG_SIZE / 6;

    for (let row = 0; row < 6; row++) {
      for (let column = 0; column < 6; column++) {
        flag
          .rect(
            column * cellWidth,
            -90 + row * cellHeight,
            cellWidth,
            cellHeight
          )
          .fill((row + column) % 2 === 0 ? 0xffffff : 0x111827);
      }
    }

    flag
      .rect(0, -90, FLAG_WIDTH, FLAG_SIZE)
      .stroke({ color: 0xffffff, width: 2 });

    graphics.addChild(pole, flag);

    super(
      x,
      y,
      { type: "polygon", vertices },
      graphics,
      canRotate,
      initialAngle,
      false
    );
  }
}