// ════════════════════════════════════════════════════════════════════════════
// CELINA QUANTUM 4.6 · INVENTARIO GITHUB + CUOTAS INICIALES — archivo único (reemplaza src/App.tsx)
// Actualización 30/12/2026: inventario y cuotas iniciales desde GitHub, colores vivos y numeración de lotes. Build final pendiente en el repositorio original.
//
// Dependencias: las mismas de v3.0/4.0 (react, react-map-gl 7 /maplibre, maplibre-gl 4, lucide-react, Tailwind).
// Inventario: public/lotes.json; cuotas: public/cuotas_globales.json del mismo repositorio GitHub. Conserva los planos GeoJSON de public/.
// Los estilos globales (incluida la corrección de la franja lateral heredada de la plantilla de Vite)
// van dentro de este archivo: no hace falta tocar index.css ni App.css.
//
// AJUSTES COMERCIALES → sección "config/commercial.ts" (tipo de cambio, campañas, proyectos excluidos).
// ENTORNO URBANO → catálogo propio en public/anclas/<plano>.geojson si existe; si no, OpenStreetMap (ODbL).
// ACCESO: las claves no están en texto plano (hash PBKDF2), pero la verificación ocurre en el navegador:
// NO es seguridad real. Requiere un servidor de autenticación para resolverlo (VITE_AUTH_MODE=server).
// ════════════════════════════════════════════════════════════════════════════
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import MapGL, { GeolocateControl, Layer, type MapLayerMouseEvent, type MapRef, Marker, Source } from 'react-map-gl/maplibre';
import maplibregl from 'maplibre-gl';
import { AlertCircle, ArrowLeft, ArrowRight, Calculator, Check, CheckCircle2, ChevronDown, Compass, Copy, Database, ExternalLink, Info, Layers, Loader2, LocateFixed, Lock, LogOut, MapPin, MapPinned, Maximize2, Minimize2, Minus, PencilLine, Plus, Printer, RefreshCw, RotateCcw, ScanSearch, Search, Send, Settings2, ShieldAlert, SlidersHorizontal, UserRound, X } from 'lucide-react';
import 'maplibre-gl/dist/maplibre-gl.css';


// ══════════════════════════════════════════════════════════════════════
// Entorno (funciona aunque el repositorio no tenga vite-env.d.ts)
// ══════════════════════════════════════════════════════════════════════
const ENV: { VITE_AUTH_MODE?: string; VITE_AUDIT_ENDPOINT?: string } =
  ((import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {});

// ══════════════════════════════════════════════════════════════════════
// config/maps.ts
// ══════════════════════════════════════════════════════════════════════
// Configuración cartográfica. Cambiar aquí la fuente satelital NO requiere tocar componentes.
const GLYPHS = 'https://basemaps.cartocdn.com/fonts/{fontstack}/{range}.pbf';

/** Mapa cartográfico claro (CARTO Positron, uso libre con atribución). */
export const ESTILO_CARTOGRAFICO = 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json';

/** Estilo mínimo: fondo + tipografías. Sobre él se monta la capa satelital (y sirve de respaldo si falla la red). */
export const ESTILO_MINIMO = {
  version: 8 as const,
  sources: {},
  glyphs: GLYPHS,
  layers: [{ id: 'fondo', type: 'background' as const, paint: { 'background-color': '#0A1A2B' } }]
};

export const FUENTE_TEXTO = ['Open Sans Regular'];
export const FUENTE_TEXTO_FUERTE = ['Open Sans Bold'];
export const FUENTE_TITULO = ['Montserrat SemiBold'];

export interface FuenteSatelital {
  id: string;
  nombre: string;
  tiles: string[];
  maxzoom: number;
  attribution: string;
  /** Nota de licencia. */
  nota: string;
}

export const FUENTES_SATELITALES: Record<string, FuenteSatelital> = {
  // Fuente usada desde v3.0 (se mantiene para no cambiar el comportamiento sin autorización).
  'google-no-oficial': {
    id: 'google-no-oficial',
    nombre: 'Google (endpoint no documentado)',
    tiles: ['https://mt1.google.com/vt/lyrs=s&x={x}&y={y}&z={z}'],
    maxzoom: 20,
    attribution: 'Imágenes © Google',
    nota: 'Endpoint no documentado de Google: su política exige acuerdo para uso de teselas. Riesgo de licencia/bloqueo.'
  },
  'esri-world-imagery': {
    id: 'esri-world-imagery',
    nombre: 'Esri World Imagery',
    tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
    maxzoom: 19,
    attribution: 'Imágenes © Esri, Maxar, Earthstar Geographics',
    nota: 'El uso comercial requiere licencia de Esri. No activar sin autorización.'
  }
};

/** Fuente activa. Cambiar a 'esri-world-imagery' solo con autorización del propietario. */
export const FUENTE_SATELITAL_ACTIVA = 'google-no-oficial';

export const CENTRO_INICIAL = { longitude: -63.2435, latitude: -17.3635, zoom: 12 };

// ══════════════════════════════════════════════════════════════════════
// config/projects.ts
// ══════════════════════════════════════════════════════════════════════
// Catálogo de regionales y proyectos (sin cambios respecto de v3.0).
export const PROYECTOS_POR_REGIONAL: Record<string, string[]> = {
  'SANTA CRUZ': [
    'URUBÓ NORTE', 'ROSA RODALI', 'CELINA PAILÓN', 'EL ENCANTO', 'EL ENCANTO FASE 2',
    'SANTA ROSA - FASE 1', 'SANTA ROSA - FASE 2', 'SANTA ROSA - FASE 3', 'TAMARINDO',
    'JARDINES DEL BOSQUE', 'EL PORVENIR', 'EL PORVENIR FASE 2'
  ],
  MONTERO: [
    'MUYURINA', 'LOS JARDINES', 'EL RENACER', 'CELINA 3', 'CELINA 4', 'CELINA 5',
    'RANCHO NUEVO', 'CELINA X', 'CAÑAVERAL', 'SANTA FE', 'VILLA BELLA VIVIENDAS'
  ],
  'SATÉLITE NORTE': [
    'CELINA 7 FASE 3', 'CELINA 8', 'CLARA CHUCHIO', 'SAN JORGE',
    'CELINA VII FASE 1', 'CELINA VII FASE 2', 'PRADERAS DEL NORTE', 'NARANJAL III', 'CELINA II'
  ]
};

export const ALIAS_PROYECTOS: Record<string, string[]> = {
  'URUBÓ NORTE': ['CELINA URUBO DEL NORTE', 'URUBO NORTE', 'URUBÓ DEL NORTE', 'URUBO DEL NORTE'],
  'ROSA RODALI': ['ROSA RODALI', 'ROSA DE RODALI', 'CELINA ROSA RODALI'],
  'CELINA PAILÓN': ['CELINA PAILON', 'PAILON'],
  'EL ENCANTO': ['EL ENCANTO', 'CELINA EL ENCANTO'],
  'EL ENCANTO FASE 2': ['EL ENCANTO FASE 2', 'EL ENCANTO 2', 'EL ENCANTO FASE II', 'CELINA EL ENCANTO FASE 2'],
  'SANTA ROSA - FASE 1': ['SANTA ROSA FASE 1', 'SANTA ROSA - FASE 1', 'SANTA ROSA 1'],
  'SANTA ROSA - FASE 2': ['SANTA ROSA FASE 2', 'SANTA ROSA - FASE 2', 'SANTA ROSA 2'],
  'SANTA ROSA - FASE 3': ['SANTA ROSA FASE 3', 'SANTA ROSA - FASE 3', 'SANTA ROSA 3'],
  TAMARINDO: ['TAMARINDO', 'CELINA TAMARINDO'],
  'JARDINES DEL BOSQUE': ['JARDINES DEL BOSQUE'],
  'EL PORVENIR': ['EL PORVENIR', 'CELINA EL PORVENIR'],
  'EL PORVENIR FASE 2': ['EL PORVENIR FASE 2', 'EL PORVENIR 2', 'EL PORVENIR FASE II', 'CELINA EL PORVENIR FASE 2'],
  MUYURINA: ['CELINA MUYURINA', 'MUYURINA'],
  'LOS JARDINES': ['LOS JARDINES', 'CELINA LOS JARDINES'],
  'EL RENACER': ['EL RENACER', 'CELINA EL RENACER'],
  'CELINA 3': ['CELINA III', 'CELINA 3'],
  'CELINA 4': ['CELINA IV', 'CELINA 4'],
  'CELINA 5': ['CELINA V', 'CELINA 5'],
  'RANCHO NUEVO': ['CELINA - RANCHO NUEVO', 'RANCHO NUEVO', 'CELINA RANCHO NUEVO'],
  'CELINA X': ['CELINA X', 'CELINA 10'],
  CAÑAVERAL: ['CAÑAVERAL', 'CELINA CAÑAVERAL'],
  'SANTA FE': ['CELINA SANTA FE', 'SANTA FE'],
  'VILLA BELLA VIVIENDAS': ['VILLA BELLA', 'VILLA BELLA VIVIENDAS'],
  'CELINA 7 FASE 3': ['CELINA VII FASE 3', 'CELINA 7 FASE 3'],
  'CELINA 8': ['CELINA 8', 'CELINA VIII'],
  'CLARA CHUCHIO': ['CELINA CLARA CHUCHIO', 'CLARA CHUCHIO'],
  'SAN JORGE': ['SAN JORGE', 'CELINA SAN JORGE'],
  'CELINA VII FASE 1': ['CELINA VII FASE 1', 'CELINA 7 FASE 1'],
  'CELINA VII FASE 2': ['CELINA VII FASE 2', 'CELINA 7 FASE 2'],
  'PRADERAS DEL NORTE': ['PRADERAS DEL NORTE', 'CELINA PRADERAS DEL NORTE', 'LAS PRADERAS', 'CELINA LAS PRADERAS'],
  'NARANJAL III': ['NARANJAL III', 'NARANJAL 3'],
  'CELINA II': ['CELINA II', 'CELINA 2']
};

/** Nombre exacto del archivo GeoJSON (misma convención de v3.0). */
export const archivoPlano = (proyecto: string): string => {
  const especiales: Record<string, string> = {
    'URUBÓ NORTE': 'urubó_norte.geojson',
    'SANTA ROSA - FASE 1': 'santa_rosa_-_fase_1.geojson',
    'SANTA ROSA - FASE 2': 'santa_rosa_-_fase_2.geojson',
    'SANTA ROSA - FASE 3': 'santa_rosa_-_fase_3.geojson'
  };
  const nombre = especiales[proyecto] || `${proyecto.toLowerCase().replace(/\s+/g, '_')}.geojson`;
  return '/' + encodeURIComponent(nombre);
};

// ══════════════════════════════════════════════════════════════════════
// config/theme.ts
// ══════════════════════════════════════════════════════════════════════
/** Identidad visual Celina Quantum 4.1 — Signature Experience. */
export const C = {
  noche: '#071523',
  noche2: '#0C1E31',
  noche3: '#14293F',
  azul: '#1769E0',
  azulHover: '#1259C4',
  blanco: '#F8FAFC',
  pizarra: '#64748B',
  tinta: '#0B1A2B',
  borde: '#E2E8F0',
  geo: '#2AA9BA',
  geoSuave: '#7DD3DD',
  esmeralda: '#059669',
  // Paleta cartográfica viva; los estados del CRM siguen siendo independientes.
  esmeraldaMapa: '#32D65B',
  ambar: '#FFAE25',
  bloqueadoMapa: '#FF615B',
  vendidoMapa: '#4B86FF',
  estadoOtro: '#A7AAB4',
  seleccionMapa: '#00CFFF'
} as const;

export const FUENTE_UI = '"Plus Jakarta Sans", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

// ══════════════════════════════════════════════════════════════════════
// types/index.ts
// ══════════════════════════════════════════════════════════════════════
export type ProjectKind = 'general' | 'muyurina' | 'jardines' | 'excluido' | 'desconocido';

export interface LoteData {
  /** Identificador único: PROYECTO|UV|MZN|LOTE (proyecto canónico, normalizado). */
  id: string;
  proyecto: string;
  uv: string;
  mzn: string;
  lote: string;
  superficie: number;
  precio: number;
  estado: string;
  categoria: string;
  vendedor: string;
  api_cuota_inicial: number;
  api_initial_tipo: string;
  api_initial_pct: number;
  api_initial_valor: number;
  /** Regla de inicial leída del catálogo GitHub y vinculada inequívocamente. */
  cuotaCatalogo?: ReglaCuotaInicial;
} 

export type ReglaCuotaInicial = { tipo: 'porcentaje' | 'monto'; valor: number };

export type InventorySource = 'github';

export interface InventorySnapshot {
  proyecto: string;
  lotes: LoteData[];
  source: InventorySource;
  errorCuotas?: string;
  /** Epoch ms en que se obtuvo el dato. */
  fetchedAt: number;
}

export type ModoInicial = 'porcentaje' | 'monto';
export type Modalidad = 'credito' | 'contado';

// ══════════════════════════════════════════════════════════════════════
// domain/maps/loteMatch.ts
// ══════════════════════════════════════════════════════════════════════
/**
 * Vincula polígonos del plano GeoJSON con lotes del inventario SOLO cuando el polígono trae una
 * identificación explícita (propiedades uv/mzn/lote o texto "UV 12 MZN 3 LOTE 5"). No se adivinan formatos.
 */

export interface IdentidadLote {
  uv?: string;
  mzn?: string;
  lote?: string;
}

const norm = (v: unknown): string => {
  const s = String(v ?? '').trim().toUpperCase();
  return /^\d+$/.test(s) ? String(Number(s)) : s;
};

const CLAVES = {
  uv: ['uv', 'unidad', 'unidadvecinal', 'unidad_vecinal', 'u_v'],
  mzn: ['mzn', 'mz', 'manzano', 'manzana', 'nro_manzano'],
  lote: ['lote', 'lot', 'nrolote', 'nlote', 'nro_lote', 'numero_lote']
};
const campoNormalizado = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const TEXTO = ['name', 'text', 'descripcion', 'label', 'etiqueta'];

const buscar = (props: Record<string, unknown>, claves: string[]): string | undefined => {
  for (const [k, v] of Object.entries(props)) {
    if (claves.some((c) => campoNormalizado(c) === campoNormalizado(k)) && String(v ?? '').trim() !== '') return norm(v);
  }
  return undefined;
};

export function identidadDeFeature(props: Record<string, unknown> | null | undefined): IdentidadLote | null {
  if (!props) return null;
  const id: IdentidadLote = {
    uv: buscar(props, CLAVES.uv),
    mzn: buscar(props, CLAVES.mzn),
    lote: buscar(props, CLAVES.lote)
  };
  if (!id.lote) {
    for (const [k, v] of Object.entries(props)) {
      if (!TEXTO.includes(k.trim().toLowerCase())) continue;
      const t = String(v ?? '').toUpperCase();
      const uv = /\bUV\s*[:.\-]?\s*([A-Z0-9]+)/.exec(t)?.[1];
      const mz = /\b(?:MZN|MZ|MANZANO|MANZANA)\s*[:.\-]?\s*([A-Z0-9]+)/.exec(t)?.[1];
      const lt = /\b(?:LOTE|LT)\s*[:.\-]?\s*([A-Z0-9]+)/.exec(t)?.[1];
      if (lt) {
        if ((id.uv && uv && id.uv !== norm(uv)) || (id.mzn && mz && id.mzn !== norm(mz))) return null;
        return { uv: id.uv ?? (uv && norm(uv)), mzn: id.mzn ?? (mz && norm(mz)), lote: norm(lt) };
      }
    }
  }
  return id.lote ? id : null;
}

/** Devuelve el lote del inventario solo si la coincidencia es única e inequívoca. */
/** Índice estricto: una clave ambigua nunca asigna estado ni precio a la geometría. */
function indiceLotes(lotes: LoteData[]) {
  const m = new Map<string, LoteData | null>();
  const poner = (k: string, l: LoteData) => m.set(k, m.has(k) ? null : l);
  for (const l of lotes) {
    const u = norm(l.uv), z = norm(l.mzn), n = norm(l.lote);
    for (const k of new Set([JSON.stringify([u,z,n]), JSON.stringify([u,'',n]), JSON.stringify(['',z,n]), JSON.stringify(['','',n])])) poner(k,l);
  }
  return (id: IdentidadLote | null): LoteData | null =>
    id?.lote ? m.get(JSON.stringify([norm(id.uv), norm(id.mzn), norm(id.lote)])) ?? null : null;
}
export function emparejarLote(id: IdentidadLote | null, lotes: LoteData[]): LoteData | null {
  return indiceLotes(lotes)(id);
}

export type EstadoVisual = 'disponible' | 'no_disponible' | 'sin_vincular';

export interface PlanoEnriquecido {
  fc: GeoJSON.FeatureCollection;
  disponibles: number;
  noDisponibles: number;
  sinVincular: number;
}

export function enriquecerPlano(
  plano: GeoJSON.FeatureCollection,
  lotes: LoteData[],
  esDisponible: (estado: string) => boolean,
  loteSeleccionadoId: string | null
): PlanoEnriquecido {
  let d = 0, nd = 0, sv = 0;
  const buscarLote = indiceLotes(lotes);
  const features = plano.features.map((f) => {
    const lote = buscarLote(identidadDeFeature(f.properties as Record<string, unknown>));
    let _estado: EstadoVisual = 'sin_vincular';
    if (lote) _estado = esDisponible(lote.estado) ? 'disponible' : 'no_disponible';
    if (!lote) sv++; else if (_estado === 'disponible') d++; else nd++;
    return {
      ...f,
      properties: { ...(f.properties ?? {}), _estado, _loteId: lote?.id ?? '', _sel: lote?.id === loteSeleccionadoId }
    };
  });
  return { fc: { ...plano, features }, disponibles: d, noDisponibles: nd, sinVincular: sv };
}

// ══════════════════════════════════════════════════════════════════════
// domain/urban/anchors.ts
// ══════════════════════════════════════════════════════════════════════
/**
 * QUANTUM URBAN INTELLIGENCE — modelo de anclas urbanas.
 * REGLA: solo se muestran anclas con fuente y fecha de verificación. No se inventan coordenadas,
 * distancias por ruta ni tiempos de traslado. Una ancla inválida se descarta (no se "repara").
 */
export const CATEGORIAS_ANCLA = [
  'salud', 'universidad', 'educacion', 'centro_comercial', 'supermercado', 'mercado',
  'avenida', 'carretera', 'transporte', 'parque', 'recreacion', 'deporte',
  'industrial', 'logistica', 'infraestructura', 'proyecto_futuro'
] as const;
export type CategoriaAncla = (typeof CATEGORIAS_ANCLA)[number];

export const ESTADOS_ANCLA = ['existente', 'en_construccion', 'anunciado'] as const;
export type EstadoAncla = (typeof ESTADOS_ANCLA)[number];

export const META_CATEGORIA: Record<CategoriaAncla, { label: string; color: string; sigla: string }> = {
  salud: { label: 'Salud', color: '#f87171', sigla: '+' },
  universidad: { label: 'Universidades', color: '#a78bfa', sigla: 'U' },
  educacion: { label: 'Unidades educativas', color: '#c4b5fd', sigla: 'E' },
  centro_comercial: { label: 'Centros comerciales', color: '#fbbf24', sigla: 'C' },
  supermercado: { label: 'Supermercados', color: '#fb923c', sigla: 'S' },
  mercado: { label: 'Mercados', color: '#f59e0b', sigla: 'M' },
  avenida: { label: 'Avenidas principales', color: '#94a3b8', sigla: 'A' },
  carretera: { label: 'Carreteras', color: '#64748b', sigla: 'R' },
  transporte: { label: 'Transporte público', color: '#38bdf8', sigla: 'T' },
  parque: { label: 'Parques', color: '#4ade80', sigla: 'P' },
  recreacion: { label: 'Áreas recreativas', color: '#86efac', sigla: 'Ó' },
  deporte: { label: 'Centros deportivos', color: '#2dd4bf', sigla: 'D' },
  industrial: { label: 'Zonas industriales', color: '#a8a29e', sigla: 'I' },
  logistica: { label: 'Centros logísticos', color: '#78716c', sigla: 'L' },
  infraestructura: { label: 'Infraestructura pública', color: '#60a5fa', sigla: 'N' },
  proyecto_futuro: { label: 'Proyectos urbanos documentados', color: '#e879f9', sigla: 'F' }
};

export const META_ESTADO: Record<EstadoAncla, { label: string; dash: boolean }> = {
  existente: { label: 'Existente', dash: false },
  en_construccion: { label: 'En construcción', dash: true },
  anunciado: { label: 'Proyecto anunciado', dash: true }
};

export const RADIOS_KM = [1, 3, 5, 10] as const;

export interface Ancla {
  id: string;
  nombre: string;
  categoria: CategoriaAncla;
  estado: EstadoAncla;
  /** Punto representativo [lng, lat] (WGS84). */
  coord: [number, number];
  geometry: GeoJSON.Geometry;
  descripcion: string;
  fuente: string;
  urlFuente?: string;
  fechaVerificacion: string;
  /** 1 (menor) a 5 (mayor); si falta, 3. */
  relevancia: number;
  /** Distancia en metros al proyecto. */
  distanciaM: number;
  tipoDistancia: 'lineal' | 'ruta';
  /** Solo si hay una fuente de ruta confiable. */
  tiempoMin: number | null;
}

export type Coord = [number, number];

export function haversineM(a: Coord, b: Coord): number {
  const R = 6371008.8;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b[1] - a[1]);
  const dLng = rad(b[0] - a[0]);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

const validCoord = (c: unknown): c is Coord =>
  Array.isArray(c) && c.length >= 2 && Number.isFinite(c[0]) && Number.isFinite(c[1]) &&
  Math.abs(c[0] as number) <= 180 && Math.abs(c[1] as number) <= 90;

function vertices(g: GeoJSON.Geometry): Coord[] {
  switch (g.type) {
    case 'Point': return [g.coordinates as Coord];
    case 'LineString': return g.coordinates as Coord[];
    case 'Polygon': return g.coordinates.flat() as Coord[];
    case 'MultiLineString': return g.coordinates.flat() as Coord[];
    default: return [];
  }
}

/** Punto más cercano de un segmento a `p` (aproximación plana local, suficiente a escala urbana). */
function cercanoEnSegmento(p: Coord, a: Coord, b: Coord): Coord {
  const k = Math.cos((p[1] * Math.PI) / 180);
  const ax = (a[0] - p[0]) * k, ay = a[1] - p[1];
  const bx = (b[0] - p[0]) * k, by = b[1] - p[1];
  const dx = bx - ax, dy = by - ay;
  const l2 = dx * dx + dy * dy;
  const t = l2 > 0 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l2)) : 0;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

/** Punto de la geometría más cercano al proyecto (los puntos son ellos mismos; los polígonos, su centroide). */
export function puntoRepresentativo(g: GeoJSON.Geometry, centro: Coord): Coord | null {
  const vs = vertices(g).filter(validCoord);
  if (!vs.length) return null;
  if (g.type === 'Point') return vs[0];
  if (g.type === 'Polygon') {
    const sum = vs.reduce((a, c) => [a[0] + c[0], a[1] + c[1]], [0, 0]);
    return [sum[0] / vs.length, sum[1] / vs.length];
  }
  const lineas: Coord[][] =
    g.type === 'LineString' ? [g.coordinates as Coord[]] :
    g.type === 'MultiLineString' ? (g.coordinates as Coord[][]) : [vs];
  let mejor: Coord = vs[0];
  let dm = Infinity;
  for (const l of lineas) {
    const ok = l.filter(validCoord);
    for (let i = 0; i < ok.length; i++) {
      const c = i === 0 ? ok[0] : cercanoEnSegmento(centro, ok[i - 1], ok[i]);
      const d = haversineM(c, centro);
      if (d < dm) { dm = d; mejor = c; }
    }
  }
  return mejor;
}

const FECHA_RE = /^\d{4}-\d{2}-\d{2}$/;
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

export interface ResultadoValidacion {
  anclas: Ancla[];
  descartadas: Array<{ id: string; motivo: string }>;
}

/** Valida un FeatureCollection de anclas. Descarta (con motivo) todo lo no verificable. */
export function validarAnclas(data: unknown, centroProyecto: Coord): ResultadoValidacion {
  const out: ResultadoValidacion = { anclas: [], descartadas: [] };
  const fc = data as GeoJSON.FeatureCollection | null;
  if (!fc || fc.type !== 'FeatureCollection' || !Array.isArray(fc.features)) {
    out.descartadas.push({ id: '(archivo)', motivo: 'No es un FeatureCollection GeoJSON.' });
    return out;
  }
  const ids = new Set<string>();
  fc.features.forEach((f, i) => {
    const p = (f?.properties ?? {}) as Record<string, unknown>;
    const id = str(p.id) || `#${i + 1}`;
    const fallo = (motivo: string) => out.descartadas.push({ id, motivo });
    if (!str(p.id)) return fallo('Sin id.');
    if (ids.has(id)) return fallo('id duplicado.');
    if (!str(p.nombre)) return fallo('Sin nombre real.');
    if (!(CATEGORIAS_ANCLA as readonly string[]).includes(str(p.categoria))) return fallo('Categoría no válida.');
    if (!(ESTADOS_ANCLA as readonly string[]).includes(str(p.estado))) return fallo('Estado no válido.');
    if (!str(p.fuente)) return fallo('Sin fuente de datos.');
    if (!FECHA_RE.test(str(p.fecha_verificacion))) return fallo('Sin fecha de verificación (AAAA-MM-DD).');
    if (!f.geometry) return fallo('Sin geometría.');
    const coord = puntoRepresentativo(f.geometry, centroProyecto);
    if (!coord) return fallo('Coordenadas inválidas.');
    const tipo: 'lineal' | 'ruta' = str(p.tipo_distancia) === 'ruta' ? 'ruta' : 'lineal';
    const distRuta = Number(p.distancia_m);
    // Distancia por ruta solo si la entrega la fuente; si no, se calcula lineal.
    const usaRuta = tipo === 'ruta' && Number.isFinite(distRuta) && distRuta > 0;
    const tiempo = Number(p.tiempo_min);
    ids.add(id);
    out.anclas.push({
      id,
      nombre: str(p.nombre),
      categoria: str(p.categoria) as CategoriaAncla,
      estado: str(p.estado) as EstadoAncla,
      coord,
      geometry: f.geometry,
      descripcion: str(p.descripcion),
      fuente: str(p.fuente),
      urlFuente: str(p.url_fuente) || undefined,
      fechaVerificacion: str(p.fecha_verificacion),
      relevancia: Math.min(5, Math.max(1, Number(p.relevancia) || 3)),
      distanciaM: usaRuta ? distRuta : haversineM(centroProyecto, coord),
      tipoDistancia: usaRuta ? 'ruta' : 'lineal',
      tiempoMin: usaRuta && Number.isFinite(tiempo) && tiempo > 0 ? tiempo : null
    });
  });
  return out;
}

export interface FiltroAnclas {
  radioKm: number;
  categorias: ReadonlySet<CategoriaAncla>;
  /** Relevancia mínima (1–5). Por defecto 1. */
  relevanciaMin?: number;
}

/** Filtra por radio y categoría; ordena por jerarquía (relevancia desc., luego cercanía). */
export function filtrarAnclas(anclas: Ancla[], f: FiltroAnclas): Ancla[] {
  return anclas
    .filter((a) => a.distanciaM <= f.radioKm * 1000 && f.categorias.has(a.categoria) && a.relevancia >= (f.relevanciaMin ?? 1))
    .sort((a, b) => b.relevancia - a.relevancia || a.distanciaM - b.distanciaM);
}

