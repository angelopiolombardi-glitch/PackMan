import {
  BikeRack,
  CampusBench,
  CampusBuilding,
  CampusPellet,
  CampusTree,
  ParkingSpot,
  RoadNode,
} from './types';

export const WORLD_WIDTH = 4200;
export const WORLD_HEIGHT = 4200;
export const CAMPUS_MIN = 420;
export const CAMPUS_MAX = 3780;

export const ROAD_X = [650, 1350, 2050, 2750, 3450];
export const ROAD_Y = [650, 1350, 2050, 2750, 3450];

export interface CampusWorldData {
  buildings: CampusBuilding[];
  trees: CampusTree[];
  benches: CampusBench[];
  parkingSpots: ParkingSpot[];
  bikeRacks: BikeRack[];
  nodes: RoadNode[];
  houseNodeId: number;
  houseExitNodeId: number;
  studentSpawn: { x: number; y: number; angle: number };
}

export function buildCampusWorld(): CampusWorldData {
  const buildings: CampusBuilding[] = [];
  const trees: CampusTree[] = [];
  const benches: CampusBench[] = [];
  const parkingSpots: ParkingSpot[] = [];
  const bikeRacks: BikeRack[] = [];

  const padiglioni: Record<
    string,
    { label: string; color: string; roof: string; neon: string; skylight: boolean }
  > = {
    '0,0': { label: 'BIBLIOTECA', color: '#272945', roof: '#36395e', neon: '#00f0ff', skylight: true },
    '1,0': { label: 'SEGRETARIA & PRESIDENZA', color: '#3b2142', roof: '#4e2c57', neon: '#ff2a85', skylight: false },
    '2,0': { label: 'AULA MAGNA', color: '#292547', roof: '#393363', neon: '#ffb800', skylight: true },
    '3,0': { label: 'MAGAZZINO', color: '#24303c', roof: '#324252', neon: '#00ff9d', skylight: false },

    '0,1': { label: 'LAB INFORMATICA', color: '#1e2f47', roof: '#294161', neon: '#00f0ff', skylight: true },
    '1,1': { label: 'LAB LINGUISTICO', color: '#2d2645', roof: '#3e355e', neon: '#ff2a85', skylight: true },
    '2,1': { label: 'AULE - ALA B', color: '#2d2645', roof: '#3e355e', neon: '#b829ff', skylight: true },

    '0,2': { label: 'MENSA & BAR', color: '#3d2838', roof: '#52364b', neon: '#ffb800', skylight: true },
    '2,2': { label: 'AULE - ALA C', color: '#2d2645', roof: '#3e355e', neon: '#00f0ff', skylight: true },

    '3,3': { label: 'PALESTRA', color: '#1f3644', roof: '#2b4b5e', neon: '#00ff9d', skylight: true },
  };

  for (let ix = 0; ix < ROAD_X.length - 1; ix++) {
    for (let iy = 0; iy < ROAD_Y.length - 1; iy++) {
      const x1 = ROAD_X[ix] + 75;
      const y1 = ROAD_Y[iy] + 75;
      const x2 = ROAD_X[ix + 1] - 75;
      const y2 = ROAD_Y[iy + 1] - 75;
      const bw = x2 - x1;
      const bh = y2 - y1;
      const key = `${ix},${iy}`;

      if (padiglioni[key]) {
        const p = padiglioni[key];
        buildings.push({
          x: x1 + 15,
          y: y1 + 15,
          w: bw - 30,
          h: bh - 30,
          color: p.color,
          roofColor: p.roof,
          neonColor: p.neon,
          label: p.label,
          skylight: p.skylight,
        });
      } else if (key === '1,2') {
        // Cortile Ricreazione
        for (let t = 0; t < 8; t++) {
          trees.push({
            x: x1 + 50 + (t % 4) * 145,
            y: y1 + 45 + Math.floor(t / 4) * 440,
            scale: 0.95,
          });
        }
        for (let b = 0; b < 4; b++) {
          benches.push({
            x: x1 + 135 + (b % 2) * 260,
            y: y1 + 165 + Math.floor(b / 2) * 200,
          });
        }
      } else if (key === '0,3') {
        // Giardino Botanico (posizionamento deterministico attorno ai bordi del parco)
        const gardenOffsets = [
          [70, 75], [470, 80], [90, 460], [460, 455],
          [190, 190], [360, 340], [160, 360], [375, 175],
        ];
        for (const [gx, gy] of gardenOffsets) {
          trees.push({ x: x1 + gx, y: y1 + gy, scale: 1.05 });
        }
      } else if (key === '3,1') {
        // Parcheggio Docenti (Strisce Gialle)
        for (let row = 0; row < 2; row++) {
          for (let col = 0; col < 6; col++) {
            parkingSpots.push({
              x: x1 + 45 + col * 78,
              y: y1 + 70 + row * 280,
              w: 58,
              h: 105,
              color: '#facc15',
              isBus: false,
            });
          }
        }
      } else if (key === '3,2') {
        // Parcheggio Studenti & Scuolabus (Strisce Bianche + Rastrelliere)
        for (let col = 0; col < 5; col++) {
          parkingSpots.push({
            x: x1 + 45 + col * 92,
            y: y1 + 60,
            w: 72,
            h: 130,
            color: '#ffffff',
            isBus: true,
          });
        }
        bikeRacks.push({ x: x1 + 70, y: y1 + 360, w: 180, h: 35 });
        bikeRacks.push({ x: x1 + 290, y: y1 + 360, w: 180, h: 35 });
      }
    }
  }

  // Alberi perimetrali lungo i viali del campus
  for (let pos = 550; pos <= 3550; pos += 280) {
    trees.push({ x: 515, y: pos, scale: 0.95 });
    trees.push({ x: 3585, y: pos, scale: 0.95 });
    trees.push({ x: pos, y: 515, scale: 0.95 });
    trees.push({ x: pos, y: 3585, scale: 0.95 });
  }

  // Build 5x5 road intersection graph (indices 0..24: id = row * 5 + col)
  const nodes: RoadNode[] = [];
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 5; col++) {
      const id = row * 5 + col;
      const neighbors: number[] = [];
      if (col > 0) neighbors.push(row * 5 + (col - 1));
      if (col < 4) neighbors.push(row * 5 + (col + 1));
      if (row > 0) neighbors.push((row - 1) * 5 + col);
      if (row < 4) neighbors.push((row + 1) * 5 + col);
      nodes.push({
        id,
        x: ROAD_X[col],
        y: ROAD_Y[row],
        neighbors,
      });
    }
  }

  // Add open courtyard & parking shortcut nodes connected to surrounding intersections
  const addShortcutNode = (x: number, y: number, connectIds: number[]) => {
    const id = nodes.length;
    nodes.push({ id, x, y, neighbors: [...connectIds] });
    for (const targetId of connectIds) {
      nodes[targetId].neighbors.push(id);
    }
    return id;
  };

  // Cortile Ricreazione center (between (1,2)=11, (2,2)=12, (1,3)=16, (2,3)=17)
  addShortcutNode(1700, 2400, [11, 12, 16, 17]);
  // Parcheggio Docenti center (between (3,1)=8, (4,1)=9, (3,2)=13, (4,2)=14)
  addShortcutNode(3100, 1700, [8, 9, 13, 14]);
  // Parcheggio Scuolabus center (between (3,2)=13, (4,2)=14, (3,3)=18, (4,3)=19)
  addShortcutNode(3100, 2400, [13, 14, 18, 19]);

  return {
    buildings,
    trees,
    benches,
    parkingSpots,
    bikeRacks,
    nodes,
    houseNodeId: 7, // (2050, 1350) davanti Segreteria & Aula Magna
    houseExitNodeId: 12, // (2050, 2050) incrocio centrale
    studentSpawn: { x: 2050, y: 2750, angle: -Math.PI / 2 },
  };
}

