import { useEffect, useRef, useState } from "react";
import { Application, Container, Graphics } from "pixi.js";
import "./Game.css";
import { Player } from "./player";
import { GAME_RESTART_Y, GAME_SIZE } from "./settings";
import { Block } from "./shape/block";
import { Flag } from "./shape/flag";
import { GoalBlock } from "./shape/goal_block";
import type { Model } from "./model";
import { loadMap } from "./map";

const CHECKPOINT_STORAGE_KEY = "homepage-game-checkpoint-id";
const VISITED_CHECKPOINTS_STORAGE_KEY = "homepage-game-visited-checkpoints";
// This only obscures storage values; the key ships with the static app.
const STORAGE_ENCRYPTION_SECRET = "homepage-game-static-storage-v1";
const ENCRYPTED_VALUE_PREFIX = "v1";
const BACKGROUND_SPACING = 90;
const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();
let storageEncryptionKey: Promise<CryptoKey> | null = null;

const getStorageEncryptionKey = (): Promise<CryptoKey> => {
  if (!storageEncryptionKey) {
    storageEncryptionKey = crypto.subtle
      .digest("SHA-256", textEncoder.encode(STORAGE_ENCRYPTION_SECRET))
      .then((keyMaterial) =>
        crypto.subtle.importKey(
          "raw",
          keyMaterial,
          { name: "AES-GCM" },
          false,
          ["encrypt", "decrypt"]
        )
      );
  }

  return storageEncryptionKey;
};

const encodeBase64 = (bytes: Uint8Array): string => {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
};

const decodeBase64 = (value: string): ArrayBuffer => {
  const bytes = Uint8Array.from(atob(value), (character) =>
    character.charCodeAt(0)
  );
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  return buffer;
};

const encryptStoredValue = async (
  storageKey: string,
  value: string
): Promise<string> => {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encryptedValue = await crypto.subtle.encrypt(
    {
      name: "AES-GCM",
      iv,
      additionalData: textEncoder.encode(storageKey),
    },
    await getStorageEncryptionKey(),
    textEncoder.encode(value)
  );

  return `${ENCRYPTED_VALUE_PREFIX}.${encodeBase64(iv)}.${encodeBase64(
    new Uint8Array(encryptedValue)
  )}`;
};

const readStoredValue = async (storageKey: string): Promise<string | null> => {
  const storedValue = window.localStorage.getItem(storageKey);
  if (storedValue === null) return null;

  if (!storedValue.startsWith(`${ENCRYPTED_VALUE_PREFIX}.`)) {
    window.localStorage.setItem(
      storageKey,
      await encryptStoredValue(storageKey, storedValue)
    );
    return storedValue;
  }

  const [version, encodedIv, encodedValue, ...extraParts] =
    storedValue.split(".");
  if (
    version !== ENCRYPTED_VALUE_PREFIX ||
    !encodedIv ||
    !encodedValue ||
    extraParts.length > 0
  ) {
    throw new TypeError(`Stored value for ${storageKey} has an invalid format.`);
  }

  const decryptedValue = await crypto.subtle.decrypt(
    {
      name: "AES-GCM",
      iv: decodeBase64(encodedIv),
      additionalData: textEncoder.encode(storageKey),
    },
    await getStorageEncryptionKey(),
    decodeBase64(encodedValue)
  );

  return textDecoder.decode(decryptedValue);
};

const writeStoredValue = async (
  storageKey: string,
  value: string
): Promise<void> => {
  window.localStorage.setItem(
    storageKey,
    await encryptStoredValue(storageKey, value)
  );
};

const readCheckpointId = async (
  storageKey: string
): Promise<number | null> => {
  const storedValue = await readStoredValue(storageKey);
  if (storedValue === null) return null;

  const id = Number(storedValue);
  if (!Number.isSafeInteger(id) || id < 1) {
    throw new TypeError("Stored checkpoint ID is invalid.");
  }

  return id;
};

const saveCheckpoint = (id: number, storageKey: string): Promise<void> =>
  writeStoredValue(storageKey, String(id));

const isCheckpointIdArray = (value: unknown): value is number[] =>
  Array.isArray(value) &&
  value.every(
    (id: unknown) =>
      typeof id === "number" && Number.isSafeInteger(id) && id >= 1
  );

