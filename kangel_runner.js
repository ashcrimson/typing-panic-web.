(() => {
    "use strict";

    const panel = document.getElementById("boot-panel");
    const footer = panel && panel.querySelector(".boot-footer");
    if (!panel || !footer || !window.Worker || !window.OffscreenCanvas) return;

    const canvas = document.createElement("canvas");
    canvas.width = 560;
    canvas.height = 145;
    canvas.setAttribute("aria-label", "KAngel runner");
    canvas.style.cssText = "display:block;width:100%;height:145px;margin:18px auto 10px;background:rgba(255,40,145,.06);border-top:1px solid rgba(255,77,168,.25);border-bottom:1px solid rgba(255,77,168,.25);touch-action:none;cursor:pointer";
    panel.insertBefore(canvas, footer);

    const workerSource = `
        "use strict";
        let ctx, width = 560, height = 145;
        let playerY = 86, velocity = 0, jumping = false;
        let obstacles = [], last = performance.now(), spawn = 0, score = 0;
        let autoJump = 700, gameOver = false;
        const ground = 118, gravity = 0.55, jumpForce = -10.5;

        function jump() {
            if (gameOver) {
                obstacles = []; score = 0; spawn = 0; autoJump = 700;
                playerY = ground-32; velocity = 0; jumping = false; gameOver = false;
            }
            if (!jumping) { velocity = jumpForce; jumping = true; }
        }

        function player() {
            const x = 65, y = playerY;
            ctx.fillStyle = "#29202e"; ctx.beginPath(); ctx.arc(x+13,y+9,12,0,Math.PI*2); ctx.fill();
            ctx.fillStyle = "#ffe0df"; ctx.beginPath(); ctx.arc(x+13,y+10,8,0,Math.PI*2); ctx.fill();
            ctx.fillStyle = "#ed438f"; ctx.fillRect(x+9,y+9,2,3); ctx.fillRect(x+16,y+9,2,3);
            ctx.fillStyle = "#ff355f"; ctx.beginPath(); ctx.arc(x+4,y+1,5,0,Math.PI*2); ctx.arc(x+22,y+1,5,0,Math.PI*2); ctx.fill();
            ctx.fillStyle = "#ff477e"; ctx.beginPath(); ctx.moveTo(x+6,y+19); ctx.lineTo(x+20,y+19); ctx.lineTo(x+24,y+32); ctx.lineTo(x+2,y+32); ctx.closePath(); ctx.fill();
            ctx.fillStyle = "#fff0f5"; ctx.fillRect(x+11,y+19,5,12);
        }

        function drawObstacle(o) {
            ctx.fillStyle = "#b85bff"; ctx.fillRect(o.x, ground-23, 15, 23);
            ctx.fillStyle = "#f5d4ff"; ctx.fillRect(o.x+4, ground-18, 4, 5);
        }

        function hasCollision(o) {
            return 65 + 25 - 4 > o.x &&
                65 + 4 < o.x + 15 &&
                playerY + 32 - 3 > ground - 23;
        }

        function drawGameOver() {
            ctx.fillStyle = "rgba(12,5,15,.78)";
            ctx.fillRect(0, 0, width, height);
            ctx.textAlign = "center";
            ctx.fillStyle = "#ff75b9";
            ctx.font = "bold 19px monospace";
            ctx.fillText("GAME OVER!", width / 2, 62);
            ctx.fillStyle = "#fff";
            ctx.font = "12px monospace";
            ctx.fillText("TAP OR PRESS SPACE TO RETRY", width / 2, 85);
        }

        function frame(now) {
            const delta = Math.min(now-last, 40); last = now;
            const factor = delta / 16.67;
            if (!gameOver) {
                velocity += gravity * factor; playerY += velocity * factor;
                if (playerY >= ground-32) { playerY = ground-32; velocity = 0; jumping = false; }
                spawn += delta; autoJump += delta;
                if (spawn > 1250) { obstacles.push({x:width}); spawn = 0; }
                if (autoJump > 1900) { jump(); autoJump = 0; }
                for (const o of obstacles) {
                    o.x -= 3 * factor;
                    if (hasCollision(o)) gameOver = true;
                }
                obstacles = obstacles.filter(o => o.x > -20);
                score += factor * .12;
            }

            ctx.clearRect(0,0,width,height);
            ctx.strokeStyle = "rgba(255,100,180,.6)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0,ground); ctx.lineTo(width,ground); ctx.stroke();
            ctx.fillStyle = "#ff9dce";
            for (let i=0;i<12;i++) ctx.fillRect((i*57+score*8)%width,15+(i*19)%75,2,2);
            player(); for (const o of obstacles) drawObstacle(o);
            ctx.fillStyle = "#ffd4e9"; ctx.font = "bold 13px monospace"; ctx.textAlign = "right"; ctx.fillText("SCORE: "+Math.floor(score),width-12,19);
            if (gameOver) drawGameOver();
            setTimeout(() => frame(performance.now()), 33);
        }

        self.onmessage = event => {
            if (event.data.type === "init") { ctx = event.data.canvas.getContext("2d"); frame(performance.now()); }
            if (event.data.type === "jump") jump();
            if (event.data.type === "stop") self.close();
        };
    `;

    const blob = new Blob([workerSource], { type: "application/javascript" });
    const worker = new Worker(URL.createObjectURL(blob));
    const offscreen = canvas.transferControlToOffscreen();
    worker.postMessage({ type: "init", canvas: offscreen }, [offscreen]);

    canvas.addEventListener("pointerdown", event => {
        event.preventDefault();
        worker.postMessage({ type: "jump" });
    }, { passive: false });

    const observer = new MutationObserver(() => {
        if (document.hidden || document.getElementById("boot-overlay")?.classList.contains("boot-hidden")) {
            worker.postMessage({ type: "stop" });
            observer.disconnect();
        }
    });
    observer.observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ["class", "style"] });
})();
