import { useRef, useEffect, useCallback } from 'react';

// Logical game dimensions (all game logic runs at this resolution)
const BASE_W = 400;
const BASE_H = 600;

const STATE = { WAITING: 0, PLAYING: 1, DEAD: 2 };
const PIPE_WIDTH = 60;

function getDifficulty(score) {
  const level = Math.floor(score / 5);
  const gap = Math.max(115, 220 - level * 10);
  const speed = Math.min(5.5, 1.8 + level * 0.25);
  const interval = Math.max(65, 130 - level * 6);
  return { gap, speed, interval };
}

function createBird() {
  return {
    x: 90,
    y: BASE_H / 2,
    r: 16,
    vy: 0,
    gravity: 0.45,
    jumpPower: -8.5,
    rotation: 0,
  };
}

function resetBird(bird) {
  bird.y = BASE_H / 2;
  bird.vy = 0;
  bird.rotation = 0;
}

function updateBird(bird) {
  bird.vy += bird.gravity;
  bird.y += bird.vy;
  bird.rotation = Math.min(Math.PI / 4, Math.max(-Math.PI / 4, bird.vy * 0.08));
}

function birdHitBox(bird) {
  return {
    x: bird.x - bird.r + 3,
    y: bird.y - bird.r + 3,
    w: (bird.r - 3) * 2,
    h: (bird.r - 3) * 2,
  };
}

function drawBird(ctx, bird) {
  ctx.save();
  ctx.translate(bird.x, bird.y);
  ctx.rotate(bird.rotation);

  // Body
  ctx.beginPath();
  ctx.arc(0, 0, bird.r, 0, Math.PI * 2);
  ctx.fillStyle = '#f5c518';
  ctx.fill();
  ctx.strokeStyle = '#d4a017';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Wing
  ctx.beginPath();
  ctx.ellipse(-4, 4, 10, 5, -0.3, 0, Math.PI * 2);
  ctx.fillStyle = '#e8a000';
  ctx.fill();

  // Eye
  ctx.beginPath();
  ctx.arc(7, -4, 5, 0, Math.PI * 2);
  ctx.fillStyle = '#fff';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(8, -4, 2.5, 0, Math.PI * 2);
  ctx.fillStyle = '#1a1a2e';
  ctx.fill();

  // Beak
  ctx.beginPath();
  ctx.moveTo(12, 0);
  ctx.lineTo(20, -2);
  ctx.lineTo(20, 4);
  ctx.closePath();
  ctx.fillStyle = '#ff7043';
  ctx.fill();

  ctx.restore();
}

function spawnPipe(pipes, score) {
  const { gap } = getDifficulty(score);
  const minTop = 60;
  const maxTop = BASE_H - gap - 80;
  const topH = Math.random() * (maxTop - minTop) + minTop;
  pipes.push({ x: BASE_W + 10, topH, gap, scored: false });
}

function drawPipe(ctx, p) {
  const x = p.x;
  const tw = PIPE_WIDTH;
  const capH = 20;
  const capW = tw + 10;
  const capX = x - 5;

  // Top pipe body
  const grad1 = ctx.createLinearGradient(x, 0, x + tw, 0);
  grad1.addColorStop(0, '#4caf50');
  grad1.addColorStop(0.5, '#81c784');
  grad1.addColorStop(1, '#388e3c');
  ctx.fillStyle = grad1;
  ctx.fillRect(x, 0, tw, p.topH - capH);

  // Top pipe cap
  const grad2 = ctx.createLinearGradient(capX, 0, capX + capW, 0);
  grad2.addColorStop(0, '#43a047');
  grad2.addColorStop(0.5, '#a5d6a7');
  grad2.addColorStop(1, '#2e7d32');
  ctx.fillStyle = grad2;
  ctx.fillRect(capX, p.topH - capH, capW, capH);

  // Bottom pipe body
  const botY = p.topH + p.gap;
  ctx.fillStyle = grad1;
  ctx.fillRect(x, botY + capH, tw, BASE_H - botY - capH);

  // Bottom pipe cap
  ctx.fillStyle = grad2;
  ctx.fillRect(capX, botY, capW, capH);

  // Pipe outlines
  ctx.strokeStyle = '#1b5e20';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(capX, p.topH - capH, capW, capH);
  ctx.strokeRect(x, 0, tw, p.topH - capH);
  ctx.strokeRect(capX, botY, capW, capH);
  ctx.strokeRect(x, botY + capH, tw, BASE_H - botY - capH);
}

