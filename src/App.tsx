// ════════════════════════════════════════════════════════════════════════════
// CELINA QUANTUM 4.0 · INTELLIGENCE EDITION — archivo único (reemplaza src/App.tsx)
// Generado el 18/12/2026 a partir de la versión modular, verificada con tsc, build y pruebas.
//
// Dependencias: las mismas de v3.0 (react, react-map-gl 7 /maplibre, maplibre-gl 4, lucide-react, Tailwind).
// Conserva: API simulador.data-gc.net, /lotes.json (+ respaldo GitHub) y los planos GeoJSON de public/.
// Los estilos globales y la fuente se inyectan desde este mismo archivo (no hace falta tocar index.css).
//
// AJUSTES COMERCIALES → sección "config/commercial.ts" (tipo de cambio, campañas, proyectos excluidos).
// ACCESO: las claves de v3.0 ya no están en texto plano (hash PBKDF2), pero sigue siendo verificación en el
// navegador: NO es seguridad real. Rotar las claves al migrar a un servidor (VITE_AUTH_MODE=server).
// ════════════════════════════════════════════════════════════════════════════
import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import MapGL, { GeolocateControl, Layer, type LayerProps, type MapLayerMouseEvent, type MapRef, NavigationControl, Source } from 'react-map-gl/maplibre';
import maplibregl from 'maplibre-gl';
import { AlertCircle, Calculator, Calendar, CheckCircle2, ChevronDown, Compass, Crosshair, Database, Edit2, Eye, FileText, Info, Landmark, Layers, Link2, Loader2, Lock, LogOut, MapPin, Maximize, Minimize, Printer, RefreshCw, RotateCcw, Ruler, Search, Send, Server, ShieldAlert, ShieldCheck, SlidersHorizontal, Sparkles, Tag, Unlock, X } from 'lucide-react';
import 'maplibre-gl/dist/maplibre-gl.css';


