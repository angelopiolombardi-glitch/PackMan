import { LevelConfig, ProfessorConfig, ProfessorId } from './types';

export const PROFESSOR_ROSTER: Record<ProfessorId, ProfessorConfig> = {
  guarino: {
    id: 'guarino',
    name: 'prof. Guarino',
    title: 'Statistica',
    color: '#00f0ff',
    accentColor: '#cffafe',
    scatterNodeId: 0, // (650, 650) Biblioteca
  },
  grosso: {
    id: 'grosso',
    name: 'prof. Grosso',
    title: 'Analisi Logica',
    color: '#ff2a85',
    accentColor: '#fbcfe8',
    scatterNodeId: 4, // (3450, 650) Magazzino
  },
  garreffa: {
    id: 'garreffa',
    name: 'prof. Garreffa',
    title: 'Scienze',
    color: '#ff7b00',
    accentColor: '#fed7aa',
    scatterNodeId: 24, // (3450, 3450) Palestra
  },
  preside: {
    id: 'preside',
    name: 'Preside',
    title: 'Presidenza',
    color: '#b829ff',
    accentColor: '#e9d5ff',
    scatterNodeId: 20, // (650, 3450) Giardino Botanico
  },
};

export const LEVELS: LevelConfig[] = [
  {
    levelNumber: 1,
    name: 'Cortile & Corridoi',
    subtitle: '1 Professore · prof. Guarino',
    wallColor: '#00f0ff',
    wallGlow: 'rgba(0, 240, 255, 0.45)',
    professorCount: 1,
    professors: ['guarino'],
    carMaxSpeed: 490,
    profSpeed: 315,
    frightDuration: 9,
    timeOfDay: 8.25, // Mattina (08:15)
  },
  {
    levelNumber: 2,
    name: 'Biblioteca e Laboratorio Linguistico',
    subtitle: '2 Professori · prof. Guarino e prof. Grosso',
    wallColor: '#ff2a85',
    wallGlow: 'rgba(255, 42, 133, 0.45)',
    professorCount: 2,
    professors: ['guarino', 'grosso'],
    carMaxSpeed: 505,
    profSpeed: 345,
    frightDuration: 8,
    timeOfDay: 11.5, // Ricreazione
  },
  {
    levelNumber: 3,
    name: 'Lab Informatica e Segretaria',
    subtitle: '3 Professori · Arriva prof. Garreffa!',
    wallColor: '#ffb800',
    wallGlow: 'rgba(255, 184, 0, 0.45)',
    professorCount: 3,
    professors: ['guarino', 'grosso', 'garreffa'],
    carMaxSpeed: 520,
    profSpeed: 375,
    frightDuration: 7,
    timeOfDay: 17.5, // Tramonto Vice
  },
  {
    levelNumber: 4,
    name: 'Aula Magna & Palestra',
    subtitle: '4 Professori · Scende in campo il Preside!',
    wallColor: '#00ff9d',
    wallGlow: 'rgba(0, 255, 157, 0.45)',
    professorCount: 4,
    professors: ['guarino', 'grosso', 'garreffa', 'preside'],
    carMaxSpeed: 535,
    profSpeed: 405,
    frightDuration: 6,
    timeOfDay: 19.2, // Sera Neon
  },
  {
    levelNumber: 5,
    name: 'Presidenza',
    subtitle: '4 Professori Turbo · Esame di Maturità!',
    wallColor: '#b829ff',
    wallGlow: 'rgba(184, 41, 255, 0.5)',
    professorCount: 4,
    professors: ['guarino', 'grosso', 'garreffa', 'preside'],
    carMaxSpeed: 550,
    profSpeed: 440,
    frightDuration: 5,
    timeOfDay: 21.5, // Notte Neon con Fari
  },
];

export function getLevelConfig(levelIndex: number): LevelConfig {
  if (levelIndex < LEVELS.length) {
    return LEVELS[levelIndex];
  }
  const base = LEVELS[levelIndex % LEVELS.length];
  const extraSpeed = Math.min(110, (levelIndex - 4) * 20);
  return {
    ...base,
    levelNumber: levelIndex + 1,
    name: `Campus Infinito #${levelIndex + 1}`,
    subtitle: '4 Professori · Corsa per il record assoluto',
    professorCount: 4,
    professors: ['guarino', 'grosso', 'garreffa', 'preside'],
    carMaxSpeed: Math.min(620, base.carMaxSpeed + extraSpeed * 0.5),
    profSpeed: Math.min(540, 440 + extraSpeed),
    frightDuration: Math.max(3.5, 5 - (levelIndex - 4) * 0.3),
  };
}
