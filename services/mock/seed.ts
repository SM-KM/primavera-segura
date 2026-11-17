import type {
  AuditEntry,
  Brigade,
  Incident,
  LineFeature,
  MapPackage,
  ReportFile,
  TimelineEvent,
  User,
  UserPreferences,
  Zone,
} from '@/types/domain';

/** Demo data ("Datos ficticios") modelled on the Screen Flow Map mockups. */
export const DEMO_PASSWORD = 'Primavera2026';
export const NOW = new Date('2026-10-19T09:41:00-06:00');
const at = (hh: number, mm: number, day = 19) => new Date(`2026-10-${String(day).padStart(2, '0')}T${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:00-06:00`).toISOString();

export interface MockUser extends User {
  password: string;
  locked?: boolean;
  preferences: UserPreferences;
}

const defaultPrefs: UserPreferences = {
  missionNotifications: true,
  shareLocation: true,
  mobileData: false,
  highContrast: false,
  language: 'es',
};

const RESPONDER_NAMES = [
  'Ana Torres', 'Bruno Díaz', 'Carla Ruiz', 'Diego Morales', 'Elisa Navarro', 'Fernando Gil', 'Gabriela Soto',
  'Héctor Lara', 'Irene Campos', 'Jorge Peña', 'Karen Vega', 'Leonardo Ríos', 'Mariana Cruz', 'Nicolás Fuentes',
  'Olga Medina', 'Pablo Ortega', 'Queta Salas', 'Raúl Castillo', 'Sofía Herrera', 'Tomás Aguilar', 'Úrsula León',
  'Víctor Mendoza', 'Wendy Rojas', 'Ximena Paredes',
];
const BRIGADE_IDS = ['b-bravo', 'b-alfa', 'b-delta', 'b-eco', 'b-charlie', 'b-foxtrot'];
const BRIGADE_NAMES: Record<string, string> = {
  'b-bravo': 'Brigada Bravo',
  'b-alfa': 'Brigada Alfa',
  'b-delta': 'Brigada Delta',
  'b-eco': 'Brigada Eco',
  'b-charlie': 'Brigada Charlie',
  'b-foxtrot': 'Brigada Foxtrot',
};

const slug = (name: string) =>
  name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, '.');

