export type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT' | 'NONE';

export type GameScreenState =
  | 'TITLE'
  | 'READY'
  | 'PLAYING'
  | 'PAUSED'
  | 'CAUGHT'
  | 'LEVEL_CLEAR'
  | 'GAME_OVER'
  | 'VICTORY';

export type ProfessorId = 'guarino' | 'grosso' | 'garreffa' | 'preside';

export type GhostMode = 'CHASE' | 'SCATTER' | 'FRIGHTENED' | 'EATEN';

export interface ProfessorConfig {
  id: ProfessorId;
  name: string;
  title: string;
  color: string;
  accentColor: string;
  scatterNodeId: number;
}

export interface LevelConfig {
  levelNumber: number;
  name: string;
  subtitle: string;
  wallColor: string;
  wallGlow: string;
  professorCount: number;
  professors: ProfessorId[];
  carMaxSpeed: number; // world px/s
  profSpeed: number; // world px/s
  frightDuration: number; // seconds
  timeOfDay: number; // 8.25 morning, 13.5 noon, 18.2 sunset, 21.0 night
}

export interface CampusBuilding {
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  roofColor: string;
  neonColor: string;
  label: string;
  skylight: boolean;
}

export interface CampusTree {
  x: number;
  y: number;
  scale: number;
}

export interface CampusBench {
  x: number;
  y: number;
}

export interface ParkingSpot {
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  isBus: boolean;
}

export interface BikeRack {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface RoadNode {
  id: number;
  x: number;
  y: number;
  neighbors: number[];
}

export interface CampusPellet {
  id: number;
  x: number;
  y: number;
  isEspresso: boolean;
  collected: boolean;
  bob: number;
}

export interface CampusProfessor {
  id: ProfessorId;
  name: string;
  color: string;
  accentColor: string;
  x: number;
  y: number;
  angle: number;
  currentNodeId: number;
  targetNodeId: number;
  prevNodeId: number;
  mode: GhostMode;
  releaseTimer: number;
  inHouse: boolean;
  scatterNodeId: number;
}

export interface BonusItem {
  active: boolean;
  x: number;
  y: number;
  timer: number;
  label: string;
  points: number;
  emoji: string;
}

export interface FloatingScore {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}