// ══════════════════════════════════════════════════════════════════════
// Entorno y estilos globales (antes en index.css)
// ══════════════════════════════════════════════════════════════════════
const ENV: { VITE_AUTH_MODE?: string; VITE_AUDIT_ENDPOINT?: string } =
  ((import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {});

const CSS_GLOBAL = `html {
  -webkit-tap-highlight-color: transparent;
  -webkit-text-size-adjust: 100%;
  overscroll-behavior: none;
  background: #050d18;
}
body {
  margin: 0;
  font-family: "Plus Jakarta Sans", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  color: #0f172a;
  background: #050d18;
  overscroll-behavior: none;
  -webkit-font-smoothing: antialiased;
}
/* iOS: 16 px mínimo para evitar zoom al enfocar */
input, textarea, select { font-size: 16px; }
@media (min-width: 1024px) and (pointer: fine) { input, textarea, select { font-size: 14px; } }

button, a, [role="button"], label, select, summary { touch-action: manipulation; }
button, [role="button"] { user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
button:active:not(:disabled) { transform: scale(0.98); }
button { transition: transform 100ms cubic-bezier(0.23, 1, 0.32, 1), background-color 120ms, border-color 120ms, color 120ms; }

:focus-visible { outline: 2px solid #2f6bff; outline-offset: 2px; }

.num { font-variant-numeric: tabular-nums; }
.safe-b { padding-bottom: env(safe-area-inset-bottom, 0px); }
.safe-t { padding-top: env(safe-area-inset-top, 0px); }
.scroll-contain { overscroll-behavior: contain; -webkit-overflow-scrolling: touch; }

.maplibregl-ctrl-bottom-right { margin-bottom: 8px; }
.maplibregl-ctrl-group { border-radius: 12px !important; overflow: hidden; }

/* ───────── Impresión: solo la hoja de cotización ───────── */
.print-only { display: none; }
@media print {
  body * { visibility: hidden !important; }
  .print-only, .print-only * { visibility: visible !important; }
  .print-only { display: block !important; position: absolute; inset: 0; background: #fff; color: #0f172a; padding: 24px; }
  @page { margin: 12mm; }
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; scroll-behavior: auto !important; }
}

.h-dvh { height: 100vh; height: 100dvh; }`;

function EstilosGlobales() {
  useEffect(() => {
    if (!document.getElementById('cq-fuente')) {
      const link = document.createElement('link');
      link.id = 'cq-fuente';
      link.rel = 'stylesheet';
      link.href = 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap';
      document.head.appendChild(link);
    }
    const meta = document.querySelector('meta[name="viewport"]');
    if (meta && !/viewport-fit=cover/.test(meta.getAttribute('content') || '')) {
      meta.setAttribute('content', (meta.getAttribute('content') || 'width=device-width, initial-scale=1') + ', viewport-fit=cover');
    }
  }, []);
  return <style>{CSS_GLOBAL}</style>;
}

// ══════════════════════════════════════════════════════════════════════
// config/maps.ts
// ══════════════════════════════════════════════════════════════════════
// Configuración cartográfica. Cambiar aquí la fuente satelital NO requiere tocar componentes.
export const ESTILO_BASE = 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json';

/** Estilo mínimo local: se usa si el estilo vectorial remoto no carga (tolerancia a fallos). */
export const ESTILO_RESPALDO = {
  version: 8 as const,
  sources: {},
  glyphs: 'https://basemaps.cartocdn.com/fonts/{fontstack}/{range}.pbf',
  layers: [{ id: 'fondo', type: 'background' as const, paint: { 'background-color': '#0a1626' } }]
};

export const FUENTE_TEXTO = ['Open Sans Regular'];

export interface FuenteSatelital {
  id: string;
  nombre: string;
  tiles: string[];
  maxzoom: number;
  attribution: string;
  /** Nota de licencia para el informe/UI de administración. */
  nota: string;
}

export const FUENTES_SATELITALES: Record<string, FuenteSatelital> = {
  // Fuente usada por v3.0 (se mantiene para no cambiar el comportamiento sin autorización).
  'google-no-oficial': {
    id: 'google-no-oficial',
    nombre: 'Google (endpoint no documentado)',
    tiles: ['https://mt1.google.com/vt/lyrs=s&x={x}&y={y}&z={z}'],
    maxzoom: 20,
    attribution: 'Imágenes © Google',
    nota: 'Endpoint no documentado de Google: la política de Map Tiles API exige acuerdo con Google. Riesgo de licencia/bloqueo.'
  },
  'esri-world-imagery': {
    id: 'esri-world-imagery',
    nombre: 'Esri World Imagery',
    tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
    maxzoom: 19,
    attribution: 'Imágenes © Esri, Maxar, Earthstar Geographics y la comunidad GIS',
    nota: 'El uso comercial requiere licencia/suscripción de Esri. No activar sin autorización.'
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
  'URUBÓ NORTE': ['CELINA URUBO DEL NORTE', 'URUBO NORTE'],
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
  'PRADERAS DEL NORTE': ['PRADERAS DEL NORTE', 'CELINA PRADERAS DEL NORTE'],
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
}

export type InventorySource = 'api' | 'local' | 'github';

export interface InventorySnapshot {
  proyecto: string;
  lotes: LoteData[];
  source: InventorySource;
  /** Epoch ms en que se obtuvo el dato. */
  fetchedAt: number;
  /** 'conteo_api': la API no trae estado por lote, pero su conteo de lotes_libres coincide con las filas devueltas. */
  estadoOrigen?: 'campo' | 'conteo_api';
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
  uv: ['uv', 'unidad', 'unidadvecinal'],
  mzn: ['mzn', 'mz', 'manzano', 'manzana'],
  lote: ['lote', 'lot', 'nrolote', 'nlote', 'nro_lote']
};
const TEXTO = ['name', 'text', 'descripcion', 'label', 'etiqueta'];

const buscar = (props: Record<string, unknown>, claves: string[]): string | undefined => {
  for (const [k, v] of Object.entries(props)) {
    if (claves.includes(k.trim().toLowerCase()) && String(v ?? '').trim() !== '') return norm(v);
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
      if (lt) return { uv: uv && norm(uv), mzn: mz && norm(mz), lote: norm(lt) };
    }
  }
  return id.lote ? id : null;
}

/** Devuelve el lote del inventario solo si la coincidencia es única e inequívoca. */
export function emparejarLote(id: IdentidadLote | null, lotes: LoteData[]): LoteData | null {
  if (!id?.lote) return null;
  const c = lotes.filter(
    (l) =>
      norm(l.lote) === id.lote &&
      (!id.uv || norm(l.uv) === id.uv) &&
      (!id.mzn || norm(l.mzn) === id.mzn)
  );
  return c.length === 1 ? c[0] : null;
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
  const features = plano.features.map((f) => {
    const lote = emparejarLote(identidadDeFeature(f.properties as Record<string, unknown>), lotes);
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
    default: return [];
  }
}

/** Punto de la geometría más cercano al proyecto (los puntos son ellos mismos). */
export function puntoRepresentativo(g: GeoJSON.Geometry, centro: Coord): Coord | null {
  const vs = vertices(g).filter(validCoord);
  if (!vs.length) return null;
  if (g.type === 'Point') return vs[0];
  if (g.type === 'Polygon') {
    const sum = vs.reduce((a, c) => [a[0] + c[0], a[1] + c[1]], [0, 0]);
    return [sum[0] / vs.length, sum[1] / vs.length];
  }
  return vs.reduce((best, c) => (haversineM(c, centro) < haversineM(best, centro) ? c : best), vs[0]);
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
}

/** Filtra por radio y categoría; ordena por jerarquía (relevancia desc., luego cercanía). */
export function filtrarAnclas(anclas: Ancla[], f: FiltroAnclas): Ancla[] {
  return anclas
    .filter((a) => a.distanciaM <= f.radioKm * 1000 && f.categorias.has(a.categoria))
    .sort((a, b) => b.relevancia - a.relevancia || a.distanciaM - b.distanciaM);
}

export const formatearDistancia = (m: number): string =>
  m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(m < 10000 ? 1 : 0)} km`;

export const urlAnclas = (slugArchivoPlano: string) => `/anclas/${slugArchivoPlano}.geojson`;

// ══════════════════════════════════════════════════════════════════════
// features/maps/mapUtils.ts
// ══════════════════════════════════════════════════════════════════════
export type BBox = [[number, number], [number, number]];

/** Recorre todas las coordenadas de una geometría GeoJSON y valida que sean WGS84. */
export function bboxDeColeccion(data: GeoJSON.FeatureCollection): BBox {
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
  const visit = (c: unknown): void => {
    if (!Array.isArray(c)) return;
    if (typeof c[0] === 'number' && typeof c[1] === 'number') {
      const [lng, lat] = c as [number, number];
      if (!Number.isFinite(lng) || !Number.isFinite(lat) || Math.abs(lng) > 180 || Math.abs(lat) > 90) {
        throw new Error('El plano debe usar coordenadas WGS84 en longitud y latitud.');
      }
      w = Math.min(w, lng); e = Math.max(e, lng); s = Math.min(s, lat); n = Math.max(n, lat);
    } else c.forEach(visit);
  };
  const geom = (g: GeoJSON.Geometry | null | undefined): void => {
    if (!g) return;
    if (g.type === 'GeometryCollection') g.geometries.forEach(geom);
    else visit((g as { coordinates?: unknown }).coordinates);
  };
  data.features.forEach((f) => geom(f.geometry));
  if (!Number.isFinite(w)) throw new Error('El plano no contiene geometrías visibles.');
  return [[w, s], [e, n]];
}

export const centroDeBBox = (b: BBox): Coord => [(b[0][0] + b[1][0]) / 2, (b[0][1] + b[1][1]) / 2];

export function bboxDeFeature(f: GeoJSON.Feature): BBox | null {
  try {
    return bboxDeColeccion({ type: 'FeatureCollection', features: [f] });
  } catch {
    return null;
  }
}

/** Polígono aproximado (64 lados) de un círculo geodésico de `km` kilómetros. */
export function circuloGeo(centro: Coord, km: number, pasos = 64): GeoJSON.Feature<GeoJSON.Polygon> {
  const R = 6371.0088;
  const lat = (centro[1] * Math.PI) / 180;
  const lng = (centro[0] * Math.PI) / 180;
  const d = km / R;
  const ring: Coord[] = [];
  for (let i = 0; i <= pasos; i++) {
    const brg = (2 * Math.PI * i) / pasos;
    const la = Math.asin(Math.sin(lat) * Math.cos(d) + Math.cos(lat) * Math.sin(d) * Math.cos(brg));
    const lo = lng + Math.atan2(Math.sin(brg) * Math.sin(d) * Math.cos(lat), Math.cos(d) - Math.sin(lat) * Math.sin(la));
    ring.push([(lo * 180) / Math.PI, (la * 180) / Math.PI]);
  }
  return { type: 'Feature', properties: { km }, geometry: { type: 'Polygon', coordinates: [ring] } };
}

/** Icono de categoría dibujado en canvas (sin depender de sprites ni glifos). */
export function iconoAncla(cat: CategoriaAncla, estado: EstadoAncla, size = 48): ImageData | null {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const meta = META_CATEGORIA[cat];
  const r = size / 2 - 5;
  const cx = size / 2;
  ctx.beginPath();
  ctx.arc(cx, cx, r, 0, Math.PI * 2);
  if (estado === 'anunciado') {
    ctx.fillStyle = '#0b1b2e';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = meta.color;
    ctx.setLineDash([5, 4]);
    ctx.stroke();
  } else {
    ctx.fillStyle = meta.color;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = estado === 'en_construccion' ? '#fbbf24' : '#ffffff';
    if (estado === 'en_construccion') ctx.setLineDash([6, 3]);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.fillStyle = estado === 'anunciado' ? meta.color : '#06121f';
  ctx.font = `800 ${Math.round(size * 0.42)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(meta.sigla, cx, cx + 1);
  return ctx.getImageData(0, 0, size, size);
}

// ══════════════════════════════════════════════════════════════════════
// features/maps/MapView.tsx
// ══════════════════════════════════════════════════════════════════════
interface Props_MapView {
  proyecto: string;
  lotes: LoteData[];
  esDisponible: (estado: string) => boolean;
  loteSeleccionadoId: string | null;
  onSeleccionarLote: (l: LoteData) => void;
  onAviso: (msg: string) => void;
  onCentro: (c: Coord | null) => void;
  anclas: Ancla[];
  mostrarAnclas: boolean;
  onToggleAnclas: () => void;
  radioKm: number;
  anclaSeleccionadaId: string | null;
  anclasConectadas: ReadonlySet<string>;
  onSeleccionarAncla: (id: string | null) => void;
  className?: string;
}

const fuenteSat = FUENTES_SATELITALES[FUENTE_SATELITAL_ACTIVA];
const IDS_INTERACTIVOS = ['plano-relleno', 'anclas-iconos', 'anclas-clusters'];

const MapView = React.memo(function MapView(p: Props_MapView) {
  const mapRef = useRef<MapRef>(null);
  const geoRef = useRef<maplibregl.GeolocateControl>(null);
  const bboxRef = useRef<BBox | null>(null);
  const [ready, setReady] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [plano, setPlano] = useState<GeoJSON.FeatureCollection | null>(null);
  const [cargando, setCargando] = useState(true);
  const [errorPlano, setErrorPlano] = useState('');
  const [errorMapa, setErrorMapa] = useState('');
  const [estiloRespaldo, setEstiloRespaldo] = useState(false);
  const [capa, setCapa] = useState<'satelite' | 'cartografico'>('satelite');
  const [verPlano, setVerPlano] = useState(true);
  const [panelCapas, setPanelCapas] = useState(false);
  const [gps, setGps] = useState('');
  const [siguiendo, setSiguiendo] = useState(false);
  const [precision, setPrecision] = useState<number | null>(null);
  const [busqueda, setBusqueda] = useState('');
  const [centro, setCentro] = useState<Coord | null>(null);
  const { onCentro } = p;

  // ───────── carga del plano (cancelable, validada) ─────────
  useEffect(() => {
    const ac = new AbortController();
    setCargando(true);
    setPlano(null);
    setErrorPlano('');
    bboxRef.current = null;
    setCentro(null);
    onCentro(null);
    (async () => {
      try {
        const res = await fetch(archivoPlano(p.proyecto), { signal: ac.signal });
        if (!res.ok) throw new Error('No se encontró el archivo del plano.');
        let data: unknown;
        try {
          data = JSON.parse(await res.text());
        } catch {
          throw new Error('No se encontró el archivo del plano.');
        }
        const fc = data as GeoJSON.FeatureCollection;
        if (fc?.type !== 'FeatureCollection' || !Array.isArray(fc.features)) {
          throw new Error('El archivo no es una colección GeoJSON válida.');
        }
        const bb = bboxDeColeccion(fc);
        if (ac.signal.aborted) return;
        bboxRef.current = bb;
        const c = centroDeBBox(bb);
        setCentro(c);
        onCentro(c);
        setPlano(fc);
      } catch (e) {
        if (!ac.signal.aborted) setErrorPlano((e as Error).message || 'No se pudo cargar el plano.');
      } finally {
        if (!ac.signal.aborted) setCargando(false);
      }
    })();
    return () => ac.abort();
  }, [p.proyecto, onCentro]);

  const verProyecto = useCallback(() => {
    if (bboxRef.current) {
      mapRef.current?.fitBounds(bboxRef.current, { padding: 45, maxZoom: 17, pitch: 0, duration: 900 });
    }
  }, []);

  useEffect(() => {
    if (ready && plano) verProyecto();
  }, [ready, plano, verProyecto]);

  // Enlace plano ↔ inventario (solo coincidencias únicas)
  const enriquecido = useMemo(
    () => (plano ? enriquecerPlano(plano, p.lotes, p.esDisponible, p.loteSeleccionadoId) : null),
    [plano, p.lotes, p.esDisponible, p.loteSeleccionadoId]
  );

  // Al seleccionar un lote desde el formulario, enfocarlo en el plano si hay polígono vinculado
  useEffect(() => {
    if (!ready || !enriquecido || !p.loteSeleccionadoId) return;
    const f = enriquecido.fc.features.find((x) => (x.properties as { _loteId?: string })?._loteId === p.loteSeleccionadoId);
    const bb = f ? bboxDeFeature(f) : null;
    if (bb) mapRef.current?.fitBounds(bb, { padding: 80, maxZoom: 19.5, duration: 800 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.loteSeleccionadoId, ready]);

  // Pantalla completa / resize / Escape
  useEffect(() => {
    const t = setTimeout(() => mapRef.current?.resize(), 120);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setFullscreen(false);
    window.addEventListener('keydown', esc);
    const prev = document.body.style.overflow;
    if (fullscreen) document.body.style.overflow = 'hidden';
    return () => {
      clearTimeout(t);
      window.removeEventListener('keydown', esc);
      document.body.style.overflow = prev;
    };
  }, [fullscreen]);

  // ───────── anclas ─────────
  const anclasFC = useMemo<GeoJSON.FeatureCollection>(
    () => ({
      type: 'FeatureCollection',
      features: p.anclas.map((a) => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: a.coord },
        properties: {
          id: a.id, nombre: a.nombre, categoria: a.categoria, estado: a.estado, relevancia: a.relevancia,
          orden: 6 - a.relevancia, sel: a.id === p.anclaSeleccionadaId
        }
      }))
    }),
    [p.anclas, p.anclaSeleccionadaId]
  );
  const conexionesFC = useMemo<GeoJSON.FeatureCollection>(
    () => ({
      type: 'FeatureCollection',
      features: centro
        ? p.anclas
            .filter((a) => p.anclasConectadas.has(a.id) || a.id === p.anclaSeleccionadaId)
            .map((a) => ({
              type: 'Feature' as const,
              properties: { estado: a.estado, categoria: a.categoria },
              geometry: { type: 'LineString' as const, coordinates: [centro, a.coord] }
            }))
        : []
    }),
    [p.anclas, p.anclasConectadas, p.anclaSeleccionadaId, centro]
  );
  const radiosFC = useMemo<GeoJSON.FeatureCollection>(
    () => ({
      type: 'FeatureCollection',
      features: centro ? [1, 3, 5, 10].map((km) => ({ ...circuloGeo(centro, km), properties: { km, activo: km === p.radioKm } })) : []
    }),
    [centro, p.radioKm]
  );
  const centroFC = useMemo<GeoJSON.FeatureCollection>(
    () => ({
      type: 'FeatureCollection',
      features: centro ? [{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: centro } }] : []
    }),
    [centro]
  );

  // Iconos de categoría bajo demanda (robusto ante cambios de estilo)
  const alFaltarImagen = useCallback((e: { id: string }) => {
    const m = /^anc-(.+)-(existente|en_construccion|anunciado)$/.exec(e.id);
    const map = mapRef.current?.getMap();
    if (!m || !map || map.hasImage(e.id)) return;
    if (!(CATEGORIAS_ANCLA as readonly string[]).includes(m[1])) return;
    const img = iconoAncla(m[1] as CategoriaAncla, m[2] as EstadoAncla);
    if (img) map.addImage(e.id, img, { pixelRatio: 2 });
  }, []);

  // ───────── interacción ─────────
  const alHacerClic = useCallback(
    (e: MapLayerMouseEvent) => {
      const f = e.features?.[0];
      if (!f) {
        p.onSeleccionarAncla(null);
        return;
      }
      const map = mapRef.current?.getMap();
      if (f.layer.id === 'anclas-clusters' && map) {
        const src = map.getSource('anclas') as maplibregl.GeoJSONSource;
        const cid = f.properties?.cluster_id;
        src.getClusterExpansionZoom(cid).then((zoom) => {
          map.easeTo({ center: (f.geometry as GeoJSON.Point).coordinates as [number, number], zoom: zoom + 0.5, duration: 500 });
        }).catch(() => undefined);
        return;
      }
      if (f.layer.id === 'anclas-iconos') {
        p.onSeleccionarAncla(String(f.properties?.id));
        return;
      }
      if (f.layer.id === 'plano-relleno') {
        const lote = emparejarLote(identidadDeFeature(f.properties as Record<string, unknown>), p.lotes);
        if (lote) p.onSeleccionarLote(lote);
        else p.onAviso('Este polígono no tiene una identificación de lote que coincida con el inventario.');
      }
    },
    [p]
  );

  const localizar = () => {
    if (!window.isSecureContext) return setGps('La ubicación requiere HTTPS o localhost.');
    if (!navigator.geolocation) return setGps('Este dispositivo no permite geolocalización.');
    if (!ready) return setGps('Espera a que cargue el mapa.');
    setGps(siguiendo ? 'GPS pausado' : 'Buscando tu ubicación…');
    geoRef.current?.trigger();
  };

  const sugerencias = useMemo(() => {
    const q = busqueda.trim().toUpperCase();
    if (q.length < 1) return [];
    return p.lotes
      .filter((l) => `UV ${l.uv} MZN ${l.mzn} LOTE ${l.lote} ${l.uv}-${l.mzn}-${l.lote}`.includes(q))
      .slice(0, 6);
  }, [busqueda, p.lotes]);

  const contenedor = fullscreen
    ? 'fixed inset-0 z-[90] bg-[#06101c] flex flex-col h-[100dvh]'
    : `relative bg-[#06101c] flex flex-col ${p.className ?? 'h-full'}`;

  const mapStyle = (estiloRespaldo ? ESTILO_RESPALDO : ESTILO_BASE) as string | object;

  return (
    <section className={contenedor} aria-label="Mapa del proyecto">
      <div className="relative flex-1 min-h-0">
        <MapGL
          ref={mapRef}
          mapLib={maplibregl}
          initialViewState={{ ...CENTRO_INICIAL, pitch: 0 }}
          mapStyle={mapStyle as never}
          maxZoom={21}
          interactiveLayerIds={ready ? IDS_INTERACTIVOS.filter((id) => (id === 'plano-relleno' ? !!plano : p.mostrarAnclas)) : []}
          onLoad={(e) => {
            e.target.on('styleimagemissing', alFaltarImagen as never);
            setReady(true);
            setErrorMapa('');
          }}
          onClick={alHacerClic}
          onError={(e) => {
            const msg = String((e as { error?: Error }).error?.message || '');
            if (!ready && /style|Failed to fetch|NetworkError/i.test(msg)) setEstiloRespaldo(true);
            setErrorMapa('Parte del mapa no está disponible. Se muestra lo que sí cargó.');
          }}
          style={{ width: '100%', height: '100%' }}
          attributionControl
        >
          <GeolocateControl
            ref={geoRef}
            position="bottom-right"
            trackUserLocation
            showUserLocation
            showAccuracyCircle
            positionOptions={{ enableHighAccuracy: true, timeout: 20000, maximumAge: 0 }}
            fitBoundsOptions={{ maxZoom: 19 }}
            onGeolocate={(e) => {
              setPrecision(e.coords.accuracy);
              setGps('Ubicación recibida');
            }}
            onTrackUserLocationStart={() => {
              setSiguiendo(true);
              setGps('Seguimiento activado');
            }}
            onTrackUserLocationEnd={() => {
              setSiguiendo(false);
              setGps('Seguimiento pausado');
            }}
            onError={(e) => {
              setSiguiendo(false);
              setPrecision(null);
              setGps(
                e.code === 1
                  ? 'Permite el acceso a tu ubicación en el navegador.'
                  : e.code === 3
                  ? 'Se agotó la espera del GPS. Intenta al aire libre.'
                  : 'No se pudo obtener tu ubicación. Activa el GPS.'
              );
            }}
          />
          <NavigationControl position="bottom-right" visualizePitch />

          <Source id="satelite" type="raster" tiles={fuenteSat.tiles} tileSize={256} maxzoom={fuenteSat.maxzoom} attribution={fuenteSat.attribution}>
            <Layer id="satelite-capa" type="raster" layout={{ visibility: capa === 'satelite' ? 'visible' : 'none' }} paint={{ 'raster-opacity': 1 }} />
          </Source>

          {enriquecido && verPlano && (
            <Source id="plano-referencia" type="geojson" data={enriquecido.fc}>
              <Layer {...(CAPA_RELLENO as LayerProps)} />
              <Layer {...(CAPA_SOMBRA as LayerProps)} />
              <Layer {...(CAPA_LINEAS as LayerProps)} />
              <Layer {...(CAPA_SELECCION as LayerProps)} />
              <Layer
                {...(CAPA_TEXTOS as unknown as LayerProps)}
                layout={{ ...(CAPA_TEXTOS.layout as Record<string, unknown>), 'text-font': FUENTE_TEXTO } as never}
              />
            </Source>
          )}

          {ready && centro && p.mostrarAnclas && (
            <>
              <Source id="radios" type="geojson" data={radiosFC}>
                <Layer id="radios-relleno" type="fill" filter={['==', ['get', 'activo'], true]} paint={{ 'fill-color': '#22d3ee', 'fill-opacity': 0.05 }} />
                <Layer id="radios-linea" type="line" paint={{
                  'line-color': '#22d3ee',
                  'line-width': ['case', ['get', 'activo'], 1.8, 0.8],
                  'line-opacity': ['case', ['get', 'activo'], 0.9, 0.3],
                  'line-dasharray': [3, 3]
                }} />
              </Source>
              <Source id="conexiones" type="geojson" data={conexionesFC}>
                <Layer id="conexiones-linea" type="line" paint={{
                  'line-color': '#7dd3fc', 'line-width': 1.6, 'line-opacity': 0.85, 'line-dasharray': [2, 2]
                }} />
              </Source>
              <Source id="anclas" type="geojson" data={anclasFC} cluster clusterMaxZoom={15} clusterRadius={46}>
                <Layer id="anclas-clusters" type="circle" filter={['has', 'point_count']} paint={{
                  'circle-color': '#1d4ed8', 'circle-stroke-color': '#bfdbfe', 'circle-stroke-width': 2,
                  'circle-radius': ['step', ['get', 'point_count'], 15, 10, 19, 30, 24]
                }} />
                <Layer id="anclas-cluster-num" type="symbol" filter={['has', 'point_count']}
                  layout={{ 'text-field': ['get', 'point_count_abbreviated'], 'text-size': 12, 'text-font': FUENTE_TEXTO, 'text-allow-overlap': true }}
                  paint={{ 'text-color': '#ffffff' }} />
                <Layer id="anclas-iconos" type="symbol" filter={['!', ['has', 'point_count']]}
                  layout={{
                    'icon-image': ['concat', 'anc-', ['get', 'categoria'], '-', ['get', 'estado']],
                    'icon-size': ['interpolate', ['linear'], ['get', 'relevancia'], 1, 0.7, 5, 1.05],
                    'icon-allow-overlap': true,
                    'symbol-sort-key': ['get', 'orden'],
                    'text-field': ['get', 'nombre'],
                    'text-font': FUENTE_TEXTO,
                    'text-size': 11,
                    'text-offset': [0, 1.3],
                    'text-anchor': 'top',
                    'text-optional': true,
                    'text-allow-overlap': false
                  }}
                  paint={{ 'text-color': '#e2f2ff', 'text-halo-color': '#06101c', 'text-halo-width': 1.6 }} />
              </Source>
            </>
          )}

          {ready && centro && (
            <Source id="proyecto-centro" type="geojson" data={centroFC}>
              <Layer id="proyecto-halo" type="circle" paint={{ 'circle-radius': 16, 'circle-color': '#22d3ee', 'circle-opacity': 0.18 }} />
              <Layer id="proyecto-punto" type="circle" paint={{ 'circle-radius': 6, 'circle-color': '#22d3ee', 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 2 }} />
            </Source>
          )}
        </MapGL>

        {/* ── Buscador geoespacial ── */}
        <div className="absolute top-3 left-3 right-16 sm:right-auto sm:w-72 z-10">
          <div className="flex items-center gap-2 rounded-xl bg-[#07162a]/95 border border-sky-900/70 px-3 h-11">
            <Search className="w-4 h-4 text-sky-300 shrink-0" aria-hidden />
            <input
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar lote: UV, manzano o lote"
              aria-label="Buscar lote en el mapa"
              className="bg-transparent outline-none text-sm text-white placeholder-slate-500 w-full"
            />
            {busqueda && (
              <button type="button" aria-label="Limpiar búsqueda" onClick={() => setBusqueda('')} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          {sugerencias.length > 0 && (
            <ul className="mt-1 rounded-xl bg-[#07162a] border border-sky-900/70 overflow-hidden shadow-xl">
              {sugerencias.map((l) => (
                <li key={l.id}>
                  <button
                    type="button"
                    onClick={() => {
                      p.onSeleccionarLote(l);
                      setBusqueda('');
                    }}
                    className="w-full text-left px-3 py-3 text-sm text-slate-200 flex justify-between gap-2 active:bg-sky-900/40"
                  >
                    <span>UV {l.uv} · MZN {l.mzn} · Lote {l.lote}</span>
                    <span className={p.esDisponible(l.estado) ? 'text-emerald-400' : 'text-slate-500'}>{l.estado || 'SIN ESTADO'}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* ── Controles ── */}
        <div className="absolute top-3 right-3 z-10 flex flex-col gap-2">
          <Boton etiqueta="Capas del mapa" activo={panelCapas} onClick={() => setPanelCapas((v) => !v)}><Layers className="w-5 h-5" /></Boton>
          <Boton etiqueta={fullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'} onClick={() => setFullscreen((v) => !v)}>
            {fullscreen ? <Minimize className="w-5 h-5" /> : <Maximize className="w-5 h-5" />}
          </Boton>
          <Boton etiqueta="Centrar en el proyecto" onClick={verProyecto} disabled={!plano}><Compass className="w-5 h-5" /></Boton>
          <Boton etiqueta={siguiendo ? 'Pausar GPS' : 'Mi ubicación'} activo={siguiendo} onClick={localizar}><Crosshair className="w-5 h-5" /></Boton>
          <Boton etiqueta={p.mostrarAnclas ? 'Ocultar anclas urbanas' : 'Mostrar anclas urbanas'} activo={p.mostrarAnclas} onClick={p.onToggleAnclas}><Landmark className="w-5 h-5" /></Boton>
        </div>

        {panelCapas && (
          <div className="absolute top-3 right-16 z-20 w-56 rounded-xl bg-[#07162a] border border-sky-900/70 p-3 shadow-2xl text-sm">
            <div className="text-[11px] font-bold tracking-wider text-slate-400 uppercase mb-2">Vista base</div>
            <div className="grid grid-cols-2 gap-1.5 mb-3">
              {(['satelite', 'cartografico'] as const).map((c) => (
                <button key={c} type="button" onClick={() => setCapa(c)}
                  className={`h-10 rounded-lg text-xs font-semibold ${capa === c ? 'bg-sky-500 text-slate-950' : 'bg-slate-800 text-slate-200'}`}>
                  {c === 'satelite' ? 'Satélite' : 'Cartográfico'}
                </button>
              ))}
            </div>
            <label className="flex items-center gap-2 h-9 text-slate-200">
              <input type="checkbox" checked={verPlano} onChange={(e) => setVerPlano(e.target.checked)} className="w-4 h-4 accent-sky-500" />
              Plano del proyecto
            </label>
            <label className="flex items-center gap-2 h-9 text-slate-200">
              <input type="checkbox" checked={p.mostrarAnclas} onChange={p.onToggleAnclas} className="w-4 h-4 accent-sky-500" />
              Anclas urbanas
            </label>
          </div>
        )}

        {/* ── Leyenda dinámica ── */}
        {enriquecido && verPlano && (
          <div className="absolute left-3 bottom-8 z-10 rounded-xl bg-[#07162a]/95 border border-sky-900/70 px-3 py-2 text-[11px] text-slate-300 space-y-1 max-w-[190px]">
            <div className="font-bold tracking-wider text-slate-400 uppercase text-[10px]">Plano</div>
            {enriquecido.disponibles > 0 && <Leyenda color="#22c55e" texto={`Disponible (${enriquecido.disponibles})`} />}
            {enriquecido.noDisponibles > 0 && <Leyenda color="#f43f5e" texto={`No disponible (${enriquecido.noDisponibles})`} />}
            <Leyenda color="#67e8f9" texto="Línea del plano" linea />
            {enriquecido.disponibles + enriquecido.noDisponibles === 0 && (
              <div className="text-slate-500 leading-snug">Sin vínculo polígono↔inventario: el plano se muestra como referencia.</div>
            )}
          </div>
        )}

        {(cargando || errorPlano || errorMapa) && (
          <div role="status" className="absolute bottom-24 left-1/2 -translate-x-1/2 z-10 max-w-[88%] rounded-xl bg-[#07162a]/95 border border-slate-600 px-3 py-2 text-xs text-slate-100 pointer-events-none text-center">
            {errorPlano || errorMapa || 'Cargando plano…'}
          </div>
        )}
        {gps && (
          <div role="status" aria-live="polite" className="absolute left-3 top-16 z-10 rounded-lg bg-[#07162a]/95 border border-sky-900/70 px-2.5 py-1.5 text-[11px] text-slate-200 flex items-center gap-1.5">
            <Sparkles className="w-3 h-3 text-sky-300" />
            {siguiendo ? '● ' : ''}{gps}{precision !== null ? ` · ±${Math.ceil(precision)} m` : ''}
          </div>
        )}
      </div>
    </section>
  );
});


// ───────── piezas auxiliares ─────────
function Boton(props: { etiqueta: string; onClick: () => void; children: React.ReactNode; activo?: boolean; disabled?: boolean }) {
  return (
    <button
      type="button"
      aria-label={props.etiqueta}
      title={props.etiqueta}
      aria-pressed={props.activo}
      disabled={props.disabled}
      onClick={props.onClick}
      className={`tappable w-11 h-11 rounded-xl border flex items-center justify-center transition-colors disabled:opacity-40 ${
        props.activo ? 'bg-sky-500 border-sky-300 text-slate-950' : 'bg-[#07162a]/95 border-sky-900/70 text-sky-100'
      }`}
    >
      {props.children}
    </button>
  );
}

function Leyenda({ color, texto, linea }: { color: string; texto: string; linea?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <span className={linea ? 'w-4 h-0.5' : 'w-3 h-3 rounded-sm opacity-80'} style={{ background: color }} />
      {texto}
    </div>
  );
}

// ───────── capas del plano ─────────
const CAPA_RELLENO = {
  id: 'plano-relleno', type: 'fill',
  paint: {
    'fill-color': ['match', ['get', '_estado'], 'disponible', '#22c55e', 'no_disponible', '#f43f5e', '#67e8f9'],
    'fill-opacity': ['match', ['get', '_estado'], 'disponible', 0.34, 'no_disponible', 0.3, 0.04]
  }
};
const CAPA_SOMBRA = { id: 'plano-sombra', type: 'line', paint: { 'line-color': '#082f49', 'line-width': 4, 'line-opacity': 0.7 } };
const CAPA_LINEAS = {
  id: 'plano-lineas', type: 'line',
  paint: {
    'line-color': '#67e8f9',
    'line-width': ['interpolate', ['linear'], ['zoom'], 12, 0.7, 18, 1.8],
    'line-opacity': 0.95
  }
};
const CAPA_SELECCION = {
  id: 'plano-seleccion', type: 'line', filter: ['==', ['get', '_sel'], true],
  paint: { 'line-color': '#ffffff', 'line-width': 3.2, 'line-opacity': 1 }
};
const CAPA_TEXTOS = {
  id: 'plano-textos', type: 'symbol', minzoom: 17,
  filter: ['==', ['geometry-type'], 'Point'],
  layout: {
    'text-field': ['coalesce', ['get', 'name'], ['get', 'Name'], ['get', 'Text'], ['get', 'text'], ['get', 'Lote'], ['get', 'lote'], ''],
    'text-size': 11,
    'text-allow-overlap': false
  },
  paint: { 'text-color': '#ffffff', 'text-halo-color': '#0f172a', 'text-halo-width': 1.5 }
};

// ══════════════════════════════════════════════════════════════════════
// components/ui.tsx
// ══════════════════════════════════════════════════════════════════════
export const inputCls =
  'w-full h-12 rounded-xl border border-slate-300 bg-white px-3 text-slate-900 placeholder-slate-400 outline-none transition-colors focus:border-[#2f6bff] focus:ring-2 focus:ring-[#2f6bff]/20 disabled:bg-slate-100 disabled:text-slate-500 read-only:bg-slate-100 read-only:text-slate-600';

export const selectCls = inputCls + ' appearance-none pr-9 cursor-pointer';

export function Label({ children, hint, htmlFor }: { children: React.ReactNode; hint?: string; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
      {children}
      {hint && <span className="ml-1 normal-case font-medium tracking-normal text-slate-400">{hint}</span>}
    </label>
  );
}

export function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-2xl bg-white border border-slate-200 shadow-[0_1px_2px_rgba(15,23,42,0.04)] ${className}`}>{children}</div>;
}

type Tono = 'ok' | 'warn' | 'err' | 'info' | 'neutral';
const TONOS: Record<Tono, string> = {
  ok: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  warn: 'bg-amber-50 text-amber-900 border-amber-200',
  err: 'bg-rose-50 text-rose-800 border-rose-200',
  info: 'bg-sky-50 text-sky-900 border-sky-200',
  neutral: 'bg-slate-100 text-slate-700 border-slate-200'
};

export function Badge({ tono = 'neutral', children, className = '' }: { tono?: Tono; children: React.ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold ${TONOS[tono]} ${className}`}>
      {children}
    </span>
  );
}

export function Aviso({ tono = 'info', children, icono }: { tono?: Tono; children: React.ReactNode; icono?: React.ReactNode }) {
  return (
    <div role={tono === 'err' ? 'alert' : 'status'} className={`flex gap-2 rounded-xl border px-3 py-2.5 text-[13px] leading-snug ${TONOS[tono]}`}>
      {icono && <span className="shrink-0 mt-0.5">{icono}</span>}
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function Fila({ k, v, fuerte, tono }: { k: string; v: React.ReactNode; fuerte?: boolean; tono?: 'ok' | 'neg' }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1.5">
      <span className="text-sm text-slate-500">{k}</span>
      <span className={`num text-right ${fuerte ? 'text-base font-extrabold text-[#07162a]' : 'text-sm font-semibold text-slate-800'} ${tono === 'ok' ? '!text-emerald-700' : ''} ${tono === 'neg' ? '!text-rose-700' : ''}`}>
        {v}
      </span>
    </div>
  );
}

export const BotonPrimario = ({ className = '', ...p }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
  <button
    {...p}
    className={`h-12 rounded-xl bg-[#2f6bff] text-white font-bold px-4 flex items-center justify-center gap-2 hover:bg-[#2557d6] disabled:opacity-50 ${className}`}
  />
);

export const BotonSecundario = ({ className = '', ...p }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
  <button
    {...p}
    className={`h-12 rounded-xl border border-slate-300 bg-white text-[#07162a] font-bold px-4 flex items-center justify-center gap-2 hover:bg-slate-50 disabled:opacity-50 ${className}`}
  />
);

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
// config/commercial.ts
// ══════════════════════════════════════════════════════════════════════
// ============================================================================
// CONFIGURACIÓN COMERCIAL CENTRALIZADA — única fuente de verdad.
// Cualquier cambio de TC o campaña se hace SOLO en este archivo.
// ============================================================================

/** Tipo de cambio comercial autorizado. */
export const TIPO_DE_CAMBIO = {
  /** Bolivianos por 1 USD. */
  valor: 11.75,
  /** Fecha REAL de autorización (no se presenta como "hoy"). */
  fechaAutorizacion: '2026-12-18',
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
 * ¿El porcentaje de inicial parametrizado en el lote (API) es un mínimo obligatorio?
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
const API_BASE = 'https://simulador.data-gc.net/api';
const GITHUB_RAW =
  'https://raw.githubusercontent.com/huguitoadm-OHSL/cotizador-celina-ohsl/main/public/lotes.json';
const EXCLUIDOS_LOCAL = ['CELINA 1', 'CELINA 2', 'PARAÍSO DEL NORTE'];

// ───────────────────────── estado ─────────────────────────
export const normalizarEstado = (e: unknown): string => normalizeProjectName(e);

/** Solo LIBRE/DISPONIBLE. Vacío o desconocido NO se interpreta como disponible. */
export const esCotizable = (estado: string): boolean =>
  (ESTADOS_COTIZABLES as readonly string[]).includes(normalizarEstado(estado));

export const claveLote = (proyecto: string, uv: string, mzn: string, lote: string) =>
  [proyecto, uv, mzn, lote].join('|');

// ───────────────────────── red ─────────────────────────
class HttpError extends Error {
  constructor(public status: number, msg: string) {
    super(msg);
  }
}

const esperar = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(t);
      reject(new DOMException('Aborted', 'AbortError'));
    });
  });

async function fetchJson(url: string, signal?: AbortSignal, reintentos = 1): Promise<unknown> {
  let ultimo: unknown;
  for (let intento = 0; intento <= reintentos; intento++) {
    try {
      const res = await fetch(url, { signal });
      if (!res.ok) throw new HttpError(res.status, `HTTP ${res.status}`);
      return await res.json();
    } catch (err) {
      if (signal?.aborted || (err as Error)?.name === 'AbortError') throw err;
      ultimo = err;
      const reintentable = !(err instanceof HttpError) || err.status >= 500;
      if (!reintentable || intento === reintentos) break;
      await esperar(600 * (intento + 1), signal);
    }
  }
  throw ultimo;
}

// ───────────────────────── mapeo y validación ─────────────────────────
function mapearLote(raw: Record<string, unknown>, canonico: string, desdeApi: boolean, estadoSiFalta = ''): LoteData | null {
  const get = (k: string) => (desdeApi ? raw[k] : getSafeVal(raw, k));
  const loteTxt = String(get('lote') ?? '').trim().toUpperCase();
  if (!loteTxt) return null;
  const uv = String(get('uv') ?? '').trim().toUpperCase() || 'SN';
  const mznRaw = desdeApi ? raw.manzano : getSafeVal(raw, 'mzn');
  const mzn = String(mznRaw ?? '').trim().toUpperCase() || (desdeApi ? 'SN' : '');
  const keyPrecio = Object.keys(raw).find((k) => /prec|pric/i.test(k));
  const precio = desdeApi ? extractNumber(keyPrecio ? raw[keyPrecio] : 0) : extractNumber(getSafeVal(raw, 'precio'));
  const sup = desdeApi ? extractNumber(raw.mt2 || raw.superficie) : extractNumber(getSafeVal(raw, 'superficie'));
  return {
    id: claveLote(canonico, uv, mzn, loteTxt),
    proyecto: canonico,
    uv,
    mzn,
    lote: loteTxt,
    superficie: sup,
    precio,
    // Estado ausente NO se rellena con "LIBRE" a ciegas (v3.0 sí lo hacía): queda vacío = no cotizable,
    // salvo que la API lo respalde con su propio conteo (ver desdeApi → `estadoSiFalta`).
    estado: String((desdeApi ? raw.estado : getSafeVal(raw, 'estado')) ?? '').trim().toUpperCase() || estadoSiFalta,
    categoria:
      String((desdeApi ? raw.categoria : getSafeVal(raw, 'categoria')) ?? '').trim().toUpperCase() || 'ESTÁNDAR',
    vendedor: desdeApi ? 'API VIVA' : String(getSafeVal(raw, 'vendedor') || 'NO ASIGNADO').trim().toUpperCase(),
    api_cuota_inicial: extractNumber(get('cuota_inicial')),
    api_initial_tipo: String(get('initial_tipo') ?? ''),
    api_initial_pct: extractNumber(get('initial_pct')),
    api_initial_valor: extractNumber(get('initial_valor'))
  };
}

function dedupe(lotes: LoteData[]): LoteData[] {
  const vistos = new Set<string>();
  return lotes.filter((l) => (vistos.has(l.id) ? false : (vistos.add(l.id), true)));
}

// ───────────────────────── caché ─────────────────────────
const cacheProyecto = new Map<string, InventorySnapshot>(); // `${fuente}:${canonico}`
let cacheLocal: { rows: Record<string, unknown>[]; fetchedAt: number; source: InventorySource } | null = null;
let cacheProyectosApi: { data: Record<string, unknown>[]; fetchedAt: number } | null = null;

const fresco = (t: number, ttl = INVENTARIO_TTL_MS) => Date.now() - t < ttl;

export const inventarioDesactualizado = (s: InventorySnapshot, ahora = Date.now()): boolean =>
  ahora - s.fetchedAt > INVENTARIO_STALE_MS;

export function limpiarCacheInventario() {
  cacheProyecto.clear();
  cacheLocal = null;
  cacheProyectosApi = null;
}

// ───────────────────────── fuentes ─────────────────────────
async function desdeApi(canonico: string, signal?: AbortSignal): Promise<InventorySnapshot> {
  if (!cacheProyectosApi || !fresco(cacheProyectosApi.fetchedAt)) {
    const dp = await fetchJson(`${API_BASE}/proyectos`, signal);
    if (!isRecord(dp) || !Array.isArray(dp.proyectos)) throw new Error('Respuesta de proyectos inválida');
    cacheProyectosApi = { data: dp.proyectos.filter(isRecord), fetchedAt: Date.now() };
  }
  const p = cacheProyectosApi.data.find((x) => resolveProjectId(x.proyecto) === canonico);
  if (!p || p.project_id === undefined || p.project_id === null) throw new Error('Proyecto no encontrado en API');
  const dl = await fetchJson(`${API_BASE}/lotes?project_id=${encodeURIComponent(String(p.project_id))}`, signal);
  if (!isRecord(dl) || !Array.isArray(dl.lotes)) throw new Error('Respuesta de lotes inválida');
  const filas = dl.lotes.filter(isRecord);
  /**
   * La API real (verificado 18/12/2026) no envía `estado` por lote, pero /proyectos informa `lotes_libres`
   * y /lotes devuelve exactamente esa cantidad. Solo si NINGUNA fila trae estado y el conteo coincide con
   * `lotes_libres` se consideran LIBRES; si no coincide, siguen sin estado (no cotizables para asesores).
   */
  const sinEstado = filas.every((r) => String(r.estado ?? '').trim() === '');
  const libresApi = typeof p.lotes_libres === 'number' ? p.lotes_libres : NaN;
  const conteoRespalda = sinEstado && filas.length > 0 && libresApi === filas.length;
  const lotes = dedupe(
    filas.map((r) => mapearLote(r, canonico, true, conteoRespalda ? 'LIBRE' : '')).filter((l): l is LoteData => l !== null)
  );
  return {
    proyecto: canonico, lotes, source: 'api', fetchedAt: Date.now(),
    estadoOrigen: conteoRespalda ? 'conteo_api' : 'campo'
  };
}

async function cargarLocal(signal?: AbortSignal) {
  if (cacheLocal && fresco(cacheLocal.fetchedAt)) return cacheLocal;
  let data: unknown;
  let source: InventorySource = 'local';
  try {
    data = await fetchJson('/lotes.json', signal, 0);
    if (!Array.isArray(data)) throw new Error('lotes.json inválido');
  } catch (e) {
    if (signal?.aborted || (e as Error)?.name === 'AbortError') throw e;
    data = await fetchJson(`${GITHUB_RAW}?t=${Date.now()}`, signal, 0);
    source = 'github';
  }
  if (!Array.isArray(data)) throw new Error('lotes.json inválido');
  cacheLocal = { rows: data.filter(isRecord), fetchedAt: Date.now(), source };
  return cacheLocal;
}

async function desdeLocal(canonico: string, signal?: AbortSignal): Promise<InventorySnapshot> {
  const base = await cargarLocal(signal);
  const lotes = dedupe(
    base.rows
      .filter((r) => {
        const nombre = String(getSafeVal(r, 'proyecto') ?? '').trim().toUpperCase();
        return !EXCLUIDOS_LOCAL.includes(nombre) && resolveProjectId(nombre) === canonico;
      })
      .map((r) => mapearLote(r, canonico, false))
      .filter((l): l is LoteData => l !== null)
  );
  return { proyecto: canonico, lotes, source: base.source, fetchedAt: base.fetchedAt };
}

export interface CargaInventario {
  snapshot: InventorySnapshot;
  /** La fuente preferida falló y se usó otra / una copia en caché. */
  degradado: boolean;
  error?: string;
}

/**
 * Carga inventario del proyecto canónico. Preferencia API → respaldo lotes.json → copia en caché.
 * Cancelable con `signal`. Nunca devuelve datos de otro proyecto (coincidencia exacta por alias).
 */
export async function cargarInventario(
  canonico: string,
  preferida: 'api' | 'local',
  signal?: AbortSignal,
  forzar = false
): Promise<CargaInventario> {
  const ck = `${preferida}:${canonico}`;
  const previo = cacheProyecto.get(ck);
  if (previo && !forzar && fresco(previo.fetchedAt)) return { snapshot: previo, degradado: false };

  const orden: Array<'api' | 'local'> = preferida === 'api' ? ['api', 'local'] : ['local'];
  let ultimoError = '';
  for (const fuente of orden) {
    try {
      const snap = fuente === 'api' ? await desdeApi(canonico, signal) : await desdeLocal(canonico, signal);
      cacheProyecto.set(`${fuente}:${canonico}`, snap);
      if (fuente === preferida) cacheProyecto.set(ck, snap);
      return { snapshot: snap, degradado: fuente !== preferida };
    } catch (e) {
      if (signal?.aborted || (e as Error)?.name === 'AbortError') throw e;
      ultimoError = (e as Error)?.message || 'Error de red';
    }
  }
  if (previo) return { snapshot: previo, degradado: true, error: ultimoError };
  throw new Error(ultimoError || 'No se pudo cargar el inventario');
}

/** ¿La fuente informa estado de los lotes? Si ninguno lo trae, no se puede verificar disponibilidad. */
export const fuenteInformaEstado = (lotes: LoteData[]): boolean =>
  lotes.length === 0 || lotes.some((l) => l.estado !== '');

// ══════════════════════════════════════════════════════════════════════
// utils/money.ts
// ══════════════════════════════════════════════════════════════════════
/** Redondeo a centavos, estable frente al ruido de coma flotante. */
export const round2 = (n: number): number => {
  if (!Number.isFinite(n)) return 0;
  const sign = n < 0 ? -1 : 1;
  return (sign * Math.round((Math.abs(n) + Number.EPSILON) * 100)) / 100;
};

const fmt = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const formatMoney = (amount: number): string =>
  Number.isFinite(amount) ? fmt.format(amount) : '0.00';

export const formatPct = (pct: number): string => {
  if (!Number.isFinite(pct)) return '0';
  const r = Math.round(pct * 100) / 100;
  return Number.isInteger(r) ? r.toFixed(0) : r.toFixed(2).replace(/0$/, '');
};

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

export function useInventory(canonico: string | null, preferida: 'api' | 'local', activo: boolean) {
  const [snapshot, setSnapshot] = useState<InventorySnapshot | null>(null);
  const [estado, setEstado] = useState<EstadoInventario>('inactivo');
  const [degradado, setDegradado] = useState(false);
  const [error, setError] = useState('');
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!activo || !canonico) {
      setSnapshot(null);
      setEstado('inactivo');
      return;
    }
    const ac = new AbortController();
    setEstado('cargando');
    setError('');
    setSnapshot(null);
    cargarInventario(canonico, preferida, ac.signal, tick > 0)
      .then((r) => {
        if (ac.signal.aborted) return;
        setSnapshot(r.snapshot);
        setDegradado(r.degradado);
        setError(r.error ?? '');
        setEstado('listo');
      })
      .catch((e: Error) => {
        if (ac.signal.aborted || e?.name === 'AbortError') return;
        setError(e?.message || 'No se pudo cargar el inventario.');
        setEstado('error');
      });
    return () => ac.abort();
  }, [canonico, preferida, activo, tick]);

  const recargar = useCallback(() => setTick((t) => t + 1), []);
  return { snapshot, estado, degradado, error, recargar };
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

