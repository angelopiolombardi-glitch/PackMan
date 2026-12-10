/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  GraduationCap,
  Heart,
  Package,
  Pause,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ApkInstallModal } from './components/ApkInstallModal';
import { PacmanCanvas } from './components/PacmanCanvas';
import { getLevelConfig, LEVELS, PROFESSOR_ROSTER } from './game/levels';
import { soundEngine } from './game/sound';
import { GameScreenState } from './game/types';
import { useOnlineStatus, usePWAInstall } from './hooks/usePWAInstall';

const HIGH_SCORE_KEY = 'scalea_praia_pacman_highscore_v1';

export default function App() {
  const [screenState, setScreenState] = useState<GameScreenState>('TITLE');
  const [levelIndex, setLevelIndex] = useState(0);
  const [selectedStartLevel, setSelectedStartLevel] = useState(0);
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(HIGH_SCORE_KEY);
      return saved ? parseInt(saved, 10) || 0 : 0;
    } catch {
      return 0;
    }
  });
  const [lives, setLives] = useState(3);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [frightRemaining, setFrightRemaining] = useState(0);
  const [dotsProgress, setDotsProgress] = useState({ remaining: 0, total: 1 });
  const [currentZone, setCurrentZone] = useState('Viali del Campus');
  const [resetSignal, setResetSignal] = useState(0);
  const [apkModalOpen, setApkModalOpen] = useState(false);

  const inputVectorRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const keysPressedRef = useRef<Record<string, boolean>>({});
  const joyZoneRef = useRef<HTMLDivElement>(null);
  const joyKnobRef = useRef<HTMLDivElement>(null);
  const joyTouchIdRef = useRef<number | null>(null);
  const livesRef = useRef(lives);
  livesRef.current = lives;

  const isOnline = useOnlineStatus();
  const { isInstallable, install } = usePWAInstall();

  const currentLevel = getLevelConfig(levelIndex);

  useEffect(() => {
    if (score > highScore) {
      setHighScore(score);
      try {
        localStorage.setItem(HIGH_SCORE_KEY, String(score));
      } catch {
        // Ignore storage errors
      }
    }
  }, [score, highScore]);

  const startLevel = useCallback((idx: number, resetStats: boolean) => {
    soundEngine.init();
    soundEngine.playSchoolBell();
    setLevelIndex(idx);
    if (resetStats) {
      setScore(0);
      setLives(3);
    }
    inputVectorRef.current = { x: 0, y: 0 };
    keysPressedRef.current = {};
    setResetSignal((s) => s + 1);
    setScreenState('READY');
  }, []);

  useEffect(() => {
    if (screenState !== 'READY') return;
    const t = setTimeout(() => {
      setScreenState('PLAYING');
    }, 1100);
    return () => clearTimeout(t);
  }, [screenState]);

  const handleCaught = useCallback(() => {
    setScreenState('CAUGHT');
    setTimeout(() => {
      if (livesRef.current <= 0) {
        setScreenState('GAME_OVER');
      } else {
        setScreenState('READY');
      }
    }, 1250);
  }, []);

  const handleLevelClear = useCallback(() => {
    setScore((prev) => prev + 500 * currentLevel.levelNumber);
    if (levelIndex === LEVELS.length - 1) {
      setScreenState('VICTORY');
    } else {
      setScreenState('LEVEL_CLEAR');
    }
  }, [levelIndex, currentLevel.levelNumber]);

  const handleScoreChange = useCallback((delta: number) => {
    setScore((prev) => prev + delta);
  }, []);

  const handleLivesChange = useCallback((delta: number) => {
    setLives((prev) => Math.max(0, prev + delta));
  }, []);

  const handleDotsChange = useCallback((remaining: number, total: number) => {
    setDotsProgress({ remaining, total });
  }, []);

  const toggleSound = () => {
    const next = !soundEnabled;
    soundEngine.enabled = next;
    setSoundEnabled(next);
    if (next) soundEngine.init();
  };

  const togglePause = useCallback(() => {
    setScreenState((prev) => {
      if (prev === 'PLAYING') return 'PAUSED';
      if (prev === 'PAUSED') return 'PLAYING';
      return prev;
    });
  }, []);

  // Keyboard 360-degree 8-way driving (WASD / Arrow Keys)
  useEffect(() => {
    const syncKeyboardVector = () => {
      const keys = keysPressedRef.current;
      let kx = 0;
      let ky = 0;
      if (keys['ArrowLeft'] || keys['KeyA']) kx -= 1;
      if (keys['ArrowRight'] || keys['KeyD']) kx += 1;
      if (keys['ArrowUp'] || keys['KeyW']) ky -= 1;
      if (keys['ArrowDown'] || keys['KeyS']) ky += 1;
      const mag = Math.hypot(kx, ky);
      if (mag > 0) {
        inputVectorRef.current = { x: kx / mag, y: ky / mag };
      } else if (joyTouchIdRef.current === null) {
        inputVectorRef.current = { x: 0, y: 0 };
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (apkModalOpen) return;
      if (
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight' ||
        e.code === 'KeyW' ||
        e.code === 'KeyA' ||
        e.code === 'KeyS' ||
        e.code === 'KeyD'
      ) {
        e.preventDefault();
        soundEngine.init();
        keysPressedRef.current[e.code] = true;
        syncKeyboardVector();
      } else if (e.code === 'KeyP' || e.code === 'Escape') {
        togglePause();
      } else if (e.code === 'Space' && screenState === 'TITLE') {
        e.preventDefault();
        startLevel(selectedStartLevel, true);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (keysPressedRef.current[e.code]) {
        keysPressedRef.current[e.code] = false;
        syncKeyboardVector();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [apkModalOpen, screenState, selectedStartLevel, startLevel, togglePause]);

  // Virtual Analog Joystick Handlers
  const updateJoystick = (clientX: number, clientY: number) => {
    const zone = joyZoneRef.current;
    const knob = joyKnobRef.current;
    if (!zone || !knob) return;
    const rect = zone.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxDist = rect.width / 2 - 18;

    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxDist) {
      dx = (dx / dist) * maxDist;
      dy = (dy / dist) * maxDist;
    }

    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    inputVectorRef.current = { x: dx / maxDist, y: dy / maxDist };
  };

  const resetJoystick = () => {
    joyTouchIdRef.current = null;
    if (joyKnobRef.current) {
      joyKnobRef.current.style.transform = 'translate(0px, 0px)';
    }
    inputVectorRef.current = { x: 0, y: 0 };
  };

  const collectedPercent =
    dotsProgress.total > 0
      ? Math.round(((dotsProgress.total - dotsProgress.remaining) / dotsProgress.total) * 100)
      : 0;

  return (
    <div className="h-[100dvh] w-screen flex flex-col bg-[#090514] text-slate-100 overflow-hidden select-none">
      {/* Top HUD Bar */}
      <header className="shrink-0 px-3 sm:px-6 py-2.5 border-b border-white/10 bg-[#0d071d]/95 flex items-center justify-between gap-4">
        <div className="min-w-0 flex items-center gap-3">
          <span className="font-display font-black text-sm sm:text-base tracking-tight text-white whitespace-nowrap shrink-0">
            Polo Liceale Scalea-Praia
          </span>
          {screenState !== 'TITLE' && (
            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-400 truncate">
              <span aria-hidden="true">·</span>
              <span className="text-slate-200 font-semibold truncate">
                Livello {currentLevel.levelNumber}: {currentLevel.name}
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-cyan-300 font-medium truncate">{currentZone}</span>
            </div>
          )}
        </div>

        {/* Center Metrics */}
        {screenState !== 'TITLE' && (
          <div className="flex items-center gap-4 sm:gap-6 text-xs sm:text-sm tabular-nums">
            <div>
              <span className="text-slate-400 mr-1.5 hidden md:inline">Punti</span>
              <span className="font-display font-bold text-emerald-400">{score.toLocaleString()}</span>
            </div>
            <div className="hidden sm:block">
              <span className="text-slate-400 mr-1.5">Record</span>
              <span className="font-display font-bold text-amber-300">{highScore.toLocaleString()}</span>
            </div>
            <div className="flex items-center gap-1" aria-label={`Vite rimaste: ${lives}`}>
              {Array.from({ length: 3 }).map((_, idx) => (
                <Heart
                  key={idx}
                  className={`w-4 h-4 ${
                    idx < lives ? 'text-pink-500 fill-pink-500' : 'text-slate-700'
                  }`}
                />
              ))}
              <span className="ml-1 font-semibold text-slate-200 sm:hidden">{lives}</span>
            </div>
          </div>
        )}

        {/* Action Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          {screenState !== 'TITLE' && (
            <button
              onClick={togglePause}
              aria-label={screenState === 'PAUSED' ? 'Riprendi partita' : 'Metti in pausa'}
              className="min-h-[40px] min-w-[40px] px-2.5 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 flex items-center justify-center text-slate-200 transition-colors"
            >
              {screenState === 'PAUSED' ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
            </button>
          )}
          <button
            onClick={toggleSound}
            aria-label={soundEnabled ? 'Disattiva audio' : 'Attiva audio'}
            className="min-h-[40px] min-w-[40px] px-2.5 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 flex items-center justify-center text-slate-200 transition-colors"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4 text-cyan-300" /> : <VolumeX className="w-4 h-4 text-slate-500" />}
          </button>
          {isInstallable && (
            <button
              onClick={() => void install()}
              className="min-h-[40px] px-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold whitespace-nowrap transition-colors"
            >
              Installa
            </button>
          )}
          <button
            onClick={() => setApkModalOpen(true)}
            className="min-h-[40px] px-3 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <Package className="w-4 h-4 text-pink-400" />
            <span>APK</span>
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <div className="relative flex-1 min-h-0 flex flex-col lg:flex-row items-stretch">
        {/* Sidebar Info */}
        {screenState !== 'TITLE' && (
          <aside className="shrink-0 lg:w-64 xl:w-72 border-b lg:border-b-0 lg:border-r border-white/10 bg-[#0b0618] px-4 py-2 lg:p-5 flex lg:flex-col justify-between lg:justify-start gap-4">
            <div className="min-w-0">
              <div className="text-xs text-slate-400">
                Livello {currentLevel.levelNumber} · {dotsProgress.total - dotsProgress.remaining}/{dotsProgress.total} Appunti ({collectedPercent}%)
              </div>
              <div className="text-sm lg:text-base font-bold text-white truncate mt-0.5">
                {currentLevel.name}
              </div>
              <div className="text-xs text-cyan-300 mt-0.5 lg:hidden truncate">{currentZone}</div>
              <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden mt-2 hidden lg:block">
                <div
                  className="h-full bg-gradient-to-r from-pink-500 to-cyan-400 transition-all duration-150"
                  style={{ width: `${collectedPercent}%` }}
                />
              </div>
            </div>

            <div className="hidden lg:block space-y-2.5 pt-2 border-t border-white/10">
              <div className="text-xs font-semibold text-slate-400">
                Fantasmi nel Campus ({currentLevel.professorCount})
              </div>
              <div className="space-y-2">
                {currentLevel.professors.map((id) => {
                  const prof = PROFESSOR_ROSTER[id];
                  return (
                    <div key={id} className="flex items-center justify-between text-xs py-1">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-3 h-3 rounded-sm shrink-0"
                          style={{ backgroundColor: prof.color }}
                        />
                        <span className="font-semibold text-slate-100 truncate">{prof.name}</span>
                      </div>
                      <span className="text-slate-400 shrink-0">{prof.title}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center lg:flex-col lg:items-stretch gap-2 lg:pt-2 lg:border-t lg:border-white/10">
              {frightRemaining > 0 ? (
                <div className="px-3 py-1.5 lg:p-3 rounded-xl bg-amber-500/15 border border-amber-400/40 text-xs font-bold text-amber-300 tabular-nums whitespace-nowrap">
                  Espresso Turbo: {frightRemaining.toFixed(1)}s
                </div>
              ) : (
                <div className="text-xs text-slate-400 hidden lg:block leading-relaxed">
                  Guida l&apos;auto tra i padiglioni della scuola, segui il radar in alto a sinistra per trovare gli ultimi appunti e prendi il caffè negli angoli!
                </div>
              )}
            </div>

            <div className="hidden lg:mt-auto lg:block pt-4 border-t border-white/10">
              <button
                onClick={() => setScreenState('TITLE')}
                className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-300 transition-colors"
              >
                Torna al Menu
              </button>
            </div>
          </aside>
        )}

        {/* Center Game Campus Viewport */}
        <div className="relative flex-1 min-h-0 flex items-center justify-center overflow-hidden">
          {screenState !== 'TITLE' && (
            <PacmanCanvas
              level={currentLevel}
              screenState={screenState}
              resetSignal={resetSignal}
              inputVectorRef={inputVectorRef}
              onScoreChange={handleScoreChange}
              onLivesChange={handleLivesChange}
              onLevelClear={handleLevelClear}
              onCaught={handleCaught}
              onFrightChange={setFrightRemaining}
              onDotsChange={handleDotsChange}
              onZoneChange={setCurrentZone}
            />
          )}

          {/* Virtual Analog Joystick Overlay (Mobile / Touch during gameplay) */}
          {(screenState === 'PLAYING' || screenState === 'READY') && (
            <div className="lg:hidden fixed bottom-5 left-5 z-20">
              <div
                ref={joyZoneRef}
                onTouchStart={(e) => {
                  e.preventDefault();
                  soundEngine.init();
                  const t = e.changedTouches[0];
                  joyTouchIdRef.current = t.identifier;
                  updateJoystick(t.clientX, t.clientY);
                }}
                onTouchMove={(e) => {
                  e.preventDefault();
                  for (let i = 0; i < e.changedTouches.length; i++) {
                    const t = e.changedTouches[i];
                    if (t.identifier === joyTouchIdRef.current) {
                      updateJoystick(t.clientX, t.clientY);
                    }
                  }
                }}
                onTouchEnd={(e) => {
                  for (let i = 0; i < e.changedTouches.length; i++) {
                    if (e.changedTouches[i].identifier === joyTouchIdRef.current) {
                      resetJoystick();
                    }
                  }
                }}
                onTouchCancel={resetJoystick}
                className="relative w-32 h-32 rounded-full bg-black/45 border-2 border-cyan-400/40 flex items-center justify-center backdrop-blur-sm touch-none"
              >
                <div className="w-14 h-14 rounded-full border border-white/15 pointer-events-none" />
                <div
                  ref={joyKnobRef}
                  className="absolute w-14 h-14 rounded-full bg-gradient-to-tr from-pink-500/85 to-cyan-400/85 border-2 border-white shadow-lg pointer-events-none"
                />
              </div>
            </div>
          )}

          {/* TITLE SCREEN */}
          {screenState === 'TITLE' && (
            <div className="w-full h-full overflow-y-auto flex items-center justify-center p-4 sm:p-8 bg-[radial-gradient(circle_at_50%_20%,rgba(255,42,133,0.18),rgba(9,5,20,0.98)_65%)]">
              <div className="w-full max-w-2xl space-y-6 py-4">
                <div className="text-center space-y-3">
                  <p className="text-xs font-semibold tracking-wider text-cyan-300">
                    Polo Liceale Scalea-Praia · Campus Pac-Man
                  </p>
                  <h1 className="font-display text-3xl sm:text-5xl font-black tracking-tight text-white [text-wrap:balance]">
                    Fuga dai Professori
                  </h1>
                  <p className="text-sm sm:text-base text-slate-300 max-w-xl mx-auto leading-relaxed">
                    Guida l&apos;auto dello studente nella mappa del Polo Liceale Scalea-Praia, raccogli tutti gli appunti nei viali della scuola e semina i professori fantasma!
                  </p>
                </div>

                {/* Level Selection List */}
                <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-4 sm:p-5 space-y-3">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>Seleziona il livello iniziale</span>
                    <span className="flex items-center gap-1.5 text-amber-300 font-semibold tabular-nums">
                      <Trophy className="w-3.5 h-3.5" />
                      Record: {highScore.toLocaleString()} PT
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {LEVELS.map((lvl, idx) => {
                      const active = selectedStartLevel === idx;
                      return (
                        <button
                          key={lvl.levelNumber}
                          onClick={() => setSelectedStartLevel(idx)}
                          className={`p-3 rounded-xl border text-left transition-colors ${
                            active
                              ? 'bg-pink-600/20 border-pink-400 text-white'
                              : 'bg-white/[0.03] border-white/10 text-slate-300 hover:bg-white/[0.08]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display font-bold text-xs sm:text-sm">
                              Livello {lvl.levelNumber}
                            </span>
                            <span
                              className="text-xs font-semibold"
                              style={{ color: lvl.wallColor }}
                            >
                              {lvl.professorCount} Prof
                            </span>
                          </div>
                          <div className="text-xs text-slate-300 mt-0.5 truncate">{lvl.name}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                  <button
                    onClick={() => startLevel(selectedStartLevel, true)}
                    className="w-full sm:w-auto min-h-[48px] px-8 py-3 rounded-xl bg-gradient-to-r from-pink-600 to-orange-500 hover:from-pink-500 hover:to-orange-400 font-display font-bold text-base text-white shadow-lg transition-transform active:scale-[0.98] whitespace-nowrap"
                  >
                    Inizia Partita
                  </button>
                  <button
                    onClick={() => setApkModalOpen(true)}
                    className="w-full sm:w-auto min-h-[48px] px-6 py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 font-semibold text-sm text-white flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                  >
                    <Package className="w-4 h-4 text-cyan-300" />
                    Esporta in APK Android
                  </button>
                </div>

                <p className="text-center text-xs text-slate-400">
                  Comandi: Frecce / WASD su PC · Joystick touch su smartphone
                </p>
              </div>
            </div>
          )}

          {/* READY BANNER */}
          {screenState === 'READY' && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/35">
              <div className="px-6 py-4 rounded-2xl bg-[#120a24]/95 border border-cyan-400/50 text-center shadow-2xl">
                <div className="text-xs text-cyan-300 font-semibold">
                  Livello {currentLevel.levelNumber} · {currentLevel.professorCount}{' '}
                  {currentLevel.professorCount === 1 ? 'Professore' : 'Professori'}
                </div>
                <div className="font-display text-2xl font-black text-amber-300 mt-1">
                  Accendi i Motori!
                </div>
              </div>
            </div>
          )}

          {/* PAUSED OVERLAY */}
          {screenState === 'PAUSED' && (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
              <div className="w-full max-w-xs rounded-2xl bg-[#120a24] border border-white/15 p-6 text-center space-y-4 shadow-2xl">
                <h2 className="font-display text-xl font-bold text-white">Gioco in Pausa</h2>
                <div className="space-y-2.5">
                  <button
                    onClick={() => setScreenState('PLAYING')}
                    className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-sm transition-colors"
                  >
                    Riprendi
                  </button>
                  <button
                    onClick={() => startLevel(levelIndex, false)}
                    className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/15 text-white font-semibold text-sm transition-colors"
                  >
                    Ricomincia Livello
                  </button>
                  <button
                    onClick={() => setScreenState('TITLE')}
                    className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 font-semibold text-sm transition-colors"
                  >
                    Menu Principale
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* LEVEL CLEAR MODAL */}
          {screenState === 'LEVEL_CLEAR' && (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
              <div className="w-full max-w-sm rounded-2xl bg-[#120a24] border border-emerald-400/40 p-6 text-center space-y-4 shadow-2xl">
                <p className="text-xs font-semibold text-emerald-300">
                  Livello {currentLevel.levelNumber} Superato
                </p>
                <h2 className="font-display text-2xl font-black text-white">
                  {currentLevel.name}
                </h2>
                <p className="text-sm text-slate-300">
                  Prossimo livello: <strong className="text-pink-300">{getLevelConfig(levelIndex + 1).professorCount} Professori</strong> in {getLevelConfig(levelIndex + 1).name}.
                </p>
                <div className="py-2 border-y border-white/10 text-sm tabular-nums">
                  Punteggio attuale: <strong className="font-display text-emerald-400">{score.toLocaleString()} PT</strong>
                </div>
                <button
                  onClick={() => startLevel(levelIndex + 1, false)}
                  className="w-full min-h-[48px] py-3 px-5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 font-display font-bold text-sm transition-colors"
                >
                  Livello Successivo
                </button>
              </div>
            </div>
          )}

          {/* VICTORY DIPLOMA MODAL */}
          {screenState === 'VICTORY' && (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4">
              <div className="w-full max-w-md rounded-2xl bg-[#120a24] border-2 border-amber-400/60 p-6 text-center space-y-4 shadow-2xl">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-400/15 border border-amber-400/40 flex items-center justify-center">
                  <GraduationCap className="w-8 h-8 text-amber-300" />
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-bold tracking-wider text-amber-300 uppercase">
                    Congratulazioni · Polo Liceale Scalea-Praia
                  </p>
                  <h2 className="font-display text-2xl font-black text-white">
                    Diploma Conseguito!
                  </h2>
                </div>
                <div className="p-4 rounded-xl bg-white/[0.04] border border-amber-300/25 text-xs sm:text-sm text-slate-200 leading-relaxed space-y-2">
                  <p>
                    Si certifica che lo Studente ha completato con successo tutti i 5 livelli del Polo Liceale Scalea-Praia, superando le verifiche di:
                  </p>
                  <p className="font-semibold text-cyan-300">
                    prof. Guarino · prof. Grosso · prof. Garreffa · Preside
                  </p>
                </div>
                <div className="py-2 border-y border-white/10 text-sm tabular-nums space-y-1">
                  <div>
                    Votazione Finale:{' '}
                    <strong className="font-display text-emerald-400">
                      {score.toLocaleString()} PT (100/100)
                    </strong>
                  </div>
                  <div className="text-xs text-slate-400">Record: {highScore.toLocaleString()} PT</div>
                </div>
                <div className="space-y-2.5">
                  <button
                    onClick={() => startLevel(levelIndex + 1, false)}
                    className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-gradient-to-r from-pink-600 to-orange-500 text-white font-display font-bold text-sm"
                  >
                    Continua Modalità Infinita
                  </button>
                  <button
                    onClick={() => startLevel(0, true)}
                    className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/15 text-white font-semibold text-sm flex items-center justify-center gap-2"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Gioca Ancora
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* GAME OVER MODAL */}
          {screenState === 'GAME_OVER' && (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
              <div className="w-full max-w-sm rounded-2xl bg-[#120a24] border border-rose-500/40 p-6 text-center space-y-4 shadow-2xl">
                <p className="text-xs font-semibold text-rose-400">
                  Fermato nel Campus · Livello {currentLevel.levelNumber}
                </p>
                <h2 className="font-display text-2xl font-black text-white">
                  Tutti in Presidenza!
                </h2>
                <div className="py-2 border-y border-white/10 text-sm tabular-nums space-y-1">
                  <div>Punteggio: <strong className="font-display text-emerald-400">{score.toLocaleString()} PT</strong></div>
                  <div className="text-xs text-slate-400">Record: {highScore.toLocaleString()} PT</div>
                </div>
                <div className="space-y-2.5">
                  <button
                    onClick={() => startLevel(selectedStartLevel, true)}
                    className="w-full min-h-[48px] py-3 px-5 rounded-xl bg-gradient-to-r from-pink-600 to-orange-500 hover:from-pink-500 hover:to-orange-400 text-white font-display font-bold text-sm flex items-center justify-center gap-2"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Riprova
                  </button>
                  <button
                    onClick={() => setScreenState('TITLE')}
                    className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 font-semibold text-sm"
                  >
                    Cambia Livello
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {!isOnline && (
        <div className="fixed bottom-3 left-3 z-40 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 shadow-lg">
          Modalità Offline
        </div>
      )}

      <ApkInstallModal isOpen={apkModalOpen} onClose={() => setApkModalOpen(false)} />
    </div>
  );
}
