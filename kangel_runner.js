
(() => {
    "use strict";

    const panel = document.getElementById("boot-panel");
    const overlay = document.getElementById("boot-overlay");

    if (!panel || !overlay) return;

    // Crear el canvas del minijuego
    const canvas = document.createElement("canvas");
    canvas.id = "kangel-runner";
    canvas.width = 560;
    canvas.height = 145;

    canvas.style.cssText = `
        display: block;
        width: 100%;
        height: 145px;
        margin: 18px auto 10px;
        background: rgba(255, 40, 145, 0.06);
        border-top: 1px solid rgba(255, 77, 168, 0.25);
        border-bottom: 1px solid rgba(255, 77, 168, 0.25);
        touch-action: none;
        cursor: pointer;
    `;

    const footer = panel.querySelector(".boot-footer");
    panel.insertBefore(canvas, footer);

    // Permitir interacción con la pantalla de carga
    panel.style.pointerEvents = "auto";
    canvas.style.pointerEvents = "auto";

    const ctx = canvas.getContext("2d");

    const groundY = 118;

    const player = {
        x: 65,
        y: groundY - 32,
        width: 25,
        height: 32,
        velocityY: 0,
        jumping: false
    };

    let obstacles = [];
    let particles = [];
    let score = 0;
    let speed = 3;
    let spawnTimer = 0;
    let gameOver = false;
    let lastTime = 0;
    let animationId;
    // Limitar el loader reduce la competencia con el ciclo de Pygbag.
    const FRAME_INTERVAL = 1000 / 30;
    let lastFrameTime = 0;
    let running = true;

    const gravity = 0.55;
    const jumpForce = -10.5;

    function jump() {
        if (gameOver) {
            restart();
            return;
        }

        if (!player.jumping) {
            player.velocityY = jumpForce;
            player.jumping = true;
        }
    }

    function restart() {
        player.y = groundY - player.height;
        player.velocityY = 0;
        player.jumping = false;

        obstacles = [];
        particles = [];

        score = 0;
        speed = 3;
        spawnTimer = 0;
        gameOver = false;
    }

    // Controles de teclado
    function handleKey(event) {
        if (event.code === "Space" || event.code === "ArrowUp") {
            if (overlay.classList.contains("boot-hidden")) return;

            event.preventDefault();
            jump();
        }
    }

    window.addEventListener("keydown", handleKey);

    // Controles táctiles y ratón
    canvas.addEventListener("pointerdown", event => {
        event.preventDefault();
        jump();
    });

    function drawPlayer() {
        const x = player.x;
        const y = player.y;

        ctx.save();

        // Cabello
        ctx.fillStyle = "#29202e";
        ctx.beginPath();
        ctx.arc(x + 13, y + 9, 12, 0, Math.PI * 2);
        ctx.fill();

        // Cabeza
        ctx.fillStyle = "#ffe0df";
        ctx.beginPath();
        ctx.arc(x + 13, y + 10, 8, 0, Math.PI * 2);
        ctx.fill();

        // Ojos
        ctx.fillStyle = "#ed438f";
        ctx.fillRect(x + 9, y + 9, 2, 3);
        ctx.fillRect(x + 16, y + 9, 2, 3);

        // Lazo rojo
        ctx.fillStyle = "#ff355f";
        ctx.beginPath();
        ctx.arc(x + 4, y + 1, 5, 0, Math.PI * 2);
        ctx.arc(x + 22, y + 1, 5, 0, Math.PI * 2);
        ctx.fill();

        // Vestido
        ctx.fillStyle = "#ff477e";
        ctx.beginPath();
        ctx.moveTo(x + 6, y + 19);
        ctx.lineTo(x + 20, y + 19);
        ctx.lineTo(x + 24, y + 32);
        ctx.lineTo(x + 2, y + 32);
        ctx.closePath();
        ctx.fill();

        // Detalle blanco
        ctx.fillStyle = "#fff0f5";
        ctx.fillRect(x + 11, y + 19, 5, 12);

        ctx.restore();
    }

    function spawnObstacle() {
        obstacles.push({
            x: canvas.width,
            y: groundY - 23,
            width: 15,
            height: 23
        });
    }

    function drawObstacle(obstacle) {
        ctx.fillStyle = "#b85bff";
        ctx.fillRect(
            obstacle.x,
            obstacle.y,
            obstacle.width,
            obstacle.height
        );

        ctx.fillStyle = "#f5d4ff";
        ctx.fillRect(
            obstacle.x + 4,
            obstacle.y + 5,
            4,
            5
        );
    }

    function update(delta) {
        if (gameOver) return;

        const factor = delta / 16.67;

        // Movimiento del personaje
        player.velocityY += gravity * factor;
        player.y += player.velocityY * factor;

        if (player.y >= groundY - player.height) {
            player.y = groundY - player.height;
            player.velocityY = 0;
            player.jumping = false;
        }

        // Obstáculos
        spawnTimer += delta;

        if (spawnTimer > 1250) {
            spawnObstacle();
            spawnTimer = 0;
        }

        for (const obstacle of obstacles) {
            obstacle.x -= speed * factor;

            // Colisión
            const hit =
                player.x + player.width - 4 > obstacle.x &&
                player.x + 4 < obstacle.x + obstacle.width &&
                player.y + player.height - 3 > obstacle.y;

            if (hit) {
                gameOver = true;
            }
        }

        obstacles = obstacles.filter(
            obstacle => obstacle.x + obstacle.width > 0
        );

        score += factor * 0.12;
        speed = Math.min(6, 3 + score / 250);
    }

    function draw() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Suelo
        ctx.strokeStyle = "rgba(255, 100, 180, 0.6)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, groundY);
        ctx.lineTo(canvas.width, groundY);
        ctx.stroke();

        // Estrellitas decorativas
        ctx.fillStyle = "#ff9dce";

        for (let i = 0; i < 12; i++) {
            const x = (i * 57 + score * 8) % canvas.width;
            const y = 15 + (i * 19) % 75;

            ctx.fillRect(x, y, 2, 2);
        }

        drawPlayer();

        for (const obstacle of obstacles) {
            drawObstacle(obstacle);
        }

        // Puntuación
        ctx.fillStyle = "#ffd4e9";
        ctx.font = "bold 13px monospace";
        ctx.textAlign = "right";

        ctx.fillText(
            "SCORE: " + Math.floor(score),
            canvas.width - 12,
            19
        );

        if (gameOver) {
            ctx.fillStyle = "rgba(12, 5, 15, 0.78)";
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            ctx.textAlign = "center";
            ctx.fillStyle = "#ff75b9";
            ctx.font = "bold 19px monospace";
            ctx.fillText("GAME OVER!", canvas.width / 2, 62);

            ctx.fillStyle = "#ffffff";
            ctx.font = "12px monospace";
            ctx.fillText(
                "TAP OR PRESS SPACE TO RETRY",
                canvas.width / 2,
                85
            );
        } else if (score < 5) {
            ctx.textAlign = "center";
            ctx.fillStyle = "#eeb9d4";
            ctx.font = "11px monospace";
            ctx.fillText(
                "TAP OR PRESS SPACE TO JUMP!",
                canvas.width / 2,
                35
            );
        }
    }

    function loop(timestamp) {
        if (!running || overlay.classList.contains("boot-hidden")) {
            running = false;
            cancelAnimationFrame(animationId);
            return;
        }

        // Saltar frames para mantener el loader en 30 FPS.
        if (timestamp - lastFrameTime < FRAME_INTERVAL) {
            animationId = requestAnimationFrame(loop);
            return;
        }

        const delta = lastTime
            ? Math.min(timestamp - lastTime, 40)
            : 16.67;

        lastFrameTime = timestamp;
        lastTime = timestamp;

        update(delta);
        draw();

        animationId = requestAnimationFrame(loop);
    }

    animationId = requestAnimationFrame(loop);

})();