export const formatearDistancia = (m: number): string =>
  m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(m < 10000 ? 1 : 0).replace('.', ',')} km`;

export const urlAnclas = (slugArchivoPlano: string) => `/anclas/${slugArchivoPlano}.geojson`;

// ══════════════════════════════════════════════════════════════════════
// domain/maps/planLod.ts
// ══════════════════════════════════════════════════════════════════════
/**
 * Análisis del plano GeoJSON para dibujarlo por niveles de detalle (LOD).
 * Los planos reales son exportaciones CAD: líneas + puntos de texto (números de lote, "M-12", "U.V.13", "AV-3"…).
 * - Perímetro: la línea cuya extensión coincide con la del plano completo.
 * - Etiquetas: se clasifican por patrón; nada se inventa.
 * - Vínculo con inventario: SOLO polígonos con identidad UV/MZN/LOTE inequívoca (loteMatch). Con planos de líneas
 *   el vínculo lote↔geometría no es confiable: el plano se muestra como REFERENCIAL en colores neutros.
 */

export type BBox = [[number, number], [number, number]];
export type TipoEtiqueta = 'uv' | 'manzano' | 'lote' | 'via' | 'otra';

export interface AnalisisPlano {
  bbox: BBox;
  centro: Coord;
  /** Línea/polígono de perímetro detectado (o null). */
  perimetro: GeoJSON.Feature | null;
  /** Líneas internas (todo lo que no es perímetro ni punto). */
  lineas: GeoJSON.FeatureCollection;
  /** Puntos de texto clasificados (propiedad `_tipo`, `_texto`). */
  etiquetas: GeoJSON.FeatureCollection;
  /** Polígonos del plano (si existen), aptos para selección. */
  poligonos: GeoJSON.FeatureCollection;
  /** Índice (uv|mzn) → punto del manzano cuando la etiqueta es única. */
  manzanos: Map<string, Coord>;
  tieneUv: boolean;
}

const normCodigo = (s: string) => String(s ?? '').trim().toUpperCase().replace(/^0+(?=\w)/, '');

export function clasificarEtiqueta(texto: string): { tipo: TipoEtiqueta; codigo: string } {
  const t = String(texto ?? '').trim();
  let m = /^U\.?\s*V\.?\s*[-.]?\s*(\w+)$/i.exec(t);
  if (m) return { tipo: 'uv', codigo: normCodigo(m[1]) };
  m = /^(?:M|MZ|MZN|MZA)\s*[-.]?\s*(\w+)$/i.exec(t);
  if (m && /\d/.test(m[1])) return { tipo: 'manzano', codigo: normCodigo(m[1]) };
  if (/^\d{1,4}[A-Z]?$/i.test(t)) return { tipo: 'lote', codigo: normCodigo(t) };
  if (/^(AV|AVENIDA|CALLE|RADIAL|CANAL|CARRETERA)\b/i.test(t) || /^AV[-.\s]?\d+/i.test(t)) return { tipo: 'via', codigo: t };
  return { tipo: 'otra', codigo: t };
}

function recorrer(c: unknown, f: (x: number, y: number) => void): void {
  if (!Array.isArray(c)) return;
  if (typeof c[0] === 'number' && typeof c[1] === 'number') f(c[0] as number, c[1] as number);
  else c.forEach((x) => recorrer(x, f));
}

function bboxDe(geoms: Array<GeoJSON.Geometry | null | undefined>): BBox | null {
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
  for (const g of geoms) {
    if (!g || g.type === 'GeometryCollection') continue;
    recorrer((g as { coordinates?: unknown }).coordinates, (x, y) => {
      if (!Number.isFinite(x) || !Number.isFinite(y) || Math.abs(x) > 180 || Math.abs(y) > 90) {
        throw new Error('El plano debe usar coordenadas WGS84 (longitud, latitud).');
      }
      if (x < w) w = x; if (x > e) e = x; if (y < s) s = y; if (y > n) n = y;
    });
  }
  return Number.isFinite(w) ? [[w, s], [e, n]] : null;
}

const esLinea = (g: GeoJSON.Geometry | null) => !!g && (g.type === 'LineString' || g.type === 'MultiLineString');
const esPoligono = (g: GeoJSON.Geometry | null) => !!g && (g.type === 'Polygon' || g.type === 'MultiPolygon');

/** Une los tramos de una línea de perímetro y, si forman un anillo cerrado, la convierte en polígono. */
function anilloCerrado(g: GeoJSON.Geometry): GeoJSON.Polygon | null {
  const partes: number[][][] =
    g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates.map((p) => [...p]) : [];
  if (!partes.length) return null;
  const tol = 1e-6;
  const igual = (a: number[], b: number[]) => Math.abs(a[0] - b[0]) < tol && Math.abs(a[1] - b[1]) < tol;
  const anillo = [...partes.shift()!];
  let avance = true;
  while (partes.length && avance) {
    avance = false;
    for (let i = 0; i < partes.length; i++) {
      const p = partes[i];
      const fin = anillo[anillo.length - 1];
      if (igual(fin, p[0])) anillo.push(...p.slice(1));
      else if (igual(fin, p[p.length - 1])) anillo.push(...[...p].reverse().slice(1));
      else continue;
      partes.splice(i, 1);
      avance = true;
      break;
    }
  }
  if (partes.length || anillo.length < 4 || !igual(anillo[0], anillo[anillo.length - 1])) return null;
  return { type: 'Polygon', coordinates: [anillo.map((c) => [c[0], c[1]])] };
}

export function analizarPlano(fc: GeoJSON.FeatureCollection): AnalisisPlano {
  if (fc?.type !== 'FeatureCollection' || !Array.isArray(fc.features)) throw new Error('El archivo no es una colección GeoJSON válida.');
  const feats = fc.features.filter((f) => f && f.geometry);
  const bbox = bboxDe(feats.map((f) => f.geometry));
  if (!bbox) throw new Error('El plano no contiene geometrías visibles.');
  const ancho = bbox[1][0] - bbox[0][0];
  const alto = bbox[1][1] - bbox[0][1];

  // Perímetro: polígono/línea que cubre ≥ 92 % de la extensión del plano en ambos ejes (el mayor).
  let perimetro: GeoJSON.Feature | null = null;
  let original: GeoJSON.Feature | null = null;
  let mejor = 0;
  for (const f of feats) {
    if (!esLinea(f.geometry) && !esPoligono(f.geometry)) continue;
    const b = bboxDe([f.geometry]);
    if (!b) continue;
    const cw = (b[1][0] - b[0][0]) / (ancho || 1);
    const ch = (b[1][1] - b[0][1]) / (alto || 1);
    if (!identidadDeFeature(f.properties as Record<string, unknown>) && cw >= 0.92 && ch >= 0.92 && cw * ch > mejor) { mejor = cw * ch; perimetro = f; original = f; }
  }
  if (perimetro && esLinea(perimetro.geometry)) {
    const pol = anilloCerrado(perimetro.geometry);
    perimetro = { type: 'Feature', properties: { _cerrado: !!pol }, geometry: pol ?? perimetro.geometry };
  }

  const lineas: GeoJSON.Feature[] = [];
  const poligonos: GeoJSON.Feature[] = [];
  const etiquetas: GeoJSON.Feature[] = [];
  for (const f of feats) {
    if (original && f === original) continue;
    const g = f.geometry;
    if (g.type === 'Point') {
      const props = (f.properties ?? {}) as Record<string, unknown>;
      const texto = String(props.name ?? props.Name ?? props.text ?? props.label ?? '').trim();
      if (!texto) continue;
      const c = clasificarEtiqueta(texto);
      etiquetas.push({ type: 'Feature', geometry: g, properties: { _tipo: c.tipo, _texto: texto, _codigo: c.codigo } });
    } else if (esPoligono(g)) {
      poligonos.push(f);
    } else if (esLinea(g)) {
      lineas.push({ type: 'Feature', geometry: g, properties: {} });
    }
  }

  // Manzanos: etiqueta M-x asignada a la etiqueta U.V. más cercana. Solo se indexan pares (uv, mzn) únicos.
  const k = Math.cos(((bbox[0][1] + bbox[1][1]) / 2) * Math.PI / 180);
  const d2 = (a: Coord, b: Coord) => ((a[0] - b[0]) * k) ** 2 + (a[1] - b[1]) ** 2;
  const uvs = etiquetas.filter((e) => e.properties!._tipo === 'uv');
  const conteo = new Map<string, Coord[]>();
  for (const e of etiquetas) {
    if (e.properties!._tipo !== 'manzano') continue;
    const c = (e.geometry as GeoJSON.Point).coordinates as Coord;
    let uv = '';
    if (uvs.length) {
      let dm = Infinity;
      for (const u of uvs) {
        const d = d2(c, (u.geometry as GeoJSON.Point).coordinates as Coord);
        if (d < dm) { dm = d; uv = String(u.properties!._codigo); }
      }
    }
    const clave = `${uv}|${e.properties!._codigo}`;
    conteo.set(clave, [...(conteo.get(clave) ?? []), c]);
  }
  const manzanos = new Map<string, Coord>();
  for (const [clave, cs] of conteo) if (cs.length === 1) manzanos.set(clave, cs[0]);

  const centroPerim = perimetro ? bboxDe([perimetro.geometry]) : null;
  const bc = centroPerim ?? bbox;
  return {
    bbox,
    centro: [(bc[0][0] + bc[1][0]) / 2, (bc[0][1] + bc[1][1]) / 2],
    perimetro,
    lineas: { type: 'FeatureCollection', features: lineas },
    etiquetas: { type: 'FeatureCollection', features: etiquetas },
    poligonos: { type: 'FeatureCollection', features: poligonos },
    manzanos,
    tieneUv: uvs.length > 0
  };
}

/** Ubicación APROXIMADA de un manzano del inventario en el plano (solo si la etiqueta es inequívoca). */
export function ubicarManzano(a: AnalisisPlano, uv: string, mzn: string): Coord | null {
  const m = normCodigo(mzn);
  if (!m) return null;
  return a.manzanos.get(`${a.tieneUv ? normCodigo(uv) : ''}|${m}`) ?? null;
}

export type EstadoVisualPlano = 'disponible' | 'reservado' | 'bloqueado' | 'vendido' | 'otro' | 'sin_vincular';

export function estadoVisual(estado: string): EstadoVisualPlano {
  const e = normalizarEstado(estado);
  if (e === 'LIBRE' || e === 'DISPONIBLE') return 'disponible';
  if (['RESERVADO', 'RESERVADA', 'RESERVA'].includes(e)) return 'reservado';
  if (['BLOQUEADO', 'BLOQUEADA', 'BLOQUEO'].includes(e)) return 'bloqueado';
  if (['VENDIDO', 'VENDIDA', 'VENTA A PLAZOS', 'VENTA AL CONTADO'].includes(e)) return 'vendido';
  // Estados no documentados, negados o ambiguos no se convierten en estados CRM.
  // Incorporar otros alias solo después de confirmarlos con el contrato autorizado.
  return 'otro';
}

/**
 * Vincula polígonos con inventario (coincidencia única). Los asesores solo ven el verde de disponibles:
 * los estados reservado/bloqueado/vendido se muestran únicamente a usuarios autorizados.
 */
export function vincularPoligonos(pol: GeoJSON.FeatureCollection, lotes: LoteData[], esAdmin: boolean, seleccionado: string | null) {
  let vinculados = 0;
  const buscarLote = indiceLotes(lotes);
  const features = pol.features.map((f) => {
    const identidad = identidadDeFeature(f.properties as Record<string, unknown>);
    const lote = buscarLote(identidad);
    // Numeración real: inventario vinculado o identificador explícito del GeoJSON.
    // No se asignan números por orden ni por proximidad.
    const numeroLote = String(lote?.lote ?? identidad?.lote ?? '').trim();
    let vis: EstadoVisualPlano = 'sin_vincular';
    if (lote) {
      vinculados++;
      vis = estadoVisual(lote.estado);
      if (!esAdmin && vis !== 'disponible') vis = 'sin_vincular';
    }
    return { ...f, properties: { ...(f.properties ?? {}), _vis: vis, _numeroLote: numeroLote, _loteId: lote?.id ?? '', _sel: !!lote && lote.id === seleccionado } };
  });
  return { fc: { type: 'FeatureCollection' as const, features }, vinculados };
}

/** Arco suave (bezier cuadrática) entre dos puntos, para la conexión proyecto ↔ ancla. */
export function arco(a: Coord, b: Coord, pasos = 48): Coord[] {
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const c: Coord = [mx - dy * 0.18, my + dx * 0.18];
  const out: Coord[] = [];
  for (let i = 0; i <= pasos; i++) {
    const t = i / pasos;
    out.push([
      (1 - t) ** 2 * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0],
      (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1]
    ]);
  }
  return out;
}

// ══════════════════════════════════════════════════════════════════════
// utils/money.ts
// ══════════════════════════════════════════════════════════════════════
/** Redondeo a centavos, estable frente al ruido de coma flotante. */
export const round2 = (n: number): number => {
  if (!Number.isFinite(n)) return 0;
  const sign = n < 0 ? -1 : 1;
  return (sign * Math.round((Math.abs(n) + Number.EPSILON) * 100)) / 100;
};

/** Formato boliviano determinista: 1.234.567,89 (no depende del idioma del navegador). */
export const formatMoney = (amount: number): string => {
  if (!Number.isFinite(amount)) return '0,00';
  const neg = amount < 0;
  const [ent, dec] = Math.abs(round2(amount)).toFixed(2).split('.');
  return (neg ? '-' : '') + ent.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ',' + dec;
};

/** Número con hasta `dec` decimales, formato boliviano (406,3 · 1.250). */
export const formatNum = (n: number, dec = 2): string => {
  if (!Number.isFinite(n)) return '0';
  const f = 10 ** dec;
  const r = Math.round(n * f) / f;
  const [ent, d] = String(Math.abs(r)).split('.');
  return (r < 0 ? '-' : '') + ent.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (d ? ',' + d : '');
};

/** Convierte texto escrito con coma o punto decimal a número ('' → NaN). */
export const parseDecimal = (s: string): number => {
  const t = String(s ?? '').trim().replace(/\s/g, '');
  if (!t) return NaN;
  const norm = t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t;
  return Number(norm);
};

export const formatPct = (pct: number): string => {
  if (!Number.isFinite(pct)) return '0';
  const r = Math.round(pct * 100) / 100;
  return Number.isInteger(r) ? r.toFixed(0) : r.toFixed(2).replace(/0$/, '').replace('.', ',');
};

// ══════════════════════════════════════════════════════════════════════
// features/maps/iconos.ts
// ══════════════════════════════════════════════════════════════════════
/** Colores de categoría de la versión 4.1 (sobrios, legibles sobre satélite y mapa claro). */
export const COLOR_CATEGORIA: Record<CategoriaAncla, string> = {
  salud: '#D94B4B', universidad: '#6D5BD0', educacion: '#8B7BE0', centro_comercial: '#C7861F',
  supermercado: '#D9722E', mercado: '#B9771F', avenida: '#4B5B70', carretera: '#334155',
  transporte: '#1F8FB8', parque: '#2F9E5E', recreacion: '#3FAF74', deporte: '#1C9A8A',
  industrial: '#7C746C', logistica: '#6B635C', infraestructura: '#3B6FD6', proyecto_futuro: '#A855C7'
};

type Dibujo = (g: CanvasRenderingContext2D, s: number) => void;
const L = (g: CanvasRenderingContext2D, pts: number[][], cerrar = false) => {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  if (cerrar) g.closePath();
};

/** Pictogramas propios (trazos simples, sin dependencias de sprites). Coordenadas en un lienzo de 24 u. */
const PICTO: Partial<Record<CategoriaAncla, Dibujo>> = {
  salud: (g) => { g.fillRect(10, 5, 4, 14); g.fillRect(5, 10, 14, 4); },
  universidad: (g) => { L(g, [[3, 10], [12, 5.5], [21, 10], [12, 14.5]], true); g.fill(); L(g, [[7, 12.5], [7, 17], [12, 19.5], [17, 17], [17, 12.5]]); g.stroke(); },
  educacion: (g) => { L(g, [[4, 7], [12, 9], [20, 7], [20, 18], [12, 20], [4, 18]], true); g.stroke(); L(g, [[12, 9], [12, 20]]); g.stroke(); },
  supermercado: (g) => { L(g, [[3, 6], [6, 6], [8.5, 15.5], [18, 15.5], [20, 9], [7.2, 9]]); g.stroke(); g.beginPath(); g.arc(9.5, 19, 1.6, 0, 7); g.arc(17, 19, 1.6, 0, 7); g.fill(); },
  centro_comercial: (g) => { L(g, [[5, 9], [19, 9], [18, 20], [6, 20]], true); g.stroke(); g.beginPath(); g.arc(12, 9, 3.6, Math.PI, 0); g.stroke(); },
  mercado: (g) => { L(g, [[4, 9], [6, 5], [18, 5], [20, 9]], true); g.fill(); L(g, [[5.5, 11], [5.5, 19], [18.5, 19], [18.5, 11]]); g.stroke(); },
  avenida: (g) => { L(g, [[8, 20], [10.5, 4]]); g.stroke(); L(g, [[16, 20], [13.5, 4]]); g.stroke(); L(g, [[12, 7], [12, 9]]); g.stroke(); L(g, [[12, 12], [12, 14.5]]); g.stroke(); L(g, [[12, 17.5], [12, 20]]); g.stroke(); },
  carretera: (g) => { L(g, [[6, 20], [10, 4]]); g.stroke(); L(g, [[18, 20], [14, 4]]); g.stroke(); L(g, [[12, 6], [12, 9]]); g.stroke(); L(g, [[12, 12], [12, 15]]); g.stroke(); L(g, [[12, 17.5], [12, 20]]); g.stroke(); },
  transporte: (g) => { L(g, [[6, 5], [18, 5], [19, 17], [5, 17]], true); g.stroke(); L(g, [[6.5, 11], [17.5, 11]]); g.stroke(); g.beginPath(); g.arc(8.5, 19.5, 1.5, 0, 7); g.arc(15.5, 19.5, 1.5, 0, 7); g.fill(); },
  parque: (g) => { g.beginPath(); g.arc(12, 10, 6, 0, 7); g.fill(); g.fillRect(11, 14, 2, 7); },
  recreacion: (g) => { g.beginPath(); g.arc(12, 10, 6, 0, 7); g.fill(); g.fillRect(11, 14, 2, 7); },
  deporte: (g) => { g.beginPath(); g.arc(12, 12, 7, 0, 7); g.stroke(); L(g, [[5, 12], [19, 12]]); g.stroke(); L(g, [[12, 5], [12, 19]]); g.stroke(); },
  infraestructura: (g) => { L(g, [[3.5, 9], [12, 4], [20.5, 9]], true); g.fill(); [6.5, 11, 15.5].forEach((x) => g.fillRect(x, 10.5, 2, 7)); g.fillRect(4, 18.5, 16, 2); },
  industrial: (g) => { L(g, [[4, 20], [4, 10], [9, 13], [9, 10], [14, 13], [14, 5], [18, 5], [18, 20]], true); g.fill(); },
  logistica: (g) => { g.strokeRect(5, 7, 14, 11); L(g, [[5, 11], [19, 11]]); g.stroke(); },
  proyecto_futuro: (g) => { L(g, [[12, 4], [14.5, 9.5], [20, 10], [16, 14], [17, 20], [12, 17], [7, 20], [8, 14], [4, 10], [9.5, 9.5]], true); g.fill(); }
};

/** Insignia circular blanca con disco de color y pictograma blanco. `pr` = densidad de píxeles. */
export function iconoCategoria(cat: CategoriaAncla, seleccionado = false, pr = 2): { data: ImageData; pixelRatio: number } | null {
  const base = seleccionado ? 40 : 30;
  const s = base * pr;
  const cv = document.createElement('canvas');
  cv.width = cv.height = s;
  const g = cv.getContext('2d');
  if (!g) return null;
  const c = s / 2;
  g.beginPath(); g.arc(c, c, c - pr, 0, Math.PI * 2);
  g.fillStyle = '#FFFFFF'; g.fill();
  g.beginPath(); g.arc(c, c, c - pr * (seleccionado ? 4 : 3), 0, Math.PI * 2);
  g.fillStyle = COLOR_CATEGORIA[cat]; g.fill();
  const area = (c - pr * 3) * 1.15;
  g.save();
  g.translate(c - area / 2, c - area / 2);
  g.scale(area / 24, area / 24);
  g.fillStyle = '#FFFFFF'; g.strokeStyle = '#FFFFFF';
  g.lineWidth = 2.2; g.lineCap = 'round'; g.lineJoin = 'round';
  const dib = PICTO[cat];
  if (dib) dib(g, 24);
  else {
    g.font = '700 14px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(META_CATEGORIA[cat].sigla, 12, 13);
  }
  g.restore();
  return { data: g.getImageData(0, 0, s, s), pixelRatio: pr };
}

/** Pequeño ícono SVG para la interfaz (mismo dibujo que el mapa). */
export function urlIconoCategoria(cat: CategoriaAncla): string {
  const r = iconoCategoria(cat, false, 2);
  if (!r) return '';
  const cv = document.createElement('canvas');
  cv.width = r.data.width; cv.height = r.data.height;
  cv.getContext('2d')?.putImageData(r.data, 0, 0);
  return cv.toDataURL();
}

// ══════════════════════════════════════════════════════════════════════
// features/maps/MapView.tsx
// ══════════════════════════════════════════════════════════════════════
export interface MapViewProps {
  proyecto: string;
  etiquetaProyecto: string;
  /** Inventario completo del proyecto (para vincular polígonos). */
  lotes: LoteData[];
  /** Lotes que el usuario puede ver/cotizar (buscador flotante). */
  lotesBusqueda: LoteData[];
  esAdmin: boolean;
  inventarioReferencial?: boolean;
  loteSel: LoteData | null;
  onSeleccionarLote: (l: LoteData) => void;
  onAviso: (m: string) => void;
  onCentro: (c: Coord | null) => void;
  anclas: Ancla[];
  mostrarAnclas: boolean;
  anclaSelId: string | null;
  onSeleccionarAncla: (id: string | null) => void;
  movil: boolean;
  /** Alto ocupado por la hoja inferior (móvil) para no tapar lo que se enfoca. */
  altoHoja: number;
  panelColapsado?: boolean;
  onAlternarPanel?: () => void;
  /** Cambia para volver a enfocar el lote seleccionado. */
  enfocar?: number;
  /** Informa si el lote seleccionado puede ubicarse en el plano. */
  onUbicable?: (ok: boolean) => void;
}

type Base = 'satelite' | 'mapa';
type EstadoPlano = 'cargando' | 'ok' | 'sin_plano' | 'error';
const SAT = FUENTES_SATELITALES[FUENTE_SATELITAL_ACTIVA];
const VACIO: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };
const INTERACTIVAS = ['anclas-grupos', 'anclas-iconos', 'poligonos-relleno'];

const btnCtl = (activo = false) =>
  `w-10 h-10 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center border transition-colors ${
    activo ? 'bg-white text-[#071523] border-white' : 'bg-[#071523]/90 text-white/90 border-white/10 hover:bg-[#14293F]'
  }`;

function MapViewBase(p: MapViewProps) {
  const mapRef = useRef<MapRef>(null);
  const geoRef = useRef<maplibregl.GeolocateControl>(null);
  const contRef = useRef<HTMLDivElement>(null);
  const capasBtnRef = useRef<HTMLButtonElement>(null);
  const [listo, setListo] = useState(false);
  const [base, setBase] = useState<Base>('satelite');
  const [estiloFallo, setEstiloFallo] = useState(false);
  const [verPlano, setVerPlano] = useState(true);
  const [verNumerosLote, setVerNumerosLote] = useState(true);
  const [intensidadPlano, setIntensidadPlano] = useState<'viva' | 'satelite'>('viva');
  const [vista3d, setVista3d] = useState(false);
  const [panelCapas, setPanelCapas] = useState(false);
  const [estadoPlano, setEstadoPlano] = useState<EstadoPlano>('cargando');
  const [analisis, setAnalisis] = useState<AnalisisPlano | null>(null);
  const [zoom, setZoom] = useState(CENTRO_INICIAL.zoom);
  const [gpsCargando, setGpsCargando] = useState(false);
  const { onCentro, onAviso } = p;

  const relleno = useCallback(
    (extra = 0) => {
      const b = p.movil ? Math.max(0, p.altoHoja) : 0;
      return { top: 76 + extra, bottom: (p.movil ? 28 : 72) + b + extra, left: (p.movil ? 24 : 60) + extra, right: (p.movil ? 64 : 72) + extra };
    },
    [p.movil, p.altoHoja]
  );

  // ───────── carga y análisis del plano ─────────
  useEffect(() => {
    const ac = new AbortController();
    setEstadoPlano('cargando');
    setAnalisis(null);
    onCentro(null);
    (async () => {
      try {
        const res = await fetch(archivoPlano(p.proyecto), { signal: ac.signal });
        if (!res.ok) { setEstadoPlano('sin_plano'); return; }
        const txt = await res.text();
        let data: unknown;
        try { data = JSON.parse(txt); } catch { setEstadoPlano('sin_plano'); return; }
        const a = analizarPlano(data as GeoJSON.FeatureCollection);
        if (ac.signal.aborted) return;
        setAnalisis(a);
        onCentro(a.centro);
        setEstadoPlano('ok');
      } catch (e) {
        if ((e as Error)?.name === 'AbortError' || ac.signal.aborted) return;
        setEstadoPlano('error');
        onAviso((e as Error)?.message || 'No se pudo leer el plano.');
      }
    })();
    return () => ac.abort();
  }, [p.proyecto, onCentro, onAviso]);

  const encuadrar = useCallback((bb: BBox | null, duracion = 900) => {
    if (!bb) return;
    mapRef.current?.fitBounds(bb, { padding: relleno(), maxZoom: 16.8, pitch: vista3d ? 50 : 0, bearing: 0, duration: duracion });
  }, [relleno, vista3d]);

  useEffect(() => {
    if (listo && analisis) encuadrar(analisis.bbox, 1100);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listo, analisis]);

  // Ajuste de tamaño del lienzo (panel que se contrae, rotación, teclado, hoja inferior)
  useEffect(() => {
    const el = contRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => mapRef.current?.resize());
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // ───────── vínculo polígonos ↔ inventario (solo planos con polígonos identificados) ─────────
  const poligonos = useMemo(
    () => (analisis && analisis.poligonos.features.length
      ? vincularPoligonos(analisis.poligonos, p.lotes, p.esAdmin, p.loteSel?.id ?? null)
      : null),
    [analisis, p.lotes, p.esAdmin, p.loteSel]
  );
  const vinculado = !!poligonos && poligonos.vinculados > 0;

  // ───────── lote seleccionado → ubicación ─────────
  const ubicacion = useMemo((): { coord: Coord; tipo: 'lote' | 'manzano' } | null => {
    if (!analisis || !p.loteSel) return null;
    if (poligonos) {
      const f = poligonos.fc.features.find((x) => (x.properties as { _loteId?: string })._loteId === p.loteSel!.id);
      if (f) {
        const pts: number[][] = [];
        const rec = (c: unknown): void => { if (Array.isArray(c) && typeof c[0] === 'number') pts.push(c as number[]); else if (Array.isArray(c)) c.forEach(rec); };
        rec((f.geometry as GeoJSON.Polygon).coordinates);
        if (pts.length) return { coord: [pts.reduce((s, c) => s + c[0], 0) / pts.length, pts.reduce((s, c) => s + c[1], 0) / pts.length], tipo: 'lote' };
      }
    }
    const m = ubicarManzano(analisis, p.loteSel.uv, p.loteSel.mzn);
    return m ? { coord: m, tipo: 'manzano' } : null;
  }, [analisis, poligonos, p.loteSel]);

  useEffect(() => {
    if (!listo || !ubicacion) return;
    mapRef.current?.flyTo({ center: ubicacion.coord, zoom: ubicacion.tipo === 'lote' ? 18.6 : 17.3, padding: relleno(), duration: 1000, essential: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ubicacion, listo, p.enfocar]);
  const { onUbicable } = p;
  useEffect(() => { onUbicable?.(!!ubicacion); }, [ubicacion, onUbicable]);

  // ───────── anclas ─────────
  const anclaSel = useMemo(() => p.anclas.find((a) => a.id === p.anclaSelId) ?? null, [p.anclas, p.anclaSelId]);
  const anclasFC = useMemo<GeoJSON.FeatureCollection>(() => ({
    type: 'FeatureCollection',
    features: p.anclas.filter((a) => a.id !== p.anclaSelId).map((a) => ({
      type: 'Feature', geometry: { type: 'Point', coordinates: a.coord },
      properties: { id: a.id, nombre: a.nombre, categoria: a.categoria, relevancia: a.relevancia }
    }))
  }), [p.anclas, p.anclaSelId]);

  const conexion = useMemo(() => {
    if (!anclaSel || !analisis) return null;
    const linea = arco(analisis.centro, anclaSel.coord);
    return {
      fc: { type: 'Feature' as const, properties: {}, geometry: { type: 'LineString' as const, coordinates: linea } },
      medio: linea[Math.floor(linea.length / 2)]
    };
  }, [anclaSel, analisis]);

  useEffect(() => {
    if (!listo || !anclaSel || !analisis) return;
    const a = analisis.centro, b = anclaSel.coord;
    mapRef.current?.fitBounds(
      [[Math.min(a[0], b[0]), Math.min(a[1], b[1])], [Math.max(a[0], b[0]), Math.max(a[1], b[1])]],
      { padding: relleno(48), maxZoom: 16, duration: 900 }
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anclaSel?.id, listo]);

  // ───────── íconos del mapa (se registran al pedirlos, también tras cambiar de estilo) ─────────
  const registrarIconos = useCallback((map: maplibregl.Map) => {
    map.on('styleimagemissing', (e: { id: string }) => {
      const m = /^cq-(sel-)?(.+)$/.exec(e.id);
      if (!m || !(CATEGORIAS_ANCLA as readonly string[]).includes(m[2]) || map.hasImage(e.id)) return;
      const ic = iconoCategoria(m[2] as CategoriaAncla, !!m[1], 2);
      if (ic) map.addImage(e.id, ic.data, { pixelRatio: ic.pixelRatio });
    });
  }, []);

  // ───────── interacción ─────────
  const alClic = useCallback((e: MapLayerMouseEvent) => {
    const f = e.features?.[0];
    if (!f) { setPanelCapas(false); return; }
    const capa = f.layer.id;
    if (capa === 'anclas-grupos') {
      const src = mapRef.current?.getSource('anclas') as maplibregl.GeoJSONSource | undefined;
      const id = (f.properties as { cluster_id?: number }).cluster_id;
      if (src && id !== undefined) {
        src.getClusterExpansionZoom(id).then((z) =>
          mapRef.current?.easeTo({ center: (f.geometry as GeoJSON.Point).coordinates as Coord, zoom: z + 0.3, duration: 600 })
        ).catch(() => undefined);
      }
    } else if (capa === 'anclas-iconos') {
      p.onSeleccionarAncla(String((f.properties as { id: string }).id));
    } else if (capa === 'poligonos-relleno') {
      const id = (f.properties as { _loteId?: string })._loteId;
      const l = id ? p.lotesBusqueda.find((x) => x.id === id) : null;
      if (l) p.onSeleccionarLote(l);
      else onAviso(id ? 'Este lote no está disponible para cotizar.' : 'Geometría sin vínculo inequívoco al inventario.');
    }
  }, [p, onAviso]);

  const alternar3d = () => {
    const nuevo = !vista3d;
    setVista3d(nuevo);
    mapRef.current?.easeTo({ pitch: nuevo ? 55 : 0, bearing: nuevo ? -12 : 0, duration: 700 });
  };

  const localizar = () => {
    if (!navigator.geolocation) { onAviso('Este dispositivo no permite obtener la ubicación.'); return; }
    setGpsCargando(true);
    const ok = geoRef.current?.trigger();
    if (!ok) setGpsCargando(false);
    setTimeout(() => setGpsCargando(false), 9000);
  };

  // ───────── colores según el mapa base ─────────
  const sobreSat = base === 'satelite' && !estiloFallo;
  const tinta = sobreSat ? C.blanco : C.noche;
  const halo = sobreSat ? 'rgba(7,21,35,0.85)' : 'rgba(248,250,252,0.95)';
  const estilo = (base === 'mapa' && !estiloFallo ? ESTILO_CARTOGRAFICO : ESTILO_MINIMO) as string | object;
  const proyectoFC = useMemo<GeoJSON.FeatureCollection>(() => analisis ? {
    type: 'FeatureCollection',
    features: [{ type: 'Feature', properties: { nombre: p.etiquetaProyecto.toUpperCase() }, geometry: { type: 'Point', coordinates: analisis.centro } }]
  } : VACIO, [analisis, p.etiquetaProyecto]);

  const detalleVisible = zoom >= 15;
  const leyenda = (
    <div className="space-y-1.5 text-[12px] text-white/[0.85]">
      <div className="flex items-center gap-2"><span className="w-5 h-[3px] rounded bg-white" />Perímetro del proyecto</div>
      {vinculado ? (
        <>
          {p.inventarioReferencial && <div className="text-[#FFD88A] text-[11px] font-semibold">Inventario sin lectura reciente</div>}
          <div className="flex items-center gap-2"><span className="w-3.5 h-3.5 rounded-[4px]" style={{ background: C.esmeraldaMapa }} />Libre / disponible</div>
          {p.esAdmin && <div className="flex items-center gap-2"><span className="w-3.5 h-3.5 rounded-[4px]" style={{ background: C.ambar }} />Reservado</div>}
          {p.esAdmin && <div className="flex items-center gap-2"><span className="w-3.5 h-3.5 rounded-[4px]" style={{ background: C.bloqueadoMapa }} />Bloqueado</div>}
          {p.esAdmin && <div className="flex items-center gap-2"><span className="w-3.5 h-3.5 rounded-[4px]" style={{ background: C.vendidoMapa }} />Vendido</div>}
          {p.esAdmin && <div className="flex items-center gap-2"><span className="w-3.5 h-3.5 rounded-[4px]" style={{ background: C.estadoOtro }} />Estado no confirmado / otro</div>}
          <div className="flex items-center gap-2"><span className="w-3.5 h-3.5 rounded-[4px]" style={{ background: C.seleccionMapa }} />Seleccionado</div>
        </>
      ) : (
        <div className="flex items-start gap-2"><span className="mt-1.5 w-5 h-px bg-white/70" /><span>Plano referencial<span className="block text-white/[0.55] text-[11px]">Sin vínculo exacto lote ↔ geometría: no se colorea la disponibilidad.</span></span></div>
      )}
      <div className="flex items-center gap-2"><span className="w-3.5 h-3.5 rounded-full border-2 border-white" style={{ background: C.azul }} />Manzano ubicado (aprox.)</div>
    </div>
  );

  return (
    <div ref={contRef} className={`relative w-full h-full min-w-0 overflow-hidden bg-[#0A1A2B] ${p.movil ? 'cq-mapa-movil' : ''}`}
      style={{ ['--cq-hoja' as string]: `${p.movil ? p.altoHoja : 0}px` }}>
      <MapGL
        ref={mapRef}
        initialViewState={{ ...CENTRO_INICIAL, pitch: 0, bearing: 0 }}
        mapStyle={estilo as never}
        maxPitch={70}
        attributionControl={false}
        interactiveLayerIds={INTERACTIVAS}
        onClick={alClic}
        onZoom={(e) => setZoom(e.viewState.zoom)}
        onLoad={(e) => { registrarIconos(e.target); setListo(true); }}
        onError={(e) => {
          const msg = String((e as { error?: Error }).error?.message ?? '');
          if (!estiloFallo && /style|Failed to fetch|NetworkError/i.test(msg) && base === 'mapa') setEstiloFallo(true);
        }}
        style={{ position: 'absolute', inset: 0 }}
        reuseMaps
      >
        <GeolocateControl
          ref={geoRef as never}
          position="top-left"
          style={{ display: 'none' }}
          positionOptions={{ enableHighAccuracy: true, timeout: 9000 }}
          showAccuracyCircle
          onGeolocate={() => setGpsCargando(false)}
          onError={(err) => {
            setGpsCargando(false);
            const c = (err as unknown as { code?: number }).code;
            onAviso(c === 1 ? 'Permiso de ubicación denegado. Actívalo en el navegador para centrarte en el mapa.' : 'No se pudo obtener tu ubicación.');
          }}
        />

        {sobreSat && (
          <Source id="satelite" type="raster" tiles={SAT.tiles} tileSize={256} maxzoom={SAT.maxzoom} attribution={SAT.attribution}>
            <Layer id="satelite-capa" type="raster" paint={{ 'raster-opacity': 1, 'raster-saturation': 0.04, 'raster-contrast': 0.06 }} />
          </Source>
        )}

        {analisis && verPlano && (
          <>
            {analisis.perimetro && (
              <Source id="perimetro" type="geojson" data={analisis.perimetro}>
                {analisis.perimetro.geometry.type === 'Polygon' && (
                  <Layer id="perimetro-relleno" type="fill" paint={{
                    'fill-color': sobreSat ? C.blanco : C.azul,
                    'fill-opacity': ['interpolate', ['linear'], ['zoom'], 12, sobreSat ? 0.16 : 0.08, 15, sobreSat ? 0.1 : 0.06, 16.5, 0.03]
                  }} />
                )}
                <Layer id="perimetro-sombra" type="line" layout={{ 'line-join': 'round' }} paint={{
                  'line-color': sobreSat ? C.noche : C.blanco, 'line-opacity': 0.45,
                  'line-width': ['interpolate', ['linear'], ['zoom'], 12, 4, 17, 7]
                }} />
                <Layer id="perimetro-linea" type="line" layout={{ 'line-join': 'round' }} paint={{
                  'line-color': sobreSat ? C.blanco : C.azul,
                  'line-width': ['interpolate', ['linear'], ['zoom'], 12, 1.6, 15, 2.2, 18, 3]
                }} />
              </Source>
            )}

            <Source id="lineas" type="geojson" data={analisis.lineas} buffer={0} tolerance={0.4}>
              <Layer id="lineas-plano" type="line" minzoom={14.2} layout={{ 'line-join': 'round', 'line-cap': 'round' }} paint={{
                'line-color': tinta,
                'line-opacity': ['interpolate', ['linear'], ['zoom'], 14.2, 0, 15.2, sobreSat ? 0.3 : 0.25, 16.5, sobreSat ? 0.55 : 0.45, 18, sobreSat ? 0.8 : 0.65],
                'line-width': ['interpolate', ['linear'], ['zoom'], 14.2, 0.3, 16.5, 0.7, 19, 1.4]
              }} />
            </Source>

            {poligonos && (
              <Source id="poligonos" type="geojson" data={poligonos.fc}>
                <Layer id="poligonos-relleno" type="fill" minzoom={14.5} paint={{
                  'fill-color': ['case', ['get', '_sel'], C.seleccionMapa,
                    ['match', ['get', '_vis'], 'disponible', C.esmeraldaMapa, 'reservado', C.ambar, 'bloqueado', C.bloqueadoMapa, 'vendido', C.vendidoMapa, 'otro', C.estadoOtro, sobreSat ? C.blanco : C.noche]],
                  'fill-opacity': ['case', ['get', '_sel'], 1, ['==', ['get', '_vis'], 'sin_vincular'], 0.025, intensidadPlano === 'viva' ? 0.96 : 0.72]
                }} />
                <Layer id="poligonos-borde" type="line" minzoom={15} paint={{
                  'line-color': ['case', ['get', '_sel'], '#FFFFFF', ['==', ['get', '_vis'], 'sin_vincular'], tinta, '#FFFFFF'],
                  'line-width': ['interpolate', ['linear'], ['zoom'], 15, ['case', ['get', '_sel'], 2.5, 0.45], 18, ['case', ['get', '_sel'], 3.5, 0.85], 21, ['case', ['get', '_sel'], 4, 1.4]],
                  'line-opacity': ['case', ['get', '_sel'], 1, ['==', ['get', '_vis'], 'sin_vincular'], 0.42, 0.96]
                }} />
                {verNumerosLote && (
                  <Layer id="poligonos-numeros" type="symbol" minzoom={16.7}
                    filter={['!=', ['get', '_numeroLote'], '']}
                    layout={{
                      'symbol-placement': 'point',
                      'text-field': ['get', '_numeroLote'],
                      'text-font': FUENTE_TEXTO_FUERTE,
                      'text-size': ['interpolate', ['linear'], ['zoom'], 16.7, 9, 18, 10, 19.5, 12, 21, 15],
                      'text-rotation-alignment': 'viewport',
                      'text-pitch-alignment': 'viewport',
                      'text-padding': 1,
                      'text-allow-overlap': false,
                      'symbol-sort-key': ['case', ['get', '_sel'], 0, 1]
                    }}
                    paint={{ 'text-color': '#102035', 'text-halo-color': '#FFFFFF', 'text-halo-width': 1.25, 'text-halo-blur': 0.15 }} />
                )}
              </Source>
            )}

            <Source id="etiquetas" type="geojson" data={analisis.etiquetas}>
              <Layer id="etq-uv" type="symbol" minzoom={14.2} maxzoom={17.2} filter={['==', ['get', '_tipo'], 'uv']} layout={{
                'text-field': ['get', '_texto'], 'text-font': FUENTE_TITULO, 'text-size': 13, 'text-letter-spacing': 0.06,
                'text-allow-overlap': false, 'symbol-sort-key': 1
              }} paint={{ 'text-color': tinta, 'text-halo-color': halo, 'text-halo-width': 1.6 }} />
              <Layer id="etq-mz" type="symbol" minzoom={15.6} filter={['==', ['get', '_tipo'], 'manzano']} layout={{
                'text-field': ['get', '_texto'], 'text-font': FUENTE_TEXTO_FUERTE, 'text-size': ['interpolate', ['linear'], ['zoom'], 15.6, 10, 18, 13],
                'text-allow-overlap': false, 'symbol-sort-key': 2
              }} paint={{ 'text-color': tinta, 'text-halo-color': halo, 'text-halo-width': 1.4 }} />
              <Layer id="etq-via" type="symbol" minzoom={16} filter={['==', ['get', '_tipo'], 'via']} layout={{
                'text-field': ['get', '_texto'], 'text-font': FUENTE_TEXTO, 'text-size': 10.5, 'text-letter-spacing': 0.04,
                'text-allow-overlap': false, 'symbol-sort-key': 3
              }} paint={{ 'text-color': tinta, 'text-opacity': 0.85, 'text-halo-color': halo, 'text-halo-width': 1.2 }} />
              <Layer id="etq-otra" type="symbol" minzoom={16.6} filter={['==', ['get', '_tipo'], 'otra']} layout={{
                'text-field': ['get', '_texto'], 'text-font': FUENTE_TEXTO, 'text-size': 10, 'text-allow-overlap': false, 'symbol-sort-key': 4
              }} paint={{ 'text-color': tinta, 'text-opacity': 0.8, 'text-halo-color': halo, 'text-halo-width': 1.2 }} />
              {verNumerosLote && (
                <Layer id="etq-lote" type="symbol" minzoom={16.7} filter={['==', ['get', '_tipo'], 'lote']} layout={{
                  'text-field': ['get', '_texto'], 'text-font': FUENTE_TEXTO_FUERTE, 'text-size': ['interpolate', ['linear'], ['zoom'], 16.7, 9, 18, 10, 19.5, 12, 21, 15],
                  'text-rotation-alignment': 'viewport', 'text-pitch-alignment': 'viewport',
                  'text-allow-overlap': false, 'text-padding': 1, 'symbol-sort-key': 5
                }} paint={{ 'text-color': '#102035', 'text-halo-color': '#FFFFFF', 'text-halo-width': 1.25, 'text-halo-blur': 0.15 }} />
              )}
            </Source>

            <Source id="proyecto" type="geojson" data={proyectoFC}>
              <Layer id="proyecto-nombre" type="symbol" maxzoom={15.2} layout={{
                'text-field': ['get', 'nombre'], 'text-font': FUENTE_TITULO, 'text-size': ['interpolate', ['linear'], ['zoom'], 11, 12, 15, 17],
                'text-letter-spacing': 0.14, 'text-allow-overlap': true
              }} paint={{
                'text-color': sobreSat ? C.blanco : C.noche, 'text-halo-color': sobreSat ? 'rgba(7,21,35,0.75)' : 'rgba(248,250,252,0.95)', 'text-halo-width': 2,
                'text-opacity': ['interpolate', ['linear'], ['zoom'], 14.4, 1, 15.2, 0]
              }} />
            </Source>
          </>
        )}

        {/* Anclas urbanas */}
        <Source id="anclas" type="geojson" data={p.mostrarAnclas ? anclasFC : VACIO} cluster clusterRadius={46} clusterMaxZoom={14}>
          <Layer id="anclas-grupos" type="circle" filter={['has', 'point_count']} paint={{
            'circle-color': C.noche, 'circle-opacity': 0.92, 'circle-stroke-color': C.blanco, 'circle-stroke-width': 1.5,
            'circle-radius': ['step', ['get', 'point_count'], 13, 10, 16, 30, 19]
          }} />
          <Layer id="anclas-cuenta" type="symbol" filter={['has', 'point_count']} layout={{
            'text-field': ['get', 'point_count_abbreviated'], 'text-font': FUENTE_TEXTO_FUERTE, 'text-size': 11.5, 'text-allow-overlap': true
          }} paint={{ 'text-color': C.blanco }} />
          <Layer id="anclas-iconos" type="symbol" filter={['!', ['has', 'point_count']]} layout={{
            'icon-image': ['concat', 'cq-', ['get', 'categoria']],
            'icon-size': ['interpolate', ['linear'], ['zoom'], 11, 0.8, 16, 1],
            'icon-allow-overlap': false, 'icon-padding': 2,
            'symbol-sort-key': ['-', 10, ['get', 'relevancia']],
            'text-field': ['step', ['zoom'], '', 14.5, ['case', ['>=', ['get', 'relevancia'], 4], ['get', 'nombre'], ''], 16.5, ['get', 'nombre']],
            'text-font': FUENTE_TEXTO, 'text-size': 11, 'text-offset': [0, 1.35], 'text-anchor': 'top', 'text-max-width': 10,
            'text-optional': true
          }} paint={{ 'text-color': tinta, 'text-halo-color': halo, 'text-halo-width': 1.4 }} />
        </Source>

        {p.mostrarAnclas && anclaSel && conexion && (
          <>
            {anclaSel.geometry.type !== 'Point' && (
              <Source id="ancla-geom" type="geojson" data={{ type: 'Feature', properties: {}, geometry: anclaSel.geometry }}>
                <Layer id="ancla-geom-borde" type="line" layout={{ 'line-cap': 'round', 'line-join': 'round' }} paint={{
                  'line-color': C.blanco, 'line-width': 7, 'line-opacity': 0.75
                }} />
                <Layer id="ancla-geom-linea" type="line" layout={{ 'line-cap': 'round', 'line-join': 'round' }} paint={{
                  'line-color': C.geo, 'line-width': 4
                }} />
              </Source>
            )}
            <Source id="conexion" type="geojson" data={conexion.fc} lineMetrics>
              <Layer id="conexion-sombra" type="line" layout={{ 'line-cap': 'round' }} paint={{ 'line-color': C.noche, 'line-width': 5, 'line-opacity': 0.35 }} />
              <Layer id="conexion-linea" type="line" layout={{ 'line-cap': 'round' }} paint={{
                'line-width': 2.4,
                'line-gradient': ['interpolate', ['linear'], ['line-progress'], 0, C.blanco, 1, C.geo]
              }} />
            </Source>
            <Marker longitude={analisis!.centro[0]} latitude={analisis!.centro[1]} anchor="center">
              <span className="block w-3.5 h-3.5 rounded-full bg-white border-[3px] border-[#1769E0]" />
            </Marker>
            <Marker longitude={anclaSel.coord[0]} latitude={anclaSel.coord[1]} anchor="center">
              <img alt="" src={iconoDataUrl(anclaSel.categoria)} className="w-10 h-10 drop-shadow-[0_3px_6px_rgba(2,8,20,.45)]" />
            </Marker>
            <Marker longitude={conexion.medio[0]} latitude={conexion.medio[1]} anchor="center">
              <span className="pointer-events-none rounded-full bg-[#071523] px-2.5 py-1 text-[11px] font-semibold text-white border border-white/[0.15] whitespace-nowrap">
                {formatearDistancia(anclaSel.distanciaM)} · línea recta
              </span>
            </Marker>
          </>
        )}

        {ubicacion && p.loteSel && (
          <Marker longitude={ubicacion.coord[0]} latitude={ubicacion.coord[1]} anchor="center">
            <div className="relative flex flex-col items-center pointer-events-none">
              <span className="absolute w-8 h-8 rounded-full bg-[#1769E0]/50" style={{ animation: 'cq-pulso 1.8s ease-out infinite' }} />
              <span className="relative w-4 h-4 rounded-full bg-[#1769E0] border-[3px] border-white shadow" />
              <span className="absolute top-6 whitespace-nowrap rounded-lg bg-white px-2 py-1 text-[11px] font-semibold text-[#0B1A2B] shadow-[0_4px_14px_rgba(2,8,20,.25)]">
                UV {p.loteSel.uv} · Mz {p.loteSel.mzn}{ubicacion.tipo === 'lote' ? ` · Lote ${p.loteSel.lote}` : ' · ubicación aprox.'}
              </span>
            </div>
          </Marker>
        )}
      </MapGL>

      {/* Buscador flotante */}
      <BuscadorLotes lotes={p.lotesBusqueda} movil={p.movil} onElegir={p.onSeleccionarLote} />

      {/* Estado del plano */}
      {(estadoPlano === 'cargando' || estadoPlano === 'sin_plano' || estadoPlano === 'error') && (
        <div className={`absolute left-1/2 -translate-x-1/2 z-10 ${p.movil ? 'top-[64px]' : 'top-4'} pointer-events-none`}>
          <div className="flex items-center gap-2 rounded-full bg-[#071523]/[0.92] border border-white/10 px-3.5 py-2 text-[12.5px] font-medium text-white whitespace-nowrap">
            {estadoPlano === 'cargando' ? <Loader2 className="w-4 h-4 animate-spin" /> : <AlertCircle className="w-4 h-4 text-[#F6C177]" />}
            {estadoPlano === 'cargando' ? 'Cargando plano…' : estadoPlano === 'sin_plano' ? 'Plano no disponible para este proyecto' : 'El plano no se pudo leer'}
          </div>
        </div>
      )}
      {analisis && verPlano && !detalleVisible && !p.movil && (
        <div className="absolute left-1/2 -translate-x-1/2 bottom-5 z-10 pointer-events-none rounded-full bg-[#071523]/80 px-3 py-1.5 text-[11.5px] text-white/[0.85]">
          Acerca el mapa para ver manzanos y lotes
        </div>
      )}

      {/* Controles */}
      <div className={`absolute z-20 flex flex-col gap-2 ${p.movil ? 'right-3 top-[64px]' : 'right-4 top-4'}`}>
        <div className="relative">
          <button ref={capasBtnRef} type="button" aria-label="Capas del mapa" aria-expanded={panelCapas} title="Capas y leyenda"
            onClick={() => setPanelCapas((v) => !v)} className={btnCtl(panelCapas)}>
            <Layers className="w-[18px] h-[18px]" />
          </button>
          {panelCapas && (
            <PanelCapas anclaRef={capasBtnRef} onCerrar={() => setPanelCapas(false)}>
              <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/50 mb-2">Mapa base</div>
              <div className="grid grid-cols-2 gap-1.5 mb-3">
                {(['satelite', 'mapa'] as const).map((b) => (
                  <button key={b} type="button" onClick={() => { setBase(b); setEstiloFallo(false); }} aria-pressed={base === b}
                    className={`h-9 rounded-lg text-[13px] font-semibold ${base === b ? 'bg-white text-[#071523]' : 'bg-white/[0.06] text-white/80 hover:bg-white/10'}`}>
                    {b === 'satelite' ? 'Satélite' : 'Cartográfico'}
                  </button>
                ))}
              </div>
              <label className="flex items-center justify-between gap-3 py-1.5 text-[13px]">
                Plano del proyecto
                <input type="checkbox" className="w-4 h-4 accent-[#1769E0]" checked={verPlano} onChange={(e) => setVerPlano(e.target.checked)} />
              </label>
              <label className="flex items-center justify-between gap-3 py-1.5 text-[13px]">
                Colores vivos (sólidos)
                <input type="checkbox" className="w-4 h-4 accent-[#1769E0]" checked={intensidadPlano === 'viva'} onChange={(e) => setIntensidadPlano(e.target.checked ? 'viva' : 'satelite')} />
              </label>
              <label className="flex items-center justify-between gap-3 py-1.5 text-[13px]">
                Números de lotes
                <input type="checkbox" className="w-4 h-4 accent-[#1769E0]" checked={verNumerosLote} onChange={(e) => setVerNumerosLote(e.target.checked)} />
              </label>
              <label className="flex items-center justify-between gap-3 py-1.5 text-[13px]">
                Vista inclinada (3D)
                <input type="checkbox" className="w-4 h-4 accent-[#1769E0]" checked={vista3d} onChange={alternar3d} />
              </label>
              <div className="mt-3 pt-3 border-t border-white/10">
                <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/50 mb-2">Leyenda</div>
                {leyenda}
              </div>
              {estiloFallo && <p className="mt-2 text-[11px] text-[#F6C177]">El mapa cartográfico no respondió; se muestra la vista simplificada.</p>}
            </PanelCapas>
          )}
        </div>
        <button type="button" aria-label="Ver todo el proyecto" title="Ver todo el proyecto" className={btnCtl()} onClick={() => analisis && encuadrar(analisis.bbox)} disabled={!analisis}>
          <ScanSearch className="w-[18px] h-[18px]" />
        </button>
        <button type="button" aria-label="Mi ubicación" title="Mi ubicación" className={btnCtl()} onClick={localizar}>
          {gpsCargando ? <Loader2 className="w-[18px] h-[18px] animate-spin" /> : <LocateFixed className="w-[18px] h-[18px]" />}
        </button>
        {!p.movil && p.onAlternarPanel && (
          <button type="button" aria-label={p.panelColapsado ? 'Mostrar panel' : 'Mapa a pantalla completa'} title={p.panelColapsado ? 'Mostrar panel' : 'Mapa a pantalla completa'}
            className={btnCtl(!!p.panelColapsado)} onClick={p.onAlternarPanel}>
            {p.panelColapsado ? <Minimize2 className="w-[18px] h-[18px]" /> : <Maximize2 className="w-[18px] h-[18px]" />}
          </button>
        )}
      </div>

      {!p.movil && (
        <div className="absolute right-4 bottom-8 z-20 flex flex-col rounded-xl overflow-hidden border border-white/10">
          <button type="button" aria-label="Acercar" className="w-10 h-10 bg-[#071523]/90 text-white/90 flex items-center justify-center hover:bg-[#14293F]" onClick={() => mapRef.current?.zoomIn()}>
            <Plus className="w-[18px] h-[18px]" />
          </button>
          <span className="h-px bg-white/10" />
          <button type="button" aria-label="Alejar" className="w-10 h-10 bg-[#071523]/90 text-white/90 flex items-center justify-center hover:bg-[#14293F]" onClick={() => mapRef.current?.zoomOut()}>
            <Minus className="w-[18px] h-[18px]" />
          </button>
        </div>
      )}

      {!p.movil && analisis && verPlano && (
        <div className="absolute left-4 bottom-8 z-10 max-w-[240px] rounded-xl bg-[#071523]/[0.88] border border-white/10 px-3 py-2.5">
          {leyenda}
        </div>
      )}

      <div className="absolute z-10 text-[10px] text-white/80 bg-[#071523]/[0.55] rounded px-1.5 py-0.5"
        style={p.movil ? { left: 8, bottom: `calc(var(--cq-hoja) + 6px)` } : { right: 64, bottom: 8 }}>
        {sobreSat ? `${SAT.attribution} · ` : '© OpenStreetMap · © CARTO · '}MapLibre
      </div>
    </div>
  );
}