function checkCollisions(bird, pipes) {
  const b = birdHitBox(bird);

  if (bird.y + bird.r > BASE_H - 30 || bird.y - bird.r < 0) return true;

  for (const p of pipes) {
    const capX = p.x - 5;
    const capW = PIPE_WIDTH + 10;
    const botCapY = p.topH + p.gap;

    if (b.x < capX + capW && b.x + b.w > capX && b.y < p.topH && b.y + b.h > 0)
      return true;
    if (b.x < capX + capW && b.x + b.w > capX && b.y < BASE_H && b.y + b.h > botCapY)
      return true;
  }
  return false;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawCloud(ctx, x, y, w) {
  ctx.beginPath();
  ctx.arc(x, y, w * 0.35, 0, Math.PI * 2);
  ctx.arc(x + w * 0.3, y - w * 0.1, w * 0.28, 0, Math.PI * 2);
  ctx.arc(x + w * 0.6, y, w * 0.32, 0, Math.PI * 2);
  ctx.arc(x + w * 0.3, y + w * 0.1, w * 0.25, 0, Math.PI * 2);
  ctx.fill();
}

function createClouds() {
  return Array.from({ length: 5 }, () => ({
    x: Math.random() * BASE_W,
    y: Math.random() * (BASE_H * 0.4),
    w: Math.random() * 60 + 40,
    speed: Math.random() * 0.3 + 0.1,
  }));
}

function drawBackground(ctx, clouds, isPlaying) {
  const sky = ctx.createLinearGradient(0, 0, 0, BASE_H);
  sky.addColorStop(0, '#87ceeb');
  sky.addColorStop(1, '#b0e2ff');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, BASE_W, BASE_H);

  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (const c of clouds) {
    drawCloud(ctx, c.x, c.y, c.w);
    if (isPlaying) {
      c.x -= c.speed;
      if (c.x + c.w < 0) {
        c.x = BASE_W + c.w;
        c.y = Math.random() * (BASE_H * 0.35);
      }
    }
  }

  const ground = ctx.createLinearGradient(0, BASE_H - 30, 0, BASE_H);
  ground.addColorStop(0, '#8bc34a');
  ground.addColorStop(0.3, '#558b2f');
  ground.addColorStop(1, '#33691e');
  ctx.fillStyle = ground;
  ctx.fillRect(0, BASE_H - 30, BASE_W, 30);

  ctx.fillStyle = '#7cb342';
  ctx.fillRect(0, BASE_H - 30, BASE_W, 5);
}

function drawScore(ctx, score) {
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = '#333';
  ctx.lineWidth = 3;
  ctx.font = 'bold 40px Arial';
  ctx.textAlign = 'center';
  ctx.strokeText(score, BASE_W / 2, 60);
  ctx.fillText(score, BASE_W / 2, 60);
}

function drawOverlay(ctx, title, sub1, sub2, buttonText) {
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(0, 0, BASE_W, BASE_H);

  ctx.textAlign = 'center';

  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  roundRect(ctx, BASE_W / 2 - 140, BASE_H / 2 - 110, 280, 220, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.3)';
  ctx.lineWidth = 2;
  roundRect(ctx, BASE_W / 2 - 140, BASE_H / 2 - 110, 280, 220, 18);
  ctx.stroke();

  ctx.fillStyle = '#fff';
  ctx.font = 'bold 38px Arial';
  ctx.fillText(title, BASE_W / 2, BASE_H / 2 - 55);

  ctx.font = '20px Arial';
  ctx.fillStyle = '#ffe082';
  ctx.fillText(sub1, BASE_W / 2, BASE_H / 2);

  ctx.font = '16px Arial';
  ctx.fillStyle = '#b2dfdb';
  ctx.fillText(sub2, BASE_W / 2, BASE_H / 2 + 35);

  ctx.fillStyle = '#e94560';
  roundRect(ctx, BASE_W / 2 - 90, BASE_H / 2 + 60, 180, 44, 22);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 18px Arial';
  ctx.fillText(buttonText, BASE_W / 2, BASE_H / 2 + 88);
}

