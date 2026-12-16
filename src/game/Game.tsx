import { useEffect, useRef } from "react";
import { Application, Container, Graphics } from "pixi.js";
import "./Game.css";
import { Player } from "./player";
import { GAME_SIZE } from "./settings";
import { Block } from "./shape/block";
import { loadMap } from "./map";

const Game = () => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let app: Application | null = null;
    let destroyed = false;
    let initialized = false;
    let resizeObserver: ResizeObserver | null = null;
    let removePointerListeners: (() => void) | null = null;

    const blocks: Block[] = [];

    const init = async () => {
      if (initialized || destroyed) return;
      initialized = true;

      const element = containerRef.current;
      if (!element) return;

      const pixiApp = new Application();
      app = pixiApp;

      try {
        const loadedBlocks = await loadMap();
        blocks.push(...loadedBlocks);
        
        await pixiApp.init({
          width: GAME_SIZE.width,
          height: GAME_SIZE.height,
          background: "#111827",
          antialias: true,
          resolution: window.devicePixelRatio || 1,
          autoDensity: true,
        });

        if (destroyed) {
          pixiApp.destroy(true, { children: true });
          return;
        }

        element.appendChild(pixiApp.canvas);

        const world = new Container();
        const playerLayer = new Container();

        pixiApp.stage.addChild(world);
        pixiApp.stage.addChild(playerLayer);

        const background = new Graphics()
          .rect(0, 0, GAME_SIZE.width, GAME_SIZE.height)
          .fill("#111827");

        world.addChild(background);

        const player = new Player();
        playerLayer.addChild(player.getShape());



        for (const block of blocks) {
          world.addChild(block.getShape());
        }

        const worldScroll = { x: 0, y: 0 };

        let viewScale = 1;
        let viewOffsetX = 0;
        let viewOffsetY = 0;

        let selectedBlock: Block | null = null;
        let pointerInside = false;

        let mousePosition: {
          x: number;
          y: number;
        } | null = null;

        const updateWorldTransform = () => {
          world.position.set(
            viewOffsetX - worldScroll.x * viewScale,
            viewOffsetY - worldScroll.y * viewScale
          );
        };

        const handlePointerLeave = () => {
          pointerInside = false;
          mousePosition = null;
          selectedBlock?.holdAngle();
        };

        const handlePointerMove = (event: PointerEvent) => {
          const rect = pixiApp.canvas.getBoundingClientRect();

          if (rect.width <= 0 || rect.height <= 0) {
            handlePointerLeave();
            return;
          }

          const scale = Math.min(
            rect.width / GAME_SIZE.width,
            rect.height / GAME_SIZE.height
          );

          const x =
            (event.clientX - rect.left - rect.width / 2) / scale
            + GAME_SIZE.width / 2;

          const y =
            (event.clientY - rect.top - rect.height / 2) / scale
            + GAME_SIZE.height / 2;

          pointerInside = true;
          mousePosition = { x, y };
        };

        pixiApp.canvas.addEventListener(
          "pointermove",
          handlePointerMove
        );

        pixiApp.canvas.addEventListener(
          "pointerenter",
          handlePointerMove
        );

        pixiApp.canvas.addEventListener(
          "pointerleave",
          handlePointerLeave
        );

        removePointerListeners = () => {
          pixiApp.canvas.removeEventListener(
            "pointermove",
            handlePointerMove
          );

          pixiApp.canvas.removeEventListener(
            "pointerenter",
            handlePointerMove
          );

          pixiApp.canvas.removeEventListener(
            "pointerleave",
            handlePointerLeave
          );
        };

        const resize = () => {
          if (destroyed) return;

          const rect = element.getBoundingClientRect();

          const width = rect.width;
          const height = rect.height;

          if (width <= 0 || height <= 0) return;

          viewScale = Math.min(
            width / GAME_SIZE.width,
            height / GAME_SIZE.height
          );

          pixiApp.renderer.resize(width, height);

          world.scale.set(viewScale);
          playerLayer.scale.set(viewScale);

          viewOffsetX =
            (width - GAME_SIZE.width * viewScale) / 2;

          viewOffsetY =
            (height - GAME_SIZE.height * viewScale) / 2;

          updateWorldTransform();

          playerLayer.position.set(
            viewOffsetX,
            viewOffsetY
          );
        };

        resizeObserver = new ResizeObserver(resize);
        resizeObserver.observe(element);

        resize();

        pixiApp.ticker.add((ticker) => {
          const deltaSeconds = Math.min(
            ticker.deltaMS / 1000,
            0.05
          );

          for (const block of blocks) {
            block.calculate(deltaSeconds);
          }

          const playerCenter = player.getWorldPosition();

          let nearestBlock: Block | null = null;
          let nearestDistance = Infinity;

          for (const candidate of blocks) {
            const distance = candidate.getDistanceToBoundary(
              world,
              playerCenter
            );

            if (distance < nearestDistance) {
              nearestBlock = candidate;
              nearestDistance = distance;
            }
          }

          if (nearestBlock !== selectedBlock) {
            selectedBlock?.holdAngle();
            selectedBlock = nearestBlock;
          }
          
          if (
            pointerInside &&
            mousePosition &&
            selectedBlock?.getCanRotate() &&
            selectedBlock.getMouseRotationEnabled()
          ) {
            const horizontal = Math.max(
              -1,
              Math.min(
                1,
                (mousePosition.x - GAME_SIZE.width / 2)
                / (GAME_SIZE.width / 2)
              )
            );

            const vertical = Math.max(
              -1,
              Math.min(
                1,
                (GAME_SIZE.height / 2 - mousePosition.y)
                / (GAME_SIZE.height / 2)
              )
            );

            const targetAngle =
              -Math.PI / 6 * horizontal * vertical;

            selectedBlock.setTargetAngle(
              targetAngle,
              deltaSeconds
            );
          } else if (
            selectedBlock &&
            !selectedBlock.getMouseRotationEnabled()
          ) {
            selectedBlock.holdAngle();
          }

          player.update(
            deltaSeconds,
            blocks,
            world
          );

          const updatedPlayerPosition =
            player.getWorldPosition();

          const playerScreenPosition =
            player.getScreenPosition();

          worldScroll.x =
            updatedPlayerPosition.x -
            playerScreenPosition.x;

          worldScroll.y =
            updatedPlayerPosition.y -
            playerScreenPosition.y;

          updateWorldTransform();
        });

      } catch (error) {
        console.error(
          "PixiJS initialization error:",
          error
        );
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        if (
          entries.some((entry) => entry.isIntersecting)
        ) {
          observer.disconnect();
          init();
        }
      },
      {
        root: null,
        rootMargin: "200px",
        threshold: 0,
      }
    );

    const element = containerRef.current;

    if (element) {
      observer.observe(element);
    }

    return () => {
      destroyed = true;

      observer.disconnect();

      resizeObserver?.disconnect();
      resizeObserver = null;

      removePointerListeners?.();
      removePointerListeners = null;

      if (initialized && app) {
        app.destroy(true, { children: true });
        app = null;
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="game-canvas"
    />
  );
};

export default Game;