const readVisitedCheckpointIds = async (
  storageKey: string
): Promise<number[]> => {
  const storedValue = await readStoredValue(storageKey);
  if (storedValue === null) return [];

  const ids: unknown = JSON.parse(storedValue);
  if (!isCheckpointIdArray(ids)) {
    throw new TypeError("Stored visited checkpoint IDs are invalid.");
  }

  return [...new Set(ids)];
};

const saveVisitedCheckpointIds = (
  ids: number[],
  storageKey: string
): Promise<void> => writeStoredValue(storageKey, JSON.stringify(ids));

const saveCheckpointSafely = (id: number, storageKey: string): void => {
  void saveCheckpoint(id, storageKey).catch((error: unknown) => {
    console.error("Failed to encrypt and save checkpoint:", error);
  });
};

const saveVisitedCheckpointsSafely = (
  ids: number[],
  storageKey: string
): void => {
  void saveVisitedCheckpointIds(ids, storageKey).catch((error: unknown) => {
    console.error("Failed to encrypt and save visited checkpoints:", error);
  });
};

const Game = () => {
  const isExtraStage =
    new URLSearchParams(window.location.search).get("extra") === "true";
  const containerRef = useRef<HTMLDivElement>(null);
  const restartHandlerRef = useRef<() => void>(() => {});
  const pauseHandlerRef = useRef<() => void>(() => {});
  const resumeHandlerRef = useRef<() => void>(() => {});
  const startHandlerRef = useRef<() => void>(() => {});
  const checkpointHandlerRef = useRef<
    (checkpointId: number) => void
  >(() => {});
  const [isComplete, setIsComplete] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [availableCheckpointIds, setAvailableCheckpointIds] = useState<
    number[]
  >([]);

  useEffect(() => {
    let app: Application | null = null;
    let destroyed = false;
    let initialized = false;
    let resizeObserver: ResizeObserver | null = null;
    let removePointerListeners: (() => void) | null = null;

    const blocks: Block[] = [];
    const gameObjects: Model[] = [];

    const init = async () => {
      if (initialized || destroyed) return;
      initialized = true;

      const element = containerRef.current;
      if (!element) return;

      const pixiApp = new Application();
      app = pixiApp;

      try {
        const checkpointStorageKey = isExtraStage
          ? `${CHECKPOINT_STORAGE_KEY}_extra`
          : CHECKPOINT_STORAGE_KEY;
        const visitedCheckpointsStorageKey = isExtraStage
          ? `${VISITED_CHECKPOINTS_STORAGE_KEY}_extra`
          : VISITED_CHECKPOINTS_STORAGE_KEY;
        const loadedObjects = await loadMap(isExtraStage);
        gameObjects.push(...loadedObjects);
        blocks.push(
          ...loadedObjects.filter(
            (gameObject): gameObject is Block => gameObject instanceof Block
          )
        );
        const checkpointId = await readCheckpointId(checkpointStorageKey);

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

        for (const gameObject of gameObjects) {
          world.addChild(gameObject.getShape());
        }

        const flags = blocks.filter(
          (block): block is Flag => block instanceof Flag
        );
        const goals = blocks.filter(
          (block): block is GoalBlock => block instanceof GoalBlock
        );
        let savedCheckpointFlag =
          flags.find((flag) => flag.getCheckpointId() === checkpointId) ?? null;
        if (checkpointId !== null && savedCheckpointFlag === null) {
          console.warn(
            `Checkpoint ${checkpointId} is not present in the loaded map; starting from the beginning.`
          );
          window.localStorage.removeItem(checkpointStorageKey);
        }
        let activeCheckpointId =
          savedCheckpointFlag?.getCheckpointId() ?? null;
        const storedVisitedCheckpointIds = new Set(
          await readVisitedCheckpointIds(visitedCheckpointsStorageKey)
        );
        const visitedCheckpointIds = new Set(
          flags
            .filter(
              (flag) =>
                storedVisitedCheckpointIds.has(flag.getCheckpointId()) ||
                flag.getCheckpointId() <= (activeCheckpointId ?? 0)
            )
            .map((flag) => flag.getCheckpointId())
        );
        const initialVisitedCheckpointIds = [...visitedCheckpointIds].sort(
          (a, b) => a - b
        );
        setAvailableCheckpointIds(initialVisitedCheckpointIds);
        if (
          initialVisitedCheckpointIds.some(
            (id) => !storedVisitedCheckpointIds.has(id)
          )
        ) {
          await saveVisitedCheckpointIds(
            initialVisitedCheckpointIds,
            visitedCheckpointsStorageKey
          );
        }

        const player = new Player();
        let wasTouchingDamage = false;
        let completed = false;
        let paused = false;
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
          backgroundPattern.clear()
            .rect(0, 0, GAME_SIZE.width, GAME_SIZE.height)
            .fill("#111827");

          if (isExtraStage) {
            const radius = BACKGROUND_SPACING / 2;
            const horizontalSpacing = Math.sqrt(3) * radius;
            const verticalSpacing = 1.5 * radius;
            const firstRow = Math.floor(worldScroll.y / verticalSpacing) - 1;
            const lastRow =
              Math.ceil(
                (worldScroll.y + GAME_SIZE.height) / verticalSpacing
              ) + 1;

            for (let row = firstRow; row <= lastRow; row++) {
              const centerY = row * verticalSpacing - worldScroll.y;
              const rowOffset = row % 2 === 0 ? 0 : horizontalSpacing / 2;
              const firstColumn =
                Math.floor((worldScroll.x - rowOffset) / horizontalSpacing) -
                1;
              const lastColumn =
                Math.ceil(
                  (worldScroll.x + GAME_SIZE.width - rowOffset) /
                  horizontalSpacing
                ) + 1;

              for (
                let column = firstColumn;
                column <= lastColumn;
                column++
              ) {
                const centerX =
                  column * horizontalSpacing + rowOffset - worldScroll.x;
                for (let vertex = 0; vertex < 6; vertex++) {
                  const angle = -Math.PI / 2 + vertex * Math.PI / 3;
                  const pointX = centerX + radius * Math.cos(angle);
                  const pointY = centerY + radius * Math.sin(angle);
                  if (vertex === 0) {
                    backgroundPattern.moveTo(pointX, pointY);
                  } else {
                    backgroundPattern.lineTo(pointX, pointY);
                  }
                }
                backgroundPattern
                  .closePath()
                  .stroke({ color: 0xffffff, alpha: 0.13, width: 1 });
              }
            }
            return;
          }

          const offsetX =
            ((-worldScroll.x % BACKGROUND_SPACING) + BACKGROUND_SPACING) %
            BACKGROUND_SPACING;
          const offsetY =
            ((-worldScroll.y % BACKGROUND_SPACING) + BACKGROUND_SPACING) %
            BACKGROUND_SPACING;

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

        const resetGame = (
          fromBeginning = false,
          preserveCheckpointData = false
        ) => {
          selectedBlock?.holdAngle();
          selectedBlock = null;
          completed = false;
          wasTouchingDamage = false;
          setIsComplete(false);

          if (fromBeginning) {
            activeCheckpointId = null;
            savedCheckpointFlag = null;
            if (!preserveCheckpointData) {
              window.localStorage.removeItem(checkpointStorageKey);
            }
          }

          for (const block of blocks) {
            block.reset();
          }

          for (const flag of flags) {
            flag.setActive(flag.getCheckpointId() === activeCheckpointId);
          }

          if (savedCheckpointFlag) {
            player.reset(
              savedCheckpointFlag.getCheckpointPosition(player.getRadius())
            );
          } else if (fromBeginning) {
            player.resetToStartPosition();
          } else {
            player.reset();
          }
          const playerWorldPosition = player.getWorldPosition();
          const playerScreenPosition = player.getScreenPosition();
          worldScroll.x = playerWorldPosition.x - playerScreenPosition.x;
          worldScroll.y = playerWorldPosition.y - playerScreenPosition.y;
          updateWorldTransform();
          updateBackground();
        };

        restartHandlerRef.current = () => resetGame();
        pauseHandlerRef.current = () => {
          paused = true;
          selectedBlock?.holdAngle();
          setIsPaused(true);
        };
        resumeHandlerRef.current = () => {
          paused = false;
          setIsPaused(false);
        };
        startHandlerRef.current = () => {
          resetGame(true, true);
          paused = false;
          setIsPaused(false);
        };
        checkpointHandlerRef.current = (targetCheckpointId) => {
          const targetFlag = flags.find(
            (flag) => flag.getCheckpointId() === targetCheckpointId
          );
          if (!targetFlag) return;

          activeCheckpointId = targetCheckpointId;
          savedCheckpointFlag = targetFlag;
          saveCheckpointSafely(targetCheckpointId, checkpointStorageKey);
          resetGame();
          paused = false;
          setIsPaused(false);
        };

        pixiApp.ticker.add((ticker) => {
          if (completed || paused) return;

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

          const contactingBlocks = player.update(deltaSeconds, blocks, world);

          if (player.getY() > GAME_RESTART_Y) {
            resetGame();
            return;
          }

          const updatedPlayerPosition = player.getWorldPosition();
          const touchingDamage = contactingBlocks.some(
            (block) => block.getMaterialEffect() === "damage"
          );
          if (touchingDamage && !wasTouchingDamage) {
            resetGame(true);
            return;
          }
          wasTouchingDamage = touchingDamage;

          if (
            goals.some(
              (goal) =>
                goal.getDistanceToBoundary(world, updatedPlayerPosition) <=
                player.getRadius()
            )
          ) {
            completed = true;
            setIsComplete(true);
            return;
          }

          for (const flag of flags) {
            const distance = flag.getDistanceToBoundary(
              world,
              updatedPlayerPosition
            );
            if (
              distance <= player.getRadius() &&
              flag.getCheckpointId() !== activeCheckpointId
            ) {
              const reachedCheckpointId = flag.getCheckpointId();
              activeCheckpointId = reachedCheckpointId;
              savedCheckpointFlag = flag;
              visitedCheckpointIds.add(reachedCheckpointId);
              const visitedIds = [...visitedCheckpointIds].sort(
                (a, b) => a - b
              );
              setAvailableCheckpointIds(visitedIds);
              saveVisitedCheckpointsSafely(
                visitedIds,
                visitedCheckpointsStorageKey
              );
              for (const checkpointFlag of flags) {
                checkpointFlag.setActive(
                  checkpointFlag === flag
                );
              }
              saveCheckpointSafely(
                flag.getCheckpointId(),
                checkpointStorageKey
              );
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
      pauseHandlerRef.current = () => {};
      resumeHandlerRef.current = () => {};
      startHandlerRef.current = () => {};
      checkpointHandlerRef.current = () => {};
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
  }, [isExtraStage]);

  return (
    <div className="game-root">
      <button
        type="button"
        className="game-restart"
        onClick={() => restartHandlerRef.current()}
      >
        Restart
      </button>
      <button
        type="button"
        className="game-pause"
        onClick={() => pauseHandlerRef.current()}
        disabled={isPaused || isComplete}
      >
        Pause
      </button>
      {isPaused && (
        <div
          className="game-pause-menu"
          role="dialog"
          aria-modal="true"
          aria-labelledby="game-pause-title"
        >
          <div className="game-pause-card">
            <h2 id="game-pause-title">Pause</h2>
            <section
              className="game-checkpoints"
              aria-labelledby="game-checkpoints-title"
            >
              <h3 id="game-checkpoints-title">チェックポイントへ戻る</h3>
              {availableCheckpointIds.length > 0 ? (
                <div className="game-checkpoint-list">
                  {availableCheckpointIds.map((checkpointId) => (
                    <button
                      key={checkpointId}
                      type="button"
                      onClick={() => checkpointHandlerRef.current(checkpointId)}
                    >
                      チェックポイント {checkpointId}
                    </button>
                  ))}
                </div>
              ) : (
                <p>通過したチェックポイントはありません。</p>
              )}
            </section>
            <div className="game-pause-actions">
              <button type="button" onClick={() => resumeHandlerRef.current()}>
                ゲームに戻る
              </button>
              <button
                type="button"
                className="game-start-over"
                onClick={() => startHandlerRef.current()}
              >
                最初から
              </button>
            </div>
          </div>
        </div>
      )}
      {isComplete && (
        <div className="game-complete" role="status">
          <div className="game-complete-card">
            <span className="game-complete-eyebrow">GOAL!</span>
            <h2>ゲームクリア！</h2>
            <p>
              おめでとうございます。最後までプレイしてくれてありがとう！
              {!isExtraStage && (
                <>
                  <br />
                  {/*<a
                    className="game-extra-link"
                    href="/games/homepagegame?extra=true"
                  >
                    まだ満足しない人はextraステージをクリアしてみてください。
                  </a>*/}
                </>
              )}
            </p>
            <button
              type="button"
              onClick={() => restartHandlerRef.current()}
            >
              もう一度プレイ
            </button>
          </div>
        </div>
      )}
      <div ref={containerRef} className="game-canvas" />
    </div>
  );
};

export default Game;