/** % de inicial parametrizado del lote (misma lógica de v3.0). */
function inicialParametrizado(l: LoteData) {
  const precio = l.superficie * l.precio;
  let monto = l.api_cuota_inicial || 0;
  let pct = 0;
  if (l.api_initial_tipo === '2' && l.api_initial_pct > 0) {
    monto = Math.ceil((precio * l.api_initial_pct) / 100);
    pct = l.api_initial_pct;
  } else if (l.api_initial_tipo === '1' && l.api_initial_valor > 0) {
    monto = Math.round(l.api_initial_valor);
    pct = precio > 0 ? (monto / precio) * 100 : 0;
  } else if (monto > 0 && precio > 0) {
    pct = (monto / precio) * 100;
  }
  return { monto, pct };
}

export function useCotizador(rol: Rol | null) {
  const esAdmin = rol === 'director';
  const [regional, setRegionalState] = useState('MONTERO');
  const [proyecto, setProyectoState] = useState('MUYURINA');
  const [proyectoPersonalizado, setProyectoPersonalizado] = useState('');
  const [usarApi, setUsarApi] = useState(true);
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
  const inv = useInventory(canon, usarApi ? 'api' : 'local', rol !== null);
  const lotesProyecto = useMemo(() => inv.snapshot?.lotes ?? [], [inv.snapshot]);
  const lotesVisibles = useMemo(
    () => (esAdmin ? lotesProyecto : lotesProyecto.filter((l) => esCotizable(l.estado))),
    [lotesProyecto, esAdmin]
  );
  const tieneInventario = lotesProyecto.length > 0;
  const modoCatalogo = tieneInventario && !modoManual;
  const puedeManual = esAdmin || !tieneInventario;
  const desactualizado = inv.snapshot ? inventarioDesactualizado(inv.snapshot) : false;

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
    setUv(l.uv); setMzn(l.mzn); setLote(l.lote);
    setSuperficie(String(l.superficie));
    setPrecio(String(l.precio));
    setCategoria(l.categoria || 'ESTÁNDAR');
    setOpEspecialOk(false);
    setDescManual('');
    const ini = inicialParametrizado(l);
    setInicialParamPct(ini.pct > 0 ? ini.pct : 0);
    if (ini.monto > 0) {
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
    if (modoCatalogo && lote && !loteActual) limpiarLote();
  }, [modoCatalogo, lote, loteActual, limpiarLote]);

  // ───────── entrada a la cotización ─────────
  const tc = Number(tcInput);
  const sup = Number(superficie) || 0;
  const pm2 = Number(precio) || 0;
  const aniosN = Number(anios) || 0;
  const inicialValor = Number(modoInicial === 'porcentaje' ? inicialPct : inicialMonto);
  const descManualN = descManual.trim() === '' ? null : Number(descManual);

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
  const key = JSON.stringify([input, fechaBolivia()]);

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
    if (modoCatalogo && !loteActual) fallos.push('Selecciona un lote del inventario.');
    if (loteNoCotizable && !esAdmin) fallos.push(`El lote está ${estadoLote || 'sin estado'}: no se puede cotizar.`);
    if (operacionEspecial && !opEspecialOk) fallos.push('Confirma la operación especial para cotizar un lote no disponible.');
    if (!modoCatalogo && !esAdmin && tieneInventario) fallos.push('Con inventario disponible, la captura manual no está permitida.');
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
    if (desactualizado) q.advertencias.push('El inventario está desactualizado: confirma la disponibilidad antes de comprometer la venta.');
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

  const vigente = quotation && quotation.key === key ? quotation.q : null;

  // Cualquier cambio de datos invalida la cotización mostrada (no se enseñan cifras viejas).
  useEffect(() => {
    setErrores([]);
  }, [key]);

  return {
    esAdmin,
    // selección
    regional, setRegional, proyecto, setProyecto, proyectoPersonalizado, setProyectoPersonalizado,
    usarApi, setUsarApi, canon,
    // inventario
    inv, lotesProyecto, lotesVisibles, tieneInventario, modoCatalogo, puedeManual, modoManual, setModoManual,
    desactualizado, uvs, mzns, lotes, loteActual, estadoLote, loteNoCotizable, operacionEspecial,
    opEspecialOk, setOpEspecialOk,
    // formulario
    tcInput, setTcInput, tc, cliente, setCliente, modalidad, setModalidad,
    uv, mzn, lote, alCambiarUv, alCambiarMzn, alCambiarLote, setUv, setMzn, setLote,
    superficie, setSuperficie, precio, setPrecio, categoria, setCategoria, seleccionarLote,
    modoInicial, setModoInicial, inicialPct, setInicialPct, inicialMonto, setInicialMonto, inicialSugerida,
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
  if (s.trim() === '') return null;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? n : null;
};

