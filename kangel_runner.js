
(() => {
    "use strict";

    const panel = document.getElementById("boot-panel");
    const overlay = document.getElementById("boot-overlay");
    const footer = panel && panel.querySelector(".boot-footer");

    if (!panel || !overlay || !footer) return;

    // Dimensiones internas del juego
    const WIDTH = 800;
    const HEIGHT = 320;
    const GROUND = 265;

    const canvas = document.createElement("canvas");

    canvas.id = "kangel-runner";
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    canvas.setAttribute("aria-label", "KAngel runner");

    canvas.style.cssText = `
        position: fixed;
        inset: 0;
        z-index: 0;
        display: block;
        width: 100vw;
        height: 100vh;
        margin: 0;
        background: rgba(255, 40, 145, 0.08);
        border: 0;
        touch-action: none;
        cursor: pointer;
    `;

    panel.style.pointerEvents = "none";
    panel.style.zIndex = "1";
    canvas.style.pointerEvents = "auto";
    overlay.insertBefore(canvas, panel);

    // Motor compartido: sirve tanto para Worker como para Safari.
    function runnerEngine(workerMode, mainCanvas, gameWidth, gameHeight, groundY) {
        // Estas variables deben existir también dentro del Worker. No puede
        // acceder a las constantes del documento principal.
        const WIDTH = gameWidth || 800;
        const HEIGHT = gameHeight || 320;
        const GROUND = groundY || 265;

        function createState() {
            return {
                playerY: GROUND - 64,
                velocity: 0,
                jumping: false,
                obstacles: [],
                score: 0,
                spawn: 0,
                gameOver: false,
                lastTime: 0,
                animationId: null
            };
        }

        let ctx = null;
        let state = createState();
        let running = false;

        const PLAYER_X = 95;
        const PLAYER_W = 50;
        const PLAYER_H = 64;
        const OBSTACLE_W = 30;
        const OBSTACLE_H = 46;

        function restart() {
            state.playerY = GROUND - PLAYER_H;
            state.velocity = 0;
            state.jumping = false;
            state.obstacles = [];
            state.score = 0;
            state.spawn = 0;
            state.gameOver = false;
        }

        function jump() {
            if (state.gameOver) {
                restart();
                return;
            }

            if (!state.jumping) {
                state.velocity = -13;
                state.jumping = true;
            }
        }

        function drawPlayer() {
            const x = PLAYER_X;
            const y = state.playerY;

            ctx.save();

            // Cabello
            ctx.fillStyle = "#29202e";
            ctx.beginPath();
            ctx.arc(x + 25, y + 18, 23, 0, Math.PI * 2);
            ctx.fill();

            // Cabeza
            ctx.fillStyle = "#ffe0df";
            ctx.beginPath();
            ctx.arc(x + 25, y + 19, 16, 0, Math.PI * 2);
            ctx.fill();

            // Ojos
            ctx.fillStyle = "#ed438f";
            ctx.fillRect(x + 17, y + 18, 4, 5);
            ctx.fillRect(x + 29, y + 18, 4, 5);

            // Lazos
            ctx.fillStyle = "#ff355f";
            ctx.beginPath();
            ctx.arc(x + 8, y + 4, 10, 0, Math.PI * 2);
            ctx.arc(x + 42, y + 4, 10, 0, Math.PI * 2);
            ctx.fill();

            // Vestido
            ctx.fillStyle = "#ff477e";
            ctx.beginPath();
            ctx.moveTo(x + 12, y + 38);
            ctx.lineTo(x + 38, y + 38);
            ctx.lineTo(x + 47, y + 64);
            ctx.lineTo(x + 3, y + 64);
            ctx.closePath();
            ctx.fill();

            // Detalle blanco
            ctx.fillStyle = "#fff0f5";
            ctx.fillRect(x + 22, y + 39, 7, 24);

            ctx.restore();
        }

        function drawObstacle(obstacle) {
            ctx.fillStyle = "#b85bff";
            ctx.fillRect(
                obstacle.x,
                GROUND - OBSTACLE_H,
                OBSTACLE_W,
                OBSTACLE_H
            );

            ctx.fillStyle = "#f5d4ff";
            ctx.fillRect(
                obstacle.x + 8,
                GROUND - OBSTACLE_H + 10,
                8,
                10
            );
        }

        function update(delta) {
            if (state.gameOver) return;

            const factor = delta / 16.67;

            // Movimiento de KAngel
            state.velocity += 0.55 * factor;
            state.playerY += state.velocity * factor;

            if (state.playerY >= GROUND - PLAYER_H) {
                state.playerY = GROUND - PLAYER_H;
                state.velocity = 0;
                state.jumping = false;
            }

            // Aparición de obstáculos
            state.spawn += delta;

            if (state.spawn > 1500) {
                state.obstacles.push({ x: WIDTH });
                state.spawn = 0;
            }

            // Movimiento y colisiones
            for (const obstacle of state.obstacles) {
                obstacle.x -= 4 * factor;

                const hit =
                    PLAYER_X + PLAYER_W - 8 > obstacle.x &&
                    PLAYER_X + 8 < obstacle.x + OBSTACLE_W &&
                    state.playerY + PLAYER_H - 5 >
                    GROUND - OBSTACLE_H;

                if (hit) {
                    state.gameOver = true;
                }
            }

            state.obstacles = state.obstacles.filter(
                obstacle => obstacle.x > -OBSTACLE_W
            );

            state.score += factor * 0.12;
        }

        function draw() {
            ctx.clearRect(0, 0, WIDTH, HEIGHT);

            // Fondo
            ctx.fillStyle = "rgba(255, 40, 145, 0.035)";
            ctx.fillRect(0, 0, WIDTH, HEIGHT);

            // Estrellas decorativas
            ctx.fillStyle = "#ff9dce";

            for (let i = 0; i < 25; i++) {
                const x = (i * 83 + state.score * 12) % WIDTH;
                const y = 25 + (i * 37) % 190;

                ctx.fillRect(x, y, 4, 4);
            }

            // Suelo
            ctx.strokeStyle = "rgba(255, 100, 180, 0.75)";
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(0, GROUND);
            ctx.lineTo(WIDTH, GROUND);
            ctx.stroke();

            // Personaje y obstáculos
            drawPlayer();

            for (const obstacle of state.obstacles) {
                drawObstacle(obstacle);
            }

            // Puntuación
            ctx.fillStyle = "#ffd4e9";
            ctx.font = "bold 22px monospace";
            ctx.textAlign = "right";

            ctx.fillText(
                "SCORE: " + Math.floor(state.score),
                WIDTH - 25,
                35
            );

            // Game Over
            if (state.gameOver) {
                ctx.fillStyle = "rgba(12, 5, 15, 0.82)";
                ctx.fillRect(0, 0, WIDTH, HEIGHT);

                ctx.textAlign = "center";
                ctx.fillStyle = "#ff75b9";
                ctx.font = "bold 36px monospace";
                ctx.fillText("GAME OVER!", WIDTH / 2, 135);

                ctx.fillStyle = "#ffffff";
                ctx.font = "bold 18px monospace";
                ctx.fillText(
                    "TAP OR PRESS SPACE TO RETRY",
                    WIDTH / 2,
                    175
                );
            } else if (state.score < 5) {
                ctx.textAlign = "center";
                ctx.fillStyle = "#eeb9d4";
                ctx.font = "bold 17px monospace";
                ctx.fillText(
                    "TAP OR PRESS SPACE TO JUMP!",
                    WIDTH / 2,
                    65
                );
            }
        }

        function frame(now) {
            if (!running) return;

            if (!workerMode && overlay.classList.contains("boot-hidden")) {
                running = false;
                cancelAnimationFrame(state.animationId);
                return;
            }

            const delta = state.lastTime
                ? Math.min(now - state.lastTime, 40)
                : 16.67;

            state.lastTime = now;

            update(delta);
            draw();

            if (workerMode) {
                state.animationId = setTimeout(
                    () => frame(performance.now()),
                    33
                );
            } else {
                state.animationId = requestAnimationFrame(frame);
            }
        }

        function start(canvasElement) {
            ctx = canvasElement.getContext("2d");

            if (!ctx) return;

            running = true;
            state.lastTime = performance.now();
            frame(state.lastTime);
        }

        if (workerMode) {
            self.onmessage = event => {
                if (event.data.type === "init") {
                    start(event.data.canvas);
                } else if (event.data.type === "jump") {
                    jump();
                } else if (event.data.type === "stop") {
                    running = false;
                    clearTimeout(state.animationId);
                    self.close();
                }
            };

            return;
        }

        start(mainCanvas);
        return jump;
    }

    // Detectar compatibilidad con Web Worker y OffscreenCanvas
    const canUseWorker =
        typeof Worker !== "undefined" &&
        typeof OffscreenCanvas !== "undefined" &&
        typeof canvas.transferControlToOffscreen === "function";

    let worker = null;
    let fallbackJump = null;

    if (canUseWorker) {
        try {
            const workerSource =
                `(${runnerEngine.toString()})(true, null, ${WIDTH}, ${HEIGHT}, ${GROUND});`;

            const blob = new Blob(
                [workerSource],
                { type: "application/javascript" }
            );

            const workerURL = URL.createObjectURL(blob);

            worker = new Worker(workerURL);

            const offscreen = canvas.transferControlToOffscreen();

            worker.postMessage(
                { type: "init", canvas: offscreen },
                [offscreen]
            );

            URL.revokeObjectURL(workerURL);

        } catch (error) {
            console.warn(
                "KAngel Runner: Worker no disponible, usando Canvas normal.",
                error
            );

            if (worker) {
                worker.terminate();
                worker = null;
            }
        }
    }

    // Alternativa para Safari antiguo
    if (!worker) {
        fallbackJump = runnerEngine(false, canvas);
    }

    function jump() {
        if (worker) {
            worker.postMessage({ type: "jump" });
        } else if (fallbackJump) {
            fallbackJump();
        }
    }

    // Controles táctiles
    canvas.addEventListener("pointerdown", event => {
        event.preventDefault();
        jump();
    }, { passive: false });

    // Controles de teclado
    window.addEventListener("keydown", event => {
        if (
            !overlay.classList.contains("boot-hidden") &&
            (event.code === "Space" || event.code === "ArrowUp")
        ) {
            event.preventDefault();
            jump();
        }
    });

    // Detener el minijuego al desaparecer la pantalla de carga
    const observer = new MutationObserver(() => {
        if (
            document.hidden ||
            overlay.classList.contains("boot-hidden")
        ) {
            if (worker) {
                worker.postMessage({ type: "stop" });
            }

            observer.disconnect();
        }
    });

    observer.observe(overlay, {
        attributes: true,
        attributeFilter: ["class"]
    });

})();