const cacheIconos = new Map<string, string>();
function iconoDataUrl(cat: CategoriaAncla): string {
  if (cacheIconos.has(cat)) return cacheIconos.get(cat)!;
  const r = iconoCategoria(cat, true, 2);
  if (!r) return '';
  const cv = document.createElement('canvas');
  cv.width = r.data.width; cv.height = r.data.height;
  cv.getContext('2d')?.putImageData(r.data, 0, 0);
  const url = cv.toDataURL();
  cacheIconos.set(cat, url);
  return url;
}

function PanelCapas({ children, onCerrar, anclaRef }: { children: React.ReactNode; onCerrar: () => void; anclaRef: React.RefObject<HTMLElement> }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const clic = (e: PointerEvent) => {
      const t = e.target as Node;
      if (ref.current?.contains(t) || anclaRef.current?.contains(t)) return;
      onCerrar();
    };
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && onCerrar();
    document.addEventListener('pointerdown', clic);
    document.addEventListener('keydown', tecla);
    return () => { document.removeEventListener('pointerdown', clic); document.removeEventListener('keydown', tecla); };
  }, [onCerrar, anclaRef]);
  return (
    <div ref={ref} role="dialog" aria-label="Capas del mapa"
      className="absolute right-12 top-0 w-[min(272px,calc(100vw-80px))] max-h-[min(70vh,520px)] overflow-y-auto cq-scroll rounded-2xl border border-white/10 bg-[#0C1E31] p-3.5 text-white shadow-[0_18px_48px_rgba(2,8,20,.45)] cq-aparecer">
      {children}
    </div>
  );
}

/** Buscador flotante de lotes del inventario visible: "13 25 10", "uv 13 mz 25", "lote 10"… */
function BuscadorLotes({ lotes, movil, onElegir }: { lotes: LoteData[]; movil: boolean; onElegir: (l: LoteData) => void }) {
  const [q, setQ] = useState('');
  const [abierto, setAbierto] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const resultados = useMemo(() => {
    const t = q.trim().toUpperCase();
    if (!t) return [];
    const nums = t.match(/[0-9]+[A-Z]?/g) ?? [];
    const pref = (a: string, b: string) => a.toUpperCase() === b || a.toUpperCase().startsWith(b);
    const out = lotes.filter((l) => {
      if (/\b(MZ|MZN|MANZANO)\b/.test(t) || /\bUV\b/.test(t) || /\bLOTE\b/.test(t)) {
        const uv = /UV\s*([0-9]+[A-Z]?)/.exec(t)?.[1];
        const mz = /(?:MZN?|MANZANO)\s*([0-9]+[A-Z]?)/.exec(t)?.[1];
        const lo = /LOTE\s*([0-9]+[A-Z]?)/.exec(t)?.[1];
        return (!uv || l.uv.toUpperCase() === uv) && (!mz || l.mzn.toUpperCase() === mz) && (!lo || pref(l.lote, lo));
      }
      if (nums.length === 3) return l.uv.toUpperCase() === nums[0] && l.mzn.toUpperCase() === nums[1] && pref(l.lote, nums[2]);
      if (nums.length === 2) return l.uv.toUpperCase() === nums[0] && pref(l.mzn, nums[1]);
      if (nums.length === 1) return pref(l.uv, nums[0]);
      return false;
    });
    return out.slice(0, 8);
  }, [q, lotes]);

  useEffect(() => {
    const clic = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setAbierto(false); };
    document.addEventListener('pointerdown', clic);
    return () => document.removeEventListener('pointerdown', clic);
  }, []);

  return (
    <div ref={ref} className={`absolute z-20 ${movil ? 'left-3 right-[60px] top-3' : 'left-4 top-4 w-[min(360px,calc(100%-96px))]'}`}>
      <div className="flex items-center h-11 rounded-xl bg-[#071523]/[0.92] border border-white/10 pl-3 pr-1 text-white focus-within:border-[#1769E0]">
        <Search className="w-[18px] h-[18px] text-white/60 shrink-0" aria-hidden />
        <input
          value={q}
          onChange={(e) => { setQ(e.target.value); setAbierto(true); }}
          onFocus={() => setAbierto(true)}
          onKeyDown={(e) => { if (e.key === 'Enter' && resultados[0]) { onElegir(resultados[0]); setAbierto(false); (e.target as HTMLInputElement).blur(); } }}
          placeholder={lotes.length ? 'Buscar lote · UV 13 Mz 25 Lote 10' : 'Sin lotes disponibles para buscar'}
          disabled={!lotes.length}
          aria-label="Buscar lote por UV, manzano y lote"
          enterKeyHint="search"
          autoComplete="off"
          className="flex-1 min-w-0 bg-transparent px-2.5 text-[15px] lg:text-[14px] text-white placeholder-white/[0.45] outline-none disabled:cursor-not-allowed"
        />
        {q && (
          <button type="button" aria-label="Limpiar búsqueda" onClick={() => { setQ(''); setAbierto(false); }} className="w-9 h-9 rounded-lg text-white/60 hover:text-white flex items-center justify-center">
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
      {abierto && q.trim() && (
        <div className="mt-1.5 rounded-xl bg-white border border-[#E2E8F0] shadow-[0_18px_40px_rgba(2,8,20,.28)] overflow-hidden cq-aparecer">
          {resultados.length ? (
            <ul role="listbox" aria-label="Lotes encontrados" className="max-h-[300px] overflow-y-auto cq-scroll py-1">
              {resultados.map((l) => (
                <li key={l.id}>
                  <button type="button" role="option" aria-selected={false} onClick={() => { onElegir(l); setAbierto(false); }}
                    className="w-full text-left px-3 py-2.5 hover:bg-[#F1F5F9] flex items-center justify-between gap-3">
                    <span className="text-[14px] font-semibold text-[#0B1A2B]">UV {l.uv} · Mz {l.mzn} · Lote {l.lote}</span>
                    <span className="cq-num text-[12px] text-[#64748B] whitespace-nowrap">{formatNum(l.superficie)} m² · US$ {formatMoney(l.superficie * l.precio)}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-3 py-3 text-[13px] text-[#64748B]">Sin coincidencias entre los lotes disponibles. Prueba “13 25 10”.</p>
          )}
        </div>
      )}
    </div>
  );
}

const MapView = React.memo(MapViewBase);

// ══════════════════════════════════════════════════════════════════════
// components/ui.tsx
// ══════════════════════════════════════════════════════════════════════
/** Campo de texto claro (paneles). 44 px de alto en táctil, 40 px en escritorio. */
export const campoCls =
  'w-full h-11 lg:h-10 rounded-[10px] border border-[#D5DCE5] bg-white px-3 text-[15px] lg:text-sm text-[#0B1A2B] placeholder-[#94A3B8] outline-none transition-colors focus:border-[#1769E0] focus:ring-[3px] focus:ring-[#1769E0]/[0.15] disabled:bg-[#F1F5F9] disabled:text-[#94A3B8] read-only:bg-[#F6F8FB] read-only:text-[#475569]';

export function Etiqueta({ children, ayuda, htmlFor }: { children: React.ReactNode; ayuda?: string; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="flex items-baseline justify-between gap-2 mb-1.5 text-[12px] font-semibold text-[#334155]">
      <span>{children}</span>
      {ayuda && <span className="font-medium text-[#64748B]">{ayuda}</span>}
    </label>
  );
}

export function Tarjeta({ children, className = '', ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div {...rest} className={`rounded-2xl bg-white border border-[#E2E8F0] ${className}`}>
      {children}
    </div>
  );
}

type Tono = 'ok' | 'aviso' | 'error' | 'info' | 'neutro';
const TONO: Record<Tono, string> = {
  ok: 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]',
  aviso: 'bg-[#FFF8EB] text-[#7A4A06] border-[#F6D9A8]',
  error: 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]',
  info: 'bg-[#EFF5FF] text-[#0F3C80] border-[#CFE0FB]',
  neutro: 'bg-[#F1F5F9] text-[#334155] border-[#E2E8F0]'
};

export function Chip({ tono = 'neutro', children, className = '' }: { tono?: Tono; children: React.ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-[3px] text-[11px] font-semibold leading-none whitespace-nowrap ${TONO[tono]} ${className}`}>
      {children}
    </span>
  );
}

export function Aviso({ tono = 'info', titulo, children, accion }: { tono?: Tono; titulo?: string; children?: React.ReactNode; accion?: React.ReactNode }) {
  const Icono = tono === 'ok' ? CheckCircle2 : tono === 'info' || tono === 'neutro' ? Info : AlertCircle;
  return (
    <div role={tono === 'error' ? 'alert' : 'status'} className={`flex gap-2.5 rounded-xl border px-3 py-2.5 text-[13px] leading-snug ${TONO[tono]}`}>
      <Icono className="w-4 h-4 shrink-0 mt-[1px]" aria-hidden />
      <div className="min-w-0 flex-1">
        {titulo && <div className="font-semibold">{titulo}</div>}
        {children && <div className={titulo ? 'mt-0.5 opacity-90' : ''}>{children}</div>}
        {accion && <div className="mt-2">{accion}</div>}
      </div>
    </div>
  );
}

export function Fila({ k, v, fuerte, tono }: { k: React.ReactNode; v: React.ReactNode; fuerte?: boolean; tono?: 'ok' }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-[7px]">
      <span className="text-[13px] text-[#64748B]">{k}</span>
      <span className={`cq-num text-right ${fuerte ? 'text-[15px] font-bold text-[#0B1A2B]' : 'text-[13px] font-semibold text-[#1E293B]'} ${tono === 'ok' ? '!text-[#047857]' : ''}`}>{v}</span>
    </div>
  );
}

export const BotonPrimario = ({ className = '', ...p }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
  <button
    {...p}
    className={`h-12 lg:h-11 rounded-xl bg-[#1769E0] px-4 text-[15px] font-semibold text-white flex items-center justify-center gap-2 hover:bg-[#1259C4] disabled:bg-[#B9C7DB] disabled:cursor-not-allowed ${className}`}
  />
);

export const BotonSecundario = ({ className = '', ...p }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
  <button
    {...p}
    className={`h-11 lg:h-10 rounded-xl border border-[#D5DCE5] bg-white px-3.5 text-[14px] font-semibold text-[#0B1A2B] flex items-center justify-center gap-2 hover:bg-[#F6F8FB] disabled:opacity-50 ${className}`}
  />
);

/** Control segmentado (2–4 opciones). */
export function Segmentado<T extends string>({ valor, opciones, onCambio, etiqueta, oscuro }: {
  valor: T;
  opciones: Array<{ id: T; texto: React.ReactNode }>;
  onCambio: (v: T) => void;
  etiqueta: string;
  oscuro?: boolean;
}) {
  return (
    <div role="radiogroup" aria-label={etiqueta} className={`grid gap-1 p-1 rounded-xl ${oscuro ? 'bg-white/[0.06]' : 'bg-[#EEF2F6]'}`} style={{ gridTemplateColumns: `repeat(${opciones.length}, minmax(0, 1fr))` }}>
      {opciones.map((o) => {
        const on = o.id === valor;
        return (
          <button key={o.id} type="button" role="radio" aria-checked={on} onClick={() => onCambio(o.id)}
            className={`h-9 rounded-[9px] px-2 text-[13px] font-semibold truncate ${
              on ? (oscuro ? 'bg-white text-[#071523]' : 'bg-white text-[#0B1A2B] shadow-[0_1px_2px_rgba(15,23,42,.12)]') : oscuro ? 'text-white/70 hover:text-white' : 'text-[#64748B] hover:text-[#0B1A2B]'
            }`}>
            {o.texto}
          </button>
        );
      })}
    </div>
  );
}

/** Menú flotante con cierre por clic externo y Escape. */
export function Popover({ abierto, onCerrar, children, className = '', anclaRef }: {
  abierto: boolean; onCerrar: () => void; children: React.ReactNode; className?: string;
  anclaRef?: React.RefObject<HTMLElement>;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!abierto) return;
    const clic = (e: PointerEvent) => {
      const t = e.target as Node;
      if (ref.current?.contains(t) || anclaRef?.current?.contains(t)) return;
      onCerrar();
    };
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && onCerrar();
    document.addEventListener('pointerdown', clic);
    document.addEventListener('keydown', tecla);
    return () => { document.removeEventListener('pointerdown', clic); document.removeEventListener('keydown', tecla); };
  }, [abierto, onCerrar, anclaRef]);
  if (!abierto) return null;
  return (
    <div ref={ref} role="dialog" className={`absolute z-50 rounded-2xl border border-white/10 bg-[#0C1E31] p-3 text-[#E2E8F0] shadow-[0_18px_48px_rgba(2,8,20,.45)] cq-aparecer ${className}`}>
      {children}
    </div>
  );
}

/** Marca: parcela geométrica (sin brillos), funciona en 20–32 px. */
export function Marca({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <rect width="32" height="32" rx="8" fill="#1769E0" />
      <path d="M8 10.5 16 6l8 4.5v11L16 26l-8-4.5z" fill="none" stroke="#F8FAFC" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M8 10.5 16 15l8-4.5M16 15v11" fill="none" stroke="#F8FAFC" strokeWidth="1.8" strokeLinejoin="round" opacity=".55" />
      <circle cx="16" cy="15" r="2.4" fill="#34D399" />
    </svg>
  );
}

export function Esqueleto({ className = '' }: { className?: string }) {
  return <div className={`cq-esqueleto ${className}`} aria-hidden />;
}

// ══════════════════════════════════════════════════════════════════════
// config/commercial.ts
// ══════════════════════════════════════════════════════════════════════
// ============================================================================
// CONFIGURACIÓN COMERCIAL CENTRALIZADA — única fuente de verdad.
// Cualquier cambio de TC o campaña se hace SOLO en este archivo.
// ============================================================================

/** Tipo de cambio comercial autorizado. */
export const TIPO_DE_CAMBIO = {
  /** Bolivianos por 1 USD. */
  valor: 11.80,
  /** Fecha REAL de autorización (no se presenta como "hoy"). */
  fechaAutorizacion: '2026-12-30',
  /** Días tras la autorización a partir de los cuales se advierte actualizar. */
  diasAntesDeAdvertir: 2
} as const;

export const AVISO_BS =
  'Los valores expresados en bolivianos son referenciales y están sujetos al tipo de cambio vigente al momento de realizar el pago.';

export interface CreditTier {
  /** Cuota inicial mínima (%) para entrar al tramo, inclusive. */
  minPct: number;
  discountPct: number;
}

export interface CampaignRule {
  kind: Exclude<ProjectKind, 'desconocido'>;
  label: string;
  creditTiers: CreditTier[];
  /** Descuento máximo al contado o liquidación hasta `cashMaxDays` días. */
  cashDiscountPct: number;
  cashMaxDays: number;
}

export interface CampaignStatus {
  id: string;
  nombre: string;
  activa: boolean;
  /** Fecha desde la que rige (inclusive). */
  vigenteDesde: string;
  /** Fecha de finalización opcional. NO se inventa: null = sin fecha definida. */
  vigenteHasta: string | null;
  /** Registro de la última actualización de reglas. */
  actualizadoEl: string;
  actualizadoPor: string;
}

export const CAMPAIGN_STATUS: CampaignStatus = {
  id: 'campana-2026-12-18',
  nombre: 'Campaña Descuentos Celina · desde 18/12/2026',
  activa: true,
  vigenteDesde: '2026-12-18',
  vigenteHasta: null,
  actualizadoEl: '2026-12-18',
  actualizadoPor: 'Reglas oficiales entregadas por el propietario del proyecto'
};

/** Cuota inicial mínima general de la campaña. */
export const INICIAL_MINIMA_PCT = 2;

export const CAMPAIGN_RULES: Record<Exclude<ProjectKind, 'desconocido'>, CampaignRule> = {
  general: {
    kind: 'general',
    label: 'Campaña A · Proyectos generales',
    creditTiers: [
      { minPct: 2, discountPct: 10 },
      { minPct: 15, discountPct: 15 },
      { minPct: 30, discountPct: 20 },
      { minPct: 50, discountPct: 25 }
    ],
    cashDiscountPct: 30,
    cashMaxDays: 30
  },
  muyurina: {
    kind: 'muyurina',
    label: 'Campaña B · Muyurina',
    creditTiers: [
      { minPct: 2, discountPct: 5 },
      { minPct: 15, discountPct: 10 },
      { minPct: 30, discountPct: 15 }
    ],
    cashDiscountPct: 20,
    cashMaxDays: 30
  },
  jardines: {
    kind: 'jardines',
    label: 'Campaña C · Jardines del Bosque',
    creditTiers: [{ minPct: 2, discountPct: 18 }],
    cashDiscountPct: 20,
    cashMaxDays: 30
  },
  excluido: {
    kind: 'excluido',
    label: 'Campaña D · Proyecto excluido (sin descuentos)',
    creditTiers: [],
    cashDiscountPct: 0,
    cashMaxDays: 30
  }
};

/** Proyectos canónicos (nombre del catálogo) con reglas propias o excluidos. */
export const PROYECTOS_EXCLUIDOS = ['URUBÓ NORTE', 'VILLA BELLA VIVIENDAS', 'PRADERAS DEL NORTE'] as const;
export const PROYECTO_MUYURINA = 'MUYURINA';
export const PROYECTO_JARDINES = 'JARDINES DEL BOSQUE';

/** Proyectos cuya identidad respecto de la lista oficial aún no está confirmada. */
export const PROYECTOS_IDENTIDAD_PENDIENTE: Record<string, string> = {
  'PRADERAS DEL NORTE':
    'Se trata provisionalmente como "Las Praderas" (excluido) hasta confirmar que son el mismo proyecto.'
};

/**
 * ¿El porcentaje de inicial parametrizado en el catálogo es un mínimo obligatorio?
 * No está confirmado → false. Si el propietario lo confirma, cambiar a true.
 */
export const INICIAL_DEL_LOTE_ES_MINIMO_OBLIGATORIO = false;

/** Estados de inventario que permiten cotizar a un asesor. */
export const ESTADOS_COTIZABLES = ['LIBRE', 'DISPONIBLE'] as const;

/** Vigencia de caché de inventario y umbral de "desactualizado". */
export const INVENTARIO_TTL_MS = 10 * 60 * 1000;
export const INVENTARIO_STALE_MS = 30 * 60 * 1000;

export const PLAZO_MIN_ANIOS = 1;
export const PLAZO_MAX_ANIOS = 14;

// ══════════════════════════════════════════════════════════════════════
// domain/commercial/projects.ts
// ══════════════════════════════════════════════════════════════════════
/** Mayúsculas, sin acentos, sin puntuación, espacios colapsados. */
export function normalizeProjectName(name: unknown): string {
  return String(name ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, ' ')
    .trim();
}

const catalogo = Object.values(PROYECTOS_POR_REGIONAL).flat();

/** Índice nombre-normalizado → nombre canónico del catálogo. Coincidencia EXACTA, nunca parcial. */
const indice: Map<string, string> = (() => {
  const m = new Map<string, string>();
  const add = (alias: string, canonico: string) => {
    const k = normalizeProjectName(alias);
    if (!k) return;
    const previo = m.get(k);
    if (previo && previo !== canonico) {
      throw new Error(`Alias ambiguo "${alias}" apunta a "${previo}" y "${canonico}"`);
    }
    m.set(k, canonico);
  };
  for (const canonico of catalogo) {
    add(canonico, canonico);
    add(`CELINA ${canonico}`, canonico); // convención usada por la API en v3.0
    for (const a of ALIAS_PROYECTOS[canonico] ?? []) add(a, canonico);
  }
  return m;
})();

/**
 * Devuelve el nombre canónico del proyecto (p. ej. "URUBÓ NORTE") o null si no es reconocido.
 * No usa coincidencias parciales: "EL ENCANTO FASE 2" ≠ "EL ENCANTO".
 */
export function resolveProjectId(name: unknown): string | null {
  return indice.get(normalizeProjectName(name)) ?? null;
}

/** ¿El nombre que reporta la API/JSON pertenece al proyecto canónico indicado? */
export function perteneceAProyecto(nombreEnInventario: unknown, canonico: string): boolean {
  return resolveProjectId(nombreEnInventario) === canonico;
}

// ══════════════════════════════════════════════════════════════════════
// utils/parse.ts
// ══════════════════════════════════════════════════════════════════════
/** Número tolerante a formatos regionales ("1.234,56", "1,234.56", "12,5"). */
export function extractNumber(val: unknown): number {
  if (val === undefined || val === null || val === '') return 0;
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  let s = String(val).trim();
  if (s.includes('.') && s.includes(',')) {
    if (s.indexOf('.') < s.indexOf(',')) s = s.replace(/\./g, '').replace(',', '.');
    else s = s.replace(/,/g, '');
  } else if (s.includes(',')) s = s.replace(',', '.');
  s = s.replace(/[^0-9.-]/g, '');
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
}

/** Busca una propiedad por nombre aproximado (insensible a mayúsculas/espacios). */
export function getSafeVal(obj: Record<string, unknown>, propName: string): unknown {
  const key = Object.keys(obj).find((k) => k.trim().toLowerCase().includes(propName.toLowerCase()));
  return key ? obj[key] : undefined;
}

export const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

// ══════════════════════════════════════════════════════════════════════
// services/inventory.ts
// ══════════════════════════════════════════════════════════════════════
const GITHUB_RAW =
  'https://raw.githubusercontent.com/huguitoadm-OHSL/cotizador-celina-ohsl/main/public/lotes.json';
const GITHUB_CUOTAS =
  'https://raw.githubusercontent.com/huguitoadm-OHSL/cotizador-celina-ohsl/main/public/cuotas_globales.json';
const EXCLUIDOS_LOCAL = ['CELINA 1', 'CELINA 2', 'PARAÍSO DEL NORTE'];

// ───────────────────────── estado ─────────────────────────
export const normalizarEstado = (e: unknown): string => normalizeProjectName(e);

/** Solo LIBRE/DISPONIBLE. Vacío o desconocido NO se interpreta como disponible. */
export const esCotizable = (estado: string): boolean =>
  (ESTADOS_COTIZABLES as readonly string[]).includes(normalizarEstado(estado));

export const claveLote = (proyecto: string, uv: string, mzn: string, lote: string) =>
  [proyecto, norm(uv), norm(mzn), norm(lote)].join('|');

// ───────────────────────── red ─────────────────────────
class HttpError extends Error {
  constructor(public status: number, msg: string) {
    super(msg);
  }
}

const abortado = () => new DOMException('Aborted', 'AbortError');
const esperar = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal?.aborted) { reject(abortado()); return; }
    const cancelar = () => { clearTimeout(t); reject(abortado()); };
    const t = setTimeout(() => { signal?.removeEventListener('abort', cancelar); resolve(); }, ms);
    signal?.addEventListener('abort', cancelar, { once: true });
  });

async function fetchJson(url: string, signal?: AbortSignal, reintentos = 1): Promise<unknown> {
  let ultimo: unknown;
  for (let intento = 0; intento <= reintentos; intento++) {
    if (signal?.aborted) throw abortado();
    const ac = new AbortController();
    const cancelar = () => ac.abort();
    signal?.addEventListener('abort', cancelar, { once: true });
    const timer = setTimeout(cancelar, 25000);
    try {
      const res = await fetch(url, {
        signal: ac.signal, cache: 'no-store', headers: { Accept: 'application/json' },
        credentials: 'same-origin'
      });
      if (!res.ok) {
        const msg = res.status === 401 || res.status === 403 ? 'Acceso no autorizado por el servidor' :
          res.status === 404 ? 'Ruta no encontrada' : res.status === 429 ? 'Límite de solicitudes' : 'Error del servidor';
        throw new HttpError(res.status, `HTTP ${res.status}: ${msg}`);
      }
      try { return await res.json(); }
      catch { if (ac.signal.aborted) throw abortado(); throw new Error('Respuesta no JSON o JSON inválido'); }
    } catch (err) {
      if (signal?.aborted) throw abortado();
      ultimo = ac.signal.aborted ? new Error('Tiempo de espera agotado (25 s)') :
        err instanceof TypeError ? new Error('No se pudo contactar al servidor (red, CORS o TLS)') : err;
      const reintentable = ac.signal.aborted || err instanceof TypeError || (err instanceof HttpError && err.status >= 500);
      if (!reintentable || intento === reintentos) break;
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', cancelar);
    }
    await esperar(500 * (intento + 1), signal);
  }
  throw ultimo;
}

