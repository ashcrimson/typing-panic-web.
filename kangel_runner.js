(() => {
    "use strict";

    const panel = document.getElementById("boot-panel");
    const overlay = document.getElementById("boot-overlay");
    const footer = panel && panel.querySelector(".boot-footer");
    if (!panel || !overlay || !footer) return;

    const WIDTH = 560;
    const HEIGHT = 145;
    const GROUND = 118;
    const canvas = document.createElement("canvas");

    canvas.id = "kangel-runner";
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    canvas.setAttribute("aria-label", "KAngel runner");
    canvas.style.cssText = "display:block;width:100%;height:145px;margin:18px auto 10px;background:rgba(255,40,145,.06);border-top:1px solid rgba(255,77,168,.25);border-bottom:1px solid rgba(255,77,168,.25);touch-action:none;cursor:pointer";
    panel.style.pointerEvents = "auto";
    panel.insertBefore(canvas, footer);

    const canUseWorker =
        typeof Worker !== "undefined" &&
        typeof OffscreenCanvas !== "undefined" &&
        typeof canvas.transferControlToOffscreen === "function";

    function drawPlayer(ctx, y) {
        const x = 65;
        ctx.fillStyle = "#29202e"; ctx.beginPath(); ctx.arc(x+13,y+9,12,0,Math.PI*2); ctx.fill();
        ctx.fillStyle = "#ffe0df"; ctx.beginPath(); ctx.arc(x+13,y+10,8,0,Math.PI*2); ctx.fill();
        ctx.fillStyle = "#ed438f"; ctx.fillRect(x+9,y+9,2,3); ctx.fillRect(x+16,y+9,2,3);
        ctx.fillStyle = "#ff355f"; ctx.beginPath(); ctx.arc(x+4,y+1,5,0,Math.PI*2); ctx.arc(x+22,y+1,5,0,Math.PI*2); ctx.fill();
        ctx.fillStyle = "#ff477e"; ctx.beginPath(); ctx.moveTo(x+6,y+19); ctx.lineTo(x+20,y+19); ctx.lineTo(x+24,y+32); ctx.lineTo(x+2,y+32); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#fff0f5"; ctx.fillRect(x+11,y+19,5,12);
    }

    function drawObstacle(ctx, obstacle) {
        ctx.fillStyle = "#b85bff"; ctx.fillRect(obstacle.x, GROUND-23, 15, 23);
        ctx.fillStyle = "#f5d4ff"; ctx.fillRect(obstacle.x+4, GROUND-18, 4, 5);
    }

    function drawScene(ctx, state) {
        ctx.clearRect(0, 0, WIDTH, HEIGHT);
        ctx.strokeStyle = "rgba(255,100,180,.6)"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(0, GROUND); ctx.lineTo(WIDTH, GROUND); ctx.stroke();
        ctx.fillStyle = "#ff9dce";
        for (let i = 0; i < 12; i++) ctx.fillRect((i*57+state.score*8)%WIDTH, 15+(i*19)%75, 2, 2);
        drawPlayer(ctx, state.playerY);
        for (const obstacle of state.obstacles) drawObstacle(ctx, obstacle);
        ctx.fillStyle = "#ffd4e9"; ctx.font = "bold 13px monospace"; ctx.textAlign = "right";
        ctx.fillText("SCORE: " + Math.floor(state.score), WIDTH-12, 19);
        if (state.gameOver) {
            ctx.fillStyle = "rgba(12,5,15,.78)"; ctx.fillRect(0,0,WIDTH,HEIGHT);
            ctx.textAlign = "center"; ctx.fillStyle = "#ff75b9"; ctx.font = "bold 19px monospace";
            ctx.fillText("GAME OVER!", WIDTH/2, 62);
            ctx.fillStyle = "#fff"; ctx.font = "12px monospace";
            ctx.fillText("TAP OR PRESS SPACE TO RETRY", WIDTH/2, 85);
        } else if (state.score < 5) {
            ctx.textAlign = "center"; ctx.fillStyle = "#eeb9d4"; ctx.font = "11px monospace";
            ctx.fillText("TAP OR PRESS SPACE TO JUMP!", WIDTH/2, 35);
        }
    }

    function updateState(state, delta) {
        if (state.gameOver) return;
        const factor = delta / 16.67;
        state.velocity += .55 * factor;
        state.playerY += state.velocity * factor;
        if (state.playerY >= GROUND-32) {
            state.playerY = GROUND-32; state.velocity = 0; state.jumping = false;
        }
        state.spawn += delta; state.autoJump += delta;
        if (state.spawn > 1250) { state.obstacles.push({ x: WIDTH }); state.spawn = 0; }
        if (state.autoJump > 1900) { jumpState(state); state.autoJump = 0; }
        for (const obstacle of state.obstacles) {
            obstacle.x -= 3 * factor;
            if (65+25-4 > obstacle.x && 65+4 < obstacle.x+15 && state.playerY+32-3 > GROUND-23) state.gameOver = true;
        }
        state.obstacles = state.obstacles.filter(obstacle => obstacle.x > -20);
        state.score += factor * .12;
    }

    function restartState(state) {
        state.playerY = GROUND-32; state.velocity = 0; state.jumping = false;
        state.obstacles = []; state.score = 0; state.spawn = 0; state.autoJump = 700; state.gameOver = false;
    }

    function jumpState(state) {
        if (state.gameOver) restartState(state);
        if (!state.jumping) { state.velocity = -10.5; state.jumping = true; }
    }

    function inputJump(sendToWorker, state) {
        if (sendToWorker) sendToWorker();
        else jumpState(state);
    }

    const fallbackState = { playerY: GROUND-32, velocity: 0, jumping: false, obstacles: [], score: 0, spawn: 0, autoJump: 700, gameOver: false };
    let fallbackAnimation = 0;
    let worker = null;

    const workerSource = `
        "use strict";
        let ctx, state = { playerY:${GROUND-32}, velocity:0, jumping:false, obstacles:[], score:0, spawn:0, autoJump:700, gameOver:false };
        const W=${WIDTH}, G=${GROUND};
        function restart(){state.playerY=G-32;state.velocity=0;state.jumping=false;state.obstacles=[];state.score=0;state.spawn=0;state.autoJump=700;state.gameOver=false;}
        function jump(){if(state.gameOver)restart();if(!state.jumping){state.velocity=-10.5;state.jumping=true;}}
        function player(){const x=65,y=state.playerY;ctx.fillStyle="#29202e";ctx.beginPath();ctx.arc(x+13,y+9,12,0,Math.PI*2);ctx.fill();ctx.fillStyle="#ffe0df";ctx.beginPath();ctx.arc(x+13,y+10,8,0,Math.PI*2);ctx.fill();ctx.fillStyle="#ed438f";ctx.fillRect(x+9,y+9,2,3);ctx.fillRect(x+16,y+9,2,3);ctx.fillStyle="#ff355f";ctx.beginPath();ctx.arc(x+4,y+1,5,0,Math.PI*2);ctx.arc(x+22,y+1,5,0,Math.PI*2);ctx.fill();ctx.fillStyle="#ff477e";ctx.beginPath();ctx.moveTo(x+6,y+19);ctx.lineTo(x+20,y+19);ctx.lineTo(x+24,y+32);ctx.lineTo(x+2,y+32);ctx.closePath();ctx.fill();ctx.fillStyle="#fff0f5";ctx.fillRect(x+11,y+19,5,12);}
        function frame(now){const delta=Math.min(now-last,40);last=now;if(!state.gameOver){const f=delta/16.67;state.velocity+=.55*f;state.playerY+=state.velocity*f;if(state.playerY>=G-32){state.playerY=G-32;state.velocity=0;state.jumping=false;}state.spawn+=delta;state.autoJump+=delta;if(state.spawn>1250){state.obstacles.push({x:W});state.spawn=0;}if(state.autoJump>1900){jump();state.autoJump=0;}for(const o of state.obstacles){o.x-=3*f;if(65+25-4>o.x&&65+4<o.x+15&&state.playerY+32-3>G-23)state.gameOver=true;}state.obstacles=state.obstacles.filter(o=>o.x>-20);state.score+=f*.12;}ctx.clearRect(0,0,W,${HEIGHT});ctx.strokeStyle="rgba(255,100,180,.6)";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,G);ctx.lineTo(W,G);ctx.stroke();ctx.fillStyle="#ff9dce";for(let i=0;i<12;i++)ctx.fillRect((i*57+state.score*8)%W,15+(i*19)%75,2,2);player();for(const o of state.obstacles){ctx.fillStyle="#b85bff";ctx.fillRect(o.x,G-23,15,23);ctx.fillStyle="#f5d4ff";ctx.fillRect(o.x+4,G-18,4,5);}ctx.fillStyle="#ffd4e9";ctx.font="bold 13px monospace";ctx.textAlign="right";ctx.fillText("SCORE: "+Math.floor(state.score),W-12,19);if(state.gameOver){ctx.fillStyle="rgba(12,5,15,.78)";ctx.fillRect(0,0,W,${HEIGHT});ctx.textAlign="center";ctx.fillStyle="#ff75b9";ctx.font="bold 19px monospace";ctx.fillText("GAME OVER!",W/2,62);ctx.fillStyle="#fff";ctx.font="12px monospace";ctx.fillText("TAP OR PRESS SPACE TO RETRY",W/2,85);}else if(state.score<5){ctx.textAlign="center";ctx.fillStyle="#eeb9d4";ctx.font="11px monospace";ctx.fillText("TAP OR PRESS SPACE TO JUMP!",W/2,35);}setTimeout(()=>frame(performance.now()),33);}
        let last=performance.now();self.onmessage=e=>{if(e.data.type==="init"){ctx=e.data.canvas.getContext("2d");frame(performance.now());}else if(e.data.type==="jump")jump();else if(e.data.type==="stop")self.close();};
    `;

    if (canUseWorker) {
        try {
            worker = new Worker(URL.createObjectURL(new Blob([workerSource], { type: "application/javascript" })));
            const offscreen = canvas.transferControlToOffscreen();
            worker.postMessage({ type: "init", canvas: offscreen }, [offscreen]);
        } catch (_) {
            worker = null;
        }
    }

    if (!worker) {
        const ctx = canvas.getContext("2d");
        let last = performance.now();
        const fallbackLoop = now => {
            if (overlay.classList.contains("boot-hidden")) { cancelAnimationFrame(fallbackAnimation); return; }
            const delta = Math.min(now-last, 40); last = now;
            updateState(fallbackState, delta); drawScene(ctx, fallbackState);
            fallbackAnimation = requestAnimationFrame(fallbackLoop);
        };
        fallbackAnimation = requestAnimationFrame(fallbackLoop);
    }

    function jump() { inputJump(worker ? () => worker.postMessage({ type: "jump" }) : null, fallbackState); }
    canvas.addEventListener("pointerdown", event => { event.preventDefault(); jump(); }, { passive: false });
    window.addEventListener("keydown", event => {
        if (!overlay.classList.contains("boot-hidden") && (event.code === "Space" || event.code === "ArrowUp")) { event.preventDefault(); jump(); }
    });

    const observer = new MutationObserver(() => {
        if (document.hidden || overlay.classList.contains("boot-hidden")) {
            if (worker) worker.postMessage({ type: "stop" });
            observer.disconnect();
        }
    });
    observer.observe(overlay, { attributes: true, attributeFilter: ["class"] });
})();


