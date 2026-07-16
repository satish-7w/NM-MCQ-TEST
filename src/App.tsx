import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Rocket } from 'lucide-react';

const CANVAS_WIDTH = 800;
const CANVAS_HEIGHT = 600;
const GRAVITY = 0.5;
const JUMP_STRENGTH = -8;
const OBSTACLE_WIDTH = 80;
const OBSTACLE_SPEED = 4;
const OBSTACLE_GAP = 200;

interface GameState {
  status: 'START' | 'PLAYING' | 'GAME_OVER';
  score: number;
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [gameState, setGameState] = useState<GameState>({ status: 'START', score: 0 });

  // Game logic refs to avoid dependency issues in loop
  const playerRef = useRef({ x: 100, y: 300, velocityY: 0, width: 40, height: 40 });
  const obstaclesRef = useRef<{ x: number; topHeight: number }[]>([]);
  const frameRef = useRef<number>(0);
  const scoreRef = useRef<number>(0);

  const resetGame = () => {
    playerRef.current = { x: 100, y: 300, velocityY: 0, width: 40, height: 40 };
    obstaclesRef.current = [];
    scoreRef.current = 0;
    setGameState({ status: 'PLAYING', score: 0 });
  };

  const jump = useCallback(() => {
    if (gameState.status === 'PLAYING') {
      playerRef.current.velocityY = JUMP_STRENGTH;
    } else if (gameState.status === 'START' || gameState.status === 'GAME_OVER') {
      resetGame();
    }
  }, [gameState.status]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        jump();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [jump]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    let animationId: number;

    const gameLoop = () => {
      if (gameState.status !== 'PLAYING') {
        draw(ctx);
        return;
      }

      update();
      draw(ctx);
      animationId = requestAnimationFrame(gameLoop);
    };

    const update = () => {
      const player = playerRef.current;

      // Update player
      player.velocityY += GRAVITY;
      player.y += player.velocityY;

      // Generate obstacles
      frameRef.current++;
      if (frameRef.current % 120 === 0) {
        const minHeight = 50;
        const maxHeight = CANVAS_HEIGHT - OBSTACLE_GAP - minHeight;
        const topHeight = Math.random() * (maxHeight - minHeight) + minHeight;
        obstaclesRef.current.push({ x: CANVAS_WIDTH, topHeight });
      }

      // Update obstacles
      obstaclesRef.current.forEach(obs => {
        obs.x -= OBSTACLE_SPEED;
      });

      // Remove off-screen obstacles and increase score
      if (obstaclesRef.current.length > 0 && obstaclesRef.current[0].x + OBSTACLE_WIDTH < 0) {
        obstaclesRef.current.shift();
        scoreRef.current++;
        setGameState(prev => ({ ...prev, score: scoreRef.current }));
      }

      // Collision detection
      const hitFloorOrCeiling = player.y < 0 || player.y + player.height > CANVAS_HEIGHT;

      let hitObstacle = false;
      for (const obs of obstaclesRef.current) {
        const inXRange = player.x + player.width > obs.x && player.x < obs.x + OBSTACLE_WIDTH;
        const hitTop = player.y < obs.topHeight;
        const hitBottom = player.y + player.height > obs.topHeight + OBSTACLE_GAP;

        if (inXRange && (hitTop || hitBottom)) {
          hitObstacle = true;
          break;
        }
      }

      if (hitFloorOrCeiling || hitObstacle) {
        setGameState(prev => ({ ...prev, status: 'GAME_OVER' }));
      }
    };

    const draw = (ctx: CanvasRenderingContext2D) => {
      // Clear canvas
      ctx.fillStyle = '#0f172a'; // slate-900
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      // Draw stars background
      ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
      for(let i=0; i<50; i++) {
        // pseudo random based on frame, just simple scrolling stars
        const x = (i * 73 + (gameState.status === 'PLAYING' ? -frameRef.current * 0.5 : 0)) % CANVAS_WIDTH;
        const y = (i * 131) % CANVAS_HEIGHT;
        const adjustedX = x < 0 ? x + CANVAS_WIDTH : x;
        ctx.fillRect(adjustedX, y, 2, 2);
      }

      const player = playerRef.current;

      // Draw obstacles (Asteroids/Pipes)
      ctx.fillStyle = '#64748b'; // slate-500
      obstaclesRef.current.forEach(obs => {
        // Top obstacle
        ctx.fillRect(obs.x, 0, OBSTACLE_WIDTH, obs.topHeight);
        // Bottom obstacle
        ctx.fillRect(obs.x, obs.topHeight + OBSTACLE_GAP, OBSTACLE_WIDTH, CANVAS_HEIGHT - obs.topHeight - OBSTACLE_GAP);

        // Add some detail to pipes
        ctx.fillStyle = '#475569'; // slate-600
        ctx.fillRect(obs.x - 5, obs.topHeight - 20, OBSTACLE_WIDTH + 10, 20);
        ctx.fillRect(obs.x - 5, obs.topHeight + OBSTACLE_GAP, OBSTACLE_WIDTH + 10, 20);
        ctx.fillStyle = '#64748b'; // Reset
      });

      // Draw player (Simple rocket shape)
      ctx.save();
      ctx.translate(player.x + player.width/2, player.y + player.height/2);
      // rotate based on velocity
      ctx.rotate(Math.min(Math.max(player.velocityY * 0.05, -0.5), 0.5));

      // Rocket body
      ctx.fillStyle = '#ef4444'; // red-500
      ctx.beginPath();
      ctx.moveTo(player.width/2, 0); // nose
      ctx.lineTo(-player.width/2, -player.height/2); // top fin
      ctx.lineTo(-player.width/2 + 10, 0); // back
      ctx.lineTo(-player.width/2, player.height/2); // bottom fin
      ctx.closePath();
      ctx.fill();

      // Window
      ctx.fillStyle = '#60a5fa'; // blue-400
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();

      // Flame
      if (gameState.status === 'PLAYING') {
         ctx.fillStyle = '#fbbf24'; // amber-400
         ctx.beginPath();
         ctx.moveTo(-player.width/2 + 10, 0);
         ctx.lineTo(-player.width/2 - 10 - Math.random() * 10, -5);
         ctx.lineTo(-player.width/2 - 20 - Math.random() * 15, 0);
         ctx.lineTo(-player.width/2 - 10 - Math.random() * 10, 5);
         ctx.closePath();
         ctx.fill();
      }

      ctx.restore();
    };

    if (gameState.status === 'PLAYING') {
       animationId = requestAnimationFrame(gameLoop);
    } else {
       draw(ctx); // initial draw
    }

    return () => cancelAnimationFrame(animationId);
  }, [gameState.status]);

  return (
    <div
      className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4"
      onClick={jump}
    >
      <div className="relative max-w-full">
        <canvas
          ref={canvasRef}
          width={CANVAS_WIDTH}
          height={CANVAS_HEIGHT}
          className="bg-slate-900 rounded-lg shadow-2xl border-4 border-slate-800 w-full max-w-[800px] h-auto cursor-pointer"
        />

        {gameState.status === 'START' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/60 rounded-lg text-white">
            <h1 className="text-4xl font-bold mb-4 text-red-500 flex items-center gap-2">
              <Rocket size={40} className="text-red-500" />
              Rocket Dash
            </h1>
            <p className="text-xl mb-6">Press SPACE or Click to Start/Jump</p>
            <button
              className="px-6 py-3 bg-red-600 hover:bg-red-700 text-white font-bold rounded-full transition-colors"
              onClick={(e) => { e.stopPropagation(); jump(); }}
            >
              Start Game
            </button>
          </div>
        )}

        {gameState.status === 'GAME_OVER' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/60 rounded-lg text-white">
            <h1 className="text-4xl font-bold mb-2 text-red-500">Game Over!</h1>
            <p className="text-2xl mb-6">Score: {gameState.score}</p>
            <button
              className="px-6 py-3 bg-red-600 hover:bg-red-700 text-white font-bold rounded-full transition-colors"
              onClick={(e) => { e.stopPropagation(); jump(); }}
            >
              Play Again
            </button>
          </div>
        )}

        {gameState.status === 'PLAYING' && (
          <div className="absolute top-4 left-4 text-white font-bold text-2xl drop-shadow-md">
            Score: {gameState.score}
          </div>
        )}
      </div>
      <p className="text-slate-500 mt-4 text-sm text-center">
        Use spacebar or tap/click screen to control the rocket. <br/> Avoid the space debris!
      </p>
    </div>
  );
}