export function buildCampusPellets(world: CampusWorldData): CampusPellet[] {
  const pellets: CampusPellet[] = [];
  let nextId = 1;
  const minDistSq = 135 * 135;

  const isNearExisting = (x: number, y: number) =>
    pellets.some((p) => (p.x - x) ** 2 + (p.y - y) ** 2 < minDistSq);

  // 4 Caffè Espresso Power-Up agli angoli principali del campus
  const espressoCoords = [
    { x: 650, y: 650 },
    { x: 3450, y: 650 },
    { x: 650, y: 3450 },
    { x: 3450, y: 3450 },
  ];

  for (const ep of espressoCoords) {
    pellets.push({
      id: nextId++,
      x: ep.x,
      y: ep.y,
      isEspresso: true,
      collected: false,
      bob: Math.random() * Math.PI * 2,
    });
  }

  // Appunti lungo tutti i viali orizzontali e verticali
  for (const ry of ROAD_Y) {
    for (let x = 650; x <= 3450; x += 175) {
      // Skip directly on student spawn
      if (Math.hypot(x - world.studentSpawn.x, ry - world.studentSpawn.y) < 90) continue;
      if (!isNearExisting(x, ry)) {
        pellets.push({
          id: nextId++,
          x,
          y: ry,
          isEspresso: false,
          collected: false,
          bob: (x + ry) * 0.01,
        });
      }
    }
  }

  for (const rx of ROAD_X) {
    for (let y = 650; y <= 3450; y += 175) {
      if (Math.hypot(rx - world.studentSpawn.x, y - world.studentSpawn.y) < 90) continue;
      if (!isNearExisting(rx, y)) {
        pellets.push({
          id: nextId++,
          x: rx,
          y,
          isEspresso: false,
          collected: false,
          bob: (rx + y) * 0.01,
        });
      }
    }
  }

  // Appunti bonus nei cortili aperti e parcheggi
  const courtyardSpots = [
    { x: 1700, y: 2400 },
    { x: 3100, y: 1700 },
    { x: 3100, y: 2400 },
    { x: 1000, y: 3100 },
    { x: 1700, y: 3030 },
    { x: 2400, y: 3030 },
  ];

  for (const spot of courtyardSpots) {
    if (!isNearExisting(spot.x, spot.y)) {
      pellets.push({
        id: nextId++,
        x: spot.x,
        y: spot.y,
        isEspresso: false,
        collected: false,
        bob: spot.x * 0.01,
      });
    }
  }

  return pellets;
}

export function isPointInBuilding(
  buildings: CampusBuilding[],
  x: number,
  y: number,
  margin = 0
): CampusBuilding | null {
  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i];
    if (
      x + margin > b.x &&
      x - margin < b.x + b.w &&
      y + margin > b.y &&
      y - margin < b.y + b.h
    ) {
      return b;
    }
  }
  return null;
}
