import { useEffect, useRef } from "react";
import { Application, Container, Graphics } from "pixi.js";
import "./Game.css";
import { Player } from "./player";
import { GAME_RESTART_Y, GAME_SIZE } from "./settings";
import { Block } from "./shape/block";
import { Flag } from "./shape/flag";
import { loadMap } from "./map";

const CHECKPOINT_STORAGE_KEY = "homepage-game-checkpoint-id";
const BACKGROUND_SPACING = 90;

const readCheckpointId = (): number | null => {
  const storedValue = window.localStorage.getItem(CHECKPOINT_STORAGE_KEY);
  if (storedValue === null) return null;

  const id = Number(storedValue);
  if (!Number.isSafeInteger(id) || id < 1) {
    throw new TypeError("Stored checkpoint ID is invalid.");
  }

  return id;
};

const saveCheckpoint = (id: number): void => {
  window.localStorage.setItem(
    CHECKPOINT_STORAGE_KEY,
    String(id)
  );
};

const Game = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const restartHandlerRef = useRef<() => void>(() => {});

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
        const checkpointId = readCheckpointId();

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

        const backgroundLayer = new Container();
        const world = new Container();
        const playerLayer = new Container();
        const backgroundPattern = new Graphics();
        const gameViewport = new Container();
        const gameViewportMask = new Graphics();

        backgroundLayer.addChild(backgroundPattern);
        gameViewport.addChild(backgroundLayer, world, playerLayer);
        gameViewport.mask = gameViewportMask;
        pixiApp.stage.addChild(gameViewport, gameViewportMask);

        for (const block of blocks) {
          world.addChild(block.getShape());
        }

        const flags = blocks.filter(
          (block): block is Flag => block instanceof Flag
        );
        let savedCheckpointFlag =
          flags.find((flag) => flag.getCheckpointId() === checkpointId) ?? null;
        if (checkpointId !== null && savedCheckpointFlag === null) {
          console.warn(
            `Checkpoint ${checkpointId} is not present in the loaded map; starting from the beginning.`
          );
          window.localStorage.removeItem(CHECKPOINT_STORAGE_KEY);
        }
        let activeCheckpointId =
          savedCheckpointFlag?.getCheckpointId() ?? null;

        const player = new Player();
        if (savedCheckpointFlag) {
          player.reset(
            savedCheckpointFlag.getCheckpointPosition(player.getRadius())
          );
        }
        playerLayer.addChild(player.getShape());

        for (const flag of flags) {
          flag.setActive(flag.getCheckpointId() === activeCheckpointId);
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

        const updateBackground = () => {
          const offsetX =
            ((-worldScroll.x % BACKGROUND_SPACING) + BACKGROUND_SPACING) %
            BACKGROUND_SPACING;
          const offsetY =
            ((-worldScroll.y % BACKGROUND_SPACING) + BACKGROUND_SPACING) %
            BACKGROUND_SPACING;

          backgroundPattern.clear()
            .rect(0, 0, GAME_SIZE.width, GAME_SIZE.height)
            .fill("#111827");

          for (
            let x = offsetX - BACKGROUND_SPACING;
            x < GAME_SIZE.width + BACKGROUND_SPACING;
            x += BACKGROUND_SPACING
          ) {
            for (
              let y = offsetY - BACKGROUND_SPACING;
              y < GAME_SIZE.height + BACKGROUND_SPACING;
              y += BACKGROUND_SPACING
            ) {
              backgroundPattern
                .moveTo(x, y - BACKGROUND_SPACING / 2)
                .lineTo(x + BACKGROUND_SPACING / 2, y)
                .lineTo(x, y + BACKGROUND_SPACING / 2)
                .lineTo(x - BACKGROUND_SPACING / 2, y)
                .closePath()
                .stroke({ color: 0xffffff, alpha: 0.13, width: 1 });
            }
          }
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

        pixiApp.canvas.addEventListener("pointermove", handlePointerMove);
        pixiApp.canvas.addEventListener("pointerenter", handlePointerMove);
        pixiApp.canvas.addEventListener("pointerleave", handlePointerLeave);

        removePointerListeners = () => {
          pixiApp.canvas.removeEventListener("pointermove", handlePointerMove);
          pixiApp.canvas.removeEventListener("pointerenter", handlePointerMove);
          pixiApp.canvas.removeEventListener("pointerleave", handlePointerLeave);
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

          backgroundLayer.scale.set(viewScale);
          world.scale.set(viewScale);
          playerLayer.scale.set(viewScale);

          viewOffsetX = (width - GAME_SIZE.width * viewScale) / 2;
          viewOffsetY = (height - GAME_SIZE.height * viewScale) / 2;

          gameViewportMask.clear()
            .rect(
              viewOffsetX,
              viewOffsetY,
              GAME_SIZE.width * viewScale,
              GAME_SIZE.height * viewScale
            )
            .fill(0xffffff);

          backgroundLayer.position.set(viewOffsetX, viewOffsetY);
          updateWorldTransform();
          updateBackground();
          playerLayer.position.set(viewOffsetX, viewOffsetY);
        };

        resizeObserver = new ResizeObserver(resize);
        resizeObserver.observe(element);
        resize();

        const initialPlayerPosition = player.getWorldPosition();
        const resetGame = () => {
          selectedBlock?.holdAngle();
          selectedBlock = null;

          for (const block of blocks) {
            block.reset();
          }

          for (const flag of flags) {
            flag.setActive(flag.getCheckpointId() === activeCheckpointId);
          }

          const resetPosition = savedCheckpointFlag
            ? savedCheckpointFlag.getCheckpointPosition(player.getRadius())
            : initialPlayerPosition;
          player.reset(resetPosition);
          const playerWorldPosition = player.getWorldPosition();
          const playerScreenPosition = player.getScreenPosition();
          worldScroll.x = playerWorldPosition.x - playerScreenPosition.x;
          worldScroll.y = playerWorldPosition.y - playerScreenPosition.y;
          updateWorldTransform();
          updateBackground();
        };

        restartHandlerRef.current = resetGame;

        pixiApp.ticker.add((ticker) => {
          const deltaSeconds = Math.min(ticker.deltaMS / 1000, 0.05);

          for (const block of blocks) {
            block.calculate(deltaSeconds);
          }

          const playerCenter = player.getWorldPosition();
          let nearestBlock: Block | null = null;
          let nearestDistance = Infinity;

          for (const candidate of blocks) {
            if (!candidate.getHasCollision()) continue;

            const distance = candidate.getDistanceToBoundary(world, playerCenter);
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

            selectedBlock.setTargetAngle(
              -Math.PI / 6 * horizontal * vertical,
              deltaSeconds
            );
          } else if (
            selectedBlock &&
            !selectedBlock.getMouseRotationEnabled()
          ) {
            selectedBlock.holdAngle();
          }

          player.update(deltaSeconds, blocks, world);

          if (player.getY() > GAME_RESTART_Y) {
            resetGame();
            return;
          }

          const updatedPlayerPosition = player.getWorldPosition();
          for (const flag of flags) {
            const distance = flag.getDistanceToBoundary(
              world,
              updatedPlayerPosition
            );
            if (
              distance <= player.getRadius() &&
              flag.getCheckpointId() !== activeCheckpointId
            ) {
              activeCheckpointId = flag.getCheckpointId();
              savedCheckpointFlag = flag;
              for (const checkpointFlag of flags) {
                checkpointFlag.setActive(
                  checkpointFlag === flag
                );
              }
              saveCheckpoint(flag.getCheckpointId());
            }
          }

          const playerScreenPosition = player.getScreenPosition();
          worldScroll.x =
            updatedPlayerPosition.x - playerScreenPosition.x;
          worldScroll.y =
            updatedPlayerPosition.y - playerScreenPosition.y;

          updateWorldTransform();
          updateBackground();
        });

      } catch (error) {
        console.error("PixiJS initialization error:", error);
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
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
      restartHandlerRef.current = () => {};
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
    <div className="game-root">
      <button
        type="button"
        className="game-restart"
        onClick={() => restartHandlerRef.current()}
      >
        Restart
      </button>
      <div ref={containerRef} className="game-canvas" />
    </div>
  );
};

export default Game;