// ───────────────────────── mapeo y validación ─────────────────────────
/** Alias exactos; no elegir cualquier campo con "precio" (puede ser total, contado o descuento). */
function valorCampo(raw: Record<string, unknown>, ...aliases: string[]): unknown {
  for (const alias of aliases) {
    const k = Object.keys(raw).find((x) => campoNormalizado(x) === campoNormalizado(alias));
    if (k && raw[k] !== undefined && raw[k] !== null && String(raw[k]).trim() !== '') return raw[k];
  }
  return undefined;
}
function estadoFila(raw: Record<string, unknown>) {
  return normalizarEstado(valorCampo(raw, 'estado', 'estado_lote', 'status'));
}
function mapearLote(raw: Record<string, unknown>, canonico: string): LoteData | null {
  const get = (...k: string[]) => valorCampo(raw, ...k);
  const loteTxt = norm(get('lote', 'nro_lote', 'numero_lote', 'lot'));
  const uv = norm(get('uv', 'unidad_vecinal')) || 'SN';
  const mzn = norm(get('manzano', 'mzn', 'mz', 'manzana')) || 'SN';
  // El contrato heredado usa precio como US$/m². Cuando exista un campo explícito, tiene prioridad.
  const precio = extractNumber(get('precio_m2', 'precio_por_m2', 'precio_mt2', 'price_m2', 'precio'));
  const sup = extractNumber(get('mt2', 'superficie', 'superficie_m2', 'area_m2'));
  if (!loteTxt || sup <= 0 || precio <= 0) return null;
  return {
    id: claveLote(canonico, uv, mzn, loteTxt), proyecto: canonico, uv, mzn, lote: loteTxt,
    superficie: sup, precio,
    estado: estadoFila(raw),
    categoria: String(get('categoria') ?? '').trim().toUpperCase() || 'ESTÁNDAR',
    vendedor: String(get('vendedor') || 'NO ASIGNADO').trim().toUpperCase(),
    api_cuota_inicial: extractNumber(get('cuota_inicial')),
    api_initial_tipo: String(get('initial_tipo') ?? ''),
    api_initial_pct: extractNumber(get('initial_pct')),
    api_initial_valor: extractNumber(get('initial_valor'))
  };
}

function dedupe(lotes: LoteData[]): LoteData[] {
  const vistos = new Map<string, LoteData>();
  const ambiguos = new Set<string>();
  for (const l of lotes) {
    const previo = vistos.get(l.id);
    if (!previo) vistos.set(l.id, l);
    else if (JSON.stringify(previo) !== JSON.stringify(l)) ambiguos.add(l.id);
  }
  return [...vistos.values()].filter((l) => !ambiguos.has(l.id));
}

// ───────────────────────── catálogo de cuotas iniciales ─────────────────────────
/** Toma exclusivamente el contrato del archivo CESI: dólares y porcentaje o monto fijo. */
function numeroCuota(raw: unknown): number {
  const t = String(raw ?? '').trim();
  if (!/^(?:\$\s*)?\d+(?:[.,]\d+)*(?:\s*%)?$/.test(t)) return NaN;
  return extractNumber(t);
}
const claveCuota = (proyecto: string, categoria: string, precio: number) =>
  JSON.stringify([proyecto, normalizeProjectName(categoria), round2(precio)]);

/** Duplicados idénticos son válidos; una regla contradictoria o incompleta no se asigna. */
export function indexarCuotas(data: unknown): Map<string, ReglaCuotaInicial | null> {
  if (!Array.isArray(data) || !data.length || !data.every(isRecord)) {
    throw new Error('cuotas_globales.json vacío o inválido');
  }
  const index = new Map<string, ReglaCuotaInicial | null>();
  let validas = 0;
  for (const row of data) {
    const proyecto = resolveProjectId(row['Proyecto']);
    const categoria = String(row['Nombre'] ?? '').trim();
    const precio = numeroCuota(row['Precio(mt2)']);
    if (!proyecto || !categoria || !Number.isFinite(precio) || precio <= 0) continue;
    const key = claveCuota(proyecto, categoria, precio);
    const tipo = normalizeProjectName(row['Tipo de Cuota Inicial']);
    const moneda = normalizeProjectName(row['Moneda']);
    let regla: ReglaCuotaInicial | null = null;
    if (moneda === 'DOLARES' && tipo === 'PORCENTUAL') {
      const valor = numeroCuota(row['Cuota Inicial(%)']);
      if (valor > 0 && valor <= 100) regla = { tipo: 'porcentaje', valor };
    } else if (moneda === 'DOLARES' && tipo === 'FIJA') {
      const valor = numeroCuota(row['Cuota Inicial(Fija)']);
      if (valor > 0 && Number.isFinite(valor)) regla = { tipo: 'monto', valor: round2(valor) };
    }
    if (regla) validas++;
    if (!index.has(key)) index.set(key, regla);
    else if (JSON.stringify(index.get(key)) !== JSON.stringify(regla)) index.set(key, null);
  }
  if (!validas) throw new Error('cuotas_globales.json no contiene reglas utilizables');
  return index;
}

export function vincularCuota(lote: LoteData, index: Map<string, ReglaCuotaInicial | null>): LoteData {
  const cuotaCatalogo = index.get(claveCuota(lote.proyecto, lote.categoria, lote.precio)) ?? undefined;
  return { ...lote, cuotaCatalogo };
}

// ───────────────────────── caché ─────────────────────────
const cacheProyecto = new Map<string, InventorySnapshot>();
let cacheGitHub: { rows: Record<string, unknown>[]; fetchedAt: number; cuotas: Map<string, ReglaCuotaInicial | null>; errorCuotas?: string } | null = null;

const fresco = (t: number, ttl = INVENTARIO_TTL_MS) => Date.now() - t < ttl;

/** Antigüedad de la lectura, NO de los estados en CESI. */
export const inventarioDesactualizado = (s: InventorySnapshot, ahora = Date.now()): boolean =>
  ahora - s.fetchedAt > INVENTARIO_STALE_MS;

export function limpiarCacheInventario() {
  cacheProyecto.clear();
  cacheGitHub = null;
}

// ───────────────────────── fuente exclusiva ─────────────────────────
async function cargarGitHub(signal?: AbortSignal, forzar = false) {
  if (signal?.aborted) throw abortado();
  if (!forzar && cacheGitHub && fresco(cacheGitHub.fetchedAt)) return cacheGitHub;
  const instante = Date.now();
  // El catálogo es complementario: si falta, no se pierde el inventario.
  const [data, resultadoCuotas] = await Promise.all([
    fetchJson(`${GITHUB_RAW}?t=${instante}`, signal, 1),
    fetchJson(`${GITHUB_CUOTAS}?t=${instante}`, signal, 0)
      .then((d) => ({ cuotas: indexarCuotas(d), errorCuotas: undefined as string | undefined }))
      .catch((e: Error) => {
        if (signal?.aborted || e?.name === 'AbortError') throw e;
        return { cuotas: new Map<string, ReglaCuotaInicial | null>(), errorCuotas: e?.message || 'No se pudo leer el catálogo' };
      })
  ]);
  if (!Array.isArray(data) || !data.length || !data.every(isRecord))
    throw new Error('lotes.json de GitHub vacío o inválido');
  if (signal?.aborted) throw abortado();
  const base = { rows: data, fetchedAt: Date.now(), ...resultadoCuotas };
  cacheGitHub = base;
  // Una lectura nueva invalida los índices por proyecto del archivo anterior.
  cacheProyecto.clear();
  return base;
}

async function desdeGitHub(canonico: string, signal?: AbortSignal, forzar = false): Promise<InventorySnapshot> {
  const base = await cargarGitHub(signal, forzar);
  const lotes = dedupe(
    base.rows
      .filter((r) => {
        const nombre = String(valorCampo(r, 'proyecto', 'nombre_proyecto') ?? '').trim().toUpperCase();
        return !EXCLUIDOS_LOCAL.includes(nombre) && resolveProjectId(nombre) === canonico;
      })
      .map((r) => mapearLote(r, canonico))
      .filter((l): l is LoteData => l !== null)
      .map((l) => vincularCuota(l, base.cuotas))
  );
  if (!lotes.length) throw new Error('El inventario de GitHub no contiene lotes válidos para este proyecto');
  return { proyecto: canonico, lotes, source: 'github', fetchedAt: base.fetchedAt, errorCuotas: base.errorCuotas };
}

export interface CargaInventario {
  snapshot: InventorySnapshot;
  /** Solo indica que falló la lectura de GitHub y se conserva una copia previa. */
  degradado: boolean;
  error?: string;
}

/** Lee exclusivamente el archivo de GitHub; nunca consulta el simulador empresarial. */
export async function cargarInventario(
  canonico: string,
  signal?: AbortSignal,
  forzar = false
): Promise<CargaInventario> {
  if (signal?.aborted) throw abortado();
  const previo = cacheProyecto.get(canonico);
  if (previo && !forzar && fresco(previo.fetchedAt)) return { snapshot: previo, degradado: false };
  try {
    const snap = await desdeGitHub(canonico, signal, forzar);
    cacheProyecto.set(canonico, snap);
    return { snapshot: snap, degradado: false };
  } catch (e) {
    if (signal?.aborted || (e as Error)?.name === 'AbortError') throw e;
    const error = `GitHub: ${(e as Error)?.message || 'Error de red'}`;
    if (previo) return { snapshot: previo, degradado: true, error };
    throw new Error(error);
  }
}

/** ¿La fuente informa estado de los lotes? Si ninguno lo trae, no se puede verificar disponibilidad. */
export const fuenteInformaEstado = (lotes: LoteData[]): boolean =>
  lotes.length === 0 || lotes.some((l) => l.estado !== '');

// ══════════════════════════════════════════════════════════════════════
// utils/dates.ts
// ══════════════════════════════════════════════════════════════════════
/** Fecha ISO (YYYY-MM-DD) en la zona horaria de Bolivia. */
export const fechaBolivia = (now: Date = new Date()): string =>
  new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/La_Paz',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(now);

export const fechaLegible = (iso: string): string => iso.split('-').reverse().join('/');