export default function FlappyBird() {
  const canvasRef = useRef(null);
  const gameRef = useRef(null);

  const getScale = useCallback(() => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const scaleX = vw / BASE_W;
    const scaleY = vh / BASE_H;
    return Math.min(scaleX, scaleY);
  }, []);

  const resizeCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const scale = getScale();
    canvas.style.width = `${BASE_W * scale}px`;
    canvas.style.height = `${BASE_H * scale}px`;
  }, [getScale]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');

    // Initialize game state
    gameRef.current = {
      state: STATE.WAITING,
      score: 0,
      bestScore: 0,
      bird: createBird(),
      pipes: [],
      pipeTimer: 0,
      clouds: createClouds(),
    };

    const game = gameRef.current;

    // Responsive sizing
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    function handleInput() {
      if (game.state === STATE.WAITING) {
        game.state = STATE.PLAYING;
        game.bird.vy = game.bird.jumpPower;
      } else if (game.state === STATE.PLAYING) {
        game.bird.vy = game.bird.jumpPower;
      } else if (game.state === STATE.DEAD) {
        resetBird(game.bird);
        game.pipes = [];
        game.pipeTimer = 0;
        game.score = 0;
        game.state = STATE.PLAYING;
        game.bird.vy = game.bird.jumpPower;
      }
    }

    function handleClick(e) {
      e.preventDefault();
      handleInput();
    }

    function handleKeyDown(e) {
      if (e.code === 'Space' || e.code === 'ArrowUp') {
        e.preventDefault();
        handleInput();
      }
    }

    function handleTouchStart(e) {
      e.preventDefault();
      handleInput();
    }

    canvas.addEventListener('click', handleClick);
    canvas.addEventListener('touchstart', handleTouchStart, { passive: false });
    document.addEventListener('keydown', handleKeyDown);

    let animFrame;

    function gameLoop() {
      drawBackground(ctx, game.clouds, game.state === STATE.PLAYING);

      if (game.state === STATE.PLAYING) {
        updateBird(game.bird);

        // Update pipes
        const { speed, interval } = getDifficulty(game.score);
        game.pipeTimer++;
        if (game.pipeTimer >= interval) {
          spawnPipe(game.pipes, game.score);
          game.pipeTimer = 0;
        }
        for (const p of game.pipes) {
          p.x -= speed;
          if (!p.scored && p.x + PIPE_WIDTH < game.bird.x) {
            p.scored = true;
            game.score++;
          }
        }
        game.pipes = game.pipes.filter((p) => p.x + PIPE_WIDTH > -10);

        if (checkCollisions(game.bird, game.pipes)) {
          game.state = STATE.DEAD;
          if (game.score > game.bestScore) game.bestScore = game.score;
        }
      }

      for (const p of game.pipes) drawPipe(ctx, p);
      drawBird(ctx, game.bird);

      if (game.state === STATE.PLAYING || game.state === STATE.DEAD) {
        drawScore(ctx, game.score);
      }

      if (game.state === STATE.WAITING) {
        drawOverlay(
          ctx,
          '\uD83D\uDC26 Flappy Bird',
          'Clique ou pressione Espa\u00E7o',
          'para come\u00E7ar',
          'JOGAR'
        );
      } else if (game.state === STATE.DEAD) {
        drawOverlay(
          ctx,
          'Game Over',
          `Pontua\u00E7\u00E3o: ${game.score}  |  Recorde: ${game.bestScore}`,
          'Clique ou pressione Espa\u00E7o para jogar novamente',
          'JOGAR NOVAMENTE'
        );
      }

      animFrame = requestAnimationFrame(gameLoop);
    }

    animFrame = requestAnimationFrame(gameLoop);

    return () => {
      cancelAnimationFrame(animFrame);
      canvas.removeEventListener('click', handleClick);
      canvas.removeEventListener('touchstart', handleTouchStart);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', resizeCanvas);
    };
  }, [resizeCanvas]);

  return (
    <div className="game-container">
      <canvas
        ref={canvasRef}
        className="game-canvas"
        width={BASE_W}
        height={BASE_H}
      />
    </div>
  );
}