export function createSeed() {
  const users: MockUser[] = [
    ...RESPONDER_NAMES.map((name, i): MockUser => {
      const brigadeId = BRIGADE_IDS[i % BRIGADE_IDS.length];
      return {
        id: `u-res-${i + 1}`,
        name,
        email: `${slug(name)}@brigadas.demo`,
        role: 'responder',
        staffId: `RES-${String(i + 14).padStart(3, '0')}`,
        brigadeId,
        brigadeName: BRIGADE_NAMES[brigadeId].replace('Brigada ', ''),
        shift: 'Turno 08:00–16:00',
        status: i === 22 || i === 23 ? 'suspended' : 'active',
        password: DEMO_PASSWORD,
        preferences: { ...defaultPrefs },
      };
    }),
    { id: 'u-coo-1', name: 'Luis Méndez', email: 'luis.mendez@brigadas.demo', role: 'coordinator', staffId: 'COO-002', shift: 'Coordinador de turno', status: 'active', password: DEMO_PASSWORD, preferences: { ...defaultPrefs } },
    { id: 'u-coo-2', name: 'Patricia Ibarra', email: 'patricia.ibarra@brigadas.demo', role: 'coordinator', staffId: 'COO-003', status: 'active', password: DEMO_PASSWORD, preferences: { ...defaultPrefs } },
    { id: 'u-coo-3', name: 'Ramón Esquivel', email: 'ramon.esquivel@brigadas.demo', role: 'coordinator', staffId: 'COO-004', status: 'active', password: DEMO_PASSWORD, preferences: { ...defaultPrefs } },
    { id: 'u-coo-4', name: 'Silvia Robles', email: 'silvia.robles@brigadas.demo', role: 'coordinator', staffId: 'COO-005', status: 'active', password: DEMO_PASSWORD, preferences: { ...defaultPrefs } },
    { id: 'u-adm-1', name: 'Elena Rosas', email: 'elena.rosas@brigadas.demo', role: 'admin', staffId: 'ADM-001', shift: 'Administradora', status: 'active', password: DEMO_PASSWORD, preferences: { ...defaultPrefs } },
    { id: 'u-adm-2', name: 'Mario Quintero', email: 'mario.quintero@brigadas.demo', role: 'admin', staffId: 'ADM-002', status: 'active', password: DEMO_PASSWORD, preferences: { ...defaultPrefs } },
  ];
  // Demo account to show A1 · action 4 (locked account).
  users.push({
    id: 'u-locked',
    name: 'Cuenta Bloqueada',
    email: 'bloqueada@brigadas.demo',
    role: 'responder',
    staffId: 'RES-099',
    status: 'active',
    locked: true,
    password: DEMO_PASSWORD,
    preferences: { ...defaultPrefs },
  });
  // Ana is the responder from the mockups: Brigada Bravo.
  users[0].brigadeId = 'b-bravo';
  users[0].brigadeName = 'Bravo';

  const incidents: Incident[] = [
    {
      id: 'inc-041', folio: 'INC-026-041', title: 'Excursionista lesionada', type: 'rescate', severity: 'alta', status: 'en_ruta',
      description: 'Lesión de tobillo en descenso. Una persona consciente, acompañada y sin movilidad autónoma.',
      zone: 'Los Toboganes', sector: 'Sector Las Planillas · Sendero principal',
      location: { lat: 20.6214, lng: -103.5352, accuracy: 8 }, reportedAt: at(9, 12), reporterName: 'Visitante validado',
      assignedBrigadeId: 'b-bravo', affectedPeople: 1, evidence: [],
    },
    {
      id: 'inc-038', folio: 'INC-026-038', title: 'Búsqueda de senderista', type: 'busqueda', severity: 'alta', status: 'en_atencion',
      description: 'Senderista sin contacto desde las 07:30 en la zona de Río Caliente.', zone: 'Río Caliente', sector: 'Sector Norte',
      location: { lat: 20.6402, lng: -103.5561, accuracy: 15 }, reportedAt: at(7, 55), reporterName: 'Familiar',
      assignedBrigadeId: 'b-alfa', affectedPeople: 1, evidence: [],
    },
    {
      id: 'inc-029', folio: 'INC-026-029', title: 'Vigilancia de quema agrícola', type: 'humo', severity: 'media', status: 'en_atencion',
      description: 'Columna de humo cercana al límite del área protegida.', zone: 'El Colli', sector: 'Sector Oriente',
      location: { lat: 20.6105, lng: -103.5098, accuracy: 20 }, reportedAt: at(8, 20), reporterName: 'Torre de vigilancia 3',
      assignedBrigadeId: 'b-delta', affectedPeople: 0, evidence: [],
    },
    {
      id: 'inc-032', folio: 'INC-026-032', title: 'Apoyo a ciclista', type: 'rescate', severity: 'baja', status: 'en_ruta',
      description: 'Ciclista con fatiga, solicita apoyo para descender.', zone: 'Las Planillas', sector: 'Sector Sur',
      location: { lat: 20.6155, lng: -103.5402, accuracy: 10 }, reportedAt: at(9, 2), reporterName: 'Guardaparques',
      assignedBrigadeId: 'b-eco', affectedPeople: 1, evidence: [],
    },
    {
      id: 'inc-049', folio: 'INC-026-049', title: 'Verificar avistamiento de humo', type: 'humo', severity: 'media', status: 'pendiente',
      description: 'Visitante reporta humo blanco sobre la ladera poniente.', zone: 'El Colli', sector: 'Sector Oriente',
      location: { lat: 20.6066, lng: -103.5187, accuracy: 25 }, reportedAt: at(9, 38), reporterName: 'Ana Torres',
      affectedPeople: 0, evidence: [],
    },
    {
      id: 'inc-047', folio: 'INC-026-047', title: 'Árbol caído en camino', type: 'otro', severity: 'baja', status: 'pendiente',
      description: 'Árbol caído bloquea parcialmente el camino de acceso.', zone: 'Cerro de San Miguel', sector: 'Sector Centro',
      location: { lat: 20.6301, lng: -103.5305, accuracy: 12 }, reportedAt: at(8, 47), reporterName: 'Brigada Charlie',
      affectedPeople: 0, evidence: [],
    },
    ...Array.from({ length: 6 }, (_, i): Incident => ({
      id: `inc-0${20 + i}`, folio: `INC-026-0${20 + i}`, title: ['Conato de incendio', 'Persona extraviada', 'Fogata no autorizada', 'Caída en sendero', 'Humo en ladera', 'Vehículo varado'][i],
      type: (['incendio', 'busqueda', 'humo', 'rescate', 'humo', 'otro'] as const)[i], severity: (['alta', 'media', 'baja', 'media', 'media', 'baja'] as const)[i],
      status: i % 2 === 0 ? 'asignado' : 'en_atencion', description: 'Incidente de seguimiento en la zona.', zone: ['Río Caliente', 'Las Planillas', 'El Colli', 'Los Toboganes', 'Cerro de San Miguel', 'La Venta'][i],
      sector: 'Sector general', location: { lat: 20.6 + i * 0.008, lng: -103.56 + i * 0.009, accuracy: 18 }, reportedAt: at(6 + i, 10, 18),
      reporterName: 'Central', affectedPeople: i % 3, evidence: [],
    })),
    ...Array.from({ length: 36 }, (_, i): Incident => ({
      id: `inc-c${i}`, folio: `INC-026-${String(i + 1).padStart(3, '0')}`, title: `Incidente cerrado ${i + 1}`,
      type: (['rescate', 'humo', 'busqueda', 'otro'] as const)[i % 4], severity: (['baja', 'media', 'alta'] as const)[i % 3],
      status: 'cerrado', description: 'Caso atendido y cerrado.', zone: ['Río Caliente', 'Las Planillas', 'El Colli', 'Los Toboganes'][i % 4],
      sector: 'Sector general', location: { lat: 20.6 + (i % 6) * 0.007, lng: -103.55 + (i % 5) * 0.008, accuracy: 15 },
      reportedAt: at(10, 0, 1 + (i % 18)), reporterName: 'Central', affectedPeople: 0, evidence: [],
    })),
  ];

  for (const inc of incidents) if (inc.assignedBrigadeId) inc.assignedBrigadeName = BRIGADE_NAMES[inc.assignedBrigadeId];

  const timeline: TimelineEvent[] = [
    { id: 'ev-1', incidentId: 'inc-041', at: at(9, 12), title: 'Incidente registrado', detail: 'Reporte de visitante validado.' },
    { id: 'ev-2', incidentId: 'inc-041', at: at(9, 18), title: 'Misión asignada a Bravo', detail: 'Confirmada por Luis Méndez.' },
    { id: 'ev-3', incidentId: 'inc-041', at: at(9, 29), title: 'Brigada en ruta', detail: 'Salida desde caseta Las Planillas.' },
  ];

  const brigades: Brigade[] = [
    { id: 'b-bravo', name: 'Brigada Bravo', members: 4, status: 'in_field', leader: 'Ana Torres', position: { lat: 20.6175, lng: -103.5298, at: at(9, 39) }, mission: { incidentId: 'inc-041', folio: 'INC-026-041', label: 'Rescate', stage: 'En ruta · Llegada en 12 min', progress: 0.45, etaMinutes: 12 } },
    { id: 'b-alfa', name: 'Brigada Alfa', members: 4, status: 'in_field', leader: 'Bruno Díaz', position: { lat: 20.6380, lng: -103.5540, at: at(9, 36) }, mission: { incidentId: 'inc-038', folio: 'INC-026-038', label: 'Búsqueda', stage: 'En sitio · Búsqueda en curso', progress: 0.7 } },
    { id: 'b-delta', name: 'Brigada Delta', members: 4, status: 'in_field', leader: 'Carla Ruiz', position: { lat: 20.6110, lng: -103.5110, at: at(9, 34) }, mission: { incidentId: 'inc-029', folio: 'INC-026-029', label: 'Vigilancia', stage: 'En sitio · Área asegurada', progress: 0.9 } },
    { id: 'b-eco', name: 'Brigada Eco', members: 4, status: 'in_field', leader: 'Diego Morales', position: { lat: 20.6140, lng: -103.5380, at: at(9, 40) }, mission: { incidentId: 'inc-032', folio: 'INC-026-032', label: 'Apoyo', stage: 'En ruta · Llegada en 8 min', progress: 0.55, etaMinutes: 8 } },
    { id: 'b-charlie', name: 'Brigada Charlie', members: 4, status: 'available', leader: 'Elisa Navarro', position: { lat: 20.6250, lng: -103.5260, at: at(9, 30) }, distanceKm: 2.4 },
    { id: 'b-foxtrot', name: 'Brigada Foxtrot', members: 4, status: 'available', leader: 'Fernando Gil', position: { lat: 20.6200, lng: -103.5450, at: at(9, 25) }, distanceKm: 3.1 },
  ];

  const square = (lat: number, lng: number, d: number) => [
    { lat: lat + d, lng: lng - d }, { lat: lat + d, lng: lng + d }, { lat: lat - d, lng: lng + d }, { lat: lat - d, lng: lng - d },
  ];
  const zones: Zone[] = [
    { id: 'z-a', name: 'Los Toboganes · Las Planillas', priority: 'A', severity: 'alta', incidentCount: 7, brigades: 2, center: { lat: 20.6190, lng: -103.5360 }, polygon: square(20.619, -103.536, 0.008) },
    { id: 'z-b', name: 'Río Caliente', priority: 'B', severity: 'media', incidentCount: 4, brigades: 1, center: { lat: 20.6400, lng: -103.5560 }, polygon: square(20.64, -103.556, 0.007) },
    { id: 'z-c', name: 'El Colli', priority: 'C', severity: 'baja', incidentCount: 3, brigades: 1, center: { lat: 20.6090, lng: -103.5130 }, polygon: square(20.609, -103.513, 0.006) },
  ];

  const layers: LineFeature[] = [
    { id: 't-1', name: 'Sendero Los Toboganes', kind: 'trail', coords: [{ lat: 20.6260, lng: -103.5440 }, { lat: 20.6214, lng: -103.5352 }, { lat: 20.6175, lng: -103.5298 }] },
    { id: 't-2', name: 'Sendero Río Caliente', kind: 'trail', coords: [{ lat: 20.6450, lng: -103.5620 }, { lat: 20.6402, lng: -103.5561 }, { lat: 20.6330, lng: -103.5480 }] },
    { id: 't-3', name: 'Sendero Cerro de San Miguel', kind: 'trail', coords: [{ lat: 20.6330, lng: -103.5350 }, { lat: 20.6301, lng: -103.5305 }, { lat: 20.6250, lng: -103.5260 }] },
    { id: 'r-1', name: 'Camino de acceso Las Planillas', kind: 'road', coords: [{ lat: 20.6100, lng: -103.5500 }, { lat: 20.6155, lng: -103.5402 }, { lat: 20.6189, lng: -103.5281 }] },
    { id: 's-1', name: 'Arroyo Río Caliente', kind: 'stream', coords: [{ lat: 20.6500, lng: -103.5700 }, { lat: 20.6420, lng: -103.5580 }, { lat: 20.6350, lng: -103.5500 }] },
    { id: 'c-1', name: 'Curva 1700 m', kind: 'contour', coords: [{ lat: 20.6280, lng: -103.5400 }, { lat: 20.6320, lng: -103.5320 }, { lat: 20.6290, lng: -103.5250 }] },
    { id: 'f-1', name: 'Bosque de pino-encino', kind: 'forest', coords: square(20.627, -103.538, 0.02) },
  ];

  const packages: MapPackage[] = [
    { id: 'pk-planillas', name: 'Las Planillas · Los Toboganes', sizeMb: 42, downloaded: false, updatedAt: at(7, 0, 15) },
    { id: 'pk-rio', name: 'Río Caliente', sizeMb: 38, downloaded: false, updatedAt: at(7, 0, 15) },
    { id: 'pk-colli', name: 'El Colli', sizeMb: 26, downloaded: false, updatedAt: at(7, 0, 12) },
  ];

  const reports: ReportFile[] = [
    { id: 'rep-1', name: 'Resumen semanal 12–18 oct.pdf', type: 'Resumen operativo', format: 'pdf', status: 'ready', createdAt: at(18, 0, 18), sizeKb: 840 },
    { id: 'rep-2', name: 'Incidentes septiembre.csv', type: 'Datos', format: 'csv', status: 'ready', createdAt: at(9, 0, 1), sizeKb: 120 },
  ];

  const audit: AuditEntry[] = [
    { id: 'au-1', at: at(9, 38), actor: 'Ana Torres', action: 'Nuevo reporte local', entity: 'incident', entityId: 'INC-026-049' },
    { id: 'au-2', at: at(9, 29), actor: 'Ana Torres', action: 'Estado de incidente actualizado', entity: 'incident', entityId: 'INC-026-041' },
    { id: 'au-3', at: at(9, 18), actor: 'Luis Méndez', action: 'Misión asignada a Bravo', entity: 'mission', entityId: 'INC-026-041' },
    { id: 'au-4', at: at(8, 2), actor: 'Elena Rosas', action: 'Cuenta suspendida', entity: 'user', entityId: 'RES-036' },
  ];

  return {
    users,
    incidents,
    timeline,
    brigades,
    zones,
    layers,
    packages,
    reports,
    audit,
    missions: [] as { id: string; incidentId: string; brigadeId: string; instruction: string; assignedAt: string }[],
    accessRequests: [] as { id: string; userId: string; reason: string }[],
    revokedRefreshTokens: new Set<string>(),
    authCodes: new Map<string, { userId: string; challenge: string }>(),
    recoverRequests: [] as string[],
    invitations: [] as string[],
    folioSeq: 49,
  };
}

export type MockDb = ReturnType<typeof createSeed>;
