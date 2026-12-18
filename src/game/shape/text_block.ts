import { Container, Text } from "pixi.js";
import { Model } from "../model";

export class TextBlock extends Model {
  protected shape: Container;

  constructor(
    x: number,
    y: number,
    text: string,
    fontSize = 24,
    fontFamily = "Arial",
    color = 0xffffff
  ) {
    super();

    const label = new Text({
      text,
      style: {
        fontFamily,
        fontSize,
        fill: color,
      },
    });
    label.anchor.set(0.5);

    this.shape = new Container();
    this.shape.position.set(x, y);
    this.shape.addChild(label);
  }
}
