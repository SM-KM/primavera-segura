import { base64UrlEncode, decodeJwt } from '@/lib/jwt';
import { s256 } from '@/lib/pkce';
import { can, PERMISSIONS, ROLE_LABELS, type PermissionKey } from '@/lib/rbac';
import { NetworkError } from '@/services/http/errors';
import type { Transport, TransportRequest, TransportResponse } from '@/services/http/transport';
import type { QueueItem } from '@/services/sync/queue';
import type { Incident, IncidentStatus, Mission, Role, StatsCompare } from '@/types/domain';
import { createSeed, type MockDb, type MockUser } from './seed';

type Ctx = { req: TransportRequest; params: Record<string, string>; query: Record<string, string>; body: any; user: MockUser | null };
type Handler = (ctx: Ctx) => TransportResponse | Promise<TransportResponse>;

const ok = (body: unknown, status = 200): TransportResponse => ({ status, body });
const fail = (status: number, code: string, message: string, extra: Record<string, unknown> = {}): TransportResponse => ({
  status,
  body: { code, message, ...extra },
});

const ACTIVE: IncidentStatus[] = ['pendiente_validacion', 'pendiente', 'asignado', 'en_ruta', 'en_atencion'];
const SEVERITY_RANK = { alta: 0, media: 1, baja: 2 } as const;

function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

export interface MockServerOptions {
  latencyMs?: number;
  db?: MockDb;
}

/**
 * In-memory implementation of the six back-end sources (AUTH, API, GEO, FILES,
 * SYNC) used in the demo environment and in tests. It enforces RBAC exactly
 * like the real API: missing permission ⇒ HTTP 403.
 */
