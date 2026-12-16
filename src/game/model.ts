import type { Container } from "pixi.js";

export abstract class Model {
  protected abstract shape: Container;

  getShape(): Container {
    return this.shape;
  }
}
