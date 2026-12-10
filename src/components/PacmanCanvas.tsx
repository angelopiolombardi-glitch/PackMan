import React, { useEffect, useRef } from 'react';
import {
  buildCampusPellets,
  buildCampusWorld,
  CAMPUS_MAX,
  CAMPUS_MIN,
  CampusWorldData,
  isPointInBuilding,
  ROAD_X,
  ROAD_Y,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from '../game/campusMap';
import { PROFESSOR_ROSTER } from '../game/levels';
import { soundEngine } from '../game/sound';
import {
  BonusItem,
  CampusPellet,
  CampusProfessor,
  FloatingScore,
  GameScreenState,
  LevelConfig,
} from '../game/types';

interface PacmanCanvasProps {
  level: LevelConfig;
  screenState: GameScreenState;
  resetSignal: number;
  inputVectorRef: React.MutableRefObject<{ x: number; y: number }>;
  onScoreChange: (delta: number) => void;
  onLivesChange: (delta: number) => void;
  onLevelClear: () => void;
  onCaught: () => void;
  onFrightChange: (remainingSec: number) => void;
  onDotsChange: (remaining: number, total: number) => void;
  onZoneChange: (zoneName: string) => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
}

interface TireMark {
  x: number;
  y: number;
  alpha: number;
}

function normalizeAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function getZoneLabel(x: number, y: number): string {
  if (x < 1350 && y < 1350) return 'Biblioteca';
  if (x >= 1350 && x < 2050 && y < 1350) return 'Segreteria & Presidenza';
  if (x >= 2050 && x < 2750 && y < 1350) return 'Aula Magna';
  if (x >= 2750 && y < 1350) return 'Magazzino';
  if (x < 1350 && y >= 1350 && y < 2050) return 'Lab Informatica';
  if (x >= 1350 && x < 2050 && y >= 1350 && y < 2050) return 'Lab Linguistico';
  if (x >= 2750 && y >= 1350 && y < 2050) return 'Parcheggio Docenti';
  if (x < 1350 && y >= 2050 && y < 2750) return 'Mensa & Bar';
  if (x >= 1350 && x < 2050 && y >= 2050 && y < 2750) return 'Cortile Ricreazione';
  if (x >= 2750 && y >= 2050 && y < 2750) return 'Parcheggio Scuolabus';
  if (y >= 2750 && x >= 2750) return 'Palestra';
  if (y >= 2750) return 'Campi Sportivi & Giardino';
  return 'Viali del Campus';
}

export const PacmanCanvas: React.FC<PacmanCanvasProps> = ({
  level,
  screenState,
  resetSignal,
  inputVectorRef,
  onScoreChange,
  onLivesChange,
  onLevelClear,
  onCaught,
  onFrightChange,
  onDotsChange,
  onZoneChange,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const screenStateRef = useRef(screenState);
  screenStateRef.current = screenState;

  const callbacksRef = useRef({
    onScoreChange,
    onLivesChange,
    onLevelClear,
    onCaught,
    onFrightChange,
    onDotsChange,
    onZoneChange,
  });
  callbacksRef.current = {
    onScoreChange,
    onLivesChange,
    onLevelClear,
    onCaught,
    onFrightChange,
    onDotsChange,
    onZoneChange,
  };

  const simRef = useRef<{
    world: CampusWorldData;
    pellets: CampusPellet[];
    totalPellets: number;
    remainingPellets: number;
    car: {
      x: number;
      y: number;
      vx: number;
      vy: number;
      speed: number;
      angle: number;
    };
    camera: { x: number; y: number };
    professors: CampusProfessor[];
    frightTimer: number;
    eatCombo: number;
    modeTimer: number;
    globalMode: 'SCATTER' | 'CHASE';
    bonus: BonusItem;
    bonusSpawnedCount: number;
    floatingScores: FloatingScore[];
    nextFloatId: number;
    particles: Particle[];
    tireMarks: TireMark[];
    caughtAnimTimer: number;
    lastZone: string;
  } | null>(null);

  const createProfessorsForWorld = (world: CampusWorldData): CampusProfessor[] => {
    const houseNode = world.nodes[world.houseNodeId];
    const startTargets = [6, 8, 2, 12]; // surrounding road intersections
    return level.professors.map((id, idx) => {
      const cfg = PROFESSOR_ROSTER[id];
      const offsetX = (idx - (level.professors.length - 1) / 2) * 38;
      const targetId = startTargets[idx % startTargets.length];
      return {
        id,
        name: cfg.name,
        color: cfg.color,
        accentColor: cfg.accentColor,
        x: houseNode.x + offsetX,
        y: houseNode.y,
        angle: Math.PI / 2,
        currentNodeId: world.houseNodeId,
        targetNodeId: idx === 0 ? world.houseExitNodeId : targetId,
        prevNodeId: world.houseNodeId,
        mode: 'CHASE',
        releaseTimer: idx === 0 ? 0.2 : idx * 2.0,
        inHouse: idx > 0,
        scatterNodeId: cfg.scatterNodeId,
      };
    });
  };

  // Initialize / reset full level
  useEffect(() => {
    const world = buildCampusWorld();
    const pellets = buildCampusPellets(world);
    const total = pellets.length;

    simRef.current = {
      world,
      pellets,
      totalPellets: total,
      remainingPellets: total,
      car: {
        x: world.studentSpawn.x,
        y: world.studentSpawn.y,
        vx: 0,
        vy: 0,
        speed: 0,
        angle: world.studentSpawn.angle,
      },
      camera: {
        x: world.studentSpawn.x,
        y: world.studentSpawn.y,
      },
      professors: createProfessorsForWorld(world),
      frightTimer: 0,
      eatCombo: 0,
      modeTimer: 0,
      globalMode: 'SCATTER',
      bonus: {
        active: false,
        x: 2050,
        y: 2050,
        timer: 0,
        label: 'Merenda',
        points: 300,
        emoji: '🥐',
      },
      bonusSpawnedCount: 0,
      floatingScores: [],
      nextFloatId: 1,
      particles: [],
      tireMarks: [],
      caughtAnimTimer: 0,
      lastZone: getZoneLabel(world.studentSpawn.x, world.studentSpawn.y),
    };

    callbacksRef.current.onFrightChange(0);
    callbacksRef.current.onDotsChange(total, total);
    callbacksRef.current.onZoneChange(simRef.current.lastZone);
  }, [level, resetSignal]);

  // Respawn positions after being caught (keep collected dots)
  useEffect(() => {
    if (screenState === 'READY' && simRef.current && simRef.current.caughtAnimTimer > 0) {
      const sim = simRef.current;
      sim.caughtAnimTimer = 0;
      sim.car = {
        x: sim.world.studentSpawn.x,
        y: sim.world.studentSpawn.y,
        vx: 0,
        vy: 0,
        speed: 0,
        angle: sim.world.studentSpawn.angle,
      };
      sim.camera.x = sim.car.x;
      sim.camera.y = sim.car.y;
      sim.frightTimer = 0;
      sim.professors = createProfessorsForWorld(sim.world);
      callbacksRef.current.onFrightChange(0);
    }
  }, [screenState, level]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let lastTime = performance.now();

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = parent.getBoundingClientRect();
      canvas.width = Math.max(300, Math.floor(rect.width * dpr));
      canvas.height = Math.max(300, Math.floor(rect.height * dpr));
    };

    resize();
    window.addEventListener('resize', resize);

    const addFloatingScore = (x: number, y: number, text: string, color: string) => {
      const sim = simRef.current;
      if (!sim) return;
      sim.floatingScores.push({
        id: sim.nextFloatId++,
        x,
        y,
        text,
        color,
        life: 1.1,
      });
    };

    const updateCar = (dt: number) => {
      const sim = simRef.current;
      if (!sim) return;
      const car = sim.car;
      const ix = inputVectorRef.current.x;
      const iy = inputVectorRef.current.y;
      const mag = Math.hypot(ix, iy);

      const boostMult = sim.frightTimer > 0 ? 1.12 : 1.0;
      const maxSpd = level.carMaxSpeed * boostMult;

      if (mag > 0.12) {
        const desiredAngle = Math.atan2(iy, ix);
        const diff = normalizeAngle(desiredAngle - car.angle);
        const turnRate = 9.0;
        car.angle += Math.sign(diff) * Math.min(Math.abs(diff), turnRate * dt);

        const targetSpeed = maxSpd * Math.min(1, mag);
        car.speed += (targetSpeed - car.speed) * Math.min(1, dt * 8.5);

        // Tire marks & smoke on sharp turn
        if (Math.abs(diff) > 0.45 && car.speed > 200) {
          sim.tireMarks.push({
            x: car.x - Math.cos(car.angle) * 18,
            y: car.y - Math.sin(car.angle) * 18,
            alpha: 0.42,
          });
          if (Math.random() > 0.45) {
            sim.particles.push({
              x: car.x - Math.cos(car.angle) * 22,
              y: car.y - Math.sin(car.angle) * 22,
              vx: (Math.random() - 0.5) * 35,
              vy: (Math.random() - 0.5) * 35,
              size: 6 + Math.random() * 5,
              color: 'rgba(220, 220, 235, 0.3)',
              life: 0.4,
            });
          }
        }
      } else {
        car.speed *= Math.pow(0.04, dt);
        if (Math.abs(car.speed) < 5) car.speed = 0;
      }

      const targetVx = Math.cos(car.angle) * car.speed;
      const targetVy = Math.sin(car.angle) * car.speed;
      car.vx += (targetVx - car.vx) * Math.min(1, dt * 11);
      car.vy += (targetVy - car.vy) * Math.min(1, dt * 11);

      const nx = car.x + car.vx * dt;
      const ny = car.y + car.vy * dt;

      if (!isPointInBuilding(sim.world.buildings, nx, car.y, 22) && nx > CAMPUS_MIN + 24 && nx < CAMPUS_MAX - 24) {
        car.x = nx;
      } else {
        car.vx *= -0.2;
      }

      if (!isPointInBuilding(sim.world.buildings, car.x, ny, 22) && ny > CAMPUS_MIN + 24 && ny < CAMPUS_MAX - 24) {
        car.y = ny;
      } else {
        car.vy *= -0.2;
      }

      if (sim.tireMarks.length > 200) {
        sim.tireMarks.splice(0, sim.tireMarks.length - 200);
      }

      // Camera lead smoothly follows student's car
      const camTargetX = car.x + Math.cos(car.angle) * (car.speed * 0.22);
      const camTargetY = car.y + Math.sin(car.angle) * (car.speed * 0.22);
      sim.camera.x += (camTargetX - sim.camera.x) * Math.min(1, dt * 7.5);
      sim.camera.y += (camTargetY - sim.camera.y) * Math.min(1, dt * 7.5);

      // Update district name
      const zone = getZoneLabel(car.x, car.y);
      if (zone !== sim.lastZone) {
        sim.lastZone = zone;
        callbacksRef.current.onZoneChange(zone);
      }

      // Collect pellets & espresso
      for (const pellet of sim.pellets) {
        if (pellet.collected) continue;
        pellet.bob += dt * 4;
        const pickupRadius = pellet.isEspresso ? 46 : 42;
        if (Math.hypot(pellet.x - car.x, pellet.y - car.y) < pickupRadius) {
          pellet.collected = true;
          sim.remainingPellets--;
          if (pellet.isEspresso) {
            sim.frightTimer = level.frightDuration;
            sim.eatCombo = 0;
            soundEngine.playCoffeePowerUp();
            callbacksRef.current.onScoreChange(50);
            callbacksRef.current.onFrightChange(sim.frightTimer);
            addFloatingScore(pellet.x, pellet.y, 'ESPRESSO!', '#fbbf24');

            sim.professors.forEach((prof) => {
              if (prof.mode !== 'EATEN') {
                prof.mode = 'FRIGHTENED';
                if (!prof.inHouse) {
                  // Reverse toward previous node
                  const temp = prof.targetNodeId;
                  prof.targetNodeId = prof.prevNodeId;
                  prof.prevNodeId = temp;
                }
              }
            });
          } else {
            soundEngine.playDot();
            callbacksRef.current.onScoreChange(10);
          }

          callbacksRef.current.onDotsChange(sim.remainingPellets, sim.totalPellets);

          const eaten = sim.totalPellets - sim.remainingPellets;
          if (
            !sim.bonus.active &&
            ((sim.bonusSpawnedCount === 0 && eaten >= Math.floor(sim.totalPellets * 0.35)) ||
              (sim.bonusSpawnedCount === 1 && eaten >= Math.floor(sim.totalPellets * 0.7)))
          ) {
            sim.bonusSpawnedCount++;
            const snacks = [
              { emoji: '🥐', label: 'Merenda', points: 300 },
              { emoji: '📘', label: 'Appunti VIP', points: 500 },
            ];
            const chosen = snacks[sim.bonusSpawnedCount % snacks.length];
            sim.bonus = {
              active: true,
              x: 2050,
              y: 2050,
              timer: 14,
              ...chosen,
            };
          }

          if (sim.remainingPellets <= 0) {
            soundEngine.playLevelClear();
            callbacksRef.current.onLevelClear();
            return;
          }
        }
      }

      // Bonus snack pickup
      if (sim.bonus.active) {
        sim.bonus.timer -= dt;
        if (sim.bonus.timer <= 0) {
          sim.bonus.active = false;
        } else if (Math.hypot(car.x - sim.bonus.x, car.y - sim.bonus.y) < 48) {
          sim.bonus.active = false;
          soundEngine.playBonus();
          callbacksRef.current.onScoreChange(sim.bonus.points);
          addFloatingScore(sim.bonus.x, sim.bonus.y, `+${sim.bonus.points}`, '#00ff9d');
        }
      }
    };

    const getProfessorTargetPos = (prof: CampusProfessor) => {
      const sim = simRef.current!;
      const car = sim.car;

      if (prof.mode === 'EATEN') {
        const house = sim.world.nodes[sim.world.houseNodeId];
        return { x: house.x, y: house.y };
      }
      if (prof.mode === 'SCATTER') {
        const sc = sim.world.nodes[prof.scatterNodeId];
        return { x: sc.x, y: sc.y };
      }

      if (prof.id === 'guarino') {
        return { x: car.x, y: car.y };
      }
      if (prof.id === 'grosso') {
        return {
          x: car.x + Math.cos(car.angle) * 520,
          y: car.y + Math.sin(car.angle) * 520,
        };
      }
      if (prof.id === 'garreffa') {
        const guarino = sim.professors.find((p) => p.id === 'guarino');
        const aheadX = car.x + Math.cos(car.angle) * 280;
        const aheadY = car.y + Math.sin(car.angle) * 280;
        if (guarino) {
          return {
            x: aheadX + (aheadX - guarino.x),
            y: aheadY + (aheadY - guarino.y),
          };
        }
        return { x: aheadX, y: aheadY };
      }

      // Preside: chases directly when far, retreats to corner when close
      const dist = Math.hypot(prof.x - car.x, prof.y - car.y);
      if (dist > 700) {
        return { x: car.x, y: car.y };
      }
      const sc = sim.world.nodes[prof.scatterNodeId];
      return { x: sc.x, y: sc.y };
    };

    const updateProfessors = (dt: number) => {
      const sim = simRef.current;
      if (!sim) return;

      if (sim.frightTimer > 0) {
        sim.frightTimer = Math.max(0, sim.frightTimer - dt);
        callbacksRef.current.onFrightChange(sim.frightTimer);
        if (sim.frightTimer === 0) {
          sim.professors.forEach((prof) => {
            if (prof.mode === 'FRIGHTENED') {
              prof.mode = sim.globalMode;
            }
          });
        }
      } else {
        sim.modeTimer += dt;
        const cycle = sim.modeTimer % 26;
        const nextMode: 'SCATTER' | 'CHASE' = cycle < 5 ? 'SCATTER' : 'CHASE';
        if (nextMode !== sim.globalMode) {
          sim.globalMode = nextMode;
          sim.professors.forEach((prof) => {
            if (prof.mode !== 'EATEN' && prof.mode !== 'FRIGHTENED') {
              prof.mode = nextMode;
            }
          });
        }
      }

      for (const prof of sim.professors) {
        if (prof.inHouse) {
          if (prof.releaseTimer > 0) {
            prof.releaseTimer -= dt;
            continue;
          }
          prof.inHouse = false;
          prof.mode = sim.frightTimer > 0 ? 'FRIGHTENED' : sim.globalMode;
        }

        let spd = level.profSpeed;
        if (prof.mode === 'FRIGHTENED') spd *= 0.56;
        else if (prof.mode === 'EATEN') spd *= 1.9;

        const targetNode = sim.world.nodes[prof.targetNodeId];
        const dx = targetNode.x - prof.x;
        const dy = targetNode.y - prof.y;
        const dist = Math.hypot(dx, dy);

        if (dist <= spd * dt + 4) {
          prof.x = targetNode.x;
          prof.y = targetNode.y;

          if (prof.mode === 'EATEN' && targetNode.id === sim.world.houseNodeId) {
            prof.inHouse = true;
            prof.releaseTimer = 1.4;
            prof.mode = sim.frightTimer > 0 ? 'FRIGHTENED' : sim.globalMode;
          }

          // Choose next node from neighbors (avoid immediate reverse when possible)
          const neighbors = targetNode.neighbors.filter((id) => id !== prof.prevNodeId);
          const candidates = neighbors.length > 0 ? neighbors : targetNode.neighbors;

          if (candidates.length > 0) {
            if (prof.mode === 'FRIGHTENED') {
              // Flee: maximize distance from student's car (with slight randomness)
              let bestId = candidates[0];
              let maxDistSq = -1;
              for (const cid of candidates) {
                const n = sim.world.nodes[cid];
                const dSq = (n.x - sim.car.x) ** 2 + (n.y - sim.car.y) ** 2 + Math.random() * 60000;
                if (dSq > maxDistSq) {
                  maxDistSq = dSq;
                  bestId = cid;
                }
              }
              prof.prevNodeId = prof.currentNodeId;
              prof.currentNodeId = targetNode.id;
              prof.targetNodeId = bestId;
            } else {
              const targetPos = getProfessorTargetPos(prof);
              let bestId = candidates[0];
              let minDistSq = Infinity;
              for (const cid of candidates) {
                const n = sim.world.nodes[cid];
                const dSq = (n.x - targetPos.x) ** 2 + (n.y - targetPos.y) ** 2;
                if (dSq < minDistSq) {
                  minDistSq = dSq;
                  bestId = cid;
                }
              }
              prof.prevNodeId = prof.currentNodeId;
              prof.currentNodeId = targetNode.id;
              prof.targetNodeId = bestId;
            }
          }
        } else if (dist > 0.1) {
          const step = spd * dt;
          prof.x += (dx / dist) * step;
          prof.y += (dy / dist) * step;
          prof.angle = Math.atan2(dy, dx);
        }

        // Collision check with Student Car
        if (Math.hypot(prof.x - sim.car.x, prof.y - sim.car.y) < 44) {
          if (prof.mode === 'FRIGHTENED') {
            prof.mode = 'EATEN';
            sim.eatCombo++;
            const pts = 200 * Math.pow(2, sim.eatCombo - 1);
            soundEngine.playEatProfessor(sim.eatCombo);
            callbacksRef.current.onScoreChange(pts);
            addFloatingScore(prof.x, prof.y, `+${pts}`, '#00f0ff');
          } else if (prof.mode !== 'EATEN') {
            sim.caughtAnimTimer = 0.01;
            soundEngine.playCaught();
            callbacksRef.current.onLivesChange(-1);
            callbacksRef.current.onCaught();
            return;
          }
        }
      }
    };

    const drawCampus = () => {
      const sim = simRef.current;
      if (!sim) return;
      const w = canvas.width;
      const h = canvas.height;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const zoom = Math.max(0.65, Math.min(1.05, Math.min(w, h) / (820 * dpr))) * dpr;

      ctx.clearRect(0, 0, w, h);

      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.scale(zoom, zoom);
      ctx.translate(-sim.camera.x, -sim.camera.y);

      const viewHalfW = w / (2 * zoom) + 120;
      const viewHalfH = h / (2 * zoom) + 120;
      const camLeft = sim.camera.x - viewHalfW;
      const camRight = sim.camera.x + viewHalfW;
      const camTop = sim.camera.y - viewHalfH;
      const camBottom = sim.camera.y + viewHalfH;

      // 1. Campus Ground
      ctx.fillStyle = '#0f291e';
      ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
      ctx.fillStyle = '#193b2c';
      ctx.fillRect(CAMPUS_MIN, CAMPUS_MIN, CAMPUS_MAX - CAMPUS_MIN, CAMPUS_MAX - CAMPUS_MIN);
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 14;
      ctx.strokeRect(CAMPUS_MIN, CAMPUS_MIN, CAMPUS_MAX - CAMPUS_MIN, CAMPUS_MAX - CAMPUS_MIN);

      // Cortile Ricreazione
      ctx.fillStyle = '#2b3040';
      ctx.fillRect(1425, 2125, 550, 550);
      ctx.fillStyle = '#d97706';
      sim.world.benches.forEach((b) => ctx.fillRect(b.x - 18, b.y - 7, 36, 14));

      // Parcheggio Docenti & Parcheggio Scuolabus
      ctx.fillStyle = '#1e222d';
      ctx.fillRect(2825, 1425, 550, 550);
      ctx.fillRect(2825, 2125, 550, 550);

      sim.world.parkingSpots.forEach((spot) => {
        ctx.strokeStyle = spot.color;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(spot.x, spot.y, spot.w, spot.h);
      });

      sim.world.bikeRacks.forEach((rack) => {
        ctx.fillStyle = '#475569';
        ctx.fillRect(rack.x, rack.y, rack.w, rack.h);
        ctx.strokeStyle = '#00f0ff';
        ctx.lineWidth = 2;
        ctx.strokeRect(rack.x, rack.y, rack.w, rack.h);
      });

      // Campo da Basket
      ctx.fillStyle = '#c2410c';
      ctx.fillRect(1475, 2900, 450, 260);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.strokeRect(1475, 2900, 450, 260);
      ctx.beginPath();
      ctx.moveTo(1700, 2900);
      ctx.lineTo(1700, 3160);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(1700, 3030, 36, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeRect(1475, 2975, 75, 110);
      ctx.strokeRect(1850, 2975, 75, 110);

      // Campo da Calcetto
      ctx.fillStyle = '#15803d';
      ctx.fillRect(2165, 2890, 470, 280);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.strokeRect(2165, 2890, 470, 280);
      ctx.beginPath();
      ctx.moveTo(2400, 2890);
      ctx.lineTo(2400, 3170);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(2400, 3030, 42, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeRect(2165, 2965, 65, 130);
      ctx.strokeRect(2570, 2965, 65, 130);

      // 2. Roads & Sidewalks
      const roadW = 115;
      ctx.fillStyle = '#475569';
      ROAD_X.forEach((x) => ctx.fillRect(x - roadW / 2 - 14, 575, roadW + 28, 2950));
      ROAD_Y.forEach((y) => ctx.fillRect(575, y - roadW / 2 - 14, 2950, roadW + 28));

      ctx.fillStyle = '#181b26';
      ROAD_X.forEach((x) => ctx.fillRect(x - roadW / 2, 589, roadW, 2922));
      ROAD_Y.forEach((y) => ctx.fillRect(589, y - roadW / 2, 2922, roadW));

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.lineWidth = 3;
      ctx.setLineDash([20, 22]);
      ROAD_X.forEach((x) => {
        ctx.beginPath();
        ctx.moveTo(x, 610);
        ctx.lineTo(x, 3490);
        ctx.stroke();
      });
      ROAD_Y.forEach((y) => {
        ctx.beginPath();
        ctx.moveTo(610, y);
        ctx.lineTo(3490, y);
        ctx.stroke();
      });
      ctx.setLineDash([]);

      // 3. Tire marks
      for (const tm of sim.tireMarks) {
        ctx.fillStyle = `rgba(10, 10, 16, ${tm.alpha})`;
        ctx.fillRect(tm.x - 3, tm.y - 3, 6, 6);
      }

      // 4. Pac-Man Pellets & Espresso Power-Ups
      const now = performance.now();
      for (const p of sim.pellets) {
        if (p.collected) continue;
        if (p.x < camLeft || p.x > camRight || p.y < camTop || p.y > camBottom) continue;

        if (p.isEspresso) {
          const pulse = 1 + Math.sin(now * 0.007 + p.bob) * 0.16;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.shadowBlur = 18;
          ctx.shadowColor = '#ffb800';
          ctx.fillStyle = '#ffb800';
          ctx.beginPath();
          ctx.arc(0, 0, 18 * pulse, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.font = '18px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('☕', 0, 1);
          ctx.restore();
        } else {
          const yOff = Math.sin(p.bob) * 2.5;
          ctx.save();
          ctx.translate(p.x, p.y + yOff);
          ctx.shadowBlur = 10;
          ctx.shadowColor = '#fde047';
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.arc(0, 0, 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // Bonus item
      if (sim.bonus.active) {
        const yOff = Math.sin(now * 0.007) * 4;
        ctx.save();
        ctx.font = '32px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(sim.bonus.emoji, sim.bonus.x, sim.bonus.y + yOff);
        ctx.restore();
      }

      // 5. Student's Car
      {
        const car = sim.car;
        const wCar = 28;
        const hCar = 50;
        const isNight = level.timeOfDay >= 19 || level.timeOfDay < 6.5;

        ctx.save();
        ctx.translate(car.x, car.y);
        ctx.rotate(car.angle);

        // Headlights
        const grad = ctx.createLinearGradient(20, 0, isNight ? 210 : 140, 0);
        grad.addColorStop(0, isNight ? 'rgba(255, 250, 210, 0.55)' : 'rgba(255, 250, 210, 0.3)');
        grad.addColorStop(1, 'rgba(255, 250, 210, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(20, -10);
        ctx.lineTo(isNight ? 210 : 140, -45);
        ctx.lineTo(isNight ? 210 : 140, 45);
        ctx.lineTo(20, 10);
        ctx.closePath();
        ctx.fill();

        // Car shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
        ctx.fillRect(-hCar / 2 + 4, -wCar / 2 + 5, hCar, wCar);

        // Car chassis (Pac-Man Yellow Student Sport Car with Neon Cyan Stripe)
        ctx.shadowBlur = sim.frightTimer > 0 ? 16 : 8;
        ctx.shadowColor = sim.frightTimer > 0 ? '#00f0ff' : '#facc15';
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.roundRect(-hCar / 2, -wCar / 2, hCar, wCar, 7);
        ctx.fill();
        ctx.shadowBlur = 0;

        // Racing stripe
        ctx.fillStyle = '#00f0ff';
        ctx.fillRect(-hCar / 2 + 4, -3, hCar - 8, 6);

        // Windshield & Rear window
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(3, -wCar / 2 + 4, 11, wCar - 8);
        ctx.fillRect(-15, -wCar / 2 + 5, 7, wCar - 10);

        // Brake / tail lights
        ctx.fillStyle = '#ff1e56';
        ctx.fillRect(-hCar / 2, -wCar / 2 + 3, 3, 5);
        ctx.fillRect(-hCar / 2, wCar / 2 - 8, 3, 5);

        ctx.restore();
      }

      // 6. 2.5D School Buildings (with Parallax Roofs & Labels)
      sim.world.buildings.forEach((b) => {
        if (b.x + b.w < camLeft - 60 || b.x > camRight + 60 || b.y + b.h < camTop - 60 || b.y > camBottom + 60) {
          return;
        }
        const offX = (b.x + b.w / 2 - sim.camera.x) * 0.032;
        const offY = (b.y + b.h / 2 - sim.camera.y) * 0.032;

        ctx.fillStyle = b.color;
        ctx.fillRect(b.x, b.y, b.w, b.h);

        ctx.fillStyle = b.roofColor;
        ctx.fillRect(b.x + offX, b.y + offY, b.w, b.h);

        if (b.skylight) {
          ctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
          ctx.fillRect(b.x + offX + 45, b.y + offY + 45, b.w - 90, 45);
          ctx.fillRect(b.x + offX + 45, b.y + offY + b.h - 90, b.w - 90, 45);
        }

        ctx.strokeStyle = b.neonColor;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(b.x + offX + 2, b.y + offY + 2, b.w - 4, b.h - 4);

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 16px Orbitron, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(b.label, b.x + offX + b.w / 2, b.y + offY + b.h / 2);
      });

      // 7. Trees
      sim.world.trees.forEach((t) => {
        if (t.x < camLeft - 40 || t.x > camRight + 40 || t.y < camTop - 40 || t.y > camBottom + 40) return;
        ctx.save();
        ctx.translate(t.x, t.y);
        ctx.scale(t.scale, t.scale);
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.arc(4, 5, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#059669';
        ctx.beginPath();
        ctx.arc(0, 0, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#10b981';
        ctx.beginPath();
        ctx.arc(-4, -4, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      // 8. Professor Ghosts (drawn above roofs/trees so they are always visible!)
      for (const prof of sim.professors) {
        const r = 24;
        const isFrightened = prof.mode === 'FRIGHTENED';
        const isEaten = prof.mode === 'EATEN';
        const blinking = isFrightened && sim.frightTimer < 2.2 && Math.floor(now / 150) % 2 === 0;
        const bodyColor = isFrightened ? (blinking ? '#ffffff' : '#2563eb') : prof.color;
        const hoverY = Math.sin(now * 0.006 + prof.x * 0.01) * 3;

        ctx.save();
        ctx.translate(prof.x, prof.y + hoverY);

        if (!isEaten) {
          ctx.shadowBlur = 16;
          ctx.shadowColor = bodyColor;
          ctx.fillStyle = bodyColor;
          ctx.beginPath();
          ctx.arc(0, -r * 0.1, r, Math.PI, 0, false);
          ctx.lineTo(r, r * 0.9);
          const waves = 3;
          const stepW = (r * 2) / waves;
          for (let i = waves - 1; i >= 0; i--) {
            const wx = -r + i * stepW;
            ctx.quadraticCurveTo(wx + stepW * 0.5, r * 0.55, wx, r * 0.9);
          }
          ctx.closePath();
          ctx.fill();
          ctx.shadowBlur = 0;
        }

        const eyeOffX = Math.cos(prof.angle) * 3.5;
        const eyeOffY = Math.sin(prof.angle) * 3.5;
        const eyeR = r * 0.24;

        if (isFrightened && !isEaten) {
          ctx.fillStyle = blinking ? '#ef4444' : '#fde047';
          ctx.beginPath();
          ctx.arc(-r * 0.32, -r * 0.12, r * 0.12, 0, Math.PI * 2);
          ctx.arc(r * 0.32, -r * 0.12, r * 0.12, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = blinking ? '#ef4444' : '#fde047';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-r * 0.4, r * 0.28);
          ctx.lineTo(-r * 0.15, r * 0.15);
          ctx.lineTo(r * 0.15, r * 0.28);
          ctx.lineTo(r * 0.4, r * 0.15);
          ctx.stroke();
        } else {
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(-r * 0.32, -r * 0.14, eyeR, 0, Math.PI * 2);
          ctx.arc(r * 0.32, -r * 0.14, eyeR, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.arc(-r * 0.32 + eyeOffX, -r * 0.14 + eyeOffY, eyeR * 0.52, 0, Math.PI * 2);
          ctx.arc(r * 0.32 + eyeOffX, -r * 0.14 + eyeOffY, eyeR * 0.52, 0, Math.PI * 2);
          ctx.fill();
          if (!isEaten) {
            ctx.strokeStyle = 'rgba(255,255,255,0.8)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(-r * 0.08, -r * 0.14);
            ctx.lineTo(r * 0.08, -r * 0.14);
            ctx.stroke();
          }
        }

        ctx.restore();

        // Professor Name Label above each ghost
        ctx.save();
        ctx.font = '700 14px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(9, 5, 20, 0.95)';
        ctx.strokeText(prof.name, prof.x, prof.y + hoverY - r - 6);
        ctx.fillStyle = isFrightened ? '#bfdbfe' : '#ffffff';
        ctx.fillText(prof.name, prof.x, prof.y + hoverY - r - 6);
        ctx.restore();
      }

      // 9. Particles & Floating Scores
      for (const p of sim.particles) {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }

      for (const fs of sim.floatingScores) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, fs.life);
        ctx.fillStyle = fs.color;
        ctx.font = '800 18px Orbitron, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(fs.text, fs.x, fs.y - (1.1 - fs.life) * 30);
        ctx.restore();
      }

      ctx.restore();

      // 10. Day / Sunset / Night tint
      if (level.timeOfDay >= 17 && level.timeOfDay < 19) {
        ctx.fillStyle = 'rgba(255, 65, 130, 0.12)';
        ctx.fillRect(0, 0, w, h);
      } else if (level.timeOfDay >= 19) {
        ctx.fillStyle = 'rgba(10, 14, 38, 0.34)';
        ctx.fillRect(0, 0, w, h);
      }

      // 11. Circular Campus Radar Minimap (Top-Left)
      const rad = Math.round(Math.min(w, h) * 0.12);
      const mapRadius = Math.max(46 * dpr, Math.min(72 * dpr, rad));
      const mxCenter = 16 * dpr + mapRadius;
      const myCenter = 16 * dpr + mapRadius;
      const mapScale = (mapRadius * 2) / 3600;

      ctx.save();
      ctx.beginPath();
      ctx.arc(mxCenter, myCenter, mapRadius, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(9, 14, 24, 0.88)';
      ctx.fill();
      ctx.lineWidth = 2 * dpr;
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.7)';
      ctx.stroke();
      ctx.clip();

      // Draw roads on radar
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2.5 * dpr;
      ROAD_X.forEach((rx) => {
        const mx = mxCenter + (rx - sim.car.x) * mapScale;
        ctx.beginPath();
        ctx.moveTo(mx, myCenter - mapRadius);
        ctx.lineTo(mx, myCenter + mapRadius);
        ctx.stroke();
      });
      ROAD_Y.forEach((ry) => {
        const my = myCenter + (ry - sim.car.y) * mapScale;
        ctx.beginPath();
        ctx.moveTo(mxCenter - mapRadius, my);
        ctx.lineTo(mxCenter + mapRadius, my);
        ctx.stroke();
      });

      // Buildings on radar
      ctx.fillStyle = '#334155';
      sim.world.buildings.forEach((b) => {
        const bx = mxCenter + (b.x - sim.car.x) * mapScale;
        const by = myCenter + (b.y - sim.car.y) * mapScale;
        ctx.fillRect(bx, by, b.w * mapScale, b.h * mapScale);
      });

      // Remaining pellets & espressos on radar
      for (const p of sim.pellets) {
        if (p.collected) continue;
        const px = mxCenter + (p.x - sim.car.x) * mapScale;
        const py = myCenter + (p.y - sim.car.y) * mapScale;
        ctx.fillStyle = p.isEspresso ? '#ffb800' : '#fde047';
        ctx.beginPath();
        ctx.arc(px, py, (p.isEspresso ? 3 : 1.3) * dpr, 0, Math.PI * 2);
        ctx.fill();
      }

      // Professors on radar
      for (const prof of sim.professors) {
        const px = mxCenter + (prof.x - sim.car.x) * mapScale;
        const py = myCenter + (prof.y - sim.car.y) * mapScale;
        ctx.fillStyle = prof.mode === 'FRIGHTENED' ? '#3b82f6' : prof.color;
        ctx.beginPath();
        ctx.arc(px, py, 3.6 * dpr, 0, Math.PI * 2);
        ctx.fill();
      }

      // Student car arrow in center of radar
      ctx.translate(mxCenter, myCenter);
      ctx.rotate(sim.car.angle);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(6 * dpr, 0);
      ctx.lineTo(-4 * dpr, -3.5 * dpr);
      ctx.lineTo(-2 * dpr, 0);
      ctx.lineTo(-4 * dpr, 3.5 * dpr);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const sim = simRef.current;
      if (sim) {
        if (screenStateRef.current === 'PLAYING') {
          updateCar(dt);
          if (screenStateRef.current === 'PLAYING') {
            updateProfessors(dt);
          }
        } else if (screenStateRef.current === 'CAUGHT') {
          sim.caughtAnimTimer += dt;
        }

        for (let i = sim.particles.length - 1; i >= 0; i--) {
          const p = sim.particles[i];
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.life -= dt;
          if (p.life <= 0) sim.particles.splice(i, 1);
        }

        for (let i = sim.floatingScores.length - 1; i >= 0; i--) {
          sim.floatingScores[i].life -= dt * 1.05;
          if (sim.floatingScores[i].life <= 0) sim.floatingScores.splice(i, 1);
        }
      }

      drawCampus();
      animId = requestAnimationFrame(tick);
    };

    animId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, [level, inputVectorRef]);

  return <canvas ref={canvasRef} className="w-full h-full block touch-none" />;
};