export function createMockServer(opts: MockServerOptions = {}) {
  const db = opts.db ?? createSeed();
  const tokenVersion = new Map<string, number>();
  let online = true;
  let idSeq = 1000;
  const nextId = (p: string) => `${p}-${idSeq++}`;
  const requestLog: { method: string; path: string; body?: unknown; query?: TransportRequest['query'] }[] = [];

  const visibleUsers = () => db.users.filter((u) => u.id !== 'u-locked');
  const userById = (id: string) => db.users.find((u) => u.id === id);
  const publicUser = ({ password, locked, preferences, ...u }: MockUser) => u;

  function issueTokens(user: MockUser) {
    const now = Math.floor(Date.now() / 1000);
    const ver = tokenVersion.get(user.id) ?? 0;
    const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const payload = base64UrlEncode(
      JSON.stringify({ sub: user.id, role: user.role, name: user.name, email: user.email, ver, iat: now, exp: now + 15 * 60 }),
    );
    return {
      access_token: `${header}.${payload}.demo-signature`,
      refresh_token: `rt.${user.id}.${ver}.${nextId('r')}`,
      token_type: 'Bearer',
      expires_in: 900,
    };
  }

  function authenticate(req: TransportRequest): MockUser | null {
    const h = req.headers.Authorization;
    if (!h?.startsWith('Bearer ')) return null;
    try {
      const claims = decodeJwt(h.slice(7)) as ReturnType<typeof decodeJwt> & { ver: number };
      if (claims.exp * 1000 < Date.now()) return null;
      const user = userById(claims.sub);
      if (!user || user.status !== 'active') return null;
      if ((tokenVersion.get(user.id) ?? 0) !== claims.ver) return null;
      return user;
    } catch {
      return null;
    }
  }

  const audit = (actor: MockUser | null, action: string, entity: string, entityId: string) => {
    db.audit.unshift({ id: nextId('au'), at: new Date().toISOString(), actor: actor?.name ?? 'Sistema', action, entity, entityId });
  };

  const addEvent = (incidentId: string, title: string, detail?: string) => {
    const ev = { id: nextId('ev'), incidentId, at: new Date().toISOString(), title, detail };
    db.timeline.push(ev);
    return ev;
  };

  function createIncident(body: any, user: MockUser): Incident {
    db.folioSeq += 1;
    const inc: Incident = {
      id: nextId('inc'),
      folio: `INC-026-${String(db.folioSeq).padStart(3, '0')}`,
      title: body.title || 'Incidente registrado en campo',
      type: body.type,
      severity: body.severity,
      status: 'pendiente_validacion',
      description: body.description,
      zone: body.zone,
      sector: body.sector ?? '',
      location: body.location,
      reportedAt: new Date().toISOString(),
      reporterName: body.reporterName ?? user.name,
      affectedPeople: Number(body.affectedPeople ?? 0),
      evidence: body.evidence ?? [],
    };
    db.incidents.unshift(inc);
    addEvent(inc.id, 'Incidente registrado', `Reportado por ${inc.reporterName}. Pendiente de validación.`);
    audit(user, 'Nuevo reporte de campo', 'incident', inc.folio);
    return inc;
  }

  function buildMission(brigadeId: string): Mission | null {
    const b = db.brigades.find((x) => x.id === brigadeId);
    if (!b?.mission) return null;
    const inc = db.incidents.find((i) => i.id === b.mission!.incidentId);
    if (!inc) return null;
    const assigned = db.missions.find((m) => m.incidentId === inc.id && m.brigadeId === b.id);
    const distanceKm = b.position ? Math.round(haversineKm(b.position, inc.location) * 1.25 * 10) / 10 : 1.8;
    return {
      id: assigned?.id ?? `m-${inc.id}`,
      incidentId: inc.id,
      brigadeId: b.id,
      instruction: assigned?.instruction ?? 'Atender incidente y reportar avance.',
      status: inc.status === 'en_atencion' ? 'en_sitio' : inc.status === 'cerrado' ? 'completada' : inc.status === 'en_ruta' ? 'en_ruta' : 'asignada',
      etaMinutes: b.mission.etaMinutes ?? Math.max(4, Math.round(distanceKm * 7)),
      distanceKm,
      assignedAt: assigned?.assignedAt ?? inc.reportedAt,
      incident: inc,
      brigade: b,
    };
  }

  function filterIncidents(query: Record<string, string>, user: MockUser) {
    let list = db.incidents.filter((i) => (query.scope === 'admin' ? true : i.status !== 'archivado'));
    const myMission = user.brigadeId ? db.brigades.find((b) => b.id === user.brigadeId)?.mission?.incidentId : undefined;
    const counts = {
      activos: list.filter((i) => ACTIVE.includes(i.status)).length,
      misiones: myMission ? 1 : 0,
      cerrados: list.filter((i) => i.status === 'cerrado').length,
      archivados: db.incidents.filter((i) => i.status === 'archivado').length,
      todos: list.length,
    };
    switch (query.status) {
      case 'activos':
        list = list.filter((i) => ACTIVE.includes(i.status));
        break;
      case 'misiones':
        list = list.filter((i) => i.id === myMission);
        break;
      case 'cerrados':
        list = list.filter((i) => i.status === 'cerrado');
        break;
      case 'pendientes':
        list = list.filter((i) => i.status === 'pendiente' || i.status === 'pendiente_validacion');
        break;
      case 'archivados':
        list = list.filter((i) => i.status === 'archivado');
        break;
    }
    if (query.q) {
      const q = query.q.toLowerCase();
      list = list.filter((i) => [i.title, i.folio, i.zone, i.sector].some((f) => f.toLowerCase().includes(q)));
    }
    list = [...list].sort((a, b) =>
      query.sort === 'recent'
        ? b.reportedAt.localeCompare(a.reportedAt)
        : SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] || b.reportedAt.localeCompare(a.reportedAt),
    );
    const page = Number(query.page ?? 1);
    const pageSize = 20;
    return { items: list.slice((page - 1) * pageSize, page * pageSize), page, total: list.length, counts };
  }

  function summary(from: string, to: string) {
    const f = from ? new Date(from) : new Date('2026-10-01');
    const t = to ? new Date(to) : new Date('2026-10-19T23:59:59');
    const inRange = db.incidents.filter((i) => {
      const d = new Date(i.reportedAt);
      return d >= f && d <= t;
    });
    const active = db.incidents.filter((i) => ACTIVE.includes(i.status));
    const inField = db.brigades.filter((b) => b.status === 'in_field');
    const days = Math.max(1, Math.round((t.getTime() - f.getTime()) / 86400000));
    const bucket = Math.max(1, Math.ceil(days / 4));
    const intervals = Array.from({ length: Math.min(4, days) }, (_, k) => {
      const start = new Date(f.getTime() + k * bucket * 86400000);
      const end = new Date(Math.min(t.getTime(), start.getTime() + bucket * 86400000 - 1));
      return {
        label: `${start.getDate()}–${end.getDate()} ${['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'][start.getMonth()]}`,
        count: inRange.filter((i) => {
          const d = new Date(i.reportedAt);
          return d >= start && d <= end;
        }).length,
      };
    });
    return {
      from: f.toISOString(),
      to: t.toISOString(),
      activeIncidents: active.length,
      highSeverity: active.filter((i) => i.severity === 'alta').length,
      brigadesInField: inField.length,
      brigadesTotal: db.brigades.length,
      membersInField: inField.reduce((n, b) => n + b.members, 0),
      membersTotal: db.brigades.reduce((n, b) => n + b.members, 0),
      reportsInPeriod: inRange.length,
      reportsDeltaPct: 20,
      avgResponseMinutes: 18,
      avgResponseDeltaMinutes: -4,
      intervals,
      response: {
        cerrados: inRange.filter((i) => i.status === 'cerrado').length,
        enAtencion: db.incidents.filter((i) => i.status === 'en_atencion' || i.status === 'en_ruta').length,
        asignados: db.incidents.filter((i) => i.status === 'asignado').length,
        pendientes: db.incidents.filter((i) => i.status === 'pendiente' || i.status === 'pendiente_validacion').length,
      },
      sampleSize: inRange.length,
    };
  }

  function compare(period: string): StatsCompare {
    if (period === 'personalizado') {
      return {
        period: 'personalizado',
        current: { label: '17–19 oct', intervals: [{ label: '17 oct', count: 2 }, { label: '18 oct', count: 3 }, { label: '19 oct', count: 1 }] },
        reference: { label: '14–16 oct', intervals: [{ label: '14 oct', count: 1 }, { label: '15 oct', count: 2 }, { label: '16 oct', count: 1 }] },
        indicators: [{ label: 'Incidentes', current: '6', reference: '4', delta: '+50 %' }],
        insight: 'Muestra pequeña: la diferencia no es concluyente.',
        sampleSize: 6,
      };
    }
    const quarterly = period === 'trimestral';
    return {
      period: quarterly ? 'trimestral' : 'mensual',
      current: quarterly
        ? { label: 'Ago–Oct 2026', intervals: [{ label: 'Ago', count: 52 }, { label: 'Sep', count: 40 }, { label: 'Oct', count: 48 }] }
        : { label: 'Oct 2026', intervals: [{ label: 'S1', count: 9 }, { label: 'S2', count: 13 }, { label: 'S3', count: 12 }, { label: 'S4', count: 14 }] },
      reference: quarterly
        ? { label: 'May–Jul 2026', intervals: [{ label: 'May', count: 61 }, { label: 'Jun', count: 35 }, { label: 'Jul', count: 30 }] }
        : { label: 'Sep 2026', intervals: [{ label: 'S1', count: 8 }, { label: 'S2', count: 10 }, { label: 'S3', count: 11 }, { label: 'S4', count: 11 }] },
      indicators: quarterly
        ? [
            { label: 'Incidentes', current: '140', reference: '126', delta: '+11 %' },
            { label: 'Respuesta promedio', current: '19 min', reference: '23 min', delta: '−4 min' },
            { label: 'Severidad alta', current: '31', reference: '35', delta: '−11 %' },
          ]
        : [
            { label: 'Incidentes', current: '48', reference: '40', delta: '+20 %' },
            { label: 'Respuesta promedio', current: '18 min', reference: '22 min', delta: '−4 min' },
            { label: 'Severidad alta', current: '11', reference: '9', delta: '+22 %' },
          ],
      insight: quarterly
        ? 'Los rescates bajan en temporada de lluvias; El Colli concentra los avistamientos de humo.'
        : 'Más reportes que en septiembre, concentrados en Los Toboganes y Las Planillas.',
      sampleSize: quarterly ? 140 : 48,
    };
  }

  const routes: [TransportRequest['method'], RegExp, PermissionKey | 'public' | 'auth', Handler][] = [];
  const route = (method: TransportRequest['method'], pattern: string, perm: PermissionKey | 'public' | 'auth', handler: Handler) => {
    const keys: string[] = [];
    const re = new RegExp(`^${pattern.replace(/:(\w+)/g, (_, k) => (keys.push(k), '([^/]+)'))}$`);
    routes.push([method, re, perm, (ctx) => handler(ctx)]);
    (routes[routes.length - 1] as any).keys = keys;
  };

  // ───────────── AUTH ─────────────
  route('POST', '/auth/authorize', 'public', ({ body }) => {
    const user = db.users.find((u) => u.email === String(body.email).toLowerCase());
    if (!user || user.password !== body.password) return fail(401, 'invalid_grant', 'Credenciales inválidas');
    if (user.locked) return fail(423, 'account_locked', 'Cuenta bloqueada');
    if (user.status !== 'active') return fail(423, 'account_suspended', 'Cuenta suspendida');
    if (body.code_challenge_method !== 'S256' || !body.code_challenge) return fail(400, 'invalid_request', 'PKCE requerido');
    const code = nextId('code');
    db.authCodes.set(code, { userId: user.id, challenge: body.code_challenge });
    return ok({ code });
  });
  route('POST', '/auth/token', 'public', async ({ body }) => {
    if (body.grant_type === 'authorization_code') {
      const entry = db.authCodes.get(body.code);
      db.authCodes.delete(body.code);
      if (!entry) return fail(401, 'invalid_grant', 'Código inválido');
      if ((await s256(body.code_verifier)) !== entry.challenge) return fail(401, 'invalid_grant', 'PKCE no coincide');
      return ok(issueTokens(userById(entry.userId)!));
    }
    if (body.grant_type === 'refresh_token') {
      const [, userId, ver] = String(body.refresh_token).split('.');
      const user = userById(userId);
      if (!user || db.revokedRefreshTokens.has(body.refresh_token) || user.status !== 'active' || Number(ver) !== (tokenVersion.get(userId) ?? 0))
        return fail(401, 'invalid_grant', 'Sesión revocada');
      db.revokedRefreshTokens.add(body.refresh_token); // rotation
      return ok(issueTokens(user));
    }
    return fail(400, 'unsupported_grant_type', 'Grant no soportado');
  });
  route('POST', '/auth/recover', 'public', ({ body }) => {
    db.recoverRequests.push(String(body.email));
    return ok({ sent: true }, 202);
  });
  route('POST', '/auth/logout', 'auth', ({ body }) => {
    db.revokedRefreshTokens.add(body.refresh_token);
    return ok({ revoked: true });
  });

  // ───────────── API · me / missions ─────────────
  route('GET', '/me', 'auth', ({ user }) => ok({ ...publicUser(user!), preferences: user!.preferences }));
  route('PATCH', '/me/preferences', 'auth', ({ user, body }) => {
    user!.preferences = { ...user!.preferences, ...body };
    return ok({ ...publicUser(user!), preferences: user!.preferences });
  });
  route('GET', '/me/mission', 'missions:read_own', ({ user }) => ok(user!.brigadeId ? buildMission(user!.brigadeId) : null));

  // ───────────── API · incidents ─────────────
  route('GET', '/incidents', 'incidents:read', ({ query, user }) => ok(filterIncidents(query, user!)));
  route('POST', '/incidents', 'incidents:create', ({ body, user }) => {
    const missing = ['type', 'severity', 'description', 'zone', 'location'].filter((k) => !body[k]);
    if (missing.length) return fail(422, 'validation_error', 'Faltan campos obligatorios', { fields: missing });
    return ok(createIncident(body, user!), 201);
  });
  route('GET', '/incidents/:id', 'incidents:read', ({ params }) => {
    const inc = db.incidents.find((i) => i.id === params.id);
    return inc ? ok(inc) : fail(404, 'not_found', 'Incidente no encontrado');
  });
  route('PATCH', '/incidents/:id', 'incidents:edit', ({ params, body, user }) => {
    const inc = db.incidents.find((i) => i.id === params.id);
    if (!inc) return fail(404, 'not_found', 'Incidente no encontrado');
    Object.assign(inc, body);
    audit(user, 'Registro corregido', 'incident', inc.folio);
    addEvent(inc.id, 'Registro corregido', `Editado por ${user!.name}.`);
    return ok(inc);
  });
  route('GET', '/incidents/:id/timeline', 'incidents:read', ({ params }) =>
    ok(db.timeline.filter((e) => e.incidentId === params.id).sort((a, b) => b.at.localeCompare(a.at))),
  );
  route('GET', '/incidents/:id/location', 'incidents:read', ({ params }) => {
    const inc = db.incidents.find((i) => i.id === params.id);
    return inc ? ok(inc.location) : fail(404, 'not_found', 'Incidente no encontrado');
  });
  route('PATCH', '/incidents/:id/status', 'incidents:update_status', ({ params, body, user }) => {
    const inc = db.incidents.find((i) => i.id === params.id);
    if (!inc) return fail(404, 'not_found', 'Incidente no encontrado');
    inc.status = body.status;
    addEvent(inc.id, `Estado: ${body.status.replace('_', ' ')}`, `Actualizado por ${user!.name}.`);
    audit(user, 'Estado de incidente actualizado', 'incident', inc.folio);
    return ok(inc);
  });
  route('POST', '/incidents/:id/events', 'incidents:add_event', ({ params, body }) => {
    if (!body.title) return fail(422, 'validation_error', 'El avance necesita un título');
    return ok(addEvent(params.id, body.title, body.detail), 201);
  });
  route('POST', '/incidents/:id/archive', 'incidents:archive', ({ params, body, user }) => {
    const inc = db.incidents.find((i) => i.id === params.id);
    if (!inc) return fail(404, 'not_found', 'Incidente no encontrado');
    if (!body.reason || String(body.reason).trim().length < 5) return fail(422, 'validation_error', 'Indica el motivo del archivo');
    inc.status = 'archivado';
    inc.archivedReason = body.reason;
    audit(user, `Registro archivado: ${body.reason}`, 'incident', inc.folio);
    return ok(inc);
  });

  route('GET', '/catalog/incident-types', 'auth', () =>
    ok([
      { id: 'rescate', label: 'Rescate' },
      { id: 'humo', label: 'Humo' },
      { id: 'busqueda', label: 'Búsqueda' },
      { id: 'incendio', label: 'Incendio' },
      { id: 'otro', label: 'Otro' },
    ]),
  );
  route('GET', '/zones', 'auth', () =>
    ok(['Las Planillas', 'Los Toboganes', 'Río Caliente', 'El Colli', 'Cerro de San Miguel', 'La Venta'].map((z) => ({ id: z, label: z }))),
  );
  route('GET', '/routes', 'auth', ({ query }) => {
    const [fl, fg] = query.from.split(',').map(Number);
    const [tl, tg] = query.to.split(',').map(Number);
    const from = { lat: fl, lng: fg };
    const to = { lat: tl, lng: tg };
    const mid = { lat: (fl + tl) / 2 + 0.002, lng: (fg + tg) / 2 - 0.002 };
    const distanceKm = Math.round(haversineKm(from, to) * 1.25 * 10) / 10;
    return ok({ distanceKm, etaMinutes: Math.max(3, Math.round(distanceKm * 7)), path: [from, mid, to] });
  });

  // ───────────── API · stats / brigades / missions ─────────────
  route('GET', '/stats/summary', 'stats:read', ({ query }) => ok(summary(query.from, query.to)));
  route('GET', '/stats/compare', 'stats:read', ({ query }) => ok(compare(query.period)));
  route('GET', '/stats/admin', 'stats:admin', () => {
    const users = visibleUsers();
    return ok({
      activeUsers: users.filter((u) => u.status === 'active').length,
      totalUsers: users.length,
      suspendedUsers: users.filter((u) => u.status === 'suspended').length,
      activeIncidents: db.incidents.filter((i) => ACTIVE.includes(i.status)).length,
      reportedInPeriod: db.incidents.filter((i) => i.reportedAt >= '2026-10-01').length,
      roles: 3,
    });
  });
  route('GET', '/brigades', 'brigades:read', ({ query }) => ok(query.status ? db.brigades.filter((b) => b.status === query.status) : db.brigades));
  route('GET', '/brigades/positions', 'brigades:read', () => ok(db.brigades));
  route('GET', '/brigades/:id/position', 'incidents:read', ({ params }) => {
    const b = db.brigades.find((x) => x.id === params.id);
    return b ? ok(b.position ?? null) : fail(404, 'not_found', 'Brigada no encontrada');
  });
  route('POST', '/missions', 'missions:assign', ({ body, user }) => {
    const b = db.brigades.find((x) => x.id === body.brigadeId);
    const inc = db.incidents.find((i) => i.id === body.incidentId);
    if (!b || !inc) return fail(404, 'not_found', 'Brigada o incidente no encontrado');
    if (b.status !== 'available') return fail(409, 'brigade_busy', 'La brigada no está disponible');
    if (!body.instruction?.trim()) return fail(422, 'validation_error', 'Escribe la instrucción de misión');
    const id = nextId('m');
    db.missions.push({ id, incidentId: inc.id, brigadeId: b.id, instruction: body.instruction, assignedAt: new Date().toISOString() });
    b.status = 'in_field';
    b.mission = { incidentId: inc.id, folio: inc.folio, label: inc.title, stage: 'Asignada · Esperando confirmación', progress: 0.05 };
    inc.status = 'asignado';
    inc.assignedBrigadeId = b.id;
    inc.assignedBrigadeName = b.name;
    addEvent(inc.id, `Misión asignada a ${b.name.replace('Brigada ', '')}`, `Asignada por ${user!.name}.`);
    audit(user, `Misión asignada a ${b.name.replace('Brigada ', '')}`, 'mission', inc.folio);
    // Push notification to the brigade is sent by the back-end (system-triggered → R1).
    return ok(buildMission(b.id), 201);
  });

  // ───────────── API · reports & files ─────────────
  route('GET', '/reports', 'reports:generate', () => ok([...db.reports].sort((a, b) => b.createdAt.localeCompare(a.createdAt))));
  route('POST', '/reports', 'reports:generate', ({ body }) => {
    const r = { id: nextId('rep'), name: `${body.type} ${body.from?.slice(0, 10) ?? ''}.pdf`.trim(), type: body.type, format: 'pdf' as const, status: 'processing' as const, createdAt: new Date().toISOString() };
    db.reports.unshift(r);
    return ok(r, 202);
  });
  route('GET', '/reports/:id', 'reports:generate', ({ params }) => {
    const r = db.reports.find((x) => x.id === params.id);
    if (!r) return fail(404, 'not_found', 'Reporte no encontrado');
    if (r.status === 'processing') Object.assign(r, { status: 'ready', sizeKb: 640 }); // async job finishes
    return ok(r);
  });
  route('POST', '/exports', 'reports:generate', ({ body }) => {
    const r = { id: nextId('rep'), name: `Datos ${body.from ?? ''}.csv`, type: 'Datos', format: 'csv' as const, status: 'ready' as const, createdAt: new Date().toISOString(), sizeKb: 96 };
    db.reports.unshift(r);
    return ok(r, 201);
  });
  route('GET', '/files/:id/signed-url', 'auth', ({ params }) => ok({ url: `https://files.laprimavera.demo/${params.id}?X-Signature=demo&expires=900` }));
  route('POST', '/uploads', 'incidents:create', ({ body }) => {
    if (Number(body.size) > 10 * 1024 * 1024) return fail(413, 'too_large', 'El archivo supera 10 MB');
    const key = `evidence/${nextId('f')}-${body.name}`;
    return ok({ url: `https://files.laprimavera.demo/upload/${key}?X-Signature=demo`, key });
  });
  route('GET', '/tiles/packages', 'auth', () => ok(db.packages));
  route('GET', '/tiles/packages/:id', 'auth', ({ params }) => {
    const p = db.packages.find((x) => x.id === params.id);
    return p ? ok({ id: p.id, tiles: 1200, sizeMb: p.sizeMb }) : fail(404, 'not_found', 'Paquete no encontrado');
  });

  // ───────────── GEO ─────────────
  route('GET', '/geo/incidents', 'incidents:read', ({ query }) => {
    let list = db.incidents.filter((i) => (query.status === 'all' ? i.status !== 'archivado' : ACTIVE.includes(i.status)));
    if (query.bbox) {
      const [minLng, minLat, maxLng, maxLat] = query.bbox.split(',').map(Number);
      list = list.filter((i) => i.location.lat >= minLat && i.location.lat <= maxLat && i.location.lng >= minLng && i.location.lng <= maxLng);
    }
    return ok(list);
  });
  route('GET', '/geo/layers', 'auth', () => ok(db.layers));
  route('GET', '/trails', 'auth', ({ query }) => {
    const q = (query.q ?? '').toLowerCase();
    return ok(db.layers.filter((l) => (l.kind === 'trail' || l.kind === 'road') && l.name.toLowerCase().includes(q)));
  });
  route('GET', '/zones/hotspots', 'stats:read', ({ query }) => {
    const sorted = [...db.zones].sort((a, b) =>
      query.metric === 'brigades' ? b.brigades - a.brigades : query.metric === 'concentration' ? b.incidentCount - a.incidentCount : a.priority.localeCompare(b.priority),
    );
    return ok(sorted);
  });
  route('GET', '/export.geojson', 'reports:generate', ({ query }) => ok({ url: `https://files.laprimavera.demo/exports/incidentes-${query.from ?? 'periodo'}.geojson?X-Signature=demo`, name: 'incidentes.geojson' }));

  // ───────────── API · admin ─────────────
  route('GET', '/users', 'users:manage', ({ query }) => {
    let list = visibleUsers();
    if (query.status) list = list.filter((u) => u.status === query.status);
    if (query.q) list = list.filter((u) => `${u.name} ${u.email}`.toLowerCase().includes(query.q.toLowerCase()));
    return ok(list.map(publicUser));
  });
  route('POST', '/users/invite', 'users:manage', ({ body, user }) => {
    if (db.users.some((u) => u.email === body.email)) return fail(409, 'already_exists', 'Ya existe una cuenta con ese correo');
    const nu: MockUser = { id: nextId('u'), name: body.name, email: body.email, role: body.role, staffId: `NEW-${idSeq}`, status: 'invited', password: '', preferences: db.users[0].preferences };
    db.users.push(nu);
    db.invitations.push(body.email);
    audit(user, `Invitación enviada a ${body.email}`, 'user', nu.staffId);
    return ok(publicUser(nu), 201);
  });
  route('PATCH', '/users/:id/status', 'users:manage', ({ params, body, user }) => {
    const u = userById(params.id);
    if (!u) return fail(404, 'not_found', 'Usuario no encontrado');
    u.status = body.status;
    if (body.status === 'suspended') tokenVersion.set(u.id, (tokenVersion.get(u.id) ?? 0) + 1); // revoke sessions
    audit(user, body.status === 'suspended' ? 'Cuenta suspendida' : 'Cuenta reactivada', 'user', u.staffId);
    return ok(publicUser(u));
  });
  route('PUT', '/users/:id/role', 'roles:manage', ({ params, body, user }) => {
    const u = userById(params.id);
    if (!u) return fail(404, 'not_found', 'Usuario no encontrado');
    u.role = body.role as Role;
    tokenVersion.set(u.id, (tokenVersion.get(u.id) ?? 0) + 1);
    audit(user, `Rol cambiado a ${ROLE_LABELS[u.role]}`, 'user', u.staffId);
    return ok(publicUser(u));
  });
  route('GET', '/roles', 'roles:manage', () => {
    const users = visibleUsers();
    return ok(
      (['responder', 'coordinator', 'admin'] as Role[]).map((role) => ({
        role,
        label: ROLE_LABELS[role],
        description: role === 'responder' ? 'Operación en campo' : role === 'coordinator' ? 'Despacho y análisis' : 'Datos, cuentas y auditoría',
        count: users.filter((u) => u.role === role).length,
      })),
    );
  });
  route('GET', '/permissions', 'roles:manage', () =>
    ok(Object.entries(PERMISSIONS).map(([key, p]) => ({ key, label: p.label, roles: p.roles }))),
  );
  route('GET', '/health', 'stats:admin', () =>
    ok({ status: 'ok', checkedAt: new Date().toISOString(), services: ['AUTH', 'API', 'GEO', 'FILES', 'SYNC'].map((name) => ({ name, status: 'ok' })) }),
  );
  route('GET', '/audit', 'audit:read', ({ query }) => {
    let list = db.audit;
    if (query.entity) list = list.filter((a) => a.entity === query.entity);
    return ok(list.slice(0, query.limit ? Number(query.limit) : 50));
  });
  route('POST', '/access-requests', 'auth', ({ body, user }) => {
    const id = nextId('ar');
    db.accessRequests.push({ id, userId: user!.id, reason: body.reason });
    audit(user, 'Solicitud de revisión de rol', 'access_request', id);
    return ok({ id }, 201);
  });

  // ───────────── SYNC ─────────────
  route('GET', '/sync/status', 'sync:push', () => ok({ pending: 0, lastSyncAt: new Date().toISOString() }));
  route('POST', '/sync/batch', 'sync:push', ({ body, user }) => {
    const results = (body.items as QueueItem[]).map((item) => {
      try {
        if (item.kind === 'incident.create') {
          const inc = createIncident(item.payload, user!);
          return { id: item.id, ok: true, folio: inc.folio };
        }
        if (item.kind === 'incident.status') {
          const inc = db.incidents.find((i) => i.id === item.payload.incidentId);
          if (!inc) return { id: item.id, ok: false, error: 'not_found' };
          inc.status = item.payload.status;
          addEvent(inc.id, `Estado: ${item.payload.status.replace('_', ' ')}`, 'Sincronizado desde el dispositivo.');
          return { id: item.id, ok: true };
        }
        if (item.kind === 'incident.event') {
          addEvent(item.payload.incidentId, item.payload.title, item.payload.detail);
          return { id: item.id, ok: true };
        }
        return { id: item.id, ok: true };
      } catch (e) {
        return { id: item.id, ok: false, error: String(e) };
      }
    });
    return ok({ results });
  });

  const transport: Transport = async (req) => {
    if (opts.latencyMs) await new Promise((r) => setTimeout(r, opts.latencyMs));
    if (!online) throw new NetworkError();
    requestLog.push({ method: req.method, path: req.path, body: req.body, query: req.query });
    for (const r of routes) {
      const [method, re, perm, handler] = r;
      if (method !== req.method) continue;
      const m = re.exec(req.path);
      if (!m) continue;
      const keys: string[] = (r as any).keys;
      const params = Object.fromEntries(keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
      const query = Object.fromEntries(
        Object.entries(req.query ?? {})
          .filter(([, v]) => v !== undefined && v !== null && v !== '')
          .map(([k, v]) => [k, String(v)]),
      );
      const user = authenticate(req);
      if (perm !== 'public') {
        if (!user) return fail(401, 'unauthorized', 'Sesión inválida o expirada');
        if (perm !== 'auth' && !can(user.role, perm))
          return fail(403, 'SEG-403', `Tu rol (${ROLE_LABELS[user.role]}) no tiene el permiso "${PERMISSIONS[perm].label}".`, { permission: perm });
      }
      return handler({ req, params, query, body: req.body ?? {}, user });
    }
    return fail(404, 'not_found', `Ruta no encontrada: ${req.method} ${req.path}`);
  };

  return {
    db,
    transport,
    requestLog,
    setOnline(v: boolean) {
      online = v;
    },
    isOnline: () => online,
    /** Helper for tests: did the app call this endpoint? */
    called(method: string, path: string | RegExp) {
      return requestLog.some((r) => r.method === method && (typeof path === 'string' ? r.path === path : path.test(r.path)));
    },
  };
}

export type MockServer = ReturnType<typeof createMockServer>;