export const diasEntre = (desdeIso: string, hastaIso: string): number => {
  const a = Date.parse(`${desdeIso}T00:00:00Z`);
  const b = Date.parse(`${hastaIso}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return 0;
  return Math.round((b - a) / 86_400_000);
};

export const siguienteMes = (hoyIso: string = fechaBolivia()): string => {
  const [y, m] = hoyIso.split('-').map(Number);
  return `${m === 12 ? y + 1 : y}-${String(m === 12 ? 1 : m + 1).padStart(2, '0')}`;
};

// ══════════════════════════════════════════════════════════════════════
// domain/commercial/campaigns.ts
// ══════════════════════════════════════════════════════════════════════
/** Tolerancia para comparar porcentajes sin ruido de coma flotante. */
export const PCT_EPS = 1e-9;

export interface ActiveCampaign {
  kind: ProjectKind;
  projectId: string | null;
  label: string;
  rule: CampaignRule | null;
  /** false si la campaña está inactiva o fuera de su ventana de fechas. */
  vigente: boolean;
  avisos: string[];
}

export function campaignVigente(
  fecha: string = fechaBolivia(),
  status: CampaignStatus = CAMPAIGN_STATUS
): { vigente: boolean; motivo?: string } {
  if (!status.activa) return { vigente: false, motivo: 'La campaña está desactivada.' };
  if (fecha < status.vigenteDesde) {
    return { vigente: false, motivo: `La campaña rige desde ${status.vigenteDesde}.` };
  }
  if (status.vigenteHasta && fecha > status.vigenteHasta) {
    return { vigente: false, motivo: `La campaña finalizó el ${status.vigenteHasta}.` };
  }
  return { vigente: true };
}

/**
 * Precedencia: 1) excluido, 2) Muyurina, 3) Jardines del Bosque, 4) general (proyecto conocido),
 * 5) desconocido → sin descuentos automáticos.
 */
export function getActiveCampaign(
  proyecto: unknown,
  fecha: string = fechaBolivia(),
  status: CampaignStatus = CAMPAIGN_STATUS
): ActiveCampaign {
  const projectId = resolveProjectId(proyecto);
  const avisos: string[] = [];
  const vig = campaignVigente(fecha, status);
  if (!vig.vigente && vig.motivo) avisos.push(vig.motivo);

  let kind: ProjectKind;
  if (!projectId) {
    kind = 'desconocido';
    avisos.push('Proyecto no reconocido: no se aplican descuentos automáticos sin validación comercial.');
  } else if ((PROYECTOS_EXCLUIDOS as readonly string[]).includes(projectId)) {
    kind = 'excluido';
    const pendiente = PROYECTOS_IDENTIDAD_PENDIENTE[projectId];
    if (pendiente) avisos.push(pendiente);
  } else if (projectId === PROYECTO_MUYURINA) kind = 'muyurina';
  else if (projectId === PROYECTO_JARDINES) kind = 'jardines';
  else kind = 'general';

  const rule = kind === 'desconocido' ? null : CAMPAIGN_RULES[kind];
  return {
    kind,
    projectId,
    label: rule?.label ?? 'Proyecto sin campaña validada',
    rule,
    vigente: vig.vigente,
    avisos
  };
}

const tiersOf = (c: ActiveCampaign): CreditTier[] => (c.vigente && c.rule ? c.rule.creditTiers : []);

/** Tramo que corresponde a un % de cuota inicial (null si es inferior al mínimo o no hay tramos). */
export function tierForPct(campaign: ActiveCampaign, pct: number): CreditTier | null {
  const tiers = tiersOf(campaign);
  let hit: CreditTier | null = null;
  for (const t of tiers) if (pct + PCT_EPS >= t.minPct) hit = t;
  return hit;
}

/** Descuento máximo a crédito (%) para una cuota inicial dada (%). */
export function getMaximumCreditDiscount(campaign: ActiveCampaign, pctInicial: number): number {
  return tierForPct(campaign, pctInicial)?.discountPct ?? 0;
}

/** Descuento máximo al contado (%) según días de liquidación. Más de `cashMaxDays` → 0. */
export function getMaximumCashDiscount(campaign: ActiveCampaign, diasLiquidacion: number): number {
  if (!campaign.vigente || !campaign.rule) return 0;
  if (!Number.isFinite(diasLiquidacion) || diasLiquidacion < 0) return 0;
  return diasLiquidacion <= campaign.rule.cashMaxDays ? campaign.rule.cashDiscountPct : 0;
}

export interface DownPaymentCheck {
  ok: boolean;
  minPct: number;
  reason?: string;
}

/** Mínimo efectivo: mínimo de campaña (2 %) o, si es mayor, un mínimo obligatorio confirmado del lote. */
export function validateDownPayment(
  campaign: ActiveCampaign,
  pctInicial: number,
  minimoObligatorioPct = 0
): DownPaymentCheck {
  const minCampana = tiersOf(campaign).length ? INICIAL_MINIMA_PCT : 0;
  const minPct = Math.max(minCampana, Number.isFinite(minimoObligatorioPct) ? minimoObligatorioPct : 0);
  if (!Number.isFinite(pctInicial) || pctInicial < 0) {
    return { ok: false, minPct, reason: 'La cuota inicial no es válida.' };
  }
  if (pctInicial + PCT_EPS < minPct) {
    return { ok: false, minPct, reason: `La cuota inicial mínima es ${minPct}%.` };
  }
  if (pctInicial >= 100 - PCT_EPS) {
    return { ok: false, minPct, reason: 'La cuota inicial no puede cubrir el 100%: use la modalidad al contado.' };
  }
  return { ok: true, minPct };
}

export interface AppliedDiscountCheck {
  ok: boolean;
  appliedPct: number;
  reason?: string;
}

/** Valida un descuento manual: puede ser menor o igual al máximo; nunca mayor ni negativo. */
export function validateAppliedDiscount(maxPct: number, appliedPct: number | null | undefined): AppliedDiscountCheck {
  if (appliedPct === null || appliedPct === undefined || (typeof appliedPct === 'number' && Number.isNaN(appliedPct))) {
    return { ok: true, appliedPct: maxPct };
  }
  if (!Number.isFinite(appliedPct) || appliedPct < 0) {
    return { ok: false, appliedPct: maxPct, reason: 'El descuento aplicado no puede ser negativo.' };
  }
  if (appliedPct > maxPct + PCT_EPS) {
    return {
      ok: false,
      appliedPct: maxPct,
      reason: `El descuento máximo autorizado es ${maxPct}%; no se permite superarlo.`
    };
  }
  return { ok: true, appliedPct };
}

// ══════════════════════════════════════════════════════════════════════
// domain/commercial/pricing.ts
// ══════════════════════════════════════════════════════════════════════
/**
 * calculateCommercialPrice — motor determinista de precio comercial.
 *
 * BASE DE LA CUOTA INICIAL: el precio FINAL descontado (misma referencia que v3.0).
 *   inicial($) = precioFinal × inicial(%)
 *
 * DEPENDENCIA CIRCULAR (descuento ⇄ % de inicial) y cómo se resuelve:
 *  - Inicial por PORCENTAJE: el % elige el tramo directamente; luego precioFinal e inicial($).
 *  - Inicial por MONTO sin descuento manual: se recorren los tramos del más alto al más bajo y se
 *    elige el PRIMERO consistente, es decir, aquel donde  monto / precioFinal(tramo) ≥ mínimo del tramo.
 *    Un tramo más alto baja el precio final y sube el %, por lo que el primer tramo consistente
 *    es único y estable. El % resultante siempre cae dentro del tramo aplicado.
 *  - Inicial por MONTO con descuento manual: el % se calcula sobre el precio final con ese descuento y
 *    se verifica que el descuento no supere el máximo de ese %.
 * Nunca se combinan descuentos. Todos los importes se redondean a centavos.
 */

export interface PriceInput {
  proyecto: string;
  /** Superficie × precio por m², en USD. */
  precioLista: number;
  modalidad: Modalidad;
  /** Bs por USD. Por defecto el TC autorizado en config. */
  tc?: number;
  /** Fecha de la cotización (YYYY-MM-DD). */
  fecha?: string;
  // — crédito —
  modoInicial?: ModoInicial;
  /** % (modo porcentaje) o USD (modo monto). */
  inicialValor?: number;
  /** Mínimo obligatorio del lote, solo si fue confirmado por el negocio. */
  minInicialObligatorioPct?: number;
  // — contado —
  diasLiquidacion?: number;
  // — ambos —
  /** Descuento manual (%) ≤ máximo. null/undefined = aplicar el máximo autorizado. */
  descuentoManualPct?: number | null;
}

export interface PriceResult {
  ok: boolean;
  errors: string[];
  warnings: string[];
  kind: ProjectKind;
  projectId: string | null;
  campaignLabel: string;
  campaignVigente: boolean;
  modalidad: Modalidad;
  tc: number;
  precioLista: number;
  descuentoMaximoPct: number;
  descuentoAplicadoPct: number;
  /** Ahorro monetario = precioLista − precioFinal. */
  ahorro: number;
  precioFinal: number;
  precioFinalBs: number;
  precioListaBs: number;
  /** TC equivalente: representación ALTERNATIVA del mismo beneficio (no se acumula). */
  tcEquivalente: number;
  // crédito
  inicialPct: number;
  inicialMonto: number;
  inicialMontoBs: number;
  saldoFinanciar: number;
  /** Tramo aplicado (si lo hubo). */
  tramoMinPct: number | null;
  /** Mínimo de inicial exigible (%). */
  inicialMinimaPct: number;
}

const vacio = (input: PriceInput, tc: number): PriceResult => ({
  ok: false,
  errors: [],
  warnings: [],
  kind: 'desconocido',
  projectId: null,
  campaignLabel: '',
  campaignVigente: false,
  modalidad: input.modalidad,
  tc,
  precioLista: 0,
  descuentoMaximoPct: 0,
  descuentoAplicadoPct: 0,
  ahorro: 0,
  precioFinal: 0,
  precioFinalBs: 0,
  precioListaBs: 0,
  tcEquivalente: tc,
  inicialPct: 0,
  inicialMonto: 0,
  inicialMontoBs: 0,
  saldoFinanciar: 0,
  tramoMinPct: null,
  inicialMinimaPct: 0
});

const finalConDescuento = (lista: number, pct: number) => round2(lista - round2((lista * pct) / 100));

export function calculateCommercialPrice(input: PriceInput): PriceResult {
  const tc = input.tc ?? TIPO_DE_CAMBIO.valor;
  const r = vacio(input, tc);
  const lista = round2(input.precioLista);

  if (!Number.isFinite(lista) || lista <= 0) {
    r.errors.push('El valor del lote debe ser mayor que cero.');
    return r;
  }
  if (!Number.isFinite(tc) || tc <= 0) {
    r.errors.push('El tipo de cambio debe ser mayor que cero.');
    return r;
  }

  const camp = getActiveCampaign(input.proyecto, input.fecha ?? fechaBolivia());
  r.kind = camp.kind;
  r.projectId = camp.projectId;
  r.campaignLabel = camp.label;
  r.campaignVigente = camp.vigente;
  r.warnings.push(...camp.avisos);
  r.precioLista = lista;
  r.precioListaBs = round2(lista * tc);

  const manual = input.descuentoManualPct ?? null;

  // ───────────────────────── CONTADO ─────────────────────────
  if (input.modalidad === 'contado') {
    const dias = input.diasLiquidacion ?? 0;
    const max = getMaximumCashDiscount(camp, dias);
    if (camp.vigente && camp.rule && camp.rule.cashDiscountPct > 0 && max === 0) {
      r.warnings.push(
        `La liquidación en más de ${camp.rule.cashMaxDays} días no califica para el descuento al contado.`
      );
    }
    const chk = validateAppliedDiscount(max, manual);
    if (!chk.ok) {
      r.errors.push(chk.reason!);
      return r;
    }
    r.descuentoMaximoPct = max;
    r.descuentoAplicadoPct = chk.appliedPct;
    r.precioFinal = finalConDescuento(lista, chk.appliedPct);
    r.ahorro = round2(lista - r.precioFinal);
    r.precioFinalBs = round2(r.precioFinal * tc);
    r.tcEquivalente = round2(tc * (1 - chk.appliedPct / 100));
    r.ok = true;
    return r;
  }

  // ───────────────────────── CRÉDITO ─────────────────────────
  const modo: ModoInicial = input.modoInicial ?? 'porcentaje';
  const valor = Number(input.inicialValor);
  if (!Number.isFinite(valor) || valor < 0) {
    r.errors.push('Ingresa una cuota inicial válida.');
    return r;
  }
  const minObl = input.minInicialObligatorioPct ?? 0;
  const tiers: CreditTier[] = camp.vigente && camp.rule ? camp.rule.creditTiers : [];
  // Mínimo informativo (el mismo que usa validateDownPayment)
  r.inicialMinimaPct = validateDownPayment(camp, 0, minObl).minPct;

  let pct = 0;
  let precioFinal = lista;
  let aplicado = 0;
  let max = 0;
  let tramo: CreditTier | null = null;
  let montoInicial = 0;

  if (modo === 'porcentaje') {
    pct = valor;
    const dp = validateDownPayment(camp, pct, minObl);
    if (!dp.ok) {
      r.errors.push(dp.reason!);
      return r;
    }
    tramo = tierForPct(camp, pct);
    max = getMaximumCreditDiscount(camp, pct);
    const chk = validateAppliedDiscount(max, manual);
    if (!chk.ok) {
      r.errors.push(chk.reason!);
      return r;
    }
    aplicado = chk.appliedPct;
    precioFinal = finalConDescuento(lista, aplicado);
    montoInicial = round2((precioFinal * pct) / 100);
  } else {
    montoInicial = round2(valor);
    if (manual !== null && !Number.isNaN(manual)) {
      // Descuento manual fijo: el % se mide sobre el precio con ese descuento.
      const vm = validateAppliedDiscount(Number.POSITIVE_INFINITY, manual);
      if (!vm.ok) {
        r.errors.push(vm.reason!);
        return r;
      }
      precioFinal = finalConDescuento(lista, manual);
      pct = precioFinal > 0 ? (montoInicial / precioFinal) * 100 : 0;
      const dp = validateDownPayment(camp, pct, minObl);
      if (!dp.ok) {
        r.errors.push(dp.reason!);
        return r;
      }
      tramo = tierForPct(camp, pct);
      max = getMaximumCreditDiscount(camp, pct);
      const chk = validateAppliedDiscount(max, manual);
      if (!chk.ok) {
        r.errors.push(chk.reason!);
        return r;
      }
      aplicado = chk.appliedPct;
    } else if (tiers.length === 0) {
      precioFinal = lista;
      pct = (montoInicial / precioFinal) * 100;
      const dp = validateDownPayment(camp, pct, minObl);
      if (!dp.ok) {
        r.errors.push(dp.reason!);
        return r;
      }
    } else {
      // Tramo más alto cuyo % (sobre SU precio final) sea consistente.
      let elegido: { t: CreditTier; pf: number; p: number } | null = null;
      for (let i = tiers.length - 1; i >= 0; i--) {
        const t = tiers[i];
        const pf = finalConDescuento(lista, t.discountPct);
        const p = pf > 0 ? (montoInicial / pf) * 100 : 0;
        if (p + PCT_EPS >= t.minPct) {
          elegido = { t, pf, p };
          break;
        }
      }
      if (!elegido) {
        const t0 = tiers[0];
        const pf0 = finalConDescuento(lista, t0.discountPct);
        const minimo = round2((pf0 * Math.max(t0.minPct, minObl)) / 100);
        r.errors.push(`La cuota inicial mínima es ${Math.max(t0.minPct, minObl)}% (US$ ${minimo.toFixed(2)} para este lote).`);
        return r;
      }
      pct = elegido.p;
      const dp = validateDownPayment(camp, pct, minObl);
      if (!dp.ok) {
        r.errors.push(dp.reason!);
        return r;
      }
      tramo = elegido.t;
      max = elegido.t.discountPct;
      aplicado = max;
      precioFinal = elegido.pf;
    }
  }

  if (montoInicial > precioFinal + 0.005) {
    r.errors.push('La cuota inicial no puede superar el valor final del terreno.');
    return r;
  }
  if (precioFinal - montoInicial <= 0) {
    r.errors.push('La cuota inicial cubre el total: use la modalidad al contado.');
    return r;
  }

  r.descuentoMaximoPct = max;
  r.descuentoAplicadoPct = aplicado;
  r.precioFinal = precioFinal;
  r.ahorro = round2(lista - precioFinal);
  r.precioFinalBs = round2(precioFinal * tc);
  r.inicialPct = pct;
  r.inicialMonto = montoInicial;
  r.inicialMontoBs = round2(montoInicial * tc);
  r.saldoFinanciar = round2(precioFinal - montoInicial);
  r.tramoMinPct = tramo?.minPct ?? null;
  r.ok = true;
  return r;
}

// ══════════════════════════════════════════════════════════════════════
// domain/financial/amortization.ts
// ══════════════════════════════════════════════════════════════════════
/**
 * MOTOR FINANCIERO — preservado de Celina Quantum v3.0 sin cambios de parámetros ni de fórmulas.
 *  · Tasa anual 0,121733 (mensual = anual / 12), cuota francesa.
 *  · Seguro = saldo × (factor por plazo / saldo de referencia 34.278).
 * Solo se separó de la interfaz y se añadieron guardas (NaN/Infinity/negativos) y redondeo a centavos
 * en la SALIDA, para que pantalla, WhatsApp y documentos muestren exactamente la misma cifra.
 */

export const TASA_ANUAL = 0.121733;
export const SALDO_REFERENCIA_SEGURO = 34278.0;
export const SEGURO_BASE_POR_ANIO: Record<number, number> = {
  1: 16.32, 2: 17.3, 3: 18.31, 4: 19.36, 5: 20.44, 6: 21.56, 7: 22.71,
  8: 23.9, 9: 25.12, 10: 26.38, 11: 27.67, 12: 29.0, 13: 30.36, 14: 31.75
};

export const plazoValido = (anios: number): boolean =>
  Number.isInteger(anios) && anios >= PLAZO_MIN_ANIOS && anios <= PLAZO_MAX_ANIOS;

export function factorSeguro(anios: number): number {
  const base = SEGURO_BASE_POR_ANIO[anios];
  return base ? base / SALDO_REFERENCIA_SEGURO : (26.38 + (anios - 10) * 1.3) / SALDO_REFERENCIA_SEGURO;
}

export function pagoPuro(saldo: number, anios: number): number {
  const meses = anios * 12;
  const tasa = TASA_ANUAL / 12;
  const p =
    tasa === 0
      ? saldo / meses
      : (saldo * (tasa * Math.pow(1 + tasa, meses))) / (Math.pow(1 + tasa, meses) - 1);
  return Number.isFinite(p) ? p : 0;
}

export interface CuotaMensual {
  pagoPuro: number;
  seguro: number;
  /** Cuota mensual fija en USD, redondeada a centavos. */
  cuota: number;
}

export function calcularCuotaMensual(saldo: number, anios: number): CuotaMensual {
  if (!Number.isFinite(saldo) || saldo < 0 || !plazoValido(anios)) {
    return { pagoPuro: 0, seguro: 0, cuota: 0 };
  }
  const pp = pagoPuro(saldo, anios);
  const seg = saldo * factorSeguro(anios);
  return { pagoPuro: round2(pp), seguro: round2(seg), cuota: round2(pp + seg) };
}

const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

export interface CuotaCronograma {
  nro: number;
  mesLabel: string;
  cuotaUsd: number;
}

export function construirCronograma(cuota: number, anios: number, primerMes: string): CuotaCronograma[] {
  if (!/^\d{4}-\d{2}$/.test(primerMes) || !plazoValido(anios)) return [];
  const [y, m] = primerMes.split('-').map(Number);
  const filas: CuotaCronograma[] = [];
  for (let n = 1; n <= anios * 12; n++) {
    const idx = m - 1 + (n - 1);
    filas.push({ nro: n, mesLabel: `${MESES[idx % 12]} ${y + Math.floor(idx / 12)}`, cuotaUsd: cuota });
  }
  return filas;
}

export interface PlazoAlternativo {
  anio: number;
  cuotaUsd: number;
  cuotaBs: number;
  esActual: boolean;
}

export function compararPlazos(saldo: number, tc: number, anioActual: number): PlazoAlternativo[] {
  const out: PlazoAlternativo[] = [];
  for (let i = PLAZO_MAX_ANIOS; i >= PLAZO_MIN_ANIOS; i--) {
    const c = calcularCuotaMensual(saldo, i).cuota;
    out.push({ anio: i, cuotaUsd: c, cuotaBs: round2(c * tc), esActual: i === anioActual });
  }
  return out;
}

// ══════════════════════════════════════════════════════════════════════
// domain/quotation/buildQuotation.ts
// ══════════════════════════════════════════════════════════════════════
/**
 * Construye UNA sola cotización (objeto inmutable) que alimenta pantalla, WhatsApp, copiado e impresión.
 * Así las cuatro salidas muestran exactamente las mismas cifras.
 */

export interface QuotationInput {
  cliente: string;
  regional: string;
  proyecto: string;
  uv: string;
  mzn: string;
  lote: string;
  superficie: number;
  precioM2: number;
  categoria: string;
  estadoLote: string;
  origenDatos: 'inventario' | 'manual';
  operacionEspecial: boolean;
  modalidad: Modalidad;
  tc: number;
  fechaCotizacion?: string;
  primerMesPago: string;
  anios: number;
  modoInicial: ModoInicial;
  inicialValor: number;
  /** % de inicial parametrizado en el lote; solo se exige si el negocio lo confirma como obligatorio. */
  inicialParametrizadoPct?: number;
  diasLiquidacion: number;
  descuentoManualPct: number | null;
  ubicacionUrl?: string;
  now?: number;
}

export interface Quotation {
  id: string;
  creadaEn: number;
  fechaCotizacion: string;
  input: QuotationInput;
  precio: PriceResult;
  /** Solo crédito. */
  cuota: CuotaMensual | null;
  cuotaBs: number;
  plazo: number;
  cronograma: CuotaCronograma[];
  plazos: PlazoAlternativo[];
  tc: number;
  tcFechaAutorizacion: string;
  tcModificadoManualmente: boolean;
  advertencias: string[];
}

export type BuildResult =
  | { ok: true; quotation: Quotation; errors: [] }
  | { ok: false; quotation: null; errors: string[] };

export function buildQuotation(inp: QuotationInput): BuildResult {
  const errors: string[] = [];
  const sup = Number(inp.superficie);
  const pm2 = Number(inp.precioM2);
  if (!Number.isFinite(sup) || !Number.isFinite(pm2) || sup <= 0 || pm2 <= 0) {
    return { ok: false, quotation: null, errors: ['Ingresa superficie y precio mayores que cero.'] };
  }
  if (!Number.isFinite(inp.tc) || inp.tc <= 0) {
    return { ok: false, quotation: null, errors: ['Confirma un tipo de cambio válido.'] };
  }
  if (inp.modalidad === 'credito') {
    if (!plazoValido(inp.anios)) {
      return {
        ok: false,
        quotation: null,
        errors: [`Selecciona un plazo entre ${PLAZO_MIN_ANIOS} y ${PLAZO_MAX_ANIOS} años.`]
      };
    }
    if (!/^\d{4}-\d{2}$/.test(inp.primerMesPago)) {
      return { ok: false, quotation: null, errors: ['Revisa el primer mes de pago.'] };
    }
  }

  const fecha = inp.fechaCotizacion ?? fechaBolivia();
  const precio = calculateCommercialPrice({
    proyecto: inp.proyecto,
    precioLista: round2(sup * pm2),
    modalidad: inp.modalidad,
    tc: inp.tc,
    fecha,
    modoInicial: inp.modoInicial,
    inicialValor: inp.inicialValor,
    minInicialObligatorioPct: INICIAL_DEL_LOTE_ES_MINIMO_OBLIGATORIO ? inp.inicialParametrizadoPct : 0,
    diasLiquidacion: inp.diasLiquidacion,
    descuentoManualPct: inp.descuentoManualPct
  });
  if (!precio.ok) return { ok: false, quotation: null, errors: precio.errors };

  const advertencias = [...precio.warnings];
  if (inp.origenDatos === 'manual') {
    advertencias.push('Datos del lote ingresados manualmente: no verificados contra el inventario.');
  }
  if (inp.operacionEspecial) {
    advertencias.push(`OPERACIÓN ESPECIAL: el lote figura como "${inp.estadoLote || 'sin estado'}".`);
  }
  const tcManual = Math.abs(inp.tc - TIPO_DE_CAMBIO.valor) > 1e-9;
  if (tcManual) advertencias.push(`TC modificado manualmente (autorizado: Bs ${TIPO_DE_CAMBIO.valor.toFixed(2)}).`);

  let cuota: CuotaMensual | null = null;
  let cronograma: CuotaCronograma[] = [];
  let plazos: PlazoAlternativo[] = [];
  if (inp.modalidad === 'credito') {
    cuota = calcularCuotaMensual(precio.saldoFinanciar, inp.anios);
    cronograma = construirCronograma(cuota.cuota, inp.anios, inp.primerMesPago);
    plazos = compararPlazos(precio.saldoFinanciar, inp.tc, inp.anios);
  }

  const creadaEn = inp.now ?? Date.now();
  const id = `COT-${fecha.replace(/-/g, '')}-${creadaEn.toString(36).slice(-5).toUpperCase()}`;

  return {
    ok: true,
    errors,
    quotation: {
      id,
      creadaEn,
      fechaCotizacion: fecha,
      input: inp,
      precio,
      cuota,
      cuotaBs: cuota ? round2(cuota.cuota * inp.tc) : 0,
      plazo: inp.modalidad === 'credito' ? inp.anios : 0,
      cronograma,
      plazos,
      tc: inp.tc,
      tcFechaAutorizacion: TIPO_DE_CAMBIO.fechaAutorizacion,
      tcModificadoManualmente: tcManual,
      advertencias
    }
  } as BuildResult;
}

// ══════════════════════════════════════════════════════════════════════
// services/audit.ts
// ══════════════════════════════════════════════════════════════════════
/**
 * Registro de eventos relevantes (login, operaciones especiales, cotizaciones).
 * Siempre guarda un anillo local (localStorage, tolerante a fallos). Si VITE_AUDIT_ENDPOINT está
 * definido, además envía cada evento por POST (best-effort, sin bloquear la UI).
 * No registra contraseñas ni datos personales del cliente más allá del nombre ingresado en la cotización.
 */
export type AuditEvent =
  | 'login_ok'
  | 'login_fail'
  | 'logout'
  | 'cotizacion_generada'
  | 'operacion_especial'
  | 'tc_modificado'
  | 'inventario_desactualizado';

export interface AuditRecord {
  ts: string;
  evento: AuditEvent;
  rol?: string;
  detalle?: Record<string, string | number | boolean | null>;
}

const KEY = 'quantum.audit.v1';
const MAX = 200;

export function registrarAuditoria(evento: AuditEvent, rol?: string, detalle?: AuditRecord['detalle']) {
  const rec: AuditRecord = { ts: new Date().toISOString(), evento, rol, detalle };
  try {
    const prev: AuditRecord[] = JSON.parse(localStorage.getItem(KEY) || '[]');
    prev.push(rec);
    localStorage.setItem(KEY, JSON.stringify(prev.slice(-MAX)));
  } catch {
    /* almacenamiento no disponible: se ignora */
  }
  const endpoint = ENV.VITE_AUDIT_ENDPOINT;
  if (endpoint) {
    try {
      void fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(rec),
        keepalive: true
      }).catch(() => undefined);
    } catch {
      /* best-effort */
    }
  }
}

export function leerAuditoria(): AuditRecord[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '[]');
  } catch {
    return [];
  }
}

// ══════════════════════════════════════════════════════════════════════
// features/inventory/useInventory.ts
// ══════════════════════════════════════════════════════════════════════
export type EstadoInventario = 'inactivo' | 'cargando' | 'listo' | 'error';

export function useInventory(canonico: string | null, activo: boolean) {
  const [snapshot, setSnapshot] = useState<InventorySnapshot | null>(null);
  const [estado, setEstado] = useState<EstadoInventario>('inactivo');
  const [degradado, setDegradado] = useState(false);
  const [error, setError] = useState('');
  const [tick, setTick] = useState(0);
  const ultimoTick = useRef(0);

  useEffect(() => {
    if (!activo || !canonico) {
      setSnapshot(null);
      setEstado('inactivo');
      return;
    }
    const ac = new AbortController();
    setEstado('cargando');
    setError('');
    setDegradado(false);
    setSnapshot((s) => s?.proyecto === canonico ? s : null);
    const forzar = tick !== ultimoTick.current;
    ultimoTick.current = tick;
    cargarInventario(canonico, ac.signal, forzar)
      .then((r) => {
        if (ac.signal.aborted) return;
        setSnapshot(r.snapshot);
        setDegradado(r.degradado);
        setError(r.error ?? '');
        setEstado('listo');
      })
      .catch((e: Error) => {
        if (ac.signal.aborted || e?.name === 'AbortError') return;
        setSnapshot(null);
        setDegradado(true);
        setError(e?.message || 'No se pudo cargar el inventario.');
        setEstado('error');
      });
    return () => ac.abort();
  }, [canonico, activo, tick]);

  const recargar = useCallback(() => setTick((t) => t + 1), []);
  const visible = activo && snapshot?.proyecto === canonico ? snapshot : null;
  return { snapshot: visible, estado: activo && canonico && snapshot && !visible ? 'cargando' as const : estado, degradado, error, recargar };
}

// ══════════════════════════════════════════════════════════════════════
// config/legacyCredentials.ts
// ══════════════════════════════════════════════════════════════════════
// ⚠️ SOLUCIÓN TRANSITORIA — NO ES SEGURIDAD REAL.
// Reemplaza las contraseñas en texto plano de v3.0 por hashes PBKDF2-SHA256 (210.000 iteraciones, sal única).
// Sigue siendo verificación en el navegador: cualquiera puede descargar el bundle e intentar fuerza bruta
// offline contra estos hashes, y las claves son cortas. Por eso las credenciales de v3.0 deben considerarse
// COMPROMETIDAS y rotarse al migrar a autenticación de servidor (ver docs/AUTH-MIGRACION.md).
// Para regenerar: node scripts/hash-credential.mjs "<clave nueva>"
export const LEGACY_CREDENTIALS: ReadonlyArray<{ role: 'asesor' | 'director'; hash: string }> = [
  { role: 'asesor', hash: 'pbkdf2$sha256$210000$Ql3y9/e8TCz7aeQ6k4xjBA==$Hfo+2FQVoSnWH0GJoGX+HDDkT8PdgQzWnHeu7lARQPw=' },
  { role: 'director', hash: 'pbkdf2$sha256$210000$GjuFN7R2UZUJ8TtONkOakw==$KvHnX3uvpjclCkS6RBB6FFra5fc9KGLqYPfnHCAmHk0=' }
];

// ══════════════════════════════════════════════════════════════════════
// services/auth.ts
// ══════════════════════════════════════════════════════════════════════
export type Rol = 'asesor' | 'director';
export interface LoginResultado {
  ok: boolean;
  rol?: Rol;
  error?: string;
}

const enc = new TextEncoder();
const b64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

/** Comparación en tiempo constante. */
function iguales(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i];
  return d === 0;
}

async function verificarHash(clave: string, almacenado: string): Promise<boolean> {
  const [, algo, iter, sal, hash] = almacenado.split('$');
  if (algo !== 'sha256') return false;
  const key = await crypto.subtle.importKey('raw', enc.encode(clave), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: b64(sal), iterations: Number(iter) },
    key,
    256
  );
  return iguales(new Uint8Array(bits), b64(hash));
}

// Bloqueo temporal tras intentos fallidos (mitigación de interfaz; el control real debe estar en servidor).
let fallos = 0;
let bloqueadoHasta = 0;

async function loginServidor(clave: string): Promise<LoginResultado> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: clave })
  });
  if (!res.ok) return { ok: false, error: res.status === 429 ? 'Demasiados intentos. Espera unos minutos.' : 'Acceso denegado.' };
  const data = (await res.json()) as { rol?: string };
  if (data.rol !== 'asesor' && data.rol !== 'director') return { ok: false, error: 'Respuesta de acceso inválida.' };
  return { ok: true, rol: data.rol };
}

export async function iniciarSesion(clave: string): Promise<LoginResultado> {
  const ahora = Date.now();
  if (ahora < bloqueadoHasta) {
    return { ok: false, error: `Espera ${Math.ceil((bloqueadoHasta - ahora) / 1000)} s para reintentar.` };
  }
  let r: LoginResultado = { ok: false, error: 'Acceso denegado.' };
  try {
    if (ENV.VITE_AUTH_MODE === 'server') {
      r = await loginServidor(clave);
    } else {
      for (const c of LEGACY_CREDENTIALS) {
        if (await verificarHash(clave, c.hash)) {
          r = { ok: true, rol: c.role };
          break;
        }
      }
    }
  } catch {
    r = { ok: false, error: 'No se pudo validar el acceso. Revisa tu conexión.' };
  }
  if (r.ok) {
    fallos = 0;
    registrarAuditoria('login_ok', r.rol);
  } else {
    fallos += 1;
    if (fallos >= 5) {
      bloqueadoHasta = Date.now() + 30_000;
      fallos = 0;
    }
    registrarAuditoria('login_fail');
  }
  return r;
}

export function cerrarSesion(rol?: Rol) {
  registrarAuditoria('logout', rol);
  if (ENV.VITE_AUTH_MODE === 'server') {
    void fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }).catch(() => undefined);
  }
}

// ══════════════════════════════════════════════════════════════════════
// features/quotation/useCotizador.ts
// ══════════════════════════════════════════════════════════════════════
const sortAlphaNum = (a: string, b: string) =>
  String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' });

/** Conserva la base de cálculo histórica (precio de lista) para la sugerencia. */
export function inicialParametrizado(l: LoteData) {
  const precio = l.superficie * l.precio;
  const regla = l.cuotaCatalogo;
  if (!regla || !(precio > 0)) return { monto: 0, pct: 0 };
  if (regla.tipo === 'porcentaje') {
    return { monto: Math.ceil(precio * regla.valor / 100), pct: regla.valor };
  }
  return { monto: regla.valor, pct: regla.valor / precio * 100 };
}

export function useCotizador(rol: Rol | null) {
  const esAdmin = rol === 'director';
  const [regional, setRegionalState] = useState('MONTERO');
  const [proyecto, setProyectoState] = useState('MUYURINA');
  const [proyectoPersonalizado, setProyectoPersonalizado] = useState('');
  const [tcInput, setTcInput] = useState(String(TIPO_DE_CAMBIO.valor));
  const [cliente, setCliente] = useState('');
  const [modalidad, setModalidadState] = useState<Modalidad>('credito');
  const [uv, setUv] = useState('');
  const [mzn, setMzn] = useState('');
  const [lote, setLote] = useState('');
  const [superficie, setSuperficie] = useState('');
  const [precio, setPrecio] = useState('');
  const [categoria, setCategoria] = useState('');
  const [modoManual, setModoManual] = useState(false);
  const [modoInicial, setModoInicial] = useState<ModoInicial>('porcentaje');
  const [inicialPct, setInicialPct] = useState('');
  const [inicialMonto, setInicialMonto] = useState('');
  const [inicialSugerida, setInicialSugerida] = useState(false);
  const [inicialParamPct, setInicialParamPct] = useState(0);
  const [anios, setAnios] = useState('');
  const [primerMes, setPrimerMes] = useState(siguienteMes());
  const [diasLiq, setDiasLiq] = useState(0);
  const [descManual, setDescManual] = useState('');
  const [opEspecialOk, setOpEspecialOk] = useState(false);
  const [intentoCotizar, setIntentoCotizar] = useState(false);
  const [quotation, setQuotation] = useState<{ key: string; q: Quotation } | null>(null);
  const [errores, setErrores] = useState<string[]>([]);

  // ───────── proyecto / inventario ─────────
  const canon = useMemo(
    () => (proyecto === 'OTRO' ? resolveProjectId(proyectoPersonalizado) : resolveProjectId(proyecto)),
    [proyecto, proyectoPersonalizado]
  );
  const inv = useInventory(canon, rol !== null);
  const lotesProyecto = useMemo(() => inv.snapshot?.lotes ?? [], [inv.snapshot]);
  const lotesVisibles = useMemo(
    () => (esAdmin ? lotesProyecto : lotesProyecto.filter((l) => esCotizable(l.estado))),
    [lotesProyecto, esAdmin]
  );
  const tieneInventario = lotesProyecto.length > 0;
  const modoCatalogo = !modoManual && (!esAdmin || tieneInventario || inv.estado === 'cargando');
  const puedeManual = esAdmin;
  const [ahoraInventario, setAhoraInventario] = useState(Date.now);
  useEffect(() => { const t = window.setInterval(() => setAhoraInventario(Date.now()), 30000); return () => window.clearInterval(t); }, []);
  const desactualizado = inv.snapshot ? inventarioDesactualizado(inv.snapshot, ahoraInventario) : false;

  const uvs = useMemo(() => [...new Set(lotesVisibles.map((l) => l.uv))].sort(sortAlphaNum), [lotesVisibles]);
  const mzns = useMemo(
    () => [...new Set(lotesVisibles.filter((l) => l.uv === uv).map((l) => l.mzn))].sort(sortAlphaNum),
    [lotesVisibles, uv]
  );
  const lotes = useMemo(
    () => lotesVisibles.filter((l) => l.uv === uv && l.mzn === mzn).map((l) => l.lote).sort(sortAlphaNum),
    [lotesVisibles, uv, mzn]
  );
  const loteActual = useMemo(
    () => lotesProyecto.find((l) => l.uv === uv && l.mzn === mzn && l.lote === lote) ?? null,
    [lotesProyecto, uv, mzn, lote]
  );
  const estadoLote = loteActual?.estado ?? '';
  const loteNoCotizable = !!loteActual && !esCotizable(loteActual.estado);
  const operacionEspecial = loteNoCotizable && esAdmin;
  useEffect(() => { setOpEspecialOk(false); }, [loteActual?.id, estadoLote]);

  // ───────── acciones ─────────
  const limpiarLote = useCallback(() => {
    setUv(''); setMzn(''); setLote(''); setSuperficie(''); setPrecio(''); setCategoria('');
    setInicialPct(''); setInicialMonto(''); setInicialSugerida(false); setInicialParamPct(0);
    setOpEspecialOk(false);
  }, []);

  const reiniciarPorProyecto = useCallback(() => {
    limpiarLote();
    setAnios('');
    setDescManual('');
    setModoManual(false);
    setQuotation(null);
    setErrores([]);
    setIntentoCotizar(false);
  }, [limpiarLote]);

  const setRegional = (r: string) => {
    setRegionalState(r);
    const primero = PROYECTOS_POR_REGIONAL[r]?.[0];
    if (primero) {
      setProyectoState(primero);
      setProyectoPersonalizado('');
      reiniciarPorProyecto();
    }
  };
  const setProyecto = (p: string) => {
    setProyectoState(p);
    setProyectoPersonalizado('');
    reiniciarPorProyecto();
  };
  const setModalidad = (m: Modalidad) => {
    setModalidadState(m);
    setDescManual('');
    setQuotation(null);
  };

  const seleccionarLote = useCallback((l: LoteData) => {
    setModoManual(false);
    setUv(l.uv); setMzn(l.mzn); setLote(l.lote);
    setSuperficie(String(l.superficie));
    setPrecio(String(l.precio));
    setCategoria(l.categoria || 'ESTÁNDAR');
    setOpEspecialOk(false);
    setDescManual('');
    const ini = inicialParametrizado(l);
    setInicialParamPct(ini.pct > 0 ? ini.pct : 0);
    if (ini.monto > 0 && ini.monto < l.superficie * l.precio) {
      setModoInicial('monto');
      setInicialMonto(String(ini.monto));
      setInicialPct('');
      setInicialSugerida(true);
    } else {
      setModoInicial('porcentaje');
      setInicialPct('');
      setInicialMonto('');
      setInicialSugerida(false);
    }
  }, []);

  const alCambiarUv = (v: string) => { setUv(v); setMzn(''); setLote(''); setSuperficie(''); setPrecio(''); setCategoria(''); };
  const alCambiarMzn = (v: string) => { setMzn(v); setLote(''); setSuperficie(''); setPrecio(''); setCategoria(''); };
  const alCambiarLote = (v: string) => {
    setLote(v);
    if (modoCatalogo) {
      const l = lotesVisibles.find((x) => x.uv === uv && x.mzn === mzn && x.lote === v);
      if (l) seleccionarLote(l);
    }
  };

  // Si el lote seleccionado desaparece del inventario visible (p. ej. cambió su estado), se limpia.
  useEffect(() => {
    if (inv.estado !== 'listo' || !modoCatalogo || !lote) return;
    if (!loteActual || (!esAdmin && !esCotizable(loteActual.estado))) { limpiarLote(); return; }
    if (superficie !== String(loteActual.superficie)) setSuperficie(String(loteActual.superficie));
    if (precio !== String(loteActual.precio)) setPrecio(String(loteActual.precio));
    if (categoria !== loteActual.categoria) setCategoria(loteActual.categoria);
  }, [inv.estado, modoCatalogo, lote, loteActual, esAdmin, limpiarLote, superficie, precio, categoria]);

  // Actualiza una sugerencia automática al recargar el catálogo, sin pisar una edición manual.
  useEffect(() => {
    if (!modoCatalogo || !loteActual || inv.estado !== 'listo' || !inicialSugerida) return;
    const ini = inicialParametrizado(loteActual);
    setInicialParamPct(ini.pct);
    if (ini.monto > 0 && ini.monto < loteActual.superficie * loteActual.precio) {
      setInicialMonto(String(ini.monto));
    } else {
      setInicialMonto(''); setInicialPct(''); setInicialSugerida(false);
    }
  }, [modoCatalogo, loteActual, inv.estado, inicialSugerida]);

  // ───────── entrada a la cotización ─────────
  const tc = parseDecimal(tcInput);
  const sup = modoCatalogo ? loteActual?.superficie ?? 0 : parseDecimal(superficie) || 0;
  const pm2 = modoCatalogo ? loteActual?.precio ?? 0 : parseDecimal(precio) || 0;
  const aniosN = Number(anios) || 0;
  const inicialValor = parseDecimal(modoInicial === 'porcentaje' ? inicialPct : inicialMonto);
  const descManualN = descManual.trim() === '' ? null : parseDecimal(descManual);

  const input: QuotationInput = {
    cliente, regional,
    proyecto: proyecto === 'OTRO' ? proyectoPersonalizado || 'PROYECTO ESPECIAL' : proyecto,
    uv, mzn, lote, superficie: sup, precioM2: pm2, categoria,
    estadoLote,
    origenDatos: modoCatalogo && loteActual ? 'inventario' : 'manual',
    operacionEspecial,
    modalidad, tc,
    primerMesPago: primerMes,
    anios: aniosN,
    modoInicial,
    inicialValor: Number.isFinite(inicialValor) ? inicialValor : NaN,
    inicialParametrizadoPct: INICIAL_DEL_LOTE_ES_MINIMO_OBLIGATORIO ? inicialParamPct : 0,
    diasLiquidacion: diasLiq,
    descuentoManualPct: descManualN !== null && Number.isFinite(descManualN) ? descManualN : descManualN === null ? null : NaN
  };
  const key = JSON.stringify([{ ...input, cliente: '' }, fechaBolivia(), inv.snapshot?.source, inv.snapshot?.fetchedAt, inv.degradado, desactualizado]);

  /** Vista previa viva (no es la cotización oficial). */
  const preview: PriceResult | null = useMemo(() => {
    if (sup <= 0 || pm2 <= 0) return null;
    const tieneInicial = modalidad === 'contado' || (modoInicial === 'porcentaje' ? inicialPct !== '' : inicialMonto !== '');
    return calculateCommercialPrice({
      proyecto: input.proyecto,
      precioLista: sup * pm2,
      modalidad,
      tc,
      modoInicial,
      inicialValor: tieneInicial ? inicialValor : 2,
      minInicialObligatorioPct: INICIAL_DEL_LOTE_ES_MINIMO_OBLIGATORIO ? inicialParamPct : 0,
      diasLiquidacion: diasLiq,
      descuentoManualPct: input.descuentoManualPct
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sup, pm2, modalidad, tc, modoInicial, inicialPct, inicialMonto, diasLiq, descManual, input.proyecto]);

  const cotizar = useCallback((): { ok: boolean; mensaje?: string } => {
    setIntentoCotizar(true);
    const fallos: string[] = [];
    if (inv.estado === 'cargando' && modoCatalogo) fallos.push('Espera la sincronización del inventario.');
    if (modoCatalogo && !loteActual) fallos.push('Selecciona un lote del inventario.');
    if (loteNoCotizable && !esAdmin) fallos.push(`El lote está ${estadoLote || 'sin estado'}: no se puede cotizar.`);
    if (operacionEspecial && !opEspecialOk) fallos.push('Confirma la operación especial para cotizar un lote no disponible.');
    if (!modoCatalogo && !esAdmin) fallos.push('La captura manual está reservada a dirección.');
    if (modalidad === 'credito' && !Number.isFinite(input.inicialValor)) fallos.push('Ingresa la cuota inicial.');
    if (!lote.trim()) fallos.push('Indica el lote.');
    if (fallos.length) {
      setErrores(fallos);
      return { ok: false, mensaje: fallos[0] };
    }
    const r = buildQuotation({ ...input, uv: uv.trim().toUpperCase(), mzn: mzn.trim().toUpperCase(), lote: lote.trim().toUpperCase() });
    if (!r.ok) {
      setErrores(r.errors);
      return { ok: false, mensaje: r.errors[0] };
    }
    const q = r.quotation;
    if (desactualizado || inv.degradado) q.advertencias.push('Inventario sin lectura reciente: cotización referencial; confirma estado y precio con la empresa antes de comprometer la venta.');
    setErrores([]);
    setQuotation({ key, q });
    registrarAuditoria('cotizacion_generada', rol ?? undefined, {
      id: q.id, proyecto: q.input.proyecto, lote: `${uv}-${mzn}-${lote}`, modalidad,
      total: q.precio.precioFinal, descuento: q.precio.descuentoAplicadoPct
    });
    if (operacionEspecial) registrarAuditoria('operacion_especial', rol ?? undefined, { id: q.id, estado: estadoLote });
    if (q.tcModificadoManualmente) registrarAuditoria('tc_modificado', rol ?? undefined, { tc });
    if (desactualizado) registrarAuditoria('inventario_desactualizado', rol ?? undefined, { proyecto: q.input.proyecto });
    return { ok: true };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [input, key, modoCatalogo, loteActual, loteNoCotizable, esAdmin, estadoLote, operacionEspecial, opEspecialOk, tieneInventario, desactualizado, rol]);

  const vigenteBase = quotation && quotation.key === key && inv.estado !== 'cargando' && (esAdmin || (!!loteActual && esCotizable(loteActual.estado))) ? quotation.q : null;
  const vigente = useMemo(
    () => (vigenteBase ? { ...vigenteBase, input: { ...vigenteBase.input, cliente } } : null),
    [vigenteBase, cliente]
  );

  // Cualquier cambio de datos invalida la cotización mostrada (no se enseñan cifras viejas).
  useEffect(() => {
    setErrores([]);
  }, [key]);

  return {
    esAdmin,
    // selección
    regional, setRegional, proyecto, setProyecto, proyectoPersonalizado, setProyectoPersonalizado,
    canon,
    // inventario
    inv, lotesProyecto, lotesVisibles, tieneInventario, modoCatalogo, puedeManual, modoManual, setModoManual: (v: boolean) => { if (esAdmin) { limpiarLote(); setModoManual(v); } },
    desactualizado, uvs, mzns, lotes, loteActual, estadoLote, loteNoCotizable, operacionEspecial,
    opEspecialOk, setOpEspecialOk,
    // formulario
    tcInput, setTcInput, tc, cliente, setCliente, modalidad, setModalidad,
    uv, mzn, lote, alCambiarUv, alCambiarMzn, alCambiarLote, setUv, setMzn, setLote,
    superficie, setSuperficie, precio, setPrecio, categoria, setCategoria, seleccionarLote,
    modoInicial, setModoInicial,
    inicialPct, setInicialPct: (v: string) => { setInicialSugerida(false); setInicialPct(v); },
    inicialMonto, setInicialMonto: (v: string) => { setInicialSugerida(false); setInicialMonto(v); },
    inicialSugerida,
    anios, setAnios, primerMes, setPrimerMes, diasLiq, setDiasLiq, descManual, setDescManual,
    // resultado
    preview, cotizar, quotation: vigente, errores, intentoCotizar
  };
}

export type Cotizador = ReturnType<typeof useCotizador>;

// ══════════════════════════════════════════════════════════════════════
// features/search/searchLogic.ts
// ══════════════════════════════════════════════════════════════════════
export interface Candidato {
  lote: LoteData;
  /** Nombre del proyecto tal como figura en el selector (para volver a seleccionarlo). */
  opcion: string;
}

export interface Filtros {
  superficieMin: number | null;
  superficieMax: number | null;
  precioMin: number | null;
  precioMax: number | null;
  precioM2Max: number | null;
  /** Inicial disponible del cliente (USD). Si hay valor, solo pasan lotes donde alcanza el mínimo del 2%. */
  inicialDisponible: number | null;
  cuotaMax: number | null;
  anios: number;
  categoria: string;
  descuentoMin: number | null;
}

export type Orden = 'precio_asc' | 'precio_desc' | 'sup_asc' | 'sup_desc' | 'm2_asc' | 'cuota_asc' | 'desc_desc';

export interface Resultado extends Candidato {
  precioLista: number;
  descuentoPct: number | null;
  precioFinal: number | null;
  inicialMonto: number | null;
  cuota: number | null;
}

export const FILTROS_VACIOS: Filtros = {
  superficieMin: null, superficieMax: null, precioMin: null, precioMax: null, precioM2Max: null,
  inicialDisponible: null, cuotaMax: null, anios: 10, categoria: '', descuentoMin: null
};

const lt = (v: number | null, x: number) => v === null || x <= v;
const gt = (v: number | null, x: number) => v === null || x >= v;

/** Filtro y ordenamiento puramente comercial (sin rankings de rentabilidad). */
export function buscarLotes(candidatos: Candidato[], f: Filtros, orden: Orden, tc: number): Resultado[] {
  const cat = f.categoria.trim().toUpperCase();
  const usaInicial = f.inicialDisponible !== null && f.inicialDisponible > 0;
  const usaCuota = f.cuotaMax !== null && f.cuotaMax > 0 && plazoValido(f.anios);
  const out: Resultado[] = [];

  for (const c of candidatos) {
    const l = c.lote;
    const lista = l.superficie * l.precio;
    if (!(l.superficie > 0) || !(l.precio > 0)) continue;
    if (!gt(f.superficieMin, l.superficie) || !lt(f.superficieMax, l.superficie)) continue;
    if (!gt(f.precioMin, lista) || !lt(f.precioMax, lista)) continue;
    if (!lt(f.precioM2Max, l.precio)) continue;
    if (cat && !l.categoria.toUpperCase().includes(cat)) continue;

    let descuentoPct: number | null = null;
    let precioFinal: number | null = null;
    let inicialMonto: number | null = null;
    let cuota: number | null = null;

    if (usaInicial || usaCuota || f.descuentoMin !== null) {
      if (usaInicial) {
        const r = calculateCommercialPrice({
          proyecto: l.proyecto, precioLista: lista, modalidad: 'credito', modoInicial: 'monto',
          inicialValor: f.inicialDisponible as number, tc
        });
        if (!r.ok) continue; // la inicial disponible no alcanza el mínimo para ese lote
        descuentoPct = r.descuentoAplicadoPct;
        precioFinal = r.precioFinal;
        inicialMonto = r.inicialMonto;
        if (usaCuota) {
          cuota = calcularCuotaMensual(r.saldoFinanciar, f.anios).cuota;
          if (cuota > (f.cuotaMax as number)) continue;
        }
      } else {
        // Sin inicial declarada no se puede fijar descuento ni cuota de forma honesta.
        if (usaCuota || f.descuentoMin !== null) continue;
      }
      if (f.descuentoMin !== null && (descuentoPct ?? 0) < f.descuentoMin) continue;
    }
    out.push({ ...c, precioLista: lista, descuentoPct, precioFinal, inicialMonto, cuota });
  }

  const cmp: Record<Orden, (a: Resultado, b: Resultado) => number> = {
    precio_asc: (a, b) => a.precioLista - b.precioLista,
    precio_desc: (a, b) => b.precioLista - a.precioLista,
    sup_asc: (a, b) => a.lote.superficie - b.lote.superficie,
    sup_desc: (a, b) => b.lote.superficie - a.lote.superficie,
    m2_asc: (a, b) => a.lote.precio - b.lote.precio,
    cuota_asc: (a, b) => (a.cuota ?? Infinity) - (b.cuota ?? Infinity),
    desc_desc: (a, b) => (b.descuentoPct ?? -1) - (a.descuentoPct ?? -1)
  };
  return out.sort((a, b) => cmp[orden](a, b) || a.lote.id.localeCompare(b.lote.id));
}

// ══════════════════════════════════════════════════════════════════════
// features/search/SearchPanel.tsx
// ══════════════════════════════════════════════════════════════════════
const num = (s: string): number | null => {
  const n = parseDecimal(s);
  return Number.isFinite(n) && n >= 0 ? n : null;
};
const LIMITE = 60;

function SearchPanel({ c, onElegir }: { c: Cotizador; onElegir: (x: Candidato) => void }) {
  const [alcance, setAlcance] = useState<'proyecto' | 'regional'>('proyecto');
  const [txt, setTxt] = useState<Record<string, string>>({});
  const [anios, setAnios] = useState(10);
  const [categoria, setCategoria] = useState('');
  const [orden, setOrden] = useState<Orden>('precio_asc');
  const [filtrosAbiertos, setFiltrosAbiertos] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [avance, setAvance] = useState({ hechos: 0, total: 0, fallidos: [] as string[] });
  const [regionales, setRegionales] = useState<Candidato[]>([]);
  const [regionalCargada, setRegionalCargada] = useState('');
  const abortRef = useRef<AbortController | null>(null);

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setTxt((t) => ({ ...t, [k]: e.target.value.replace(/[^\d.,]/g, '') }));
  const filtros: Filtros = {
    ...FILTROS_VACIOS,
    superficieMin: num(txt.supMin ?? ''), superficieMax: num(txt.supMax ?? ''),
    precioMin: num(txt.pMin ?? ''), precioMax: num(txt.pMax ?? ''), precioM2Max: num(txt.m2Max ?? ''),
    inicialDisponible: num(txt.ini ?? ''), cuotaMax: num(txt.cuota ?? ''), anios, categoria,
    descuentoMin: num(txt.dMin ?? '')
  };
  const activos = Object.values(txt).filter((v) => v.trim()).length + (categoria.trim() ? 1 : 0);

  const delProyecto = useMemo<Candidato[]>(() => c.lotesVisibles.map((lote) => ({ lote, opcion: c.proyecto })), [c.lotesVisibles, c.proyecto]);

  const cargarRegional = useCallback(async () => {
    abortRef.current?.abort();
    const ac = new AbortController();
    abortRef.current = ac;
    const lista = PROYECTOS_POR_REGIONAL[c.regional] ?? [];
    setCargando(true);
    setRegionales([]);
    setAvance({ hechos: 0, total: lista.length, fallidos: [] });
    const acum: Candidato[] = [];
    const fallidos: string[] = [];
    for (let i = 0; i < lista.length; i++) {
      if (ac.signal.aborted) return;
      const opcion = lista[i];
      const canon = resolveProjectId(opcion);
      try {
        if (!canon) throw new Error('proyecto no reconocido');
        const r = await cargarInventario(canon, ac.signal);
        for (const lote of r.snapshot.lotes) if (c.esAdmin || esCotizable(lote.estado)) acum.push({ lote, opcion });
      } catch (e) {
        if (ac.signal.aborted || (e as Error)?.name === 'AbortError') return;
        fallidos.push(opcion);
      }
      setAvance({ hechos: i + 1, total: lista.length, fallidos: [...fallidos] });
    }
    if (ac.signal.aborted) return;
    setRegionales(acum);
    setRegionalCargada(c.regional);
    setCargando(false);
  }, [c.regional, c.esAdmin]);

  useEffect(() => () => abortRef.current?.abort(), []);
  useEffect(() => { abortRef.current?.abort(); setRegionales([]); setRegionalCargada(''); setCargando(false); }, [c.regional, c.esAdmin]);

  const base = alcance === 'proyecto' ? delProyecto : regionalCargada === c.regional ? regionales : [];
  const resultados = useMemo(() => buscarLotes(base, filtros, orden, c.tc), // eslint-disable-next-line react-hooks/exhaustive-deps
    [base, JSON.stringify(filtros), orden, c.tc]);

  const campo = (k: string, etiqueta: string, ph: string, ayuda?: string) => (
    <div>
      <Etiqueta ayuda={ayuda}>{etiqueta}</Etiqueta>
      <input inputMode="decimal" className={campoCls + ' cq-num'} value={txt[k] ?? ''} onChange={set(k)} placeholder={ph} aria-label={etiqueta} />
    </div>
  );

  return (
    <div className="space-y-3">
      <div role="radiogroup" aria-label="Alcance de búsqueda" className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#EEF2F6]">
        {(['proyecto', 'regional'] as const).map((a) => (
          <button key={a} type="button" role="radio" aria-checked={alcance === a} onClick={() => setAlcance(a)}
            className={`h-9 rounded-[9px] text-[13px] font-semibold truncate px-2 ${alcance === a ? 'bg-white text-[#0B1A2B] shadow-[0_1px_2px_rgba(15,23,42,.12)]' : 'text-[#64748B]'}`}>
            {a === 'proyecto' ? 'Este proyecto' : `Toda ${c.regional}`}
          </button>
        ))}
      </div>

      {alcance === 'regional' && (
        <div className="space-y-2">
          <BotonSecundario type="button" onClick={cargarRegional} disabled={cargando} className="w-full">
            {cargando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            {cargando ? `Cargando ${avance.hechos} de ${avance.total} proyectos…` : regionalCargada === c.regional ? 'Actualizar inventario regional' : 'Cargar inventario de la regional'}
          </BotonSecundario>
          {avance.fallidos.length > 0 && <Aviso tono="aviso">Sin respuesta: {avance.fallidos.join(', ')}. No se incluyen en los resultados.</Aviso>}
        </div>
      )}

      <div className="rounded-2xl bg-white border border-[#E2E8F0]">
        <button type="button" onClick={() => setFiltrosAbiertos((v) => !v)} aria-expanded={filtrosAbiertos} className="w-full flex items-center justify-between px-3.5 py-3">
          <span className="flex items-center gap-2 text-[13.5px] font-semibold text-[#0B1A2B]">
            <SlidersHorizontal className="w-4 h-4 text-[#64748B]" />Filtros
            {activos > 0 && <span className="rounded-full bg-[#1769E0] text-white text-[11px] px-1.5 py-[1px] cq-num">{activos}</span>}
          </span>
          <ChevronDown className={`w-4 h-4 text-[#64748B] transition-transform ${filtrosAbiertos ? 'rotate-180' : ''}`} />
        </button>
        {filtrosAbiertos && (
          <div className="px-3.5 pb-3.5 space-y-3">
            <div className="grid grid-cols-2 gap-2">
              {campo('supMin', 'Superficie mín.', '200', 'm²')}
              {campo('supMax', 'Superficie máx.', '500', 'm²')}
              {campo('pMin', 'Precio mín.', '0', 'US$')}
              {campo('pMax', 'Precio máx.', '40.000', 'US$')}
              {campo('m2Max', 'Precio/m² máx.', '120', 'US$')}
              <div>
                <Etiqueta>Categoría</Etiqueta>
                <input className={campoCls} value={categoria} onChange={(e) => setCategoria(e.target.value)} placeholder="Esquina, avenida…" aria-label="Categoría" />
              </div>
            </div>
            <div className="rounded-xl bg-[#F6F8FB] p-3 space-y-2">
              <div className="text-[12px] font-semibold text-[#334155]">Capacidad de pago del cliente</div>
              <div className="grid grid-cols-2 gap-2">
                {campo('ini', 'Inicial disponible', '1.000', 'US$')}
                {campo('cuota', 'Cuota máx./mes', '300', 'US$')}
                <div>
                  <Etiqueta>Plazo</Etiqueta>
                  <div className="relative">
                    <select className={campoCls + ' appearance-none pr-8'} value={anios} onChange={(e) => setAnios(Number(e.target.value))} aria-label="Plazo para la cuota">
                      {Array.from({ length: PLAZO_MAX_ANIOS }, (_, i) => i + 1).map((a) => <option key={a} value={a}>{a} {a === 1 ? 'año' : 'años'}</option>)}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B]" />
                  </div>
                </div>
                {campo('dMin', 'Descuento mín.', '10', '%')}
              </div>
              <p className="text-[11.5px] text-[#64748B]">Con la inicial disponible se calcula descuento y cuota con las reglas vigentes. Sin inicial, esos filtros no se aplican.</p>
            </div>
            {activos > 0 && <button type="button" onClick={() => { setTxt({}); setCategoria(''); }} className="text-[12.5px] font-semibold text-[#1769E0]">Limpiar filtros</button>}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-2">
        <span className="text-[12.5px] font-semibold text-[#334155]">{resultados.length.toLocaleString('es-BO')} {resultados.length === 1 ? 'lote' : 'lotes'}</span>
        <div className="relative">
          <select className="h-9 appearance-none rounded-lg border border-[#D5DCE5] bg-white pl-2.5 pr-8 text-[13px] font-semibold text-[#334155]" value={orden} onChange={(e) => setOrden(e.target.value as Orden)} aria-label="Ordenar resultados">
            <option value="precio_asc">Menor precio</option>
            <option value="precio_desc">Mayor precio</option>
            <option value="sup_desc">Mayor superficie</option>
            <option value="sup_asc">Menor superficie</option>
            <option value="m2_asc">Menor precio por m²</option>
            <option value="cuota_asc">Menor cuota</option>
            <option value="desc_desc">Mayor descuento</option>
          </select>
          <ChevronDown className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B]" />
        </div>
      </div>

      {base.length === 0 && !cargando && (
        <Aviso tono="neutro">{alcance === 'regional' ? 'Carga el inventario de la regional para buscar en todos sus proyectos.' : c.inv.estado === 'cargando' ? 'Cargando inventario…' : 'Este proyecto no tiene lotes disponibles.'}</Aviso>
      )}
      {base.length > 0 && resultados.length === 0 && <Aviso tono="neutro">Ningún lote cumple estos filtros.</Aviso>}

      <ul className="space-y-2">
        {resultados.slice(0, LIMITE).map((r) => (
          <li key={r.lote.id}>
            <button type="button" onClick={() => onElegir(r)} className="w-full text-left rounded-2xl bg-white border border-[#E2E8F0] px-3.5 py-3 hover:border-[#B8C6D9]">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  {alcance === 'regional' && <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#64748B] truncate">{r.opcion}</div>}
                  <div className="text-[14px] font-semibold text-[#0B1A2B]">UV {r.lote.uv} · Mz {r.lote.mzn} · Lote {r.lote.lote}</div>
                  <div className="mt-0.5 cq-num text-[12px] text-[#64748B]">{formatNum(r.lote.superficie)} m² · US$ {formatMoney(r.lote.precio)}/m²</div>
                </div>
                <div className="text-right shrink-0">
                  <div className="cq-num text-[14px] font-bold text-[#0B1A2B]">US$ {formatMoney(r.precioFinal ?? r.precioLista)}</div>
                  {r.precioFinal !== null && <div className="cq-num text-[11px] text-[#94A3B8] line-through">{formatMoney(r.precioLista)}</div>}
                </div>
              </div>
              {(r.descuentoPct !== null || r.cuota !== null) && (
                <div className="mt-2 flex flex-wrap gap-1.5 cq-num text-[11.5px]">
                  {r.descuentoPct !== null && <span className="rounded-full bg-[#EFF5FF] text-[#0F3C80] px-2 py-0.5 font-semibold">Desc. {formatPct(r.descuentoPct)} %</span>}
                  {r.cuota !== null && <span className="rounded-full bg-[#F1F5F9] text-[#334155] px-2 py-0.5 font-semibold">Cuota US$ {formatMoney(r.cuota)}</span>}
                </div>
              )}
            </button>
          </li>
        ))}
      </ul>
      {resultados.length > LIMITE && <p className="text-center text-[12px] text-[#64748B]">Mostrando {LIMITE} de {resultados.length}. Ajusta los filtros para acotar.</p>}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════
// components/BottomSheet.tsx
// ══════════════════════════════════════════════════════════════════════
export type Snap = 'compacto' | 'intermedio' | 'expandido';
const ORDEN: Snap[] = ['compacto', 'intermedio', 'expandido'];

interface Props_BottomSheet {
  snap: Snap;
  onSnap: (s: Snap) => void;
  /** Alto disponible (área bajo la cabecera). */
  altoDisponible: number;
  /** Informa el alto visible actual (para mover controles y encuadres del mapa). */
  onAlto: (px: number) => void;
  barra: React.ReactNode;
  resumen?: React.ReactNode;
  children: React.ReactNode;
}

/** Hoja inferior arrastrable con tres estados. El arrastre vive en el asa; el contenido conserva su scroll nativo. */
function BottomSheet({ snap, onSnap, altoDisponible, onAlto, barra, resumen, children }: Props_BottomSheet) {
  const inicio = useRef<{ y: number; h: number; t: number } | null>(null);
  const [arrastre, setArrastre] = useState<number | null>(null);
  const alturas: Record<Snap, number> = {
    compacto: 118,
    intermedio: Math.round(Math.max(300, altoDisponible * 0.5)),
    expandido: Math.max(320, altoDisponible - 8)
  };
  const h = arrastre ?? alturas[snap];

  useEffect(() => { if (arrastre === null) onAlto(alturas[snap]); });

  const onDown = (e: React.PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    inicio.current = { y: e.clientY, h: alturas[snap], t: performance.now() };
    setArrastre(alturas[snap]);
  };
  const onMove = (e: React.PointerEvent) => {
    if (!inicio.current) return;
    const v = inicio.current.h + (inicio.current.y - e.clientY);
    setArrastre(Math.max(alturas.compacto - 30, Math.min(alturas.expandido, v)));
  };
  const terminar = useCallback((e: React.PointerEvent) => {
    const i = inicio.current;
    if (!i) return;
    inicio.current = null;
    const dy = i.y - e.clientY;
    const vel = dy / Math.max(1, performance.now() - i.t);
    let destino: Snap = snap;
    if (Math.abs(dy) < 6) destino = snap === 'compacto' ? 'intermedio' : snap === 'intermedio' ? 'expandido' : 'intermedio';
    else {
      const proy = i.h + dy + vel * 160;
      destino = ORDEN.reduce((m, s) => (Math.abs(alturas[s] - proy) < Math.abs(alturas[m] - proy) ? s : m), 'compacto' as Snap);
    }
    setArrastre(null);
    onSnap(destino);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snap, altoDisponible, onSnap]);

  return (
    <section aria-label="Panel comercial"
      className="absolute inset-x-0 bottom-0 z-30 flex flex-col rounded-t-[22px] bg-[#F8FAFC] shadow-[0_-10px_30px_rgba(2,8,20,.28)]"
      style={{ height: h, transition: arrastre === null ? 'height 280ms cubic-bezier(0.22,1,0.36,1)' : 'none' }}>
      <div className="shrink-0 relative">
        <div role="button" tabIndex={0} aria-label="Arrastra o toca para cambiar el tamaño del panel"
          onPointerDown={onDown} onPointerMove={onMove} onPointerUp={terminar} onPointerCancel={terminar}
          onKeyDown={(e) => {
            if (e.key === 'ArrowUp') onSnap(snap === 'compacto' ? 'intermedio' : 'expandido');
            if (e.key === 'ArrowDown') onSnap(snap === 'expandido' ? 'intermedio' : 'compacto');
          }}
          className="h-6 flex items-center justify-center cursor-grab active:cursor-grabbing [touch-action:none]">
          <span className="h-[5px] w-10 rounded-full bg-[#CBD5E1]" />
        </div>
        {snap !== 'compacto' && (
          <button type="button" onClick={() => onSnap('compacto')} aria-label="Minimizar panel y ver el mapa"
            className="absolute right-2 top-1 h-9 w-9 rounded-full text-[#64748B] hover:bg-[#EEF2F6] flex items-center justify-center">
            <ChevronDown className="w-5 h-5" />
          </button>
        )}
      </div>
      <div className="shrink-0 px-3 pb-2">{barra}</div>
      {snap === 'compacto' && resumen && <div className="shrink-0 px-4 -mt-0.5 text-[12.5px] text-[#64748B] truncate">{resumen}</div>}
      <div className={`flex-1 min-h-0 overflow-y-auto cq-scroll px-3 pb-[calc(20px+env(safe-area-inset-bottom,0px))] ${snap === 'compacto' ? 'invisible' : ''}`}>{children}</div>
    </section>
  );
}

// ══════════════════════════════════════════════════════════════════════
// components/Header.tsx
// ══════════════════════════════════════════════════════════════════════
const NOMBRE_ROL: Record<Rol, string> = { asesor: 'Asesor comercial', director: 'Director' };

export function estadoTc(tcInput: string) {
  const antiguedad = diasEntre(TIPO_DE_CAMBIO.fechaAutorizacion, fechaBolivia());
  return {
    antiguedad,
    vencido: antiguedad >= TIPO_DE_CAMBIO.diasAntesDeAdvertir,
    modificado: Math.abs(parseDecimal(tcInput) - TIPO_DE_CAMBIO.valor) > 1e-9
  };
}

function SelectOscuro({ valor, onCambio, opciones, etiqueta, ancho }: {
  valor: string; onCambio: (v: string) => void; opciones: string[]; etiqueta: string; ancho: string;
}) {
  return (
    <label className="relative block">
      <span className="sr-only">{etiqueta}</span>
      <select value={valor} onChange={(e) => onCambio(e.target.value)} aria-label={etiqueta}
        className={`${ancho} h-9 appearance-none rounded-lg border border-white/10 bg-white/[0.06] pl-3 pr-8 text-[13px] font-semibold text-white outline-none hover:bg-white/10 focus:border-[#1769E0] cursor-pointer`}>
        {opciones.map((o) => <option key={o} value={o} className="text-[#0B1A2B]">{o === 'OTRO' ? 'Otro proyecto…' : o}</option>)}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/50" />
    </label>
  );
}

/** Contenido del menú de configuración (compartido por escritorio y móvil). */
export function MenuConfiguracion({ c, rol, onSalir, compacto }: { c: Cotizador; rol: Rol; onSalir: () => void; compacto?: boolean }) {
  const tc = estadoTc(c.tcInput);
  const snap = c.inv.snapshot;
  const hora = snap ? new Date(snap.fetchedAt).toLocaleTimeString('es-BO', { hour: '2-digit', minute: '2-digit', timeZone: 'America/La_Paz' }) : '';
  return (
    <div className="space-y-4 text-[13px]">
      {compacto && (
        <div className="flex items-center gap-2.5 pb-3 border-b border-white/10">
          <span className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center"><UserRound className="w-4 h-4" /></span>
          <div className="min-w-0 flex-1">
            <div className="font-semibold text-white">{NOMBRE_ROL[rol]}</div>
            <div className="text-[12px] text-white/[0.55]">{rol === 'director' ? 'Ve todos los estados del inventario' : 'Ve y cotiza lotes disponibles'}</div>
          </div>
        </div>
      )}
      <section>
        <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/50 mb-2">Tipo de cambio</div>
        <div className="flex items-center gap-2">
          <span className="text-white/60 font-semibold">Bs</span>
          <input type="text" inputMode="decimal" aria-label="Tipo de cambio en bolivianos por dólar" value={c.tcInput}
            onChange={(e) => c.setTcInput(e.target.value.replace(',', '.'))}
            className="h-10 w-full min-w-0 rounded-lg border border-white/10 bg-[#071523] px-3 cq-num text-[15px] font-semibold text-white outline-none focus:border-[#1769E0]" />
          <button type="button" title="Restablecer TC autorizado" aria-label="Restablecer TC autorizado" onClick={() => c.setTcInput(String(TIPO_DE_CAMBIO.valor))}
            className="h-10 w-10 shrink-0 rounded-lg border border-white/10 text-white/70 hover:text-white flex items-center justify-center"><RotateCcw className="w-4 h-4" /></button>
        </div>
        <p className="mt-2 text-[12px] text-white/60">Autorizado: Bs {formatMoney(TIPO_DE_CAMBIO.valor)} el {fechaLegible(TIPO_DE_CAMBIO.fechaAutorizacion)}.</p>
        {tc.modificado && <p className="mt-1 text-[12px] text-[#F6C177]">Modificado manualmente: la cotización lo indicará.</p>}
        {tc.vencido && <p className="mt-1 text-[12px] text-[#F6C177]">Tiene {tc.antiguedad} días: confirma que siga vigente.</p>}
      </section>
      <section>
        <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/50 mb-2">Inventario</div>
        <div className="h-9 rounded-lg bg-white/[0.06] text-white/85 font-semibold flex items-center justify-center gap-1.5">
          <Database className="w-3.5 h-3.5" /> Inventario GitHub
        </div>
        <p className="mt-1.5 text-[12px] text-white/60">Archivo actualizado manualmente; no es conexión en tiempo real.</p>
        <div className="mt-2 flex items-center justify-between gap-2 text-[12px] text-white/60">
          <span className="truncate">{c.inv.estado === 'cargando' ? 'Cargando…' : snap ? `${snap.lotes.length.toLocaleString('es-BO')} lotes · leído ${hora}` : c.inv.estado === 'error' ? 'Sin conexión' : '—'}</span>
          <button type="button" onClick={c.inv.recargar} className="h-8 px-2.5 rounded-lg border border-white/10 text-white/80 hover:text-white flex items-center gap-1.5">
            <RefreshCw className="w-3.5 h-3.5" /> Actualizar
          </button>
        </div>
      </section>
      <button type="button" onClick={onSalir} className="w-full h-10 rounded-lg border border-white/10 text-[13px] font-semibold text-white/[0.85] hover:text-white hover:bg-white/[0.06] flex items-center justify-center gap-2">
        <LogOut className="w-4 h-4" /> Cerrar sesión
      </button>
    </div>
  );
}

export function HeaderEscritorio({ c, rol, onSalir }: { c: Cotizador; rol: Rol; onSalir: () => void }) {
  const [menu, setMenu] = useState<'' | 'usuario' | 'config'>('');
  const refUsuario = useRef<HTMLButtonElement>(null);
  const refConfig = useRef<HTMLButtonElement>(null);
  const tc = estadoTc(c.tcInput);
  const alerta = tc.modificado || tc.vencido;
  return (
    <header className="relative z-40 shrink-0 h-14 bg-[#071523] border-b border-white/[0.08] flex items-center gap-4 px-4 min-w-0">
      <div className="flex items-center gap-2.5 shrink-0">
        <Marca size={28} />
        <span className="text-[15px] font-bold tracking-[-0.01em] text-white">Celina <span className="font-semibold text-white/70">Quantum</span></span>
      </div>
      <span className="h-6 w-px bg-white/10 shrink-0" />
      <div className="flex items-center gap-2 min-w-0">
        <SelectOscuro etiqueta="Regional" valor={c.regional} onCambio={c.setRegional} opciones={Object.keys(PROYECTOS_POR_REGIONAL)} ancho="w-[150px]" />
        <SelectOscuro etiqueta="Proyecto" valor={c.proyecto} onCambio={c.setProyecto} opciones={[...(PROYECTOS_POR_REGIONAL[c.regional] ?? []), 'OTRO']} ancho="w-[220px] xl:w-[260px]" />
      </div>
      <div className="flex-1" />
      <button type="button" onClick={() => setMenu(menu === 'config' ? '' : 'config')} title="Tipo de cambio autorizado"
        className={`h-9 rounded-lg border px-3 flex items-center gap-2 text-[13px] ${alerta ? 'border-[#F6C177]/50 text-[#F6C177]' : 'border-white/10 text-white'}`}>
        {alerta && <AlertCircle className="w-4 h-4" />}
        <span className="text-white/[0.55] font-medium">TC</span>
        <span className="cq-num font-semibold">Bs {formatMoney(parseDecimal(c.tcInput))}</span>
      </button>
      <div className="relative">
        <button ref={refUsuario} type="button" onClick={() => setMenu(menu === 'usuario' ? '' : 'usuario')} aria-expanded={menu === 'usuario'}
          className="h-9 rounded-lg border border-white/10 pl-1.5 pr-3 flex items-center gap-2 text-[13px] font-semibold text-white hover:bg-white/[0.06]">
          <span className="w-6 h-6 rounded-md bg-white/10 flex items-center justify-center"><UserRound className="w-3.5 h-3.5" /></span>
          {NOMBRE_ROL[rol]}
        </button>
        <Popover abierto={menu === 'usuario'} onCerrar={() => setMenu('')} anclaRef={refUsuario} className="right-0 top-11 w-64">
          <div className="text-[13px] text-white/70 mb-3">{rol === 'director' ? 'Acceso de dirección: ves todos los estados del inventario y puedes autorizar operaciones especiales.' : 'Acceso de asesor: ves y cotizas solo lotes disponibles.'}</div>
          <button type="button" onClick={onSalir} className="w-full h-9 rounded-lg border border-white/10 text-[13px] font-semibold flex items-center justify-center gap-2 hover:bg-white/[0.06]"><LogOut className="w-4 h-4" />Cerrar sesión</button>
        </Popover>
      </div>
      <div className="relative">
        <button ref={refConfig} type="button" aria-label="Configuración" title="Configuración" onClick={() => setMenu(menu === 'config' ? '' : 'config')} aria-expanded={menu === 'config'}
          className={`h-9 w-9 rounded-lg border flex items-center justify-center ${menu === 'config' ? 'bg-white text-[#071523] border-white' : 'border-white/10 text-white/80 hover:bg-white/[0.06]'}`}>
          <Settings2 className="w-4 h-4" />
        </button>
        <Popover abierto={menu === 'config'} onCerrar={() => setMenu('')} anclaRef={refConfig} className="right-0 top-11 w-80">
          <MenuConfiguracion c={c} rol={rol} onSalir={onSalir} />
        </Popover>
      </div>
    </header>
  );
}

export function HeaderMovil({ c, onProyecto, onMenu }: { c: Cotizador; onProyecto: () => void; onMenu: () => void }) {
  const tc = estadoTc(c.tcInput);
  const nombre = c.proyecto === 'OTRO' ? c.proyectoPersonalizado || 'Otro proyecto' : c.proyecto;
  return (
    <header className="relative z-40 shrink-0 bg-[#071523] border-b border-white/[0.08] cq-safe-t">
      <div className="h-[52px] flex items-center gap-2 px-3 min-w-0">
        <Marca size={26} />
        <button type="button" onClick={onProyecto} className="flex-1 min-w-0 h-10 rounded-lg px-2 text-left flex items-center gap-1.5 hover:bg-white/[0.06]" aria-label={`Proyecto ${nombre}, cambiar`}>
          <span className="min-w-0">
            <span className="block text-[10.5px] font-semibold uppercase tracking-[0.12em] text-white/50 leading-none mb-1 truncate">{c.regional}</span>
            <span className="block text-[15px] font-semibold text-white leading-none truncate">{nombre}</span>
          </span>
          <ChevronDown className="w-4 h-4 text-white/50 shrink-0" />
        </button>
        <button type="button" onClick={onMenu} className={`h-9 shrink-0 rounded-lg border px-2.5 cq-num text-[13px] font-semibold flex items-center gap-1 ${tc.modificado || tc.vencido ? 'border-[#F6C177]/50 text-[#F6C177]' : 'border-white/10 text-white'}`}>
          {(tc.modificado || tc.vencido) && <AlertCircle className="w-3.5 h-3.5" />}Bs {formatMoney(parseDecimal(c.tcInput))}
        </button>
        <button type="button" onClick={onMenu} aria-label="Menú de usuario y configuración" className="h-9 w-9 shrink-0 rounded-lg border border-white/10 text-white/[0.85] flex items-center justify-center">
          <Settings2 className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
}

/** Hoja modal (móvil) para regional/proyecto o el menú. */
export function HojaModal({ titulo, onCerrar, children }: { titulo: string; onCerrar: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-[120] flex flex-col justify-end" role="dialog" aria-modal="true" aria-label={titulo}>
      <button type="button" aria-label="Cerrar" className="absolute inset-0 bg-[#020812]/[0.55]" onClick={onCerrar} />
      <div className="relative max-h-[86dvh] rounded-t-3xl bg-[#0C1E31] text-white flex flex-col cq-aparecer">
        <div className="shrink-0 flex items-center justify-between px-4 pt-3 pb-2">
          <span className="text-[16px] font-semibold">{titulo}</span>
          <button type="button" onClick={onCerrar} className="h-9 px-3 rounded-lg text-[14px] font-semibold text-white/80">Listo</button>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto cq-scroll px-4 pb-[calc(16px+env(safe-area-inset-bottom,0px))]">{children}</div>
      </div>
    </div>
  );
}

export function SelectorProyectoMovil({ c, onCerrar }: { c: Cotizador; onCerrar: () => void }) {
  const [regional, setRegional] = useState(c.regional);
  const lista = [...(PROYECTOS_POR_REGIONAL[regional] ?? []), 'OTRO'];
  return (
    <HojaModal titulo="Elegir proyecto" onCerrar={onCerrar}>
      <div className="flex gap-1.5 overflow-x-auto cq-noscroll pb-3 -mx-1 px-1">
        {Object.keys(PROYECTOS_POR_REGIONAL).map((r) => (
          <button key={r} type="button" onClick={() => setRegional(r)} aria-pressed={regional === r}
            className={`h-9 shrink-0 rounded-full px-3.5 text-[13px] font-semibold ${regional === r ? 'bg-white text-[#071523]' : 'bg-white/[0.07] text-white/80'}`}>{r}</button>
        ))}
      </div>
      <ul className="divide-y divide-white/[0.07]">
        {lista.map((p) => {
          const actual = regional === c.regional && p === c.proyecto;
          return (
            <li key={p}>
              <button type="button" onClick={() => {
                if (regional !== c.regional) c.setRegional(regional);
                c.setProyecto(p);
                onCerrar();
              }} className="w-full h-12 flex items-center justify-between text-left text-[15px]">
                <span className={actual ? 'font-semibold text-white' : 'text-white/[0.85]'}>{p === 'OTRO' ? 'Otro proyecto…' : p}</span>
                {actual && <Check className="w-5 h-5 text-[#34D399]" />}
              </button>
            </li>
          );
        })}
      </ul>
    </HojaModal>
  );
}

// ══════════════════════════════════════════════════════════════════════
// components/Toast.tsx
// ══════════════════════════════════════════════════════════════════════
function Toast({ mensaje, onCerrar, movil }: { mensaje: string; onCerrar: () => void; movil: boolean }) {
  useEffect(() => {
    if (!mensaje) return;
    const t = setTimeout(onCerrar, 4500);
    return () => clearTimeout(t);
  }, [mensaje, onCerrar]);
  if (!mensaje) return null;
  return (
    <div role="status" aria-live="polite"
      className={`fixed left-1/2 -translate-x-1/2 z-[150] w-[min(92vw,420px)] rounded-xl bg-[#0C1E31] border border-white/10 px-4 py-3 text-center text-[13.5px] font-medium text-white shadow-[0_14px_36px_rgba(2,8,20,.4)] cq-aparecer ${movil ? 'top-[118px]' : 'top-[68px]'}`}>
      {mensaje}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════
// features/auth/LoginScreen.tsx
// ══════════════════════════════════════════════════════════════════════
function LoginScreen({ onLogin }: { onLogin: (rol: Rol) => void }) {
  const [clave, setClave] = useState('');
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cargando || !clave) return;
    setCargando(true);
    setError('');
    const r = await iniciarSesion(clave);
    setCargando(false);
    if (r.ok && r.rol) { setClave(''); onLogin(r.rol); }
    else setError(r.error || 'Clave incorrecta. Intenta de nuevo.');
  };

  return (
    <div className="w-full h-full overflow-y-auto bg-[#071523] flex items-center justify-center px-5 py-10 cq-safe-t cq-safe-b">
      <div className="w-full max-w-[380px]">
        <div className="flex items-center gap-3 mb-10">
          <Marca size={40} />
          <div>
            <div className="text-[22px] font-bold tracking-[-0.02em] text-white leading-tight">Celina Quantum</div>
            <div className="text-[13px] text-white/[0.55]">Inteligencia territorial y cotización</div>
          </div>
        </div>
        <form onSubmit={enviar} className="space-y-3">
          <label htmlFor="clave" className="block text-[13px] font-semibold text-white/80">Clave de acceso</label>
          <input id="clave" type="password" autoComplete="current-password" value={clave} autoFocus
            onChange={(e) => setClave(e.target.value)}
            className={`w-full h-12 rounded-xl bg-white/[0.06] border px-4 text-[16px] text-white outline-none placeholder-white/[0.35] ${error ? 'border-[#F87171]' : 'border-white/[0.12] focus:border-[#1769E0]'}`}
            placeholder="Ingresa tu clave" aria-invalid={!!error} aria-describedby="clave-error" />
          <div id="clave-error" className="min-h-[20px] text-[13px] font-medium text-[#FCA5A5]" role="alert">{error}</div>
          <button type="submit" disabled={cargando || !clave}
            className="w-full h-12 rounded-xl bg-[#1769E0] text-white text-[15px] font-semibold flex items-center justify-center gap-2 hover:bg-[#1259C4] disabled:bg-white/10 disabled:text-white/40">
            {cargando ? <Loader2 className="w-5 h-5 animate-spin" /> : <ArrowRight className="w-5 h-5" />}
            Ingresar
          </button>
        </form>
        <p className="mt-10 text-[11.5px] leading-relaxed text-white/40">
          Acceso interno. Desarrollado por <span className="text-white/60 font-semibold">OSCAR SARAVIA ®</span>
        </p>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════
// domain/quotation/messages.ts
// ══════════════════════════════════════════════════════════════════════
const lineaCategoria = (q: Quotation) =>
  q.input.categoria && q.input.categoria !== 'ESTÁNDAR' ? `🏷️ *Categoría:* ${q.input.categoria}\n` : '';

/** Texto de WhatsApp / copiado. Usa EXCLUSIVAMENTE los valores del objeto Quotation. */
export function whatsappText(q: Quotation): string {
  const i = q.input;
  const p = q.precio;
  const destinatario = i.cliente.trim() ? `*${i.cliente.trim()}*` : '*[Nombre_Cliente]*';
  const saludo = `Hola ${destinatario}, te comparto tu cotización con los beneficios de nuestra *Campaña de Descuentos*:\n\n`;
  const encabezado =
    `📍 *Proyecto:* ${p.projectId ?? i.proyecto}\n` +
    `📐 *Ubicación:* UV ${i.uv || '-'} | MZN ${i.mzn || '-'} | Lote ${i.lote || '-'} (${formatNum(i.superficie)} m²)\n` +
    lineaCategoria(q) +
    `💎 *Precio de lista:* US$ ${formatMoney(p.precioLista)}\n` +
    (i.ubicacionUrl ? `🗺️ *Ubicación en el mapa:* ${i.ubicacionUrl}\n` : '') +
    `\n`;
  const descuento =
    p.descuentoAplicadoPct > 0
      ? `🎁 *Descuento (${formatPct(p.descuentoAplicadoPct)}%):* -US$ ${formatMoney(p.ahorro)}\n`
      : `ℹ️ *Sin descuento de campaña para esta cotización.*\n`;
  const pie =
    `\n📅 *Cotización del ${fechaLegible(q.fechaCotizacion)}* · TC referencial Bs ${formatMoney(q.tc)} (autorizado el ${fechaLegible(q.tcFechaAutorizacion)})\n` +
    `_${AVISO_BS}_\n` +
    `_Precios y condiciones sujetos a disponibilidad del lote y a la vigencia de la campaña._` +
    (q.advertencias.some((a) => a.startsWith('Inventario sin lectura reciente')) || i.origenDatos === 'manual'
      ? '\n⚠️ _Cotización referencial. Disponibilidad y precio pendientes de confirmación._' : '');

  if (i.modalidad === 'contado') {
    return (
      saludo + encabezado +
      `🔥 *MODALIDAD: CONTADO / LIQUIDACIÓN${i.diasLiquidacion > 0 ? ` EN ${i.diasLiquidacion} DÍAS` : ''}*\n` +
      descuento +
      `✅ *Valor Final de Inversión:* *US$ ${formatMoney(p.precioFinal)}*\n` +
      `💵 *Referencia en bolivianos:* Bs ${formatMoney(p.precioFinalBs)}\n` +
      pie
    );
  }

  const c = q.cuota!;
  return (
    saludo + encabezado +
    `💳 *INVERSIÓN A CRÉDITO DIRECTO (SIN BANCOS)*\n` +
    descuento +
    `✅ *Valor Final del Terreno:* *US$ ${formatMoney(p.precioFinal)}* (Bs ${formatMoney(p.precioFinalBs)})\n\n` +
    `📊 *Plan de Financiamiento (${q.plazo} ${q.plazo === 1 ? 'año' : 'años'}):*\n` +
    `🔹 *Cuota Inicial:* *US$ ${formatMoney(p.inicialMonto)}* (${formatPct(p.inicialPct)}%) · Bs ${formatMoney(p.inicialMontoBs)}\n` +
    `🔹 *Cuota Mensual Fija:* *US$ ${formatMoney(c.cuota)}* · Bs ${formatMoney(q.cuotaBs)} (ref.)\n` +
    `🔹 *Saldo financiado:* US$ ${formatMoney(p.saldoFinanciar)}\n` +
    pie
  );
}

// ══════════════════════════════════════════════════════════════════════
// features/quotation/Cotizador.tsx
// ══════════════════════════════════════════════════════════════════════
export type Paso = 1 | 2 | 3;

/** Etiquetas sin ambigüedad en los límites: "2 % a 14,99 %", "15 % a 29,99 %", "50 % o más". */
export function etiquetaTramo(tiers: CreditTier[], i: number): string {
  const t = tiers[i];
  const sig = tiers[i + 1];
  return sig ? `${formatPct(t.minPct)} % a ${formatPct(sig.minPct - 0.01)} %` : `${formatPct(t.minPct)} % o más`;
}

const decimal = (v: string) => v.replace(/[^\d.,]/g, '').replace(',', '.');

function Pasos({ paso, onPaso, puede }: { paso: Paso; onPaso: (p: Paso) => void; puede: (p: Paso) => boolean }) {
  const items: Array<[Paso, string, string]> = [[1, 'Terreno', 'Terreno'], [2, 'Financiamiento', 'Financiar'], [3, 'Resultado', 'Resultado']];
  return (
    <ol className="grid grid-cols-3 gap-1.5" aria-label="Pasos de la cotización">
      {items.map(([n, t, corto]) => {
        const activo = paso === n;
        const hecho = paso > n;
        return (
          <li key={n}>
            <button type="button" disabled={!puede(n)} onClick={() => onPaso(n)} aria-current={activo ? 'step' : undefined}
              className={`w-full rounded-xl px-1.5 pt-2 pb-2 text-left border transition-colors disabled:cursor-not-allowed ${
                activo ? 'bg-white border-[#1769E0]/40 shadow-[0_1px_2px_rgba(15,23,42,.08)]' : 'bg-transparent border-transparent hover:bg-white/70'
              }`}>
              <span className={`block h-[3px] rounded-full mb-2 ${activo || hecho ? 'bg-[#1769E0]' : 'bg-[#DCE3EC]'}`} />
              <span className={`flex items-center gap-1.5 text-[12px] font-semibold ${activo ? 'text-[#0B1A2B]' : hecho ? 'text-[#334155]' : 'text-[#94A3B8]'}`}>
                {hecho ? <Check className="w-3.5 h-3.5 text-[#1769E0]" /> : <span className="cq-num">{n}</span>}
                <span className="truncate"><span className="hidden min-[400px]:inline">{t}</span><span className="min-[400px]:hidden">{corto}</span></span>
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

function SelectClaro({ valor, opciones, onCambio, etiqueta, deshabilitado }: {
  valor: string; opciones: string[]; onCambio: (v: string) => void; etiqueta: string; deshabilitado?: boolean;
}) {
  return (
    <div className="relative">
      <select aria-label={etiqueta} value={valor} disabled={deshabilitado} onChange={(e) => onCambio(e.target.value)}
        className={campoCls + ' appearance-none pr-8 cursor-pointer cq-num font-semibold'}>
        <option value="" disabled>—</option>
        {opciones.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B]" />
    </div>
  );
}

// ═════════════════════════════ Paso 1: Terreno ═════════════════════════════
function PasoTerreno({ c, onVerMapa, ubicable }: { c: Cotizador; onVerMapa: () => void; ubicable: boolean }) {
  const l = c.loteActual;
  const snap = c.inv.snapshot;
  const sinEstados = snap ? !fuenteInformaEstado(snap.lotes) : false;
  const tc = parseDecimal(c.tcInput);
  const lista = (parseDecimal(c.superficie) || 0) * (parseDecimal(c.precio) || 0);
  const manual = !c.modoCatalogo && c.puedeManual;

  return (
    <div className="space-y-3">
      {c.proyecto === 'OTRO' && (
        <div>
          <Etiqueta htmlFor="proy-otro">Nombre del proyecto</Etiqueta>
          <input id="proy-otro" className={campoCls} value={c.proyectoPersonalizado} onChange={(e) => c.setProyectoPersonalizado(e.target.value)} placeholder="Escribe el nombre del proyecto" />
          {c.proyectoPersonalizado && !c.canon && <p className="mt-1.5 text-[12px] text-[#9A5B06]">Proyecto no reconocido: no se aplicarán descuentos automáticos.</p>}
        </div>
      )}

      {/* Estado del inventario */}
      {c.inv.estado === 'cargando' && <Aviso tono="neutro">Cargando inventario de {c.proyecto}…</Aviso>}
      {c.inv.estado === 'error' && (
        <Aviso tono="error" titulo="No se pudo cargar el inventario" accion={
          <BotonSecundario type="button" onClick={c.inv.recargar} className="!h-9"><RefreshCw className="w-4 h-4" />Reintentar</BotonSecundario>
        }>{c.inv.error || 'Sin conexión.'} {!c.esAdmin && 'No se habilita captura manual sin inventario.'}</Aviso>
      )}
      {snap && c.inv.estado === 'listo' && <Aviso tono={!c.inv.degradado && !c.desactualizado ? 'neutro' : 'aviso'} accion={
        <BotonSecundario type="button" onClick={c.inv.recargar} className="!h-9"><RefreshCw className="w-4 h-4" />Actualizar</BotonSecundario>
      }>{c.inv.degradado ? 'Inventario GitHub · copia anterior' : 'Inventario GitHub · archivo actualizado manualmente'} · {snap.lotes.length} lotes · leído {new Date(snap.fetchedAt).toLocaleTimeString('es-BO', { hour: '2-digit', minute: '2-digit', timeZone: 'America/La_Paz' })}.
      {c.inv.error && <span className="block mt-1">{c.inv.error}</span>}
      {c.desactualizado && <span className="block mt-1">Confirma vigencia, precio y disponibilidad antes de comprometer la venta.</span>}</Aviso>}
      {sinEstados && <Aviso tono="error">La fuente no informa el estado de los lotes: no se muestran lotes a asesores.</Aviso>}

      {/* Lote seleccionado */}
      {l ? (
        <Tarjeta className="p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11.5px] font-semibold uppercase tracking-[0.1em] text-[#64748B] truncate">{c.proyecto}</div>
              <div className="mt-0.5 text-[20px] font-bold tracking-[-0.02em] text-[#0B1A2B] leading-tight">UV {l.uv} · Mz {l.mzn} · Lote {l.lote}</div>
            </div>
            <Chip tono={esCotizable(l.estado) ? 'ok' : 'error'}>{esCotizable(l.estado) ? 'Disponible' : l.estado || 'Sin estado'}</Chip>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Dato k="Superficie" v={`${formatNum(l.superficie)} m²`} />
            <Dato k="Precio por m²" v={`US$ ${formatMoney(l.precio)}`} />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-3 rounded-xl bg-[#F6F8FB] px-3 py-2.5">
            <span className="text-[12px] text-[#64748B]">Precio de lista</span>
            <span className="cq-num text-[17px] font-bold text-[#0B1A2B] tracking-[-0.01em]">US$ {formatMoney(l.superficie * l.precio)}</span>
          </div>
          {l.categoria && l.categoria !== 'ESTÁNDAR' && <div className="mt-2.5 text-[12.5px] text-[#475569]"><span className="text-[#64748B]">Categoría: </span>{l.categoria}</div>}
          <div className="mt-1 cq-num text-[12px] text-[#64748B]">Referencia: Bs {formatMoney(l.superficie * l.precio * (tc || 0))}</div>
          {ubicable && (
            <button type="button" onClick={onVerMapa} className="mt-3 h-10 w-full rounded-xl border border-[#D5DCE5] text-[13.5px] font-semibold text-[#0B1A2B] hover:bg-[#F6F8FB] flex items-center justify-center gap-2">
              <MapPin className="w-4 h-4 text-[#2AA9BA]" /> Ver manzano en el mapa
            </button>
          )}
        </Tarjeta>
      ) : c.modoCatalogo ? (
        <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white/60 p-4 text-[13.5px] text-[#475569]">
          <div className="font-semibold text-[#0B1A2B] mb-0.5">Elige un terreno</div>
          Usa el buscador del mapa, la pestaña <b>Buscar</b> o selecciona UV, manzano y lote.
        </div>
      ) : null}

      {/* Selección */}
      <Tarjeta className="p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[13px] font-semibold text-[#0B1A2B]">{manual ? 'Captura manual' : 'Selección del lote'}</span>
          {c.puedeManual && c.tieneInventario && (
            <button type="button" onClick={() => c.setModoManual(!c.modoManual)} className="h-8 px-2.5 rounded-lg text-[12px] font-semibold text-[#1769E0] hover:bg-[#EFF5FF] flex items-center gap-1.5">
              <PencilLine className="w-3.5 h-3.5" />{c.modoManual ? 'Usar inventario' : 'Captura manual'}
            </button>
          )}
        </div>
        <div className="grid grid-cols-3 gap-2">
          {(['uv', 'mzn', 'lote'] as const).map((k) => {
            const valor = k === 'uv' ? c.uv : k === 'mzn' ? c.mzn : c.lote;
            const ops = k === 'uv' ? c.uvs : k === 'mzn' ? c.mzns : c.lotes;
            const cambiar = k === 'uv' ? c.alCambiarUv : k === 'mzn' ? c.alCambiarMzn : c.alCambiarLote;
            const nombre = k === 'uv' ? 'UV' : k === 'mzn' ? 'Manzano' : 'Lote';
            return (
              <div key={k}>
                <Etiqueta>{nombre}</Etiqueta>
                {manual ? (
                  <input aria-label={nombre} className={campoCls + ' text-center cq-num font-semibold'} value={valor} onChange={(e) => cambiar(e.target.value.toUpperCase())} />
                ) : (
                  <SelectClaro etiqueta={nombre} valor={valor} opciones={ops} onCambio={cambiar} deshabilitado={k !== 'uv' && !(k === 'mzn' ? c.uv : c.mzn)} />
                )}
              </div>
            );
          })}
        </div>
        {manual && (
          <>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Etiqueta ayuda="m²">Superficie</Etiqueta>
                <input inputMode="decimal" className={campoCls + ' cq-num'} value={c.superficie} onChange={(e) => c.setSuperficie(decimal(e.target.value))} placeholder="300" />
              </div>
              <div>
                <Etiqueta ayuda="US$/m²">Precio</Etiqueta>
                <input inputMode="decimal" className={campoCls + ' cq-num'} value={c.precio} onChange={(e) => c.setPrecio(decimal(e.target.value))} placeholder="45" />
              </div>
            </div>
            <div>
              <Etiqueta>Categoría</Etiqueta>
              <input className={campoCls} value={c.categoria} onChange={(e) => c.setCategoria(e.target.value)} placeholder="Ej. LOTE ESQUINA" />
            </div>
            {lista > 0 && <Fila k="Precio de lista" v={`US$ ${formatMoney(lista)}`} fuerte />}
            <p className="text-[12px] text-[#9A5B06]">Datos manuales: la cotización saldrá marcada como no verificada.</p>
          </>
        )}
        {!manual && <p className="flex items-center gap-1.5 text-[11.5px] text-[#64748B]"><Lock className="w-3 h-3" />Superficie y precio provienen del inventario.</p>}
      </Tarjeta>

      {c.operacionEspecial && (
        <div className="rounded-2xl border border-[#FECACA] bg-[#FEF2F2] p-3.5 text-[13px] text-[#7F1D1D] space-y-2">
          <div className="flex gap-2 font-semibold"><ShieldAlert className="w-4 h-4 mt-0.5 shrink-0" />Lote no disponible: operación especial</div>
          <label className="flex items-start gap-2">
            <input type="checkbox" className="mt-0.5 w-4 h-4 accent-[#B91C1C]" checked={c.opEspecialOk} onChange={(e) => c.setOpEspecialOk(e.target.checked)} />
            Confirmo que cotizo este lote con autorización de dirección. Quedará registrado.
          </label>
        </div>
      )}
    </div>
  );
}

function Dato({ k, v, fuerte }: { k: string; v: string; fuerte?: boolean }) {
  return (
    <div className="min-w-0 rounded-xl bg-[#F6F8FB] px-2.5 py-2">
      <div className="text-[11px] text-[#64748B] truncate">{k}</div>
      <div className={`cq-num truncate ${fuerte ? 'text-[14px] font-bold text-[#0B1A2B]' : 'text-[13.5px] font-semibold text-[#1E293B]'}`}>{v}</div>
    </div>
  );
}

// ═════════════════════════════ Reglas de campaña ═════════════════════════════
function ReglasCampana({ c }: { c: Cotizador }) {
  const [abierto, setAbierto] = useState(false);
  const nombre = c.proyecto === 'OTRO' ? c.proyectoPersonalizado : c.proyecto;
  const camp = getActiveCampaign(nombre, fechaBolivia());
  const tiers = camp.vigente && camp.rule ? camp.rule.creditTiers : [];
  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-white">
      <button type="button" onClick={() => setAbierto((v) => !v)} aria-expanded={abierto} className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-left">
        <span className="min-w-0">
          <span className="block text-[13px] font-semibold text-[#0B1A2B] truncate">{camp.label}</span>
          <span className="block text-[11.5px] text-[#64748B]">Vigente desde {fechaLegible(CAMPAIGN_STATUS.vigenteDesde)}{CAMPAIGN_STATUS.vigenteHasta ? ` hasta ${fechaLegible(CAMPAIGN_STATUS.vigenteHasta)}` : ''}</span>
        </span>
        <ChevronDown className={`w-4 h-4 shrink-0 text-[#64748B] transition-transform ${abierto ? 'rotate-180' : ''}`} />
      </button>
      {abierto && (
        <div className="px-3.5 pb-3 text-[12.5px]">
          {camp.kind === 'excluido' && <p className="text-[#475569]">Proyecto sin descuentos promocionales en esta campaña: se cotiza a precio de lista.</p>}
          {camp.kind === 'desconocido' && <p className="text-[#9A5B06]">Proyecto no reconocido: no se aplican descuentos automáticos.</p>}
          {tiers.length > 0 && camp.rule && (
            <table className="w-full cq-num">
              <thead><tr className="text-[11px] text-[#64748B]"><th className="text-left font-medium py-1">Cuota inicial</th><th className="text-right font-medium py-1">Descuento máx.</th></tr></thead>
              <tbody>
                {tiers.map((t, i) => (
                  <tr key={t.minPct} className="border-t border-[#F1F5F9]">
                    <td className="py-1.5 text-[#334155]">{etiquetaTramo(tiers, i)}</td>
                    <td className="py-1.5 text-right font-semibold text-[#0B1A2B]">{formatPct(t.discountPct)} %</td>
                  </tr>
                ))}
                <tr className="border-t border-[#E2E8F0]">
                  <td className="py-1.5 text-[#334155]">Contado o liquidación hasta {camp.rule.cashMaxDays} días</td>
                  <td className="py-1.5 text-right font-semibold text-[#0B1A2B]">{formatPct(camp.rule.cashDiscountPct)} %</td>
                </tr>
              </tbody>
            </table>
          )}
          {camp.avisos.map((a) => <p key={a} className="mt-1 text-[#9A5B06]">{a}</p>)}
          <p className="mt-2 text-[11.5px] text-[#64748B]">Los descuentos no se combinan. Puedes aplicar menos que el máximo, nunca más.</p>
        </div>
      )}
    </div>
  );
}

// ═════════════════════════════ Paso 2: Financiamiento ═════════════════════════════
function PasoFinanciamiento({ c }: { c: Cotizador }) {
  const credito = c.modalidad === 'credito';
  const p = c.preview;
  const nombre = c.proyecto === 'OTRO' ? c.proyectoPersonalizado : c.proyecto;
  const camp = getActiveCampaign(nombre, fechaBolivia());
  const chips = camp.vigente && camp.rule ? camp.rule.creditTiers.map((t) => t.minPct) : [2, 15, 30, 50];
  const tieneInicial = c.inicialPct !== '' || c.inicialMonto !== '';
  const anios = Number(c.anios) || 0;
  const cuotaEst = credito && p?.ok && tieneInicial && anios ? calcularCuotaMensual(p.saldoFinanciar, anios).cuota : null;
  const montoMostrado = c.modoInicial === 'monto' ? c.inicialMonto : p?.ok && c.inicialPct !== '' ? String(p.inicialMonto) : '';
  const pctMostrado = c.modoInicial === 'porcentaje' ? c.inicialPct : p?.ok && c.inicialMonto !== '' ? String(Number(p.inicialPct.toFixed(2))) : '';

  return (
    <div className="space-y-3">
      <div role="radiogroup" aria-label="Modalidad" className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#EEF2F6]">
        {(['credito', 'contado'] as const).map((m) => (
          <button key={m} type="button" role="radio" aria-checked={c.modalidad === m} onClick={() => c.setModalidad(m)}
            className={`h-10 rounded-[9px] text-[13.5px] font-semibold ${c.modalidad === m ? 'bg-white text-[#0B1A2B] shadow-[0_1px_2px_rgba(15,23,42,.12)]' : 'text-[#64748B]'}`}>
            {m === 'credito' ? 'Crédito directo' : 'Contado'}
          </button>
        ))}
      </div>

      {credito ? (
        <Tarjeta className="p-3.5 space-y-3">
          <div>
            <Etiqueta ayuda={p?.ok && tieneInicial ? `${formatPct(p.inicialPct)} % del precio final` : 'en dólares'}>Cuota inicial</Etiqueta>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[14px] font-semibold text-[#64748B]">US$</span>
              <input inputMode="decimal" aria-label="Cuota inicial en dólares" className={campoCls + ' !pl-12 cq-num !text-[17px] font-bold'}
                value={montoMostrado}
                onChange={(e) => { c.setModoInicial('monto'); c.setInicialMonto(decimal(e.target.value)); }}
                placeholder="0,00" />
            </div>
          </div>
          <div>
            <Etiqueta ayuda="o elige un porcentaje">Porcentaje</Etiqueta>
            <div className="flex flex-wrap gap-1.5">
              {chips.map((v) => {
                const on = c.modoInicial === 'porcentaje' && parseDecimal(c.inicialPct) === v;
                return (
                  <button key={v} type="button" onClick={() => { c.setModoInicial('porcentaje'); c.setInicialPct(String(v)); }} aria-pressed={on}
                    className={`h-9 min-w-[56px] px-3 rounded-lg border text-[13px] font-semibold cq-num ${on ? 'bg-[#0B1A2B] text-white border-[#0B1A2B]' : 'bg-white text-[#334155] border-[#D5DCE5] hover:border-[#94A3B8]'}`}>
                    {formatPct(v)} %
                  </button>
                );
              })}
              <div className="relative w-[92px]">
                <input inputMode="decimal" aria-label="Porcentaje de cuota inicial" className={campoCls + ' !h-9 !pr-7 cq-num font-semibold'} value={pctMostrado}
                  onChange={(e) => { c.setModoInicial('porcentaje'); c.setInicialPct(decimal(e.target.value)); }} placeholder="Otro" />
                <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[13px] text-[#64748B]">%</span>
              </div>
            </div>
            {c.modoCatalogo && c.loteActual && (
              c.loteActual.cuotaCatalogo ? (
                <p className="mt-1.5 text-[11.5px] text-[#64748B]">
                  Cuota de referencia (catálogo): {c.loteActual.cuotaCatalogo.tipo === 'porcentaje'
                    ? `${formatPct(c.loteActual.cuotaCatalogo.valor)} % del precio de lista`
                    : `US$ ${formatMoney(c.loteActual.cuotaCatalogo.valor)}`}.
                  {c.inicialSugerida ? ' Importe sugerido automáticamente; puedes ajustarlo según campaña.' : ' Confirma el importe y la modalidad antes de cotizar.'}
                </p>
              ) : (
                <p className="mt-1.5 text-[11.5px] text-[#9A5B06]">
                  {c.inv.snapshot?.errorCuotas ? 'No se pudo leer el catálogo de cuotas.' : 'Sin coincidencia válida de cuota para proyecto, categoría y precio.'} Ingresa una inicial confirmada.
                </p>
              )
            )}
          </div>
          <div>
            <Etiqueta ayuda={anios ? `${anios * 12} cuotas` : undefined}>Plazo en años</Etiqueta>
            <div className="grid grid-cols-7 gap-1.5" role="radiogroup" aria-label="Plazo en años">
              {Array.from({ length: PLAZO_MAX_ANIOS }, (_, i) => i + 1).map((a) => (
                <button key={a} type="button" role="radio" aria-checked={anios === a} onClick={() => c.setAnios(String(a))}
                  className={`h-9 rounded-lg border text-[13px] font-semibold cq-num ${anios === a ? 'bg-[#1769E0] text-white border-[#1769E0]' : 'bg-white text-[#334155] border-[#D5DCE5] hover:border-[#94A3B8]'}`}>
                  {a}
                </button>
              ))}
            </div>
          </div>
          <div>
            <Etiqueta htmlFor="primer-pago">Primer pago</Etiqueta>
            <input id="primer-pago" type="month" className={campoCls} value={c.primerMes} onChange={(e) => c.setPrimerMes(e.target.value)} />
          </div>
        </Tarjeta>
      ) : (
        <Tarjeta className="p-2">
          {[[0, 'Contado inmediato'], [30, 'Liquidación hasta 30 días'], [31, 'Liquidación en más de 30 días']].map(([v, t]) => (
            <button key={v} type="button" onClick={() => c.setDiasLiq(Number(v))} aria-pressed={c.diasLiq === v}
              className={`w-full flex items-center justify-between gap-2 rounded-xl px-3 py-3 text-left text-[14px] ${c.diasLiq === v ? 'bg-[#EFF5FF] text-[#0B1A2B] font-semibold' : 'text-[#334155] hover:bg-[#F6F8FB]'}`}>
              {t}
              <span className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${c.diasLiq === v ? 'border-[#1769E0]' : 'border-[#CBD5E1]'}`}>
                {c.diasLiq === v && <span className="w-2.5 h-2.5 rounded-full bg-[#1769E0]" />}
              </span>
            </button>
          ))}
          {c.diasLiq > 30 && <p className="px-3 pb-2 text-[12px] text-[#9A5B06]">Más de 30 días no califica para el descuento de contado.</p>}
        </Tarjeta>
      )}

      <Tarjeta className="p-3.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-[13px] font-semibold text-[#0B1A2B]">Descuento aplicable</div>
            <div className="text-[12px] text-[#64748B]">{p?.ok ? `Máximo autorizado: ${formatPct(p.descuentoMaximoPct)} %` : credito ? 'Se define con la cuota inicial' : '—'}</div>
          </div>
          <div className="relative w-[110px]">
            <input inputMode="decimal" aria-label="Descuento a aplicar en porcentaje" className={campoCls + ' !pr-7 text-right cq-num font-semibold'}
              value={c.descManual} onChange={(e) => c.setDescManual(decimal(e.target.value))}
              placeholder={p?.ok ? formatPct(p.descuentoMaximoPct) : '—'} />
            <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[13px] text-[#64748B]">%</span>
          </div>
        </div>
        <p className="mt-1.5 text-[11.5px] text-[#64748B]">Vacío = máximo autorizado. Puedes aplicar menos, nunca más.</p>
      </Tarjeta>

      <ReglasCampana c={c} />

      {/* Resumen vivo */}
      {p && (p.ok ? (
        <div className="rounded-2xl bg-[#071523] text-white p-4">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[12px] text-white/60">Precio promocional</span>
            {p.descuentoAplicadoPct > 0 && <span className="cq-num text-[12px] text-white/50 line-through">US$ {formatMoney(p.precioLista)}</span>}
          </div>
          <div className="cq-num text-[24px] font-bold tracking-[-0.02em]">US$ {formatMoney(p.precioFinal)}</div>
          <div className="mt-2 grid grid-cols-2 gap-2 text-[12.5px]">
            <div><span className="text-white/[0.55]">Descuento</span><div className="cq-num font-semibold">{formatPct(p.descuentoAplicadoPct)} % · US$ {formatMoney(p.ahorro)}</div></div>
            {credito ? (
              <div><span className="text-white/[0.55]">Cuota mensual{anios ? ` · ${anios} a.` : ''}</span><div className="cq-num font-semibold">{cuotaEst !== null ? `US$ ${formatMoney(cuotaEst)}` : 'Elige el plazo'}</div></div>
            ) : (
              <div><span className="text-white/[0.55]">Referencia</span><div className="cq-num font-semibold">Bs {formatMoney(p.precioFinalBs)}</div></div>
            )}
          </div>
          {credito && !tieneInicial && <p className="mt-2 text-[11.5px] text-white/[0.55]">Calculado con la inicial mínima del 2 %. Ingresa la inicial real.</p>}
        </div>
      ) : (credito ? tieneInicial : true) || c.descManual ? (
        <Aviso tono="error">{p.errors[0]}</Aviso>
      ) : null)}
    </div>
  );
}

// ═════════════════════════════ Paso 3: Resultado ═════════════════════════════
function PasoResultado({ c, q, onAviso, onEditar, onNueva }: {
  c: Cotizador; q: Quotation; onAviso: (m: string) => void; onEditar: () => void; onNueva: () => void;
}) {
  const [detalle, setDetalle] = useState(false);
  const [cronograma, setCronograma] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const p = q.precio;
  const credito = q.input.modalidad === 'credito';

  const copiar = async () => {
    const texto = whatsappText(q);
    try {
      if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(texto);
      else {
        const t = document.createElement('textarea');
        t.value = texto; t.style.position = 'fixed'; t.style.left = '-9999px';
        document.body.appendChild(t);
        try { t.select(); if (!document.execCommand('copy')) throw new Error('copy'); } finally { t.remove(); }
      }
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2200);
      onAviso('Cotización copiada.');
    } catch {
      onAviso('No se pudo copiar. Usa WhatsApp o Imprimir.');
    }
  };
  const whatsapp = () => window.open(`https://wa.me/?text=${encodeURIComponent(whatsappText(q))}`, '_blank', 'noopener,noreferrer');

  return (
    <div className="space-y-3">
      <div className="rounded-2xl bg-[#071523] text-white p-4">
        <div className="flex items-center justify-between gap-2 text-[11.5px] text-white/[0.55]">
          <span className="truncate">{p.projectId ?? q.input.proyecto} · UV {q.input.uv} · Mz {q.input.mzn} · Lote {q.input.lote}</span>
          <span className="cq-num shrink-0">{q.id}</span>
        </div>
        <div className="mt-3 text-[12.5px] text-white/[0.65]">{credito ? 'Precio promocional del terreno' : 'Precio promocional al contado'}</div>
        <div className="cq-num text-[30px] leading-tight font-bold tracking-[-0.025em]">US$ {formatMoney(p.precioFinal)}</div>
        <div className="cq-num text-[13px] text-white/60">Bs {formatMoney(p.precioFinalBs)} referencial</div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {p.ahorro > 0 ? (
            <span className="rounded-full bg-white text-[#071523] px-3 py-1 text-[12.5px] font-semibold cq-num">Ahorro US$ {formatMoney(p.ahorro)} · {formatPct(p.descuentoAplicadoPct)} %</span>
          ) : (
            <span className="rounded-full bg-white/10 px-3 py-1 text-[12.5px] font-semibold">Sin descuento de campaña</span>
          )}
          {p.ahorro > 0 && <span className="cq-num text-[12px] text-white/50 line-through">US$ {formatMoney(p.precioLista)}</span>}
        </div>
      </div>

      {credito && q.cuota && (
        <div className="grid grid-cols-2 gap-2">
          <Tarjeta className="p-3.5">
            <div className="text-[11.5px] font-semibold text-[#64748B]">Cuota inicial</div>
            <div className="cq-num text-[19px] font-bold text-[#0B1A2B] tracking-[-0.02em] whitespace-nowrap">US$ {formatMoney(p.inicialMonto)}</div>
            <div className="cq-num text-[11.5px] text-[#64748B]">{formatPct(p.inicialPct)} % · Bs {formatMoney(p.inicialMontoBs)}</div>
          </Tarjeta>
          <Tarjeta className="p-3.5">
            <div className="text-[11.5px] font-semibold text-[#64748B]">Cuota mensual · {q.plazo} {q.plazo === 1 ? 'año' : 'años'}</div>
            <div className="cq-num text-[19px] font-bold text-[#1769E0] tracking-[-0.02em] whitespace-nowrap">US$ {formatMoney(q.cuota.cuota)}</div>
            <div className="cq-num text-[11.5px] text-[#64748B]">Bs {formatMoney(q.cuotaBs)} · {q.cronograma.length} cuotas</div>
          </Tarjeta>
        </div>
      )}

      <div className="flex flex-wrap gap-1.5">
        <Chip tono="info">{p.campaignLabel}</Chip>
        {q.input.origenDatos === 'manual' && <Chip tono="aviso">Datos manuales · no verificados</Chip>}
        {q.input.operacionEspecial && <Chip tono="error">Operación especial</Chip>}
        {q.tcModificadoManualmente && <Chip tono="aviso">TC modificado</Chip>}
      </div>
      {q.advertencias.map((a) => <Aviso key={a} tono="aviso">{a}</Aviso>)}

      <Tarjeta className="p-3.5 space-y-3">
        <div>
          <Etiqueta htmlFor="cliente" ayuda="opcional">Nombre del cliente</Etiqueta>
          <input id="cliente" className={campoCls} value={c.cliente} onChange={(e) => c.setCliente(e.target.value)} placeholder="Para personalizar el mensaje" autoComplete="off" />
        </div>
        <BotonPrimario type="button" onClick={whatsapp} className="w-full"><Send className="w-[18px] h-[18px]" />Compartir por WhatsApp</BotonPrimario>
        <div className="grid grid-cols-2 gap-2">
          <BotonSecundario type="button" onClick={copiar}>{copiado ? <CheckCircle2 className="w-4 h-4 text-[#059669]" /> : <Copy className="w-4 h-4" />}{copiado ? 'Copiado' : 'Copiar'}</BotonSecundario>
          <BotonSecundario type="button" onClick={() => window.print()} title="Imprimir o guardar como PDF"><Printer className="w-4 h-4" />Imprimir / PDF</BotonSecundario>
        </div>
      </Tarjeta>

      <Tarjeta className="overflow-hidden">
        <button type="button" onClick={() => setDetalle((v) => !v)} aria-expanded={detalle} className="w-full flex items-center justify-between px-3.5 py-3 text-[13.5px] font-semibold text-[#0B1A2B]">
          Detalle de la cotización <ChevronDown className={`w-4 h-4 text-[#64748B] transition-transform ${detalle ? 'rotate-180' : ''}`} />
        </button>
        {detalle && (
          <div className="px-3.5 pb-3.5 border-t border-[#F1F5F9]">
            <Fila k="Precio de lista" v={`US$ ${formatMoney(p.precioLista)}`} />
            <Fila k={`Descuento aplicado (${formatPct(p.descuentoAplicadoPct)} %)`} v={`− US$ ${formatMoney(p.ahorro)}`} tono="ok" />
            {p.descuentoMaximoPct > p.descuentoAplicadoPct && <Fila k="Máximo autorizado" v={`${formatPct(p.descuentoMaximoPct)} %`} />}
            <Fila k="Precio promocional" v={`US$ ${formatMoney(p.precioFinal)}`} fuerte />
            {credito && q.cuota && (
              <>
                <Fila k="Saldo financiado" v={`US$ ${formatMoney(p.saldoFinanciar)}`} />
                <Fila k="Capital + interés mensual" v={`US$ ${formatMoney(q.cuota.pagoPuro)}`} />
                <Fila k="Seguro mensual" v={`US$ ${formatMoney(q.cuota.seguro)}`} />
                <Fila k="Primer pago" v={q.cronograma[0]?.mesLabel ?? '—'} />
              </>
            )}
            {!credito && (
              <p className="mt-1 text-[12px] text-[#64748B] leading-relaxed">
                Equivale a un TC de Bs {formatMoney(p.tcEquivalente)} por US$ sobre el precio de lista: es la misma ventaja expresada de otra forma, no se suma al descuento.
              </p>
            )}
            {credito && (
              <>
                <div className="mt-3 text-[12.5px] font-semibold text-[#0B1A2B] mb-1">Comparativa de plazos (mismo saldo)</div>
                <div className="max-h-56 overflow-y-auto cq-scroll rounded-lg border border-[#F1F5F9]">
                  <table className="w-full text-[12.5px] cq-num">
                    <thead className="sticky top-0 bg-[#F6F8FB] text-[11px] text-[#64748B]"><tr><th className="text-left px-2.5 py-1.5 font-medium">Plazo</th><th className="text-right px-2.5 py-1.5 font-medium">US$/mes</th><th className="text-right px-2.5 py-1.5 font-medium">Bs/mes</th></tr></thead>
                    <tbody>
                      {q.plazos.map((r) => (
                        <tr key={r.anio} className={r.esActual ? 'bg-[#EFF5FF] font-semibold text-[#0B1A2B]' : 'text-[#334155]'}>
                          <td className="px-2.5 py-1.5">{r.anio} {r.anio === 1 ? 'año' : 'años'}</td>
                          <td className="px-2.5 py-1.5 text-right">{formatMoney(r.cuotaUsd)}</td>
                          <td className="px-2.5 py-1.5 text-right text-[#64748B]">{formatMoney(r.cuotaBs)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <button type="button" onClick={() => setCronograma((v) => !v)} className="mt-3 text-[12.5px] font-semibold text-[#1769E0]">
                  {cronograma ? 'Ocultar cronograma' : `Ver cronograma (${q.cronograma.length} cuotas)`}
                </button>
                {cronograma && (
                  <div className="mt-2 max-h-56 overflow-y-auto cq-scroll rounded-lg border border-[#F1F5F9]">
                    <table className="w-full text-[12.5px] cq-num">
                      <tbody>
                        {q.cronograma.map((r) => (
                          <tr key={r.nro} className="border-t border-[#F6F8FB]">
                            <td className="px-2.5 py-1.5 text-[#64748B]">#{r.nro}</td>
                            <td className="px-2.5 py-1.5">{r.mesLabel}</td>
                            <td className="px-2.5 py-1.5 text-right font-semibold">US$ {formatMoney(r.cuotaUsd)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </Tarjeta>

      <p className="text-[11.5px] leading-relaxed text-[#64748B]">
        TC Bs {formatMoney(q.tc)} por US$ 1, autorizado el {fechaLegible(q.tcFechaAutorizacion)}. {AVISO_BS} Cotización del {fechaLegible(q.fechaCotizacion)}, sujeta a disponibilidad del lote y vigencia de la campaña.
      </p>

      <div className="grid grid-cols-2 gap-2">
        <BotonSecundario type="button" onClick={onEditar}><ArrowLeft className="w-4 h-4" />Ajustar</BotonSecundario>
        <BotonSecundario type="button" onClick={onNueva}><Calculator className="w-4 h-4" />Nueva cotización</BotonSecundario>
      </div>
    </div>
  );
}

// ═════════════════════════════ Contenedor ═════════════════════════════
function CotizadorPasos({ c, paso, setPaso, onAviso, onVerMapa, ubicable }: {
  c: Cotizador; paso: Paso; setPaso: (p: Paso) => void; onAviso: (m: string) => void; onVerMapa: () => void; ubicable: boolean;
}) {
  const terrenoListo = (c.modoCatalogo ? !!c.loteActual && c.loteActual.superficie > 0 && c.loteActual.precio > 0 : (parseDecimal(c.superficie) || 0) > 0 && (parseDecimal(c.precio) || 0) > 0) && !!c.lote.trim()
    && c.inv.estado !== 'cargando' && (c.esAdmin || (c.modoCatalogo && !!c.loteActual))
    && (!c.loteNoCotizable || (c.operacionEspecial && c.opEspecialOk));
  const puede = (n: Paso) => n === 1 || (n === 2 && terrenoListo) || (n === 3 && !!c.quotation);
  const pasoReal: Paso = paso === 3 && !c.quotation ? (terrenoListo ? 2 : 1) : paso === 2 && !terrenoListo ? 1 : paso;

  const calcular = () => {
    const r = c.cotizar();
    if (r.ok) setPaso(3);
    else onAviso(r.mensaje ?? 'Revisa los datos.');
  };

  return (
    <div className="space-y-3">
      <Pasos paso={pasoReal} onPaso={setPaso} puede={puede} />
      {pasoReal === 1 && (
        <>
          <PasoTerreno c={c} onVerMapa={onVerMapa} ubicable={ubicable} />
          <BotonPrimario type="button" disabled={!terrenoListo} onClick={() => setPaso(2)} className="w-full">
            Continuar a financiamiento <ArrowRight className="w-[18px] h-[18px]" />
          </BotonPrimario>
        </>
      )}
      {pasoReal === 2 && (
        <>
          <PasoFinanciamiento c={c} />
          {c.errores.length > 0 && (
            <Aviso tono="error"><ul className="list-disc pl-4 space-y-0.5">{c.errores.map((e) => <li key={e}>{e}</li>)}</ul></Aviso>
          )}
          <div className="grid grid-cols-[auto_1fr] gap-2">
            <BotonSecundario type="button" onClick={() => setPaso(1)} aria-label="Volver al terreno" className="!h-12 lg:!h-11 w-12 lg:w-11 !px-0"><ArrowLeft className="w-4 h-4" /></BotonSecundario>
            <BotonPrimario type="button" onClick={calcular}><Calculator className="w-[18px] h-[18px]" />Calcular cotización</BotonPrimario>
          </div>
        </>
      )}
      {pasoReal === 3 && c.quotation && (
        <PasoResultado c={c} q={c.quotation} onAviso={onAviso} onEditar={() => setPaso(2)} onNueva={() => { c.setProyecto(c.proyecto); setPaso(1); }} />
      )}
      {c.loteNoCotizable && !c.esAdmin && <Aviso tono="error">Este lote no está disponible para cotizar.</Aviso>}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════
// features/quotation/PrintSheet.tsx
// ══════════════════════════════════════════════════════════════════════
/** Hoja imprimible / "Guardar como PDF". Usa exactamente el mismo objeto Quotation que la pantalla y WhatsApp. */
function PrintSheet({ q }: { q: Quotation }) {
  const p = q.precio;
  const i = q.input;
  const credito = i.modalidad === 'credito';
  const fila = (k: string, v: string, fuerte = false) => (
    <tr>
      <td style={{ padding: '7px 0', color: '#475569', borderBottom: '1px solid #EEF2F6' }}>{k}</td>
      <td style={{ padding: '7px 0', textAlign: 'right', fontWeight: fuerte ? 700 : 500, borderBottom: '1px solid #EEF2F6' }}>{v}</td>
    </tr>
  );
  return (
    <div className="cq-print" style={{ fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif', fontSize: 12.5, color: '#0B1A2B' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', borderBottom: '2px solid #071523', paddingBottom: 12 }}>
        <div>
          <div style={{ fontSize: 22, fontWeight: 700, letterSpacing: '-0.02em' }}>Celina Quantum</div>
          <div style={{ color: '#64748B' }}>Cotización · {p.campaignLabel}</div>
        </div>
        <div style={{ textAlign: 'right', color: '#64748B' }}>
          <div style={{ fontWeight: 600, color: '#0B1A2B' }}>{q.id}</div>
          <div>{fechaLegible(q.fechaCotizacion)}</div>
        </div>
      </div>
      {i.cliente.trim() && <p style={{ marginTop: 14 }}>Cliente: <b>{i.cliente.trim()}</b></p>}
      <div style={{ marginTop: 16, padding: 16, background: '#071523', color: '#F8FAFC', borderRadius: 12 }}>
        <div style={{ fontSize: 12, opacity: 0.7 }}>Precio promocional</div>
        <div style={{ fontSize: 26, fontWeight: 700 }}>US$ {formatMoney(p.precioFinal)}</div>
        <div style={{ fontSize: 12, opacity: 0.75 }}>Bs {formatMoney(p.precioFinalBs)} referencial · Ahorro US$ {formatMoney(p.ahorro)} ({formatPct(p.descuentoAplicadoPct)} %)</div>
      </div>
      <h3 style={{ margin: '18px 0 6px', fontSize: 13, fontWeight: 700 }}>Terreno</h3>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <tbody>
          {fila('Proyecto', String(p.projectId ?? i.proyecto))}
          {fila('Ubicación', `UV ${i.uv || '-'} · Manzano ${i.mzn || '-'} · Lote ${i.lote || '-'}`)}
          {fila('Superficie', `${formatNum(i.superficie)} m²`)}
          {i.categoria && i.categoria !== 'ESTÁNDAR' ? fila('Categoría', i.categoria) : null}
        </tbody>
      </table>
      <h3 style={{ margin: '18px 0 6px', fontSize: 13, fontWeight: 700 }}>Condiciones</h3>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <tbody>
          {fila('Precio de lista', `US$ ${formatMoney(p.precioLista)}`)}
          {fila(`Descuento (${formatPct(p.descuentoAplicadoPct)} %)`, `− US$ ${formatMoney(p.ahorro)}`)}
          {fila('Precio promocional', `US$ ${formatMoney(p.precioFinal)}   (Bs ${formatMoney(p.precioFinalBs)})`, true)}
          {credito && q.cuota && (
            <>
              {fila(`Cuota inicial (${formatPct(p.inicialPct)} %)`, `US$ ${formatMoney(p.inicialMonto)}   (Bs ${formatMoney(p.inicialMontoBs)})`, true)}
              {fila('Saldo financiado', `US$ ${formatMoney(p.saldoFinanciar)}`)}
              {fila(`Cuota mensual · ${q.plazo} ${q.plazo === 1 ? 'año' : 'años'} (${q.cronograma.length} cuotas)`, `US$ ${formatMoney(q.cuota.cuota)}   (Bs ${formatMoney(q.cuotaBs)})`, true)}
              {fila('Primer pago', q.cronograma[0]?.mesLabel ?? '-')}
            </>
          )}
          {!credito && fila('Modalidad', i.diasLiquidacion === 0 ? 'Contado' : i.diasLiquidacion <= 30 ? 'Liquidación hasta 30 días' : 'Liquidación en más de 30 días')}
        </tbody>
      </table>
      <p style={{ marginTop: 14, color: '#334155' }}>
        Tipo de cambio: Bs {formatMoney(q.tc)} por US$ 1 (autorizado el {fechaLegible(q.tcFechaAutorizacion)}). {AVISO_BS}
      </p>
      {q.advertencias.length > 0 && <ul style={{ color: '#92400e' }}>{q.advertencias.map((a) => <li key={a}>{a}</li>)}</ul>}
      <p style={{ marginTop: 18, fontSize: 11, color: '#64748B' }}>
        Condiciones sujetas a disponibilidad del lote y a la vigencia de la campaña. Esta cotización no constituye promesa de rentabilidad ni garantía de valorización.
      </p>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════
// domain/urban/osm.ts
// ══════════════════════════════════════════════════════════════════════
/**
 * Anclas urbanas desde OpenStreetMap (ODbL) vía Overpass API — fuente pública, gratuita y verificable:
 * cada ancla enlaza a su objeto en openstreetmap.org. No se inventa nada: si OSM no tiene el dato, no aparece.
 * Distancia: siempre LINEAL desde el centro del proyecto (no hay fuente de rutas).
 */

export const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter'
];
export const OSM_RADIO_M = 10000;

export function consultaOverpass(c: Coord, radioM = OSM_RADIO_M): string {
  const a = `(around:${radioM},${c[1].toFixed(6)},${c[0].toFixed(6)})`;
  return (
    `[out:json][timeout:40];(` +
    `nwr["amenity"~"^(hospital|clinic|university|college|school|marketplace|bus_station|police|fire_station|townhall)$"]["name"]${a};` +
    `nwr["shop"~"^(supermarket|mall)$"]["name"]${a};` +
    `nwr["leisure"~"^(park|stadium)$"]["name"]${a};` +
    `nwr["aeroway"="aerodrome"]["name"]${a};` +
    `)->.p;.p out center tags;` +
    `way["highway"~"^(motorway|trunk|primary)$"]${a};out tags geom;`
  );
}

interface OsmEl {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  geometry?: Array<{ lat: number; lon: number }>;
  tags?: Record<string, string>;
}

const okCoord = (lng: number, lat: number) =>
  Number.isFinite(lng) && Number.isFinite(lat) && Math.abs(lng) <= 180 && Math.abs(lat) <= 90;

/** Clasificación por etiquetas OSM → categoría y relevancia (1–5). Devuelve null si no aplica. */
export function clasificarOsm(t: Record<string, string>): { categoria: CategoriaAncla; relevancia: number } | null {
  const nombre = (t.name ?? '').trim();
  const generico = /^(plaza|plazuela|parque|rotonda)$/i.test(nombre);
  switch (t.amenity) {
    case 'hospital': return { categoria: 'salud', relevancia: 5 };
    case 'clinic': return { categoria: 'salud', relevancia: 2 };
    case 'university': return { categoria: 'universidad', relevancia: 5 };
    case 'college': return { categoria: 'educacion', relevancia: 3 };
    case 'school': return { categoria: 'educacion', relevancia: 3 };
    case 'marketplace': return { categoria: 'mercado', relevancia: 4 };
    case 'bus_station': return { categoria: 'transporte', relevancia: /terminal/i.test(nombre) ? 5 : 2 };
    case 'police':
    case 'fire_station': return { categoria: 'infraestructura', relevancia: 3 };
    case 'townhall': return { categoria: 'infraestructura', relevancia: 4 };
  }
  if (t.shop === 'mall') return { categoria: 'centro_comercial', relevancia: 5 };
  if (t.shop === 'supermarket') return { categoria: 'supermercado', relevancia: 4 };
  if (t.leisure === 'park') return { categoria: 'parque', relevancia: generico ? 1 : 3 };
  if (t.leisure === 'stadium') return { categoria: 'deporte', relevancia: 4 };
  if (t.aeroway === 'aerodrome') return { categoria: 'transporte', relevancia: 4 };
  if (t.highway === 'motorway' || t.highway === 'trunk') return { categoria: 'carretera', relevancia: 5 };
  if (t.highway === 'primary') return { categoria: 'avenida', relevancia: 4 };
  return null;
}

const claveNombre = (n: string) => n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

const URL_OSM = (e: OsmEl) => `https://www.openstreetmap.org/${e.type}/${e.id}`;

/**
 * Convierte la respuesta de Overpass en un FeatureCollection con el esquema de anclas del sistema
 * (lo valida después `validarAnclas`). Las vías con el mismo nombre se unen en una sola ancla.
 */
export function osmAFeatureCollection(data: unknown, centro: Coord, fechaDatos: string): GeoJSON.FeatureCollection {
  const els = ((data as { elements?: unknown })?.elements ?? []) as OsmEl[];
  const features: GeoJSON.Feature[] = [];
  const vistos = new Map<string, { idx: number; dist: number }>();
  const vias = new Map<string, { cls: { categoria: CategoriaAncla; relevancia: number }; lineas: Coord[][]; ids: OsmEl[]; nombre: string }>();

  for (const e of Array.isArray(els) ? els : []) {
    const t = e?.tags;
    if (!t) continue;
    const cls = clasificarOsm(t);
    if (!cls) continue;
    if (t.highway) {
      const nombre = (t.name || t.ref || '').trim();
      if (!nombre || /^rotonda/i.test(nombre)) continue;
      const linea = (e.geometry ?? []).map((g) => [g.lon, g.lat] as Coord).filter((c) => okCoord(c[0], c[1]));
      if (linea.length < 2) continue;
      const k = claveNombre(nombre);
      const v = vias.get(k) ?? { cls, lineas: [], ids: [], nombre };
      if (cls.relevancia > v.cls.relevancia) v.cls = cls;
      v.lineas.push(linea);
      v.ids.push(e);
      vias.set(k, v);
      continue;
    }
    const lat = e.lat ?? e.center?.lat;
    const lon = e.lon ?? e.center?.lon;
    const nombre = (t.name ?? '').trim();
    if (!nombre || lat === undefined || lon === undefined || !okCoord(lon, lat)) continue;
    const dist = haversineM(centro, [lon, lat]);
    // Duplicados (mismo nombre y categoría): se conserva el más cercano.
    const clave = `${cls.categoria}|${claveNombre(nombre)}`;
    const prev = vistos.get(clave);
    const feature: GeoJSON.Feature = {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [lon, lat] },
      properties: {
        id: `osm-${e.type}-${e.id}`, nombre, categoria: cls.categoria, estado: 'existente',
        fuente: 'OpenStreetMap (ODbL)', url_fuente: URL_OSM(e), fecha_verificacion: fechaDatos,
        relevancia: cls.relevancia,
        descripcion: [t['addr:street'], t.operator].filter(Boolean).join(' · ')
      }
    };
    if (prev) {
      if (dist < prev.dist) { features[prev.idx] = feature; vistos.set(clave, { idx: prev.idx, dist }); }
      continue;
    }
    vistos.set(clave, { idx: features.length, dist });
    features.push(feature);
  }

  for (const v of vias.values()) {
    const nombre = v.nombre;
    const primero = v.ids[0];
    features.push({
      type: 'Feature',
      geometry: { type: 'MultiLineString', coordinates: v.lineas },
      properties: {
        id: `osm-via-${primero.id}`, nombre, categoria: v.cls.categoria, estado: 'existente',
        fuente: 'OpenStreetMap (ODbL)', url_fuente: URL_OSM(primero), fecha_verificacion: fechaDatos,
        relevancia: v.cls.relevancia, descripcion: ''
      }
    });
  }
  return { type: 'FeatureCollection', features };
}

/** Fecha (AAAA-MM-DD) de la base de datos OSM informada por Overpass; si falta, la fecha de consulta. */
export function fechaDeDatosOsm(data: unknown, hoy: string): string {
  const ts = (data as { osm3s?: { timestamp_osm_base?: string } })?.osm3s?.timestamp_osm_base ?? '';
  return /^\d{4}-\d{2}-\d{2}/.test(ts) ? ts.slice(0, 10) : hoy;
}

const CACHE_PREFIX = 'cq-osm-v1:';
const CACHE_TTL = 7 * 24 * 3600 * 1000;

/** Descarga (con caché local de 7 días y servidores alternativos) los datos OSM alrededor de `centro`. */
export async function descargarOsm(centro: Coord, signal?: AbortSignal): Promise<{ data: unknown; desdeCache: boolean }> {
  const clave = CACHE_PREFIX + centro.map((x) => x.toFixed(4)).join(',');
  try {
    const raw = localStorage.getItem(clave);
    if (raw) {
      const c = JSON.parse(raw) as { t: number; data: unknown };
      if (Date.now() - c.t < CACHE_TTL && Array.isArray((c.data as { elements?: unknown })?.elements)) {
        return { data: c.data, desdeCache: true };
      }
    }
  } catch { /* almacenamiento no disponible */ }

  const cuerpo = 'data=' + encodeURIComponent(consultaOverpass(centro));
  let ultimo: unknown = null;
  for (const url of OVERPASS_ENDPOINTS) {
    // Cada servidor tiene 35 s; si no responde se prueba el siguiente.
    const ac = new AbortController();
    const reloj = setTimeout(() => ac.abort(), 35000);
    const cortar = () => ac.abort();
    signal?.addEventListener('abort', cortar);
    try {
      const res = await fetch(url, {
        method: 'POST', body: cuerpo, signal: ac.signal,
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' }
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = JSON.parse(await res.text());
      if (!Array.isArray(data?.elements)) throw new Error('Respuesta inválida');
      try { localStorage.setItem(clave, JSON.stringify({ t: Date.now(), data })); } catch { /* sin espacio */ }
      return { data, desdeCache: false };
    } catch (e) {
      if (signal?.aborted) throw e;
      ultimo = (e as Error)?.name === 'AbortError' ? new Error('tiempo de espera agotado') : e;
    } finally {
      clearTimeout(reloj);
      signal?.removeEventListener('abort', cortar);
    }
  }
  throw new Error('OpenStreetMap no respondió (' + ((ultimo as Error)?.message ?? 'sin conexión') + ').');
}

// ══════════════════════════════════════════════════════════════════════
// features/urban-intelligence/useAnchors.ts
// ══════════════════════════════════════════════════════════════════════
export type EstadoAnclas = 'sin_plano' | 'cargando' | 'ok' | 'vacio' | 'error';
export type OrigenAnclas = 'catalogo' | 'osm';

/**
 * Entorno urbano del proyecto:
 * 1) Catálogo propio verificado en /anclas/<plano>.geojson (si existe, tiene prioridad).
 * 2) Si no hay catálogo: OpenStreetMap (ODbL) alrededor del centro del plano, con caché local de 7 días.
 * Nada se inventa: si ninguna fuente responde, se informa la ausencia.
 */
export function useAnchors(slug: string, centro: Coord | null) {
  const [raw, setRaw] = useState<unknown>(null);
  const [estado, setEstado] = useState<EstadoAnclas>('sin_plano');
  const [origen, setOrigen] = useState<OrigenAnclas | null>(null);
  const [fechaDatos, setFechaDatos] = useState('');
  const [error, setError] = useState('');
  const [intento, setIntento] = useState(0);
  const clave = centro ? centro.map((x) => x.toFixed(5)).join(',') : '';

  useEffect(() => {
    if (!centro) { setEstado('sin_plano'); setRaw(null); return; }
    const ac = new AbortController();
    setEstado('cargando');
    setError('');
    setRaw(null);
    (async () => {
      // 1) catálogo propio
      try {
        const res = await fetch(`/anclas/${encodeURIComponent(slug)}.geojson`, { signal: ac.signal });
        if (res.ok) {
          const txt = await res.text();
          let json: unknown = null;
          try { json = JSON.parse(txt); } catch { json = null; }
          if ((json as { type?: string })?.type === 'FeatureCollection') {
            setRaw(json); setOrigen('catalogo'); setFechaDatos(''); setEstado('ok');
            return;
          }
        }
      } catch (e) {
        if ((e as Error)?.name === 'AbortError') return;
      }
      // 2) OpenStreetMap
      try {
        const r = await descargarOsm(centro, ac.signal);
        if (ac.signal.aborted) return;
        const fecha = fechaDeDatosOsm(r.data, fechaBolivia());
        const fc = osmAFeatureCollection(r.data, centro, fecha);
        setRaw(fc); setOrigen('osm'); setFechaDatos(fecha);
        setEstado(fc.features.length ? 'ok' : 'vacio');
      } catch (e) {
        if ((e as Error)?.name === 'AbortError') return;
        setError((e as Error)?.message || 'Sin conexión con la fuente de datos.');
        setEstado('error');
      }
    })();
    return () => ac.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, clave, intento]);

  const validado = useMemo(
    () => (raw && centro ? validarAnclas(raw, centro) : { anclas: [] as Ancla[], descartadas: [] }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [raw, clave]
  );
  const reintentar = useCallback(() => setIntento((n) => n + 1), []);
  return { estado, origen, fechaDatos, error, anclas: validado.anclas, descartadas: validado.descartadas, reintentar };
}

// ══════════════════════════════════════════════════════════════════════
// features/urban-intelligence/AnchorPanel.tsx
// ══════════════════════════════════════════════════════════════════════
export interface FiltrosEntorno {
  radioKm: number;
  categorias: Set<CategoriaAncla>;
  soloPrincipales: boolean;
}

export function anclasVisibles(anclas: Ancla[], f: FiltrosEntorno): Ancla[] {
  return filtrarAnclas(anclas, { radioKm: f.radioKm, categorias: f.categorias, relevanciaMin: f.soloPrincipales ? 3 : 1 });
}

const iconos = new Map<CategoriaAncla, string>();
const icono = (c: CategoriaAncla) => {
  if (!iconos.has(c)) iconos.set(c, urlIconoCategoria(c));
  return iconos.get(c)!;
};

interface Props_AnchorPanel {
  estado: EstadoAnclas;
  origen: OrigenAnclas | null;
  fechaDatos: string;
  error: string;
  anclas: Ancla[];
  descartadas: number;
  filtros: FiltrosEntorno;
  onFiltros: (f: FiltrosEntorno) => void;
  mostrar: boolean;
  onMostrar: (v: boolean) => void;
  seleccionada: string | null;
  onSeleccionar: (id: string | null) => void;
  onReintentar: () => void;
  proyecto: string;
}

function AnchorPanel(p: Props_AnchorPanel) {
  const [verTodas, setVerTodas] = useState(false);
  const visibles = useMemo(() => anclasVisibles(p.anclas, p.filtros), [p.anclas, p.filtros]);
  const enRadio = useMemo(() => p.anclas.filter((a) => a.distanciaM <= p.filtros.radioKm * 1000 && a.relevancia >= (p.filtros.soloPrincipales ? 3 : 1)), [p.anclas, p.filtros]);
  const conteo = useMemo(() => {
    const m = new Map<CategoriaAncla, number>();
    enRadio.forEach((a) => m.set(a.categoria, (m.get(a.categoria) ?? 0) + 1));
    return m;
  }, [enRadio]);
  const categoriasPresentes = CATEGORIAS_ANCLA.filter((c) => p.anclas.some((a) => a.categoria === c));
  const lista = verTodas ? visibles : visibles.slice(0, 25);

  const alternar = (c: CategoriaAncla) => {
    const s = new Set(p.filtros.categorias);
    if (s.has(c)) s.delete(c); else s.add(c);
    p.onFiltros({ ...p.filtros, categorias: s });
  };

  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-[15px] font-semibold text-[#0B1A2B]"><MapPinned className="w-[18px] h-[18px] text-[#2AA9BA]" />Entorno urbano</h2>
          <p className="text-[12px] text-[#64748B] mt-0.5">Referencias alrededor de {p.proyecto}. Distancias en línea recta desde el centro del proyecto.</p>
        </div>
        <label className="shrink-0 flex items-center gap-2 text-[12.5px] font-semibold text-[#334155] cursor-pointer">
          En el mapa
          <span className="relative inline-flex">
            <input type="checkbox" className="peer sr-only" checked={p.mostrar} onChange={(e) => p.onMostrar(e.target.checked)} />
            <span className="w-10 h-6 rounded-full bg-[#CBD5E1] peer-checked:bg-[#1769E0] transition-colors" />
            <span className="absolute left-0.5 top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-4" />
          </span>
        </label>
      </div>

      {p.estado === 'sin_plano' && <Aviso tono="neutro" titulo="Sin plano del proyecto">Se necesita el plano para ubicar el centro del proyecto y medir distancias.</Aviso>}
      {p.estado === 'cargando' && (
        <div className="space-y-2" aria-label="Cargando entorno urbano">
          <Esqueleto className="h-9" /><Esqueleto className="h-14" /><Esqueleto className="h-14" /><Esqueleto className="h-14" />
        </div>
      )}
      {p.estado === 'error' && (
        <Aviso tono="error" titulo="No se pudo consultar el entorno" accion={<BotonSecundario type="button" onClick={p.onReintentar} className="!h-9"><RefreshCw className="w-4 h-4" />Reintentar</BotonSecundario>}>
          {p.error} No se muestran referencias para no presentar datos no verificados.
        </Aviso>
      )}
      {p.estado === 'vacio' && <Aviso tono="neutro" titulo="Sin referencias registradas">La fuente no registra hospitales, colegios, mercados ni vías principales en un radio de 10 km.</Aviso>}

      {p.estado === 'ok' && (
        <>
          <div role="radiogroup" aria-label="Radio" className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#EEF2F6]">
            {RADIOS_KM.map((r) => (
              <button key={r} type="button" role="radio" aria-checked={p.filtros.radioKm === r} onClick={() => p.onFiltros({ ...p.filtros, radioKm: r })}
                className={`h-9 rounded-[9px] text-[13px] font-semibold cq-num ${p.filtros.radioKm === r ? 'bg-white text-[#0B1A2B] shadow-[0_1px_2px_rgba(15,23,42,.12)]' : 'text-[#64748B]'}`}>
                {r} km
              </button>
            ))}
          </div>

          <div role="radiogroup" aria-label="Relevancia" className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#EEF2F6]">
            {[[true, 'Principales'], [false, 'Todas']].map(([v, t]) => (
              <button key={String(v)} type="button" role="radio" aria-checked={p.filtros.soloPrincipales === v} onClick={() => p.onFiltros({ ...p.filtros, soloPrincipales: v as boolean })}
                className={`h-9 rounded-[9px] text-[13px] font-semibold ${p.filtros.soloPrincipales === v ? 'bg-white text-[#0B1A2B] shadow-[0_1px_2px_rgba(15,23,42,.12)]' : 'text-[#64748B]'}`}>
                {t as string}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Categorías">
            {categoriasPresentes.map((c) => {
              const on = p.filtros.categorias.has(c);
              const n = conteo.get(c) ?? 0;
              return (
                <button key={c} type="button" onClick={() => alternar(c)} aria-pressed={on}
                  className={`h-9 rounded-full border pl-1 pr-3 flex items-center gap-1.5 text-[12.5px] font-semibold ${on ? 'bg-white border-[#CBD5E1] text-[#0B1A2B]' : 'bg-transparent border-[#E2E8F0] text-[#94A3B8]'}`}>
                  <img src={icono(c)} alt="" className={`w-7 h-7 ${on ? '' : 'opacity-40 grayscale'}`} />
                  {META_CATEGORIA[c].label}
                  <span className="cq-num text-[11px] font-medium text-[#94A3B8]">{n}</span>
                </button>
              );
            })}
          </div>

          <div className="text-[12px] text-[#64748B]">{visibles.length} {visibles.length === 1 ? 'referencia' : 'referencias'} en {p.filtros.radioKm} km · ordenadas por relevancia y cercanía</div>

          {visibles.length === 0 ? (
            <Aviso tono="neutro">Ninguna referencia con estos filtros. Amplía el radio o elige “Todas”.</Aviso>
          ) : (
            <ul className="rounded-2xl bg-white border border-[#E2E8F0] divide-y divide-[#F1F5F9] overflow-hidden">
              {lista.map((a) => {
                const sel = p.seleccionada === a.id;
                return (
                  <li key={a.id} className={sel ? 'bg-[#F4F8FF]' : ''}>
                    <button type="button" onClick={() => p.onSeleccionar(sel ? null : a.id)} aria-expanded={sel}
                      className="w-full flex items-center gap-3 px-3 py-2.5 text-left hover:bg-[#F8FAFC]">
                      <img src={icono(a.categoria)} alt="" className="w-8 h-8 shrink-0" />
                      <span className="min-w-0 flex-1">
                        <span className="block text-[13.5px] font-semibold text-[#0B1A2B] truncate">{a.nombre}</span>
                        <span className="block text-[11.5px] text-[#64748B] truncate">{META_CATEGORIA[a.categoria].label}{a.estado !== 'existente' ? ' · en proyecto' : ''}</span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="block cq-num text-[13.5px] font-semibold text-[#0B1A2B]">{formatearDistancia(a.distanciaM)}</span>
                        <span className="block text-[10.5px] text-[#94A3B8]">{a.tipoDistancia === 'ruta' ? 'por ruta' : 'lineal'}</span>
                      </span>
                    </button>
                    {sel && (
                      <div className="px-3 pb-3 pl-14 text-[12px] text-[#475569] space-y-1 cq-aparecer">
                        {a.descripcion && <p>{a.descripcion}</p>}
                        <p className="cq-num">Coordenadas: {a.coord[1].toFixed(5)}, {a.coord[0].toFixed(5)}</p>
                        <p>Distancia {a.tipoDistancia === 'ruta' ? 'por ruta' : 'en línea recta (no es recorrido vial)'}: <b>{formatearDistancia(a.distanciaM)}</b>{a.tiempoMin !== null ? ` · ${Math.round(a.tiempoMin)} min` : ''}</p>
                        <p>
                          Fuente: {a.urlFuente ? (
                            <a href={a.urlFuente} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-[#1769E0] hover:underline">{a.fuente}<ExternalLink className="w-3 h-3" /></a>
                          ) : a.fuente} · {p.origen === 'osm' ? 'datos al' : 'verificado el'} {fechaLegible(a.fechaVerificacion)}
                        </p>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {visibles.length > 25 && (
            <button type="button" onClick={() => setVerTodas((v) => !v)} className="w-full h-10 rounded-xl text-[13px] font-semibold text-[#1769E0] hover:bg-[#EFF5FF]">
              {verTodas ? 'Mostrar menos' : `Ver las ${visibles.length} referencias`}
            </button>
          )}
          {p.descartadas > 0 && <p className="text-[11.5px] text-[#9A5B06]">{p.descartadas} registro(s) se descartaron por datos incompletos.</p>}
          <p className="text-[11px] leading-relaxed text-[#94A3B8]">
            {p.origen === 'osm'
              ? <>Fuente: OpenStreetMap (ODbL), base colaborativa pública; cada referencia enlaza a su registro. Datos al {fechaLegible(p.fechaDatos)}. </>
              : <>Fuente: catálogo verificado del proyecto. </>}
            Información referencial: no constituye promesa de rentabilidad, valorización ni plazos de obras.
          </p>
        </>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════
// hooks/useMediaQuery.ts
// ══════════════════════════════════════════════════════════════════════
export function useMediaQuery(query: string): boolean {
  const [match, setMatch] = useState(() => (typeof window !== 'undefined' ? window.matchMedia(query).matches : false));
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setMatch(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return match;
}

// ══════════════════════════════════════════════════════════════════════
// styles/global.tsx
// ══════════════════════════════════════════════════════════════════════
/**
 * Estilos globales indispensables. Corrigen la CAUSA de la franja vacía lateral: la plantilla de Vite deja en
 * index.css `body { display:flex; place-items:center; min-width:320px }` (y a veces `#root { max-width:1280px;
 * margin:0 auto; padding:2rem; text-align:center }` en App.css). Con body en flex, #root se encoge al ancho de su
 * contenido. Aquí se restablece el flujo normal y #root ocupa el 100 % del ancho y de la altura dinámica.
 */
export const CSS_GLOBAL = `
*, *::before, *::after { box-sizing: border-box; }
html, body { margin: 0; padding: 0; width: 100%; height: 100%; }
:root { color-scheme: light; background-color: ${C.noche}; color: ${C.tinta}; font-family: ${FUENTE_UI}; }
html {
  -webkit-tap-highlight-color: transparent;
  -webkit-text-size-adjust: 100%;
  overscroll-behavior: none;
  background: ${C.noche};
  color-scheme: light;
}
body {
  display: block !important;
  place-items: initial !important;
  min-width: 0 !important;
  min-height: 0 !important;
  overscroll-behavior: none;
  font-family: ${FUENTE_UI};
  color: ${C.tinta};
  background: ${C.noche};
  -webkit-font-smoothing: antialiased;
  text-rendering: optimizeLegibility;
}
#root {
  width: 100% !important;
  max-width: none !important;
  height: 100vh; height: 100dvh;
  margin: 0 !important;
  padding: 0 !important;
  text-align: left !important;
  display: block;
}
/* Neutraliza estilos de la plantilla de Vite sobre etiquetas (los utilitarios de Tailwind siguen mandando). */
button { font-family: inherit; font-size: inherit; color: inherit; background-color: transparent; border-radius: 0; border-width: 0; border-style: solid; padding: 0; cursor: pointer; }
a { color: inherit; font-weight: inherit; text-decoration: inherit; }
h1, h2, h3, h4, p { margin: 0; font-size: inherit; line-height: inherit; font-weight: inherit; }
input, select, textarea { font-family: inherit; }
/* iOS/Android: 16 px mínimo en campos para evitar el zoom automático */
input, textarea, select { font-size: 16px; }
@media (min-width: 1024px) and (pointer: fine) { input, textarea, select { font-size: 14px; } }
button, a, [role="button"], label, select, summary { touch-action: manipulation; }
button, [role="button"] { user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
button { transition: background-color 140ms, border-color 140ms, color 140ms, transform 110ms cubic-bezier(.23,1,.32,1), opacity 140ms; }
button:active:not(:disabled) { transform: scale(0.98); }
:focus:not(:focus-visible) { outline: none; }
:focus-visible { outline: 2px solid ${C.azul}; outline-offset: 2px; }
.cq-num { font-variant-numeric: tabular-nums; letter-spacing: -0.01em; }
.cq-scroll { overscroll-behavior: contain; -webkit-overflow-scrolling: touch; scrollbar-width: thin; scrollbar-color: #CBD5E1 transparent; }
.cq-scroll::-webkit-scrollbar { width: 8px; }
.cq-scroll::-webkit-scrollbar-thumb { background: #CBD5E1; border-radius: 8px; border: 2px solid transparent; background-clip: content-box; }
.cq-safe-t { padding-top: env(safe-area-inset-top, 0px); }
.cq-safe-b { padding-bottom: env(safe-area-inset-bottom, 0px); }
.cq-noscroll::-webkit-scrollbar { display: none; } .cq-noscroll { scrollbar-width: none; }
input[type=number]::-webkit-inner-spin-button, input[type=number]::-webkit-outer-spin-button { -webkit-appearance: none; margin: 0; }
/* MapLibre */
.maplibregl-map { font-family: ${FUENTE_UI}; }
.maplibregl-ctrl-attrib { font-size: 10px; background: rgba(248,250,252,.78) !important; }
.maplibregl-ctrl-attrib a { color: #334155 !important; }
.cq-mapa-movil .maplibregl-ctrl-bottom-left, .cq-mapa-movil .maplibregl-ctrl-bottom-right { bottom: var(--cq-hoja, 0px); transition: bottom 260ms cubic-bezier(.22,1,.36,1); }
@keyframes cq-pulso { 0% { transform: scale(.6); opacity: .7 } 100% { transform: scale(2.2); opacity: 0 } }
@keyframes cq-aparecer { from { opacity: 0; transform: translateY(4px) } to { opacity: 1; transform: none } }
.cq-aparecer { animation: cq-aparecer 180ms cubic-bezier(.22,1,.36,1); }
@keyframes cq-shimmer { 0% { background-position: -200px 0 } 100% { background-position: 200px 0 } }
.cq-esqueleto { background: linear-gradient(90deg,#EEF2F6 0,#F8FAFC 50%,#EEF2F6 100%); background-size: 400px 100%; animation: cq-shimmer 1.2s infinite linear; border-radius: 10px; }
/* Impresión: solo la hoja de cotización */
.cq-print { display: none; }
@media print {
  html, body, #root { height: auto !important; overflow: visible !important; background: #fff !important; }
  body * { visibility: hidden !important; }
  .cq-print, .cq-print * { visibility: visible !important; }
  .cq-print { display: block !important; position: absolute; inset: 0; background: #fff; color: #0f172a; padding: 0; }
  @page { margin: 14mm; }
}
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: .01ms !important; transition-duration: .01ms !important; scroll-behavior: auto !important; }
}
`;

/** Elimina las reglas de la plantilla de Vite que rompen el diseño (si el navegador lo permite). */
function neutralizarPlantillaVite() {
  for (const hoja of Array.from(document.styleSheets)) {
    if ((hoja.ownerNode as Element | null)?.id === 'cq-estilos') continue;
    let reglas: CSSRuleList;
    try { reglas = hoja.cssRules; } catch { continue; }
    for (let i = reglas.length - 1; i >= 0; i--) {
      const r = reglas[i] as CSSStyleRule;
      const sel = r.selectorText ?? '';
      const css = r.style?.cssText ?? '';
      const esPlantilla =
        (sel === 'body' && /place-items/.test(css)) ||
        (sel === '#root' && /max-width/.test(css)) ||
        (/^(button|button:hover|a|a:hover)$/.test(sel) && /(646cff|100, 108, 255|1a1a1a|26, 26, 26|f9f9f9|249, 249, 249|535bf2)/i.test(css)) ||
        (/^button:focus/.test(sel) && /focus-ring-color|auto/.test(css));
      if (esPlantilla) {
        try { hoja.deleteRule(i); } catch { /* hoja de solo lectura */ }
      }
    }
  }
}

export function EstilosGlobales() {
  useEffect(() => {
    document.title = 'Celina Quantum';
    neutralizarPlantillaVite();
    if (!document.getElementById('cq-fuente')) {
      const link = document.createElement('link');
      link.id = 'cq-fuente';
      link.rel = 'stylesheet';
      link.href = 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap';
      document.head.appendChild(link);
    }
    const vp = document.querySelector('meta[name="viewport"]');
    if (vp && !/viewport-fit=cover/.test(vp.getAttribute('content') || '')) {
      vp.setAttribute('content', 'width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content');
    }
    let tema = document.querySelector('meta[name="theme-color"]');
    if (!tema) {
      tema = document.createElement('meta');
      tema.setAttribute('name', 'theme-color');
      document.head.appendChild(tema);
    }
    tema.setAttribute('content', C.noche);
  }, []);
  return <style id="cq-estilos">{CSS_GLOBAL}</style>;
}

// ══════════════════════════════════════════════════════════════════════
// App.tsx
// ══════════════════════════════════════════════════════════════════════
type Pestana = 'buscar' | 'cotizar' | 'entorno';
const PESTANAS: Array<[Pestana, string, typeof Search]> = [['buscar', 'Buscar', Search], ['cotizar', 'Cotizar', Calculator], ['entorno', 'Entorno', Compass]];

export default function App() {
  const [rol, setRol] = useState<Rol | null>(null);
  return (
    <>
      <EstilosGlobales />
      {rol ? <Principal rol={rol} onSalir={() => { cerrarSesion(rol); setRol(null); }} /> : <LoginScreen onLogin={setRol} />}
    </>
  );
}

function Principal({ rol, onSalir }: { rol: Rol; onSalir: () => void }) {
  const c = useCotizador(rol);
  const escritorio = useMediaQuery('(min-width: 1024px)');
  const [pestana, setPestana] = useState<Pestana>('cotizar');
  const [paso, setPaso] = useState<Paso>(1);
  const [snap, setSnap] = useState<Snap>('compacto');
  const [altoHoja, setAltoHoja] = useState(118);
  const [altoMain, setAltoMain] = useState(600);
  const [colapsado, setColapsado] = useState(false);
  const [aviso, setAviso] = useState('');
  const [centro, setCentro] = useState<Coord | null>(null);
  const [mostrarAnclas, setMostrarAnclas] = useState(true);
  const [filtros, setFiltros] = useState<FiltrosEntorno>({ radioKm: 5, categorias: new Set<CategoriaAncla>(CATEGORIAS_ANCLA), soloPrincipales: true });
  const [anclaSel, setAnclaSel] = useState<string | null>(null);
  const [modal, setModal] = useState<'' | 'proyecto' | 'menu'>('');
  const [pendiente, setPendiente] = useState<{ opcion: string; loteId: string } | null>(null);
  const [enfocar, setEnfocar] = useState(0);
  const [ubicable, setUbicable] = useState(false);
  const mainRef = useRef<HTMLElement>(null);

  const nombreProyecto = c.proyecto === 'OTRO' ? c.proyectoPersonalizado || 'Proyecto' : c.proyecto;
  const slug = useMemo(() => archivoPlano(c.canon ?? nombreProyecto).replace(/^\//, '').replace(/\.geojson$/i, ''), [c.canon, nombreProyecto]);
  const entorno = useAnchors(decodeURIComponent(slug), centro);
  const anclasMapa = useMemo(() => (mostrarAnclas ? anclasVisibles(entorno.anclas, filtros) : []), [mostrarAnclas, entorno.anclas, filtros]);

  useEffect(() => { setAnclaSel(null); setPaso(1); }, [c.canon]);
  useEffect(() => { if (escritorio) setModal(''); }, [escritorio]);

  // Alto disponible del área principal (para la hoja inferior)
  useEffect(() => {
    const el = mainRef.current;
    if (!el) return;
    const medir = () => setAltoMain(el.clientHeight);
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, [escritorio]);

  const avisar = useCallback((m: string) => setAviso(m), []);
  const cerrarAviso = useCallback(() => setAviso(''), []);
  const abrirPanel = useCallback(() => {
    if (escritorio) setColapsado(false);
    else setSnap((s) => (s === 'compacto' ? 'intermedio' : s));
  }, [escritorio]);

  // Desde el mapa: en móvil la hoja queda compacta (el resumen muestra el lote) para no tapar su ubicación.
  const elegirLote = useCallback((l: LoteData) => {
    if (!c.esAdmin && !esCotizable(l.estado)) { setAviso('Lote no disponible.'); return; }
    c.seleccionarLote(l);
    setPestana('cotizar');
    setPaso(1);
    setEnfocar((n) => n + 1);
    if (escritorio) setColapsado(false);
    else setSnap('compacto');
  }, [c, escritorio]);

  const elegirDeBusqueda = useCallback((x: Candidato) => {
    setPestana('cotizar');
    setPaso(1);
    if (x.opcion === c.proyecto) {
      const l = c.lotesVisibles.find((y) => y.id === x.lote.id);
      if (l) { c.seleccionarLote(l); setEnfocar((n) => n + 1); return; }
    }
    if (x.opcion !== c.proyecto) c.setProyecto(x.opcion);
    setPendiente({ opcion: x.opcion, loteId: x.lote.id });
  }, [c]);

  useEffect(() => {
    if (!pendiente || c.proyecto !== pendiente.opcion) return;
    const l = c.lotesVisibles.find((x) => x.id === pendiente.loteId);
    if (l) { c.seleccionarLote(l); setPendiente(null); setEnfocar((n) => n + 1); }
    else if (c.inv.estado === 'listo' || c.inv.estado === 'error') { setPendiente(null); setAviso('El lote ya no figura en el inventario actualizado.'); }
  }, [pendiente, c]);

  const elegirAncla = useCallback((id: string | null) => {
    setAnclaSel(id);
    if (id) { setPestana('entorno'); abrirPanel(); }
  }, [abrirPanel]);

  const verEnMapa = () => {
    setEnfocar((n) => n + 1);
    if (!escritorio) setSnap('compacto');
  };

  const cambiarPestana = (t: Pestana) => {
    setPestana(t);
    if (!escritorio && snap === 'compacto') setSnap('intermedio');
  };

  const disponibles = c.lotesVisibles.length;
  const resumen = c.loteActual
    ? `UV ${c.loteActual.uv} · Mz ${c.loteActual.mzn} · Lote ${c.loteActual.lote} · ${formatNum(c.loteActual.superficie)} m² · US$ ${formatMoney(c.loteActual.superficie * c.loteActual.precio)}`
    : c.inv.estado === 'cargando' ? 'Cargando inventario…'
      : `${disponibles.toLocaleString('es-BO')} lotes ${c.esAdmin ? 'en inventario' : 'disponibles'} · ${nombreProyecto}`;

  const pestanas = (
    <div role="tablist" aria-label="Secciones" className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#EEF2F6]">
      {PESTANAS.map(([id, texto, Icono]) => (
        <button key={id} type="button" role="tab" aria-selected={pestana === id} onClick={() => cambiarPestana(id)}
          className={`h-10 rounded-[9px] text-[13.5px] font-semibold flex items-center justify-center gap-1.5 ${pestana === id ? 'bg-white text-[#0B1A2B] shadow-[0_1px_2px_rgba(15,23,42,.12)]' : 'text-[#64748B] hover:text-[#0B1A2B]'}`}>
          <Icono className="w-4 h-4" />{texto}
        </button>
      ))}
    </div>
  );

  const contenido = (
    <div className="py-1">
      {pestana === 'cotizar' && <CotizadorPasos c={c} paso={paso} setPaso={setPaso} onAviso={avisar} onVerMapa={verEnMapa} ubicable={ubicable} />}
      {pestana === 'buscar' && <SearchPanel c={c} onElegir={elegirDeBusqueda} />}
      {pestana === 'entorno' && (
        <AnchorPanel
          estado={entorno.estado} origen={entorno.origen} fechaDatos={entorno.fechaDatos} error={entorno.error}
          anclas={entorno.anclas} descartadas={entorno.descartadas.length}
          filtros={filtros} onFiltros={setFiltros} mostrar={mostrarAnclas} onMostrar={setMostrarAnclas}
          seleccionada={anclaSel} onSeleccionar={elegirAncla} onReintentar={entorno.reintentar} proyecto={nombreProyecto}
        />
      )}
    </div>
  );

  const mapa = (
    <MapView
      key={c.canon ?? nombreProyecto}
      proyecto={c.canon ?? nombreProyecto}
      etiquetaProyecto={nombreProyecto}
      lotes={c.lotesProyecto}
      lotesBusqueda={c.lotesVisibles}
      esAdmin={c.esAdmin}
      inventarioReferencial={c.desactualizado || c.inv.degradado || c.inv.estado !== 'listo'}
      loteSel={c.loteActual}
      onSeleccionarLote={elegirLote}
      onAviso={avisar}
      onCentro={setCentro}
      anclas={anclasMapa}
      mostrarAnclas={mostrarAnclas}
      anclaSelId={anclaSel}
      onSeleccionarAncla={elegirAncla}
      movil={!escritorio}
      altoHoja={escritorio ? 0 : altoHoja}
      panelColapsado={colapsado}
      onAlternarPanel={() => setColapsado((v) => !v)}
      enfocar={enfocar}
      onUbicable={setUbicable}
    />
  );

  return (
    <div className="w-full h-full min-w-0 flex flex-col bg-[#071523] text-[#0B1A2B]">
      {escritorio
        ? <HeaderEscritorio c={c} rol={rol} onSalir={onSalir} />
        : <HeaderMovil c={c} onProyecto={() => setModal('proyecto')} onMenu={() => setModal('menu')} />}
      <Toast mensaje={aviso} onCerrar={cerrarAviso} movil={!escritorio} />

      <main ref={mainRef} className="relative flex-1 min-h-0 min-w-0 flex">
        <div className="relative flex-1 min-w-0 h-full">{mapa}</div>
        {escritorio ? (
          !colapsado && (
            <aside aria-label="Panel comercial" className="shrink-0 h-full flex flex-col bg-[#F8FAFC] border-l border-[#0B1A2B]/10"
              style={{ width: 'clamp(380px, 30vw, 540px)' }}>
              <div className="shrink-0 px-4 pt-3 pb-2">{pestanas}</div>
              <div className="flex-1 min-h-0 overflow-y-auto cq-scroll px-4 pb-6">{contenido}</div>
            </aside>
          )
        ) : (
          <BottomSheet snap={snap} onSnap={setSnap} altoDisponible={altoMain} onAlto={setAltoHoja} barra={pestanas} resumen={resumen}>
            {contenido}
          </BottomSheet>
        )}
      </main>

      {modal === 'proyecto' && <SelectorProyectoMovil c={c} onCerrar={() => setModal('')} />}
      {modal === 'menu' && (
        <HojaModal titulo="Cuenta y configuración" onCerrar={() => setModal('')}>
          <MenuConfiguracion c={c} rol={rol} onSalir={onSalir} compacto />
        </HojaModal>
      )}
      {c.quotation && <PrintSheet q={c.quotation} />}
    </div>
  );
}