const LIMITE = 60;

function SearchPanel({ c, onElegir }: { c: Cotizador; onElegir: (x: Candidato) => void }) {
  const [alcance, setAlcance] = useState<'proyecto' | 'regional'>('proyecto');
  const [txt, setTxt] = useState<Record<string, string>>({});
  const [anios, setAnios] = useState(10);
  const [categoria, setCategoria] = useState('');
  const [orden, setOrden] = useState<Orden>('precio_asc');
  const [cargando, setCargando] = useState(false);
  const [avance, setAvance] = useState({ hechos: 0, total: 0, fallidos: [] as string[] });
  const [regionales, setRegionales] = useState<Candidato[]>([]);
  const [regionalCargada, setRegionalCargada] = useState('');
  const abortRef = useRef<AbortController | null>(null);

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setTxt((t) => ({ ...t, [k]: e.target.value }));

  const filtros: Filtros = {
    ...FILTROS_VACIOS,
    superficieMin: num(txt.supMin ?? ''), superficieMax: num(txt.supMax ?? ''),
    precioMin: num(txt.pMin ?? ''), precioMax: num(txt.pMax ?? ''), precioM2Max: num(txt.m2Max ?? ''),
    inicialDisponible: num(txt.ini ?? ''), cuotaMax: num(txt.cuota ?? ''), anios, categoria,
    descuentoMin: num(txt.dMin ?? '')
  };

  // Alcance "proyecto": se usa el inventario ya cargado (sin llamadas extra).
  const delProyecto = useMemo<Candidato[]>(
    () => c.lotesVisibles.map((lote) => ({ lote, opcion: c.proyecto })),
    [c.lotesVisibles, c.proyecto]
  );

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
        const r = await cargarInventario(canon, c.usarApi ? 'api' : 'local', ac.signal);
        for (const lote of r.snapshot.lotes) {
          if (c.esAdmin || esCotizable(lote.estado)) acum.push({ lote, opcion });
        }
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
  }, [c.regional, c.usarApi, c.esAdmin]);

  useEffect(() => () => abortRef.current?.abort(), []);
  useEffect(() => {
    // Cambiar de regional invalida la búsqueda regional anterior.
    if (regionalCargada && regionalCargada !== c.regional) setRegionales([]);
  }, [c.regional, regionalCargada]);

  const base = alcance === 'proyecto' ? delProyecto : regionalCargada === c.regional ? regionales : [];
  const resultados = useMemo(() => buscarLotes(base, filtros, orden, c.tc), // eslint-disable-next-line react-hooks/exhaustive-deps
    [base, JSON.stringify(filtros), orden, c.tc]);

  const campo = (k: string, label: string, ph: string, hint?: string) => (
    <div>
      <Label hint={hint}>{label}</Label>
      <input type="number" inputMode="decimal" min="0" className={inputCls + ' num'} value={txt[k] ?? ''} onChange={set(k)} placeholder={ph} />
    </div>
  );

  return (
    <div className="space-y-3">
      <h3 className="flex items-center gap-2 text-base font-extrabold text-[#07162a]"><Search className="w-5 h-5 text-[#2f6bff]" /> Buscador comercial</h3>

      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-slate-200/70" role="tablist" aria-label="Alcance de búsqueda">
        {(['proyecto', 'regional'] as const).map((a) => (
          <button key={a} type="button" role="tab" aria-selected={alcance === a} onClick={() => setAlcance(a)}
            className={`h-10 rounded-xl text-sm font-bold ${alcance === a ? 'bg-white text-[#07162a] shadow-sm' : 'text-slate-600'}`}>
            {a === 'proyecto' ? 'Este proyecto' : `Toda ${c.regional}`}
          </button>
        ))}
      </div>

      {alcance === 'regional' && (
        <div className="space-y-2">
          <BotonSecundario type="button" onClick={cargarRegional} disabled={cargando} className="w-full h-11 text-sm">
            {cargando ? <Loader2 className="w-4 h-4 animate-spin" /> : <SlidersHorizontal className="w-4 h-4" />}
            {cargando ? `Cargando ${avance.hechos}/${avance.total}…` : regionalCargada === c.regional ? 'Actualizar inventario regional' : 'Cargar inventario de la regional'}
          </BotonSecundario>
          {avance.fallidos.length > 0 && (
            <Aviso tono="warn">No se pudo leer: {avance.fallidos.join(', ')}. Los resultados no incluyen esos proyectos.</Aviso>
          )}
          {regionalCargada !== c.regional && !cargando && (
            <p className="text-xs text-slate-500">Se cargan los proyectos uno a uno para no saturar la API.</p>
          )}
        </div>
      )}

      <Card className="p-3 grid grid-cols-2 gap-2">
        {campo('supMin', 'Sup. mínima', '200', 'm²')}
        {campo('supMax', 'Sup. máxima', '500', 'm²')}
        {campo('pMin', 'Precio mínimo', '', 'US$')}
        {campo('pMax', 'Precio máximo', '', 'US$')}
        {campo('m2Max', 'Precio/m² máx.', '', 'US$')}
        <div>
          <Label>Categoría</Label>
          <input className={inputCls} value={categoria} onChange={(e) => setCategoria(e.target.value)} placeholder="ESQ, PARQUE…" />
        </div>
        {campo('ini', 'Inicial disponible', '1000', 'US$')}
        {campo('cuota', 'Cuota mensual máx.', '300', 'US$')}
        <div>
          <Label>Plazo para la cuota</Label>
          <select className={selectCls} value={anios} onChange={(e) => setAnios(Number(e.target.value))} aria-label="Plazo">
            {Array.from({ length: 14 }, (_, i) => i + 1).map((a) => <option key={a} value={a}>{a} {a === 1 ? 'año' : 'años'}</option>)}
          </select>
        </div>
        {campo('dMin', 'Descuento mínimo', '10', '%')}
      </Card>
      <p className="text-[11px] text-slate-500 -mt-1">
        Con “Inicial disponible” se calcula el descuento y la cuota de cada lote con las reglas vigentes. Sin inicial, esos filtros no se aplican.
        El filtro por cercanía a anclas urbanas quedará disponible cuando se cargue el catálogo verificado.
      </p>

      <div>
        <Label>Ordenar por</Label>
        <select className={selectCls} value={orden} onChange={(e) => setOrden(e.target.value as Orden)} aria-label="Ordenar">
          <option value="precio_asc">Precio: menor a mayor</option>
          <option value="precio_desc">Precio: mayor a menor</option>
          <option value="sup_desc">Superficie: mayor a menor</option>
          <option value="sup_asc">Superficie: menor a mayor</option>
          <option value="m2_asc">Precio por m²: menor a mayor</option>
          <option value="cuota_asc">Cuota mensual: menor a mayor</option>
          <option value="desc_desc">Descuento: mayor a menor</option>
        </select>
      </div>

      <div className="text-xs font-bold text-slate-500">
        {resultados.length} {resultados.length === 1 ? 'lote' : 'lotes'}{resultados.length > LIMITE ? ` · mostrando ${LIMITE}` : ''}
      </div>
      {base.length === 0 && !cargando && (
        <Aviso tono="info">{alcance === 'regional' ? 'Carga el inventario de la regional para buscar.' : 'Este proyecto no tiene lotes disponibles para buscar.'}</Aviso>
      )}
      <ul className="space-y-2">
        {resultados.slice(0, LIMITE).map((r) => (
          <li key={r.lote.id}>
            <button type="button" onClick={() => onElegir(r)} className="w-full text-left rounded-2xl bg-white border border-slate-200 p-3 active:scale-[0.99] transition-transform">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 truncate">{r.opcion}</div>
                  <div className="font-extrabold text-[#07162a]">UV {r.lote.uv} · MZN {r.lote.mzn} · Lote {r.lote.lote}</div>
                </div>
                <div className="text-right shrink-0">
                  <div className="num font-extrabold text-[#07162a]">US$ {formatMoney(r.precioFinal ?? r.precioLista)}</div>
                  {r.precioFinal !== null && <div className="num text-[11px] text-slate-400 line-through">{formatMoney(r.precioLista)}</div>}
                </div>
              </div>
              <div className="mt-1 flex flex-wrap gap-x-3 text-xs text-slate-600 num">
                <span>{r.lote.superficie} m²</span>
                <span>US$ {formatMoney(r.lote.precio)}/m²</span>
                {r.descuentoPct !== null && <span className="text-emerald-700 font-bold">Desc. {formatPct(r.descuentoPct)}%</span>}
                {r.cuota !== null && <span className="font-bold text-[#07162a]">Cuota US$ {formatMoney(r.cuota)}</span>}
              </div>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════
// components/BottomSheet.tsx
// ══════════════════════════════════════════════════════════════════════
export type Snap = 'peek' | 'half' | 'full';
const ALTURAS: Record<Snap, number> = { peek: 0.16, half: 0.55, full: 0.92 };
const ORDEN: Snap[] = ['peek', 'half', 'full'];

interface Props_BottomSheet {
  snap: Snap;
  onSnap: (s: Snap) => void;
  children: React.ReactNode;
  /** Barra fija (pestañas) bajo el asa. */
  barra?: React.ReactNode;
}

/**
 * Hoja inferior arrastrable con 3 posiciones. El arrastre se controla por pointer events sobre el asa
 * (touch-action: none solo ahí); el contenido conserva su scroll nativo con overscroll contenido.
 */
function BottomSheet({ snap, onSnap, children, barra }: Props_BottomSheet) {
  const [alto, setAlto] = useState(() => (typeof window !== 'undefined' ? window.innerHeight : 800));
  const [arrastre, setArrastre] = useState<number | null>(null);
  const inicio = useRef<{ y: number; h: number; t: number } | null>(null);

  useEffect(() => {
    const on = () => setAlto(window.innerHeight);
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);

  const hSnap = (s: Snap) => Math.round(alto * ALTURAS[s]);
  const hActual = arrastre ?? hSnap(snap);

  const onDown = (e: React.PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    inicio.current = { y: e.clientY, h: hSnap(snap), t: performance.now() };
    setArrastre(hSnap(snap));
  };
  const onMove = (e: React.PointerEvent) => {
    if (!inicio.current) return;
    const h = inicio.current.h + (inicio.current.y - e.clientY);
    setArrastre(Math.max(hSnap('peek') - 24, Math.min(hSnap('full'), h)));
  };
  const terminar = useCallback(
    (e: React.PointerEvent) => {
      const i = inicio.current;
      if (!i) return;
      inicio.current = null;
      const dy = i.y - e.clientY;
      const dt = Math.max(1, performance.now() - i.t);
      const v = dy / dt; // px/ms, positivo = hacia arriba
      const proyectado = i.h + dy + v * 180;
      let mejor: Snap = 'peek';
      let dmin = Infinity;
      for (const s of ORDEN) {
        const d = Math.abs(hSnap(s) - proyectado);
        if (d < dmin) { dmin = d; mejor = s; }
      }
      // un toque (sin desplazamiento) alterna peek ↔ half
      if (Math.abs(dy) < 6) mejor = snap === 'peek' ? 'half' : snap === 'half' ? 'full' : 'half';
      setArrastre(null);
      onSnap(mejor);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [snap, alto, onSnap]
  );

  return (
    <section
      aria-label="Panel comercial"
      className="absolute inset-x-0 bottom-0 z-20 flex flex-col rounded-t-3xl bg-slate-50 shadow-[0_-8px_30px_rgba(2,8,23,0.35)]"
      style={{
        height: hActual,
        transition: arrastre === null ? 'height 260ms cubic-bezier(0.22, 1, 0.36, 1)' : 'none'
      }}
    >
      <div
        role="button"
        tabIndex={0}
        aria-label="Arrastra para ampliar o reducir el panel"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={terminar}
        onPointerCancel={terminar}
        onKeyDown={(e) => {
          if (e.key === 'ArrowUp') onSnap(snap === 'peek' ? 'half' : 'full');
          if (e.key === 'ArrowDown') onSnap(snap === 'full' ? 'half' : 'peek');
        }}
        className="shrink-0 pt-2 pb-1 flex justify-center cursor-grab active:cursor-grabbing"
        style={{ touchAction: 'none' }}
      >
        <span className="h-1.5 w-11 rounded-full bg-slate-300" />
      </div>
      {barra && <div className="shrink-0 px-3 pb-2">{barra}</div>}
      <div className="flex-1 min-h-0 overflow-y-auto scroll-contain px-3 pb-[calc(1rem+env(safe-area-inset-bottom,0px))]">{children}</div>
    </section>
  );
}

// ══════════════════════════════════════════════════════════════════════
// components/Header.tsx
// ══════════════════════════════════════════════════════════════════════
interface Props_Header {
  rol: Rol;
  tcInput: string;
  onTc: (v: string) => void;
  onSalir: () => void;
  selector?: React.ReactNode;
}

function Header({ rol, tcInput, onTc, onSalir, selector }: Props_Header) {
  const [editando, setEditando] = useState(false);
  const antiguedad = diasEntre(TIPO_DE_CAMBIO.fechaAutorizacion, fechaBolivia());
  const vencido = antiguedad >= TIPO_DE_CAMBIO.diasAntesDeAdvertir;
  const modificado = Math.abs(Number(tcInput) - TIPO_DE_CAMBIO.valor) > 1e-9;

  return (
    <header className="relative z-30 bg-[#07162a] border-b border-[#1c3a63] safe-t">
      <div className="flex items-center gap-3 px-3 sm:px-4 h-14">
        <div className="flex items-baseline gap-2 min-w-0">
          <span className="text-lg font-extrabold tracking-tight text-white truncate">
            Celina <span className="text-[#22d3ee]">Quantum</span>
          </span>
          <span className="hidden sm:inline text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">4.0 Intelligence</span>
        </div>

        <div className="hidden lg:flex flex-1 items-center justify-center">{selector}</div>
        <div className="flex-1 lg:hidden" />

        {rol === 'director' && (
          <span className="hidden sm:flex items-center gap-1.5 rounded-full border border-[#22d3ee]/40 bg-[#22d3ee]/10 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#22d3ee]">
            <Eye className="w-3.5 h-3.5" /> Director
          </span>
        )}

        <div className="relative">
          <button
            type="button"
            onClick={() => setEditando((v) => !v)}
            aria-expanded={editando}
            aria-label="Tipo de cambio"
            className={`h-10 rounded-xl border px-3 flex items-center gap-2 text-sm ${
              modificado || vencido ? 'border-amber-400/70 bg-amber-400/10 text-amber-200' : 'border-[#1c3a63] bg-[#0b2140] text-white'
            }`}
          >
            {(modificado || vencido) && <AlertCircle className="w-4 h-4" aria-hidden />}
            <span className="hidden sm:inline text-[10px] font-bold uppercase tracking-wider text-slate-400">TC</span>
            <span className="num font-extrabold">Bs {Number(tcInput || 0).toFixed(2)}</span>
          </button>
          {editando && (
            <div className="absolute right-0 top-12 w-72 rounded-2xl border border-[#1c3a63] bg-[#07162a] p-4 shadow-2xl text-sm text-slate-200 z-40">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">Tipo de cambio comercial</div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-400">Bs</span>
                <input
                  type="number" inputMode="decimal" min="0.01" step="0.01"
                  aria-label="Tipo de cambio en bolivianos por dólar"
                  value={tcInput}
                  onChange={(e) => onTc(e.target.value)}
                  className="h-11 w-full rounded-xl bg-[#050d18] border border-[#1c3a63] px-3 text-white num text-lg font-bold outline-none focus:border-[#2f6bff]"
                />
                <button type="button" aria-label="Restablecer TC autorizado" title="Restablecer"
                  onClick={() => onTc(String(TIPO_DE_CAMBIO.valor))}
                  className="h-11 w-11 shrink-0 rounded-xl border border-[#1c3a63] flex items-center justify-center text-slate-300">
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>
              <p className="mt-3 text-xs text-slate-400 leading-relaxed">
                TC autorizado: <b className="text-slate-200">Bs {TIPO_DE_CAMBIO.valor.toFixed(2)}</b> el {fechaLegible(TIPO_DE_CAMBIO.fechaAutorizacion)}.
              </p>
              {modificado && <p className="mt-2 text-xs text-amber-300">TC modificado manualmente: la cotización lo indicará.</p>}
              {vencido && (
                <p className="mt-2 text-xs text-amber-300">
                  El TC autorizado tiene {antiguedad} días. Confirma si sigue vigente y actualiza <code>src/config/commercial.ts</code>.
                </p>
              )}
            </div>
          )}
        </div>

        <button type="button" onClick={onSalir} aria-label="Salir"
          className="h-10 w-10 rounded-xl border border-[#1c3a63] text-slate-300 flex items-center justify-center hover:text-rose-300">
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
}

// ══════════════════════════════════════════════════════════════════════
// components/Toast.tsx
// ══════════════════════════════════════════════════════════════════════
function Toast({ mensaje, onCerrar }: { mensaje: string; onCerrar: () => void }) {
  useEffect(() => {
    if (!mensaje) return;
    const t = setTimeout(onCerrar, 4200);
    return () => clearTimeout(t);
  }, [mensaje, onCerrar]);
  if (!mensaje) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed left-1/2 top-16 z-[150] w-[min(92vw,26rem)] -translate-x-1/2 rounded-xl bg-[#07162a] px-4 py-3 text-center text-sm font-semibold text-white shadow-xl border border-[#1c3a63]"
    >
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
    if (r.ok && r.rol) {
      setClave('');
      onLogin(r.rol);
    } else {
      setError(r.error || 'Acceso denegado. Intenta de nuevo.');
    }
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-[#050d18] safe-t safe-b overflow-y-auto">
      <div className="w-full max-w-sm rounded-3xl border border-[#1c3a63] bg-[#07162a] p-8 text-center shadow-2xl">
        <div className="mx-auto mb-6 w-16 h-16 rounded-2xl bg-[#2f6bff] flex items-center justify-center">
          <Lock className="w-8 h-8 text-white" aria-hidden />
        </div>
        <h1 className="text-3xl font-extrabold text-white tracking-tight">
          Celina <span className="text-[#22d3ee]">Quantum</span>
        </h1>
        <p className="mt-2 text-[11px] font-bold uppercase tracking-[0.22em] text-slate-400">4.0 · Intelligence Edition</p>
        <form onSubmit={enviar} className="mt-8 space-y-3 text-left">
          <label htmlFor="clave" className="sr-only">Clave de acceso</label>
          <input
            id="clave"
            type="password"
            autoComplete="current-password"
            value={clave}
            onChange={(e) => setClave(e.target.value)}
            placeholder="Tu clave de acceso"
            className={`w-full h-14 rounded-xl bg-[#050d18] border text-center text-lg tracking-widest text-white outline-none ${error ? 'border-rose-500' : 'border-[#1c3a63] focus:border-[#2f6bff]'}`}
          />
          <div className="min-h-5 text-center text-sm font-semibold text-rose-400" role="alert">{error}</div>
          <button
            type="submit"
            disabled={cargando || !clave}
            className="w-full h-14 rounded-xl bg-[#2f6bff] text-white font-bold flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {cargando ? <Loader2 className="w-5 h-5 animate-spin" /> : <Unlock className="w-5 h-5" />}
            Ingresar
          </button>
        </form>
        <div className="mt-8 pt-5 border-t border-[#1c3a63] text-[10px] uppercase tracking-widest text-slate-500">
          Desarrollado por <span className="font-bold text-slate-300">OSCAR SARAVIA ®</span>
        </div>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════
// features/inventory/ProjectSelector.tsx
// ══════════════════════════════════════════════════════════════════════
function ProjectSelector({ c, compacto }: { c: Cotizador; compacto?: boolean }) {
  const sel = `h-10 rounded-xl appearance-none pl-3 pr-8 text-sm font-bold outline-none cursor-pointer ${
    compacto ? 'bg-[#0b2140] border border-[#1c3a63] text-white focus:border-[#2f6bff]' : 'w-full h-12 bg-white border border-slate-300 text-slate-900 focus:border-[#2f6bff]'
  }`;
  const chevron = compacto ? 'text-slate-400' : 'text-slate-500';
  return (
    <div className={compacto ? 'flex items-center gap-2' : 'grid grid-cols-2 gap-2'}>
      <div className="relative">
        <label className="sr-only" htmlFor="sel-regional">Regional</label>
        <select id="sel-regional" value={c.regional} onChange={(e) => c.setRegional(e.target.value)} className={sel}>
          {Object.keys(PROYECTOS_POR_REGIONAL).map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
        <ChevronDown className={`pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 ${chevron}`} />
      </div>
      <div className="relative">
        <label className="sr-only" htmlFor="sel-proyecto">Proyecto</label>
        <select id="sel-proyecto" value={c.proyecto} onChange={(e) => c.setProyecto(e.target.value)} className={sel + (compacto ? ' min-w-48' : '')}>
          {PROYECTOS_POR_REGIONAL[c.regional]?.map((p) => <option key={p} value={p}>{p}</option>)}
          <option value="OTRO">OTRO…</option>
        </select>
        <ChevronDown className={`pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 ${chevron}`} />
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════
// features/quotation/LoteCard.tsx
// ══════════════════════════════════════════════════════════════════════
/** Ficha comercial del terreno seleccionado. La inicial se muestra primero en dinero. */
function LoteCard({ c, onVerMapa }: { c: Cotizador; onVerMapa: () => void }) {
  const l = c.loteActual;
  if (!l) return null;
  const libre = esCotizable(l.estado);
  const lista = l.superficie * l.precio;
  const p = c.preview;
  const credito = c.modalidad === 'credito';
  const tc = Number(c.tcInput) || TIPO_DE_CAMBIO.valor;
  return (
    <Card className="p-3.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 truncate">{l.proyecto}</div>
          <div className="text-xl font-extrabold text-[#07162a] leading-tight">
            UV {l.uv} · MZN {l.mzn} · Lote {l.lote}
          </div>
        </div>
        <Badge tono={libre ? 'ok' : 'err'}>{l.estado || 'SIN ESTADO'}</Badge>
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-600">
        <span className="flex items-center gap-1"><Ruler className="w-4 h-4" /> <b className="num text-[#07162a]">{l.superficie}</b> m²</span>
        <span className="flex items-center gap-1"><Tag className="w-4 h-4" /> US$ <b className="num text-[#07162a]">{formatMoney(l.precio)}</b>/m²</span>
        {l.categoria && l.categoria !== 'ESTÁNDAR' && <span className="font-semibold">{l.categoria}</span>}
      </div>
      <div className="mt-3 rounded-xl bg-slate-50 border border-slate-200 p-3">
        {credito ? (
          <>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Cuota inicial</div>
            {p?.ok && (c.inicialPct !== '' || c.inicialMonto !== '') ? (
              <div className="num text-2xl font-extrabold text-[#07162a]">US$ {formatMoney(p.inicialMonto)}</div>
            ) : (
              <div className="text-sm text-slate-500">Ingresa la inicial del cliente para calcularla.</div>
            )}
          </>
        ) : (
          <>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Valor de contado</div>
            {p?.ok ? (
              <div className="num text-2xl font-extrabold text-[#07162a]">US$ {formatMoney(p.precioFinal)}</div>
            ) : (
              <div className="text-sm text-slate-500">—</div>
            )}
          </>
        )}
        <div className="mt-1 text-xs text-slate-500 num">
          Precio de lista US$ {formatMoney(lista)} · Ref. Bs {formatMoney(lista * tc)}
        </div>
      </div>
      <button type="button" onClick={onVerMapa}
        className="mt-3 h-11 w-full rounded-xl border border-slate-300 bg-white text-sm font-bold text-[#07162a] flex items-center justify-center gap-2">
        <MapPin className="w-4 h-4 text-[#22d3ee]" /> Ver ubicación en el mapa
      </button>
    </Card>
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
      <td style={{ padding: '6px 0', color: '#475569' }}>{k}</td>
      <td style={{ padding: '6px 0', textAlign: 'right', fontWeight: fuerte ? 800 : 600 }}>{v}</td>
    </tr>
  );
  return (
    <div className="print-only" style={{ fontFamily: 'Plus Jakarta Sans, system-ui, sans-serif', fontSize: 13 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '3px solid #2f6bff', paddingBottom: 10 }}>
        <div>
          <div style={{ fontSize: 22, fontWeight: 800 }}>Celina Quantum</div>
          <div style={{ color: '#475569' }}>Cotización · Campaña de Descuentos</div>
        </div>
        <div style={{ textAlign: 'right', color: '#475569' }}>
          <div style={{ fontWeight: 700 }}>{q.id}</div>
          <div>{fechaLegible(q.fechaCotizacion)}</div>
        </div>
      </div>
      {i.cliente.trim() && <p style={{ marginTop: 14 }}>Cliente: <b>{i.cliente.trim()}</b></p>}
      <h3 style={{ margin: '16px 0 6px' }}>Terreno</h3>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <tbody>
          {fila('Proyecto', String(p.projectId ?? i.proyecto))}
          {fila('Ubicación', `UV ${i.uv || '-'} · MZN ${i.mzn || '-'} · Lote ${i.lote || '-'}`)}
          {fila('Superficie', `${i.superficie} m²`)}
          {i.categoria && i.categoria !== 'ESTÁNDAR' ? fila('Categoría', i.categoria) : null}
        </tbody>
      </table>
      <h3 style={{ margin: '16px 0 6px' }}>Condiciones económicas</h3>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <tbody>
          {fila('Precio de lista', `US$ ${formatMoney(p.precioLista)}`)}
          {fila(`Descuento (${formatPct(p.descuentoAplicadoPct)}%)`, `− US$ ${formatMoney(p.ahorro)}`)}
          {fila('Ahorro total', `US$ ${formatMoney(p.ahorro)}`)}
          {fila('Precio final', `US$ ${formatMoney(p.precioFinal)}  (Bs ${formatMoney(p.precioFinalBs)})`, true)}
          {credito && q.cuota && (
            <>
              {fila(`Cuota inicial (${formatPct(p.inicialPct)}%)`, `US$ ${formatMoney(p.inicialMonto)}  (Bs ${formatMoney(p.inicialMontoBs)})`, true)}
              {fila('Saldo financiado', `US$ ${formatMoney(p.saldoFinanciar)}`)}
              {fila(`Cuota mensual · ${q.plazo} ${q.plazo === 1 ? 'año' : 'años'}`, `US$ ${formatMoney(q.cuota.cuota)}  (Bs ${formatMoney(q.cuotaBs)})`, true)}
              {fila('Primer pago', q.cronograma[0]?.mesLabel ?? '-')}
            </>
          )}
          {!credito && fila('Modalidad', `Contado / liquidación${i.diasLiquidacion > 0 ? ` en ${i.diasLiquidacion <= 30 ? 'hasta 30' : 'más de 30'} días` : ''}`)}
        </tbody>
      </table>
      <p style={{ marginTop: 14, color: '#334155' }}>
        Tipo de cambio: Bs {q.tc.toFixed(2)} por US$ 1 (autorizado el {fechaLegible(q.tcFechaAutorizacion)}). {AVISO_BS}
      </p>
      {q.advertencias.length > 0 && (
        <ul style={{ color: '#92400e' }}>{q.advertencias.map((a) => <li key={a}>{a}</li>)}</ul>
      )}
      <p style={{ marginTop: 18, fontSize: 11, color: '#64748b' }}>
        Condiciones sujetas a disponibilidad del lote y a la vigencia de la campaña. Esta cotización no constituye promesa de rentabilidad ni garantía de valorización.
      </p>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════
// features/campaigns/CampaignBanner.tsx
// ══════════════════════════════════════════════════════════════════════
function CampaignBanner({ proyecto }: { proyecto: string }) {
  const c = getActiveCampaign(proyecto, fechaBolivia());
  const tiers = c.vigente && c.rule ? c.rule.creditTiers : [];
  return (
    <div className="rounded-2xl border border-sky-200 bg-sky-50 p-3.5 space-y-2">
      <div className="flex items-start gap-2">
        <Sparkles className="w-4 h-4 text-[#2f6bff] mt-0.5 shrink-0" aria-hidden />
        <div className="min-w-0">
          <div className="text-sm font-extrabold text-[#07162a] leading-tight">{c.label}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Vigente desde {fechaLegible(CAMPAIGN_STATUS.vigenteDesde)}
            {CAMPAIGN_STATUS.vigenteHasta ? ` hasta ${fechaLegible(CAMPAIGN_STATUS.vigenteHasta)}` : ' · sin fecha de cierre definida'}
          </div>
        </div>
      </div>
      {c.vigente && tiers.length > 0 && c.rule && (
        <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[12px] text-slate-700">
          {tiers.map((t, i) => {
            const sig = tiers[i + 1];
            return (
              <div key={t.minPct} className="flex justify-between gap-2">
                <span>Inicial {t.minPct}%{sig ? `–${sig.minPct}%` : ' o más'}</span>
                <b className="num text-[#07162a]">{t.discountPct}%</b>
              </div>
            );
          })}
          <div className="flex justify-between gap-2 col-span-2 border-t border-sky-200 pt-1 mt-0.5">
            <span>Contado / liquidación ≤ {c.rule.cashMaxDays} días</span>
            <b className="num text-[#07162a]">{c.rule.cashDiscountPct}%</b>
          </div>
        </div>
      )}
      {c.kind === 'excluido' && <div className="text-[12px] text-slate-600">Este proyecto no tiene descuentos en la campaña vigente; se cotiza a precio de lista.</div>}
      {c.avisos.map((a) => (
        <Aviso key={a} tono="warn" icono={<AlertCircle className="w-4 h-4" />}>{a}</Aviso>
      ))}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════
// features/inventory/InventoryStatus.tsx
// ══════════════════════════════════════════════════════════════════════
const NOMBRE_FUENTE = { api: 'API viva', local: 'Respaldo lotes.json', github: 'Respaldo GitHub' } as const;

function InventoryStatus({ c }: { c: Cotizador }) {
  const { inv } = c;
  const snap = inv.snapshot;
  const hora = snap ? new Date(snap.fetchedAt).toLocaleTimeString('es-BO', { hour: '2-digit', minute: '2-digit' }) : '';
  const sinEstados = snap ? !fuenteInformaEstado(snap.lotes) : false;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        {inv.estado === 'cargando' && (
          <Badge tono="info"><Loader2 className="w-3 h-3 animate-spin" /> Sincronizando inventario…</Badge>
        )}
        {snap && (
          <Badge tono={c.desactualizado || inv.degradado ? 'warn' : 'ok'}>
            {snap.source === 'api' ? <Server className="w-3 h-3" /> : <Database className="w-3 h-3" />}
            {NOMBRE_FUENTE[snap.source]} · {hora} · {snap.lotes.length} lotes
          </Badge>
        )}
        <div className="ml-auto flex items-center gap-1.5">
          <div className="flex rounded-lg border border-slate-300 overflow-hidden text-[11px] font-bold" role="group" aria-label="Fuente de inventario">
            <button type="button" onClick={() => c.setUsarApi(true)} aria-pressed={c.usarApi}
              className={`px-2.5 h-8 ${c.usarApi ? 'bg-[#2f6bff] text-white' : 'bg-white text-slate-600'}`}>API</button>
            <button type="button" onClick={() => c.setUsarApi(false)} aria-pressed={!c.usarApi}
              className={`px-2.5 h-8 ${!c.usarApi ? 'bg-[#2f6bff] text-white' : 'bg-white text-slate-600'}`}>JSON</button>
          </div>
          <button type="button" onClick={inv.recargar} aria-label="Actualizar inventario"
            className="h-8 w-8 rounded-lg border border-slate-300 bg-white text-slate-600 flex items-center justify-center">
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>
      {inv.degradado && snap && (
        <Aviso tono="warn" icono={<AlertCircle className="w-4 h-4" />}>
          La fuente preferida no respondió; se usa {NOMBRE_FUENTE[snap.source].toLowerCase()}. {inv.error && <span className="opacity-80">({inv.error})</span>}
        </Aviso>
      )}
      {c.desactualizado && (
        <Aviso tono="warn" icono={<AlertCircle className="w-4 h-4" />}>
          Inventario desactualizado (más de 30 min). Pulsa actualizar y confirma la disponibilidad antes de cotizar.
        </Aviso>
      )}
      {inv.estado === 'error' && (
        <Aviso tono="err" icono={<AlertCircle className="w-4 h-4" />}>
          No se pudo cargar el inventario ({inv.error}). Puedes reintentar con actualizar.
          {!c.esAdmin && ' Mientras tanto la captura manual queda habilitada y la cotización saldrá marcada como NO verificada.'}
        </Aviso>
      )}
      {sinEstados && (
        <Aviso tono="err" icono={<AlertCircle className="w-4 h-4" />}>
          La fuente no informa el estado de los lotes: no se puede verificar disponibilidad y no se muestran lotes a los asesores.
        </Aviso>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════
// features/quotation/QuoteForm.tsx
// ══════════════════════════════════════════════════════════════════════
function Select({ children, ...p }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className="relative">
      <select {...p} className={selectCls + ' ' + (p.className ?? '')}>{children}</select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
    </div>
  );
}

function QuoteForm({ c, onCotizar, mostrarSelectorProyecto }: {
  c: Cotizador; onCotizar: () => void; mostrarSelectorProyecto: boolean;
}) {
  const credito = c.modalidad === 'credito';
  const bloqueadoCatalogo = c.modoCatalogo;
  const p = c.preview;
  const nombreProyecto = c.proyecto === 'OTRO' ? c.proyectoPersonalizado : c.proyecto;
  const maxDesc = p?.ok ? p.descuentoMaximoPct : 0;
  const mostrarErrorPreview = !!p && !p.ok && (c.intentoCotizar || (credito && (c.inicialPct !== '' || c.inicialMonto !== '')) || c.descManual !== '');

  return (
    <form
      onSubmit={(e) => { e.preventDefault(); onCotizar(); }}
      className="space-y-4"
      noValidate
    >
      {mostrarSelectorProyecto && (
        <div>
          <Label>Regional y proyecto</Label>
          <ProjectSelector c={c} />
        </div>
      )}
      {c.proyecto === 'OTRO' && (
        <div>
          <Label>Nombre del proyecto</Label>
          <input className={inputCls} value={c.proyectoPersonalizado} onChange={(e) => c.setProyectoPersonalizado(e.target.value)} placeholder="Escribe el nombre del proyecto" />
          {c.proyectoPersonalizado && !c.canon && (
            <p className="mt-1.5 text-xs text-amber-700">Proyecto no reconocido: no se aplicarán descuentos automáticos hasta validarlo.</p>
          )}
        </div>
      )}

      <InventoryStatus c={c} />

      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-slate-200/70" role="tablist" aria-label="Modalidad">
        {(['credito', 'contado'] as const).map((m) => (
          <button key={m} type="button" role="tab" aria-selected={c.modalidad === m} onClick={() => c.setModalidad(m)}
            className={`h-11 rounded-xl text-sm font-bold ${c.modalidad === m ? 'bg-white text-[#07162a] shadow-sm' : 'text-slate-600'}`}>
            {m === 'credito' ? 'Venta a plazos' : 'Contado / liquidación'}
          </button>
        ))}
      </div>

      <CampaignBanner proyecto={nombreProyecto} />

      <div>
        <Label hint="(opcional, para WhatsApp)">Cliente</Label>
        <input className={inputCls} value={c.cliente} onChange={(e) => c.setCliente(e.target.value)} placeholder="Ej. Juan Pérez" autoComplete="off" />
      </div>

      {/* ───── Ubicación del lote ───── */}
      <Card className="p-3.5 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-sm font-extrabold text-[#07162a]">Ubicación del lote</span>
          {c.puedeManual && c.tieneInventario && (
            <button type="button" onClick={() => c.setModoManual(!c.modoManual)}
              className="h-8 px-2.5 rounded-lg border border-slate-300 text-[11px] font-bold text-slate-600 flex items-center gap-1">
              <Edit2 className="w-3 h-3" /> {c.modoManual ? 'Usar inventario' : 'Captura manual'}
            </button>
          )}
        </div>
        <div className="grid grid-cols-3 gap-2">
          {(['uv', 'mzn', 'lote'] as const).map((k) => {
            const valor = k === 'uv' ? c.uv : k === 'mzn' ? c.mzn : c.lote;
            const opciones = k === 'uv' ? c.uvs : k === 'mzn' ? c.mzns : c.lotes;
            const cambiar = k === 'uv' ? c.alCambiarUv : k === 'mzn' ? c.alCambiarMzn : c.alCambiarLote;
            return (
              <div key={k}>
                <Label>{k === 'uv' ? 'UV' : k === 'mzn' ? 'MZN' : 'Lote'}</Label>
                {bloqueadoCatalogo ? (
                  <Select value={valor} onChange={(e) => cambiar(e.target.value)} aria-label={k}
                    disabled={k !== 'uv' && !(k === 'mzn' ? c.uv : c.mzn)}>
                    <option value="" disabled hidden>—</option>
                    {opciones.map((o) => <option key={o} value={o}>{o}</option>)}
                  </Select>
                ) : (
                  <input className={inputCls + ' text-center'} value={valor} onChange={(e) => cambiar(e.target.value)} placeholder={k === 'uv' ? '49' : k === 'mzn' ? '6' : '9'} aria-label={k} />
                )}
              </div>
            );
          })}
        </div>
        {!c.tieneInventario && c.inv.estado !== 'cargando' && !!c.canon && (
          <Aviso tono="warn" icono={<AlertCircle className="w-4 h-4" />}>
            Sin inventario para este proyecto: la cotización saldrá marcada como <b>no verificada</b>.
          </Aviso>
        )}
        {c.loteActual && (
          <div className="flex items-center justify-between text-sm">
            <span className="text-slate-500">Estado en inventario</span>
            <span className={`font-extrabold ${c.loteNoCotizable ? 'text-rose-700' : 'text-emerald-700'}`}>{c.estadoLote || 'SIN ESTADO'}</span>
          </div>
        )}
        {c.operacionEspecial && (
          <div className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-sm text-rose-900 space-y-2">
            <div className="flex gap-2 font-bold"><ShieldAlert className="w-4 h-4 mt-0.5 shrink-0" />Operación especial: el lote no está disponible.</div>
            <label className="flex items-start gap-2 text-[13px]">
              <input type="checkbox" className="mt-1 w-4 h-4 accent-rose-600" checked={c.opEspecialOk} onChange={(e) => c.setOpEspecialOk(e.target.checked)} />
              Confirmo que cotizo este lote bajo autorización de dirección. Quedará registrado.
            </label>
          </div>
        )}

        <div>
          <Label>Categoría</Label>
          <input className={inputCls} value={c.categoria} onChange={(e) => c.setCategoria(e.target.value)} readOnly={bloqueadoCatalogo} placeholder="Ej. LOTE S/CALLE ESQ. A" />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label hint="(m²)">Superficie</Label>
            <input type="number" inputMode="decimal" step="0.01" className={inputCls + ' num font-bold'} value={c.superficie}
              onChange={(e) => c.setSuperficie(e.target.value)} readOnly={bloqueadoCatalogo} placeholder="300" />
          </div>
          <div>
            <Label hint="(US$/m²)">Precio</Label>
            <input type="number" inputMode="decimal" step="0.01" className={inputCls + ' num font-bold'} value={c.precio}
              onChange={(e) => c.setPrecio(e.target.value)} readOnly={bloqueadoCatalogo} placeholder="45" />
          </div>
        </div>
        {bloqueadoCatalogo && (
          <p className="flex items-center gap-1.5 text-[11px] text-slate-500"><Lock className="w-3 h-3" /> Superficie y precio provienen del inventario y no se pueden editar.</p>
        )}
      </Card>

      {/* ───── Condiciones ───── */}
      {credito ? (
        <Card className="p-3.5 space-y-3">
          <div className="text-sm font-extrabold text-[#07162a]">Cuota inicial y plazo</div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label hint="(US$)">Monto</Label>
              <input type="number" inputMode="decimal" min="0" step="0.01"
                className={inputCls + ' num font-extrabold ' + (c.modoInicial === 'monto' ? 'border-[#2f6bff]' : '')}
                value={c.modoInicial === 'monto' ? c.inicialMonto : p?.ok && c.inicialPct !== '' ? String(p.inicialMonto) : ''}
                onFocus={() => c.setModoInicial('monto')}
                onChange={(e) => { c.setModoInicial('monto'); c.setInicialMonto(e.target.value); }}
                placeholder={c.modoInicial === 'porcentaje' ? 'Auto' : 'Ej. 1000'} />
            </div>
            <div>
              <Label hint="(%)">Porcentaje</Label>
              <input type="number" inputMode="decimal" min="0" step="0.01"
                className={inputCls + ' num ' + (c.modoInicial === 'porcentaje' ? 'border-[#2f6bff] font-extrabold' : '')}
                value={c.modoInicial === 'porcentaje' ? c.inicialPct : p?.ok && c.inicialMonto !== '' ? String(Number(p.inicialPct.toFixed(2))) : ''}
                onFocus={() => c.setModoInicial('porcentaje')}
                onChange={(e) => { c.setModoInicial('porcentaje'); c.setInicialPct(e.target.value); }}
                placeholder={c.modoInicial === 'monto' ? 'Auto' : 'Ej. 15'} />
            </div>
          </div>
          {c.inicialSugerida && c.modoInicial === 'monto' && (
            <p className="text-[11px] text-slate-500">Monto sugerido por el inventario del lote; puedes modificarlo.</p>
          )}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label>Plazo</Label>
              <Select value={c.anios} onChange={(e) => c.setAnios(e.target.value)} aria-label="Plazo en años">
                <option value="" disabled hidden>Selecciona</option>
                {Array.from({ length: PLAZO_MAX_ANIOS }, (_, i) => i + 1).map((a) => (
                  <option key={a} value={a}>{a} {a === 1 ? 'año' : 'años'}</option>
                ))}
              </Select>
            </div>
            <div>
              <Label>Primer pago</Label>
              <input type="month" className={inputCls} value={c.primerMes} onChange={(e) => c.setPrimerMes(e.target.value)} />
            </div>
          </div>
        </Card>
      ) : (
        <Card className="p-3.5 space-y-3">
          <div className="text-sm font-extrabold text-[#07162a]">Liquidación</div>
          <Select value={String(c.diasLiq)} onChange={(e) => c.setDiasLiq(Number(e.target.value))} aria-label="Plazo de liquidación">
            <option value="0">Venta al contado</option>
            <option value="30">Liquidación hasta 30 días</option>
            <option value="31">Liquidación en más de 30 días</option>
          </Select>
          {c.diasLiq > 30 && (
            <p className="text-xs text-amber-700">Más de 30 días no califica para el descuento de contado.</p>
          )}
        </Card>
      )}

      <div>
        <Label hint={p?.ok ? `(máx. ${formatPct(maxDesc)}%)` : '(opcional)'}>Descuento a aplicar %</Label>
        <input type="number" inputMode="decimal" min="0" step="0.01" className={inputCls + ' num'} value={c.descManual}
          onChange={(e) => c.setDescManual(e.target.value)} placeholder={p?.ok ? `Vacío = máximo autorizado (${formatPct(maxDesc)}%)` : 'Vacío = máximo autorizado'} />
        <p className="mt-1 text-[11px] text-slate-500">Puedes aplicar menos que el máximo; nunca más. No se combinan descuentos.</p>
      </div>

      {/* ───── Vista previa viva ───── */}
      {p && (
        <Card className="p-3.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">Vista previa</div>
          {p.ok ? (
            <>
              <Fila k="Precio de lista" v={`US$ ${formatMoney(p.precioLista)}`} />
              <Fila k={`Descuento ${formatPct(p.descuentoAplicadoPct)}%`} v={`− US$ ${formatMoney(p.ahorro)}`} tono="ok" />
              <Fila k="Precio final" v={`US$ ${formatMoney(p.precioFinal)}`} fuerte />
              {credito && <Fila k={`Inicial (${formatPct(p.inicialPct)}%)`} v={`US$ ${formatMoney(p.inicialMonto)}`} />}
              {c.inicialPct === '' && c.inicialMonto === '' && credito && (
                <p className="text-[11px] text-slate-500 mt-1">Con la inicial mínima del 2%. Ingresa la inicial real del cliente.</p>
              )}
            </>
          ) : mostrarErrorPreview ? (
            <Aviso tono="err" icono={<AlertCircle className="w-4 h-4" />}>{p.errors[0]}</Aviso>
          ) : (
            <p className="text-sm text-slate-500">Completa la inicial para ver el precio.</p>
          )}
        </Card>
      )}

      {c.errores.length > 0 && (
        <Aviso tono="err" icono={<AlertCircle className="w-4 h-4" />}>
          <ul className="list-disc pl-4 space-y-0.5">{c.errores.map((e) => <li key={e}>{e}</li>)}</ul>
        </Aviso>
      )}

      <BotonPrimario type="submit" className="w-full h-14 text-base">
        <Calculator className="w-5 h-5" /> Cotizar
      </BotonPrimario>
    </form>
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
    `📐 *Ubicación:* UV ${i.uv || '-'} | MZN ${i.mzn || '-'} | Lote ${i.lote || '-'} (${i.superficie} m²)\n` +
    lineaCategoria(q) +
    `💎 *Precio de lista:* US$ ${formatMoney(p.precioLista)}\n` +
    (i.ubicacionUrl ? `🗺️ *Ubicación en el mapa:* ${i.ubicacionUrl}\n` : '') +
    `\n`;
  const descuento =
    p.descuentoAplicadoPct > 0
      ? `🎁 *Descuento (${formatPct(p.descuentoAplicadoPct)}%):* -US$ ${formatMoney(p.ahorro)}\n`
      : `ℹ️ *Sin descuento de campaña para esta cotización.*\n`;
  const pie =
    `\n📅 *Cotización del ${fechaLegible(q.fechaCotizacion)}* · TC referencial Bs ${q.tc.toFixed(2)} (autorizado el ${fechaLegible(q.tcFechaAutorizacion)})\n` +
    `_${AVISO_BS}_\n` +
    `_Precios y condiciones sujetos a disponibilidad del lote y a la vigencia de la campaña._`;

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
// features/quotation/QuoteResult.tsx
// ══════════════════════════════════════════════════════════════════════
function QuoteResult({ q, onAviso }: { q: Quotation; onAviso: (m: string) => void }) {
  const [verCronograma, setVerCronograma] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const p = q.precio;
  const credito = q.input.modalidad === 'credito';

  const enviarWhatsApp = () =>
    window.open(`https://wa.me/?text=${encodeURIComponent(whatsappText(q))}`, '_blank', 'noopener,noreferrer');

  const copiar = async () => {
    const texto = whatsappText(q);
    try {
      if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(texto);
      else {
        const f = document.createElement('textarea');
        f.value = texto;
        f.style.position = 'fixed';
        f.style.left = '-9999px';
        document.body.appendChild(f);
        try {
          f.select();
          if (!document.execCommand('copy')) throw new Error('copy');
        } finally {
          f.remove();
        }
      }
      setCopiado(true);
      onAviso('✅ Cotización copiada al portapapeles.');
    } catch {
      onAviso('⚠️ No se pudo copiar. Usa el botón de WhatsApp.');
    }
  };

  return (
    <div className="space-y-3">
      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h3 className="flex items-center gap-2 text-lg font-extrabold text-[#07162a]">
            <ShieldCheck className="w-5 h-5 text-[#2f6bff]" /> Propuesta de inversión
          </h3>
          <span className="num text-[11px] font-bold text-slate-400">{q.id}</span>
        </div>
        <div className="flex flex-wrap gap-1.5 mb-3">
          <Badge tono="info">{p.campaignLabel}</Badge>
          {q.input.origenDatos === 'manual' && <Badge tono="warn">Datos manuales · no verificados</Badge>}
          {q.input.operacionEspecial && <Badge tono="err">Operación especial</Badge>}
          {q.tcModificadoManualmente && <Badge tono="warn">TC modificado</Badge>}
        </div>

        <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 mb-3">
          <div className="text-sm font-extrabold text-[#07162a]">{p.projectId ?? q.input.proyecto}</div>
          <div className="text-xs text-slate-600 mt-0.5">
            UV {q.input.uv || '-'} · MZN {q.input.mzn || '-'} · Lote {q.input.lote || '-'} · {q.input.superficie} m²
            {q.input.categoria && q.input.categoria !== 'ESTÁNDAR' ? ` · ${q.input.categoria}` : ''}
          </div>
        </div>

        <Fila k="Precio de lista" v={`US$ ${formatMoney(p.precioLista)}`} />
        <Fila k={`Descuento aplicado (${formatPct(p.descuentoAplicadoPct)}%)${p.descuentoMaximoPct > p.descuentoAplicadoPct ? ` · máx. ${formatPct(p.descuentoMaximoPct)}%` : ''}`} v={`− US$ ${formatMoney(p.ahorro)}`} tono="ok" />
        <div className="my-2 rounded-xl bg-[#07162a] text-white p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            {credito ? 'Valor final del terreno' : 'Valor final de inversión'}
          </div>
          <div className="num text-3xl font-extrabold tracking-tight mt-0.5">US$ {formatMoney(p.precioFinal)}</div>
          <div className="num text-sm text-sky-200 mt-0.5">Ref.: Bs {formatMoney(p.precioFinalBs)}</div>
        </div>
        {p.ahorro > 0 && <div className="text-sm font-bold text-emerald-700 text-center">Ahorras US$ {formatMoney(p.ahorro)}</div>}
      </Card>

      {credito && q.cuota && (
        <Card className="p-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-sky-50 border border-sky-200 p-3">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Cuota inicial</div>
              <div className="num text-xl whitespace-nowrap font-extrabold text-[#07162a]">US$ {formatMoney(p.inicialMonto)}</div>
              <div className="num text-xs text-slate-600">{formatPct(p.inicialPct)}% · Bs {formatMoney(p.inicialMontoBs)}</div>
            </div>
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Cuota mensual · {q.plazo} {q.plazo === 1 ? 'año' : 'años'}</div>
              <div className="num text-xl whitespace-nowrap font-extrabold text-emerald-800">US$ {formatMoney(q.cuota.cuota)}</div>
              <div className="num text-xs text-slate-600">Ref.: Bs {formatMoney(q.cuotaBs)}</div>
            </div>
          </div>
          <div className="mt-3">
            <Fila k="Saldo financiado" v={`US$ ${formatMoney(p.saldoFinanciar)}`} />
            <Fila k="Cuota = capital + interés" v={`US$ ${formatMoney(q.cuota.pagoPuro)}`} />
            <Fila k="Seguro mensual" v={`US$ ${formatMoney(q.cuota.seguro)}`} />
          </div>
        </Card>
      )}

      {!credito && (
        <Card className="p-4">
          <Fila k="Total referencial en bolivianos" v={`Bs ${formatMoney(p.precioFinalBs)}`} fuerte />
          <p className="text-xs text-slate-500 mt-1 leading-relaxed">
            Equivale a aplicar el {formatPct(p.descuentoAplicadoPct)}% sobre el TC (Bs {p.tcEquivalente.toFixed(2)} por US$ sobre el precio de lista).
            Es la misma ventaja expresada de otra forma; no se suma al descuento en dólares.
          </p>
        </Card>
      )}

      <Aviso tono="info">
        <div className="font-bold">TC Bs {q.tc.toFixed(2)} / US$ 1 · cotizado el {fechaLegible(q.fechaCotizacion)}</div>
        <div className="text-[12px] opacity-90">TC autorizado el {fechaLegible(q.tcFechaAutorizacion)}. {AVISO_BS}</div>
      </Aviso>

      {q.advertencias.map((a) => (
        <Aviso key={a} tono="warn" icono={<AlertCircle className="w-4 h-4" />}>{a}</Aviso>
      ))}

      {credito && (
        <>
          <Card className="overflow-hidden">
            <button type="button" onClick={() => setVerCronograma((v) => !v)} aria-expanded={verCronograma}
              className="w-full flex items-center justify-between gap-2 p-3.5 text-left">
              <span className="flex items-center gap-2 font-bold text-[#07162a] text-sm">
                <Calendar className="w-4 h-4 text-[#2f6bff]" /> Cronograma de pagos ({q.cronograma.length} cuotas)
              </span>
              <ChevronDown className={`w-5 h-5 text-slate-500 transition-transform ${verCronograma ? 'rotate-180' : ''}`} />
            </button>
            {verCronograma && (
              <div className="max-h-72 overflow-y-auto scroll-contain border-t border-slate-200">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-slate-100 text-slate-500 uppercase tracking-wider text-[10px]">
                    <tr><th className="p-2.5 text-left">Cuota</th><th className="p-2.5 text-left">Mes</th><th className="p-2.5 text-right">US$</th></tr>
                  </thead>
                  <tbody className="num">
                    {q.cronograma.map((r) => (
                      <tr key={r.nro} className="border-t border-slate-100">
                        <td className="p-2.5 text-slate-500">#{r.nro}</td>
                        <td className="p-2.5">{r.mesLabel}</td>
                        <td className="p-2.5 text-right font-bold">{formatMoney(r.cuotaUsd)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <Card className="p-3.5">
            <div className="text-sm font-bold text-[#07162a] mb-2">Comparativa de plazos (mismo saldo)</div>
            <div className="max-h-64 overflow-y-auto scroll-contain">
              <table className="w-full text-sm num">
                <thead className="text-[10px] uppercase tracking-wider text-slate-500">
                  <tr><th className="text-left py-1">Plazo</th><th className="text-right py-1">US$/mes</th><th className="text-right py-1">Bs ref.</th></tr>
                </thead>
                <tbody>
                  {q.plazos.map((r) => (
                    <tr key={r.anio} className={r.esActual ? 'bg-sky-50 font-extrabold text-[#07162a]' : 'text-slate-700'}>
                      <td className="py-1.5 pl-1.5">{r.anio} {r.anio === 1 ? 'año' : 'años'}</td>
                      <td className="py-1.5 text-right">{formatMoney(r.cuotaUsd)}</td>
                      <td className="py-1.5 pr-1.5 text-right text-slate-500">{formatMoney(r.cuotaBs)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}

      <div className="grid grid-cols-2 gap-2">
        <BotonSecundario type="button" onClick={copiar}>
          {copiado ? <CheckCircle2 className="w-5 h-5 text-emerald-600" /> : <FileText className="w-5 h-5" />} {copiado ? 'Copiado' : 'Copiar'}
        </BotonSecundario>
        <BotonSecundario type="button" onClick={() => window.print()}>
          <Printer className="w-5 h-5" /> Imprimir / PDF
        </BotonSecundario>
        <button type="button" onClick={enviarWhatsApp}
          className="col-span-2 h-12 rounded-xl bg-[#1fa855] text-white font-bold flex items-center justify-center gap-2">
          <Send className="w-5 h-5" /> Enviar por WhatsApp
        </button>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════
// features/urban-intelligence/useAnchors.ts
// ══════════════════════════════════════════════════════════════════════
export type EstadoAnclas = 'cargando' | 'sin_datos' | 'ok' | 'error';

/**
 * Carga el catálogo de anclas del proyecto desde /anclas/<slug>.geojson.
 * Si el archivo no existe (o el servidor responde con la página de la app) → "sin_datos":
 * el sistema queda listo para recibir datos y NO muestra información ficticia.
 */
export function useAnchors(slug: string, centro: Coord | null) {
  const [raw, setRaw] = useState<unknown>(null);
  const [estado, setEstado] = useState<EstadoAnclas>('cargando');

  useEffect(() => {
    const ac = new AbortController();
    setEstado('cargando');
    setRaw(null);
    (async () => {
      try {
        const res = await fetch(`/anclas/${encodeURIComponent(slug)}.geojson`, { signal: ac.signal });
        if (!res.ok) return setEstado('sin_datos');
        const txt = await res.text();
        let json: unknown;
        try {
          json = JSON.parse(txt);
        } catch {
          return setEstado('sin_datos');
        }
        setRaw(json);
        setEstado('ok');
      } catch (e) {
        if ((e as Error)?.name !== 'AbortError') setEstado('error');
      }
    })();
    return () => ac.abort();
  }, [slug]);

  const validado = useMemo(
    () => (raw && centro ? validarAnclas(raw, centro) : { anclas: [] as Ancla[], descartadas: [] }),
    [raw, centro]
  );
  return { estado, anclas: validado.anclas, descartadas: validado.descartadas };
}

// ══════════════════════════════════════════════════════════════════════
// features/urban-intelligence/AnchorPanel.tsx
// ══════════════════════════════════════════════════════════════════════
interface Props_AnchorPanel {
  estado: EstadoAnclas;
  anclas: Ancla[];
  descartadas: number;
  mostrar: boolean;
  onMostrar: (v: boolean) => void;
  radioKm: number;
  onRadio: (r: number) => void;
  categorias: ReadonlySet<CategoriaAncla>;
  onCategorias: (s: Set<CategoriaAncla>) => void;
  seleccionada: string | null;
  onSeleccionar: (id: string | null) => void;
  conectadas: ReadonlySet<string>;
  onConectar: (id: string) => void;
  proyecto: string;
}

function AnchorPanel(p: Props_AnchorPanel) {
  const visibles = useMemo(
    () => filtrarAnclas(p.anclas, { radioKm: p.radioKm, categorias: p.categorias }),
    [p.anclas, p.radioKm, p.categorias]
  );
  const presentes = useMemo(() => new Set(p.anclas.map((a) => a.categoria)), [p.anclas]);

  const alternar = (c: CategoriaAncla) => {
    const s = new Set(p.categorias);
    if (s.has(c)) s.delete(c); else s.add(c);
    p.onCategorias(s);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="flex items-center gap-2 text-base font-extrabold text-[#07162a]">
          <MapPin className="w-5 h-5 text-[#22d3ee]" /> Entorno urbano
        </h3>
        <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
          Mostrar en mapa
          <input type="checkbox" className="w-5 h-5 accent-sky-600" checked={p.mostrar} onChange={(e) => p.onMostrar(e.target.checked)} />
        </label>
      </div>

      {p.estado === 'cargando' && <p className="text-sm text-slate-500">Cargando anclas…</p>}
      {p.estado === 'error' && <Aviso tono="err">No se pudo leer el catálogo de anclas de {p.proyecto}. Reintenta más tarde.</Aviso>}
      {p.estado === 'sin_datos' && (
        <Aviso tono="info" icono={<Info className="w-4 h-4" />}>
          <b>Sin catálogo verificado para {p.proyecto}.</b> No se muestran hospitales, vías ni proyectos hasta cargar datos con fuente y fecha de verificación
          (ver <code>docs/ANCLAS-ESQUEMA.md</code>). No se inventan puntos ni tiempos.
        </Aviso>
      )}
      {p.descartadas > 0 && (
        <Aviso tono="warn">{p.descartadas} ancla(s) del archivo se descartaron por datos incompletos o inválidos (sin fuente, fecha o geometría válida).</Aviso>
      )}

      {p.anclas.length > 0 && (
        <>
          <div role="group" aria-label="Radio de análisis" className="grid grid-cols-4 gap-1.5">
            {RADIOS_KM.map((r) => (
              <button key={r} type="button" onClick={() => p.onRadio(r)} aria-pressed={p.radioKm === r}
                className={`h-10 rounded-xl text-sm font-bold border ${p.radioKm === r ? 'bg-[#2f6bff] text-white border-[#2f6bff]' : 'bg-white text-slate-700 border-slate-300'}`}>
                {r} km
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Categorías">
            {CATEGORIAS_ANCLA.filter((c) => presentes.has(c)).map((c) => {
              const m = META_CATEGORIA[c];
              const on = p.categorias.has(c);
              return (
                <button key={c} type="button" onClick={() => alternar(c)} aria-pressed={on}
                  className={`h-9 rounded-full border px-3 text-xs font-bold flex items-center gap-1.5 ${on ? 'bg-white text-[#07162a] border-slate-400' : 'bg-slate-100 text-slate-400 border-slate-200'}`}>
                  <span className="inline-block w-2.5 h-2.5 rounded-full" style={{ background: m.color, opacity: on ? 1 : 0.4 }} />
                  {m.label}
                </button>
              );
            })}
          </div>

          <p className="text-xs text-slate-500">{visibles.length} de {p.anclas.length} anclas dentro de {p.radioKm} km. Distancias en línea recta (no por ruta).</p>

          <ul className="space-y-2">
            {visibles.map((a) => {
              const m = META_CATEGORIA[a.categoria];
              const sel = p.seleccionada === a.id;
              return (
                <li key={a.id}>
                  <Card className={`p-3 ${sel ? 'ring-2 ring-[#2f6bff]' : ''}`}>
                    <button type="button" onClick={() => p.onSeleccionar(sel ? null : a.id)} className="w-full text-left">
                      <div className="flex items-start gap-2">
                        <span className="mt-1 inline-block w-3 h-3 rounded-full shrink-0" style={{ background: m.color }} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-[#07162a] text-sm truncate">{a.nombre}</span>
                            <span className="num text-sm font-extrabold text-[#07162a] shrink-0">{formatearDistancia(a.distanciaM)}</span>
                          </div>
                          <div className="mt-0.5 flex flex-wrap gap-1.5 items-center">
                            <span className="text-[11px] text-slate-500">{m.label}</span>
                            <Badge tono={a.estado === 'existente' ? 'ok' : 'warn'}>{META_ESTADO[a.estado].label}</Badge>
                            <span className="text-[11px] text-slate-400">{a.tipoDistancia === 'ruta' ? 'por ruta' : 'línea recta'}</span>
                            {a.tiempoMin !== null && <span className="text-[11px] text-slate-500 num">{Math.round(a.tiempoMin)} min</span>}
                          </div>
                        </div>
                      </div>
                    </button>
                    {sel && (
                      <div className="mt-2 pt-2 border-t border-slate-100 text-xs text-slate-600 space-y-1">
                        {a.descripcion && <p>{a.descripcion}</p>}
                        <p>
                          Fuente: {a.urlFuente ? <a href={a.urlFuente} target="_blank" rel="noopener noreferrer" className="text-[#2f6bff] underline">{a.fuente}</a> : a.fuente}
                          {' · '}verificado el {fechaLegible(a.fechaVerificacion)}
                        </p>
                        {a.estado !== 'existente' && <p className="text-amber-700 font-semibold">No existe aún: figura como {META_ESTADO[a.estado].label.toLowerCase()}.</p>}
                        <button type="button" onClick={() => p.onConectar(a.id)}
                          className={`mt-1 h-9 px-3 rounded-lg border text-xs font-bold flex items-center gap-1.5 ${p.conectadas.has(a.id) ? 'bg-sky-50 border-sky-300 text-sky-800' : 'bg-white border-slate-300 text-slate-700'}`}>
                          <Link2 className="w-3.5 h-3.5" /> {p.conectadas.has(a.id) ? 'Quitar conexión' : 'Conectar con el proyecto'}
                        </button>
                      </div>
                    )}
                  </Card>
                </li>
              );
            })}
          </ul>
        </>
      )}

      <p className="text-[11px] leading-relaxed text-slate-400">
        Información referencial de entorno. No constituye promesa de rentabilidad, valorización ni plazos de obras futuras.
      </p>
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
// App.tsx
// ══════════════════════════════════════════════════════════════════════
type Pestana = 'cotizar' | 'buscar' | 'entorno';
const TODAS = new Set<CategoriaAncla>(CATEGORIAS_ANCLA);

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
  const [snap, setSnap] = useState<Snap>('half');
  const [aviso, setAviso] = useState('');
  const [centro, setCentro] = useState<Coord | null>(null);
  const [mostrarAnclas, setMostrarAnclas] = useState(true);
  const [radioKm, setRadioKm] = useState(3);
  const [categorias, setCategorias] = useState<Set<CategoriaAncla>>(new Set(TODAS));
  const [anclaSel, setAnclaSel] = useState<string | null>(null);
  const [conectadas, setConectadas] = useState<Set<string>>(new Set());
  const [pendiente, setPendiente] = useState<{ opcion: string; loteId: string } | null>(null);
  const resultadoRef = useRef<HTMLDivElement>(null);

  const nombreProyecto = c.proyecto === 'OTRO' ? c.proyectoPersonalizado : c.proyecto;
  const slug = useMemo(() => archivoPlano(c.canon ?? nombreProyecto).replace(/\.geojson$/i, ''), [c.canon, nombreProyecto]);
  const anclas = useAnchors(slug, centro);

  // Al cambiar de proyecto se limpian selecciones propias del entorno.
  useEffect(() => {
    setAnclaSel(null);
    setConectadas(new Set());
    setCentro(null);
  }, [c.canon]);

  const aviso$ = useCallback((m: string) => setAviso(m), []);
  const cerrarAviso = useCallback(() => setAviso(''), []);

  const elegirLoteMapa = useCallback((l: LoteData) => {
    c.seleccionarLote(l);
    setPestana('cotizar');
    setSnap((s) => (s === 'peek' ? 'half' : s));
  }, [c]);

  // Selección desde el buscador: si es de otro proyecto, se cambia y se selecciona cuando cargue.
  const elegirDeBusqueda = useCallback((x: Candidato) => {
    setPestana('cotizar');
    setSnap('half');
    if (x.opcion === c.proyecto && c.lotesProyecto.some((l) => l.id === x.lote.id)) {
      c.seleccionarLote(x.lote);
      return;
    }
    if (x.opcion !== c.proyecto) {
      c.setProyecto(x.opcion);
    }
    setPendiente({ opcion: x.opcion, loteId: x.lote.id });
  }, [c]);

  useEffect(() => {
    if (!pendiente || c.proyecto !== pendiente.opcion) return;
    const l = c.lotesProyecto.find((x) => x.id === pendiente.loteId);
    if (l) {
      c.seleccionarLote(l);
      setPendiente(null);
    } else if (c.inv.estado === 'listo' || c.inv.estado === 'error') {
      setPendiente(null);
      setAviso('No se encontró el lote en el inventario actualizado.');
    }
  }, [pendiente, c]);

  const alCotizar = () => {
    const r = c.cotizar();
    if (!r.ok) {
      setAviso(r.mensaje ?? 'Revisa los datos.');
      return;
    }
    setSnap('full');
    requestAnimationFrame(() => resultadoRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  const conectar = (id: string) =>
    setConectadas((prev) => {
      const s = new Set(prev);
      if (s.has(id)) s.delete(id); else s.add(id);
      return s;
    });

  const esDisponible = useCallback((e: string) => /^(LIBRE|DISPONIBLE)$/i.test(e.trim()), []);

  const salir = onSalir;

  const contenido = (
    <div className="space-y-4 py-1">
      {pestana === 'cotizar' && (
        <>
          <LoteCard c={c} onVerMapa={() => setSnap('peek')} />
          <QuoteForm c={c} onCotizar={alCotizar} mostrarSelectorProyecto={!escritorio} />
          <div ref={resultadoRef}>
            {c.quotation ? <QuoteResult q={c.quotation} onAviso={aviso$} /> : null}
          </div>
        </>
      )}
      {pestana === 'buscar' && (
        <Suspense fallback={<Cargando />}>
          <SearchPanel c={c} onElegir={elegirDeBusqueda} />
        </Suspense>
      )}
      {pestana === 'entorno' && (
        <AnchorPanel
          estado={anclas.estado} anclas={anclas.anclas} descartadas={anclas.descartadas.length}
          mostrar={mostrarAnclas} onMostrar={setMostrarAnclas}
          radioKm={radioKm} onRadio={setRadioKm}
          categorias={categorias} onCategorias={setCategorias}
          seleccionada={anclaSel} onSeleccionar={setAnclaSel}
          conectadas={conectadas} onConectar={conectar}
          proyecto={nombreProyecto}
        />
      )}
    </div>
  );

  const pestanas = (
    <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-slate-200/70" role="tablist" aria-label="Secciones">
      {([
        ['cotizar', 'Cotizar', Calculator],
        ['buscar', 'Buscar', Search],
        ['entorno', 'Entorno', Compass]
      ] as const).map(([id, label, Icono]) => (
        <button key={id} type="button" role="tab" aria-selected={pestana === id}
          onClick={() => { setPestana(id); setSnap((s) => (s === 'peek' ? 'half' : s)); }}
          className={`h-10 rounded-xl text-sm font-bold flex items-center justify-center gap-1.5 ${pestana === id ? 'bg-white text-[#07162a] shadow-sm' : 'text-slate-600'}`}>
          <Icono className="w-4 h-4" /> {label}
        </button>
      ))}
    </div>
  );

  // Un único MapView para ambos diseños: solo cambia el espacio que le deja el panel.
  const mapa = (
    <div className={`absolute inset-0 ${escritorio ? 'right-[440px]' : ''}`}>
      <Suspense fallback={<div className="absolute inset-0 bg-[#050d18] flex items-center justify-center"><Cargando oscuro /></div>}>
        <MapView
          proyecto={c.canon ?? nombreProyecto}
          lotes={c.lotesProyecto}
          esDisponible={esDisponible}
          loteSeleccionadoId={c.loteActual?.id ?? null}
          onSeleccionarLote={elegirLoteMapa}
          onAviso={aviso$}
          onCentro={setCentro}
          anclas={anclas.anclas}
          mostrarAnclas={mostrarAnclas}
          onToggleAnclas={() => setMostrarAnclas((v) => !v)}
          radioKm={radioKm}
          anclaSeleccionadaId={anclaSel}
          anclasConectadas={conectadas}
          onSeleccionarAncla={(id) => { setAnclaSel(id); if (id) { setPestana('entorno'); setSnap((s) => (s === 'peek' ? 'half' : s)); } }}
          className="h-full w-full"
        />
      </Suspense>
    </div>
  );

  return (
    <div className="flex flex-col h-dvh bg-[#050d18] overflow-hidden">
      <Header
        rol={rol}
        tcInput={c.tcInput}
        onTc={c.setTcInput}
        onSalir={salir}
        selector={<ProjectSelector c={c} compacto />}
      />
      <Toast mensaje={aviso} onCerrar={cerrarAviso} />
      <main className="relative flex-1 min-h-0">
        {mapa}
        {escritorio ? (
          <aside className="absolute inset-y-0 right-0 w-[440px] flex flex-col bg-slate-50 border-l border-slate-300" aria-label="Panel comercial">
            <div className="shrink-0 p-3 pb-2">{pestanas}</div>
            <div className="flex-1 min-h-0 overflow-y-auto scroll-contain px-3 pb-6">{contenido}</div>
          </aside>
        ) : (
          <BottomSheet snap={snap} onSnap={setSnap} barra={pestanas}>
            {contenido}
          </BottomSheet>
        )}
      </main>
      {c.quotation && <PrintSheet q={c.quotation} />}
    </div>
  );
}

function Cargando({ oscuro }: { oscuro?: boolean }) {
  return (
    <div className={`flex items-center justify-center gap-2 py-6 text-sm font-semibold ${oscuro ? 'text-slate-300' : 'text-slate-500'}`}>
      <Loader2 className="w-4 h-4 animate-spin" /> Cargando…
    </div>
  );
}
