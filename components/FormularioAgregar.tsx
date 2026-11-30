'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { CONSOLAS, CONSOLAS_LISTA, ESTADOS, SUGERENCIAS_DONDE, TIPOS, TIPOS_LISTA } from '@/lib/catalogo';
import type { DetalleBusqueda, RespuestaBusqueda, ResultadoBusqueda } from '@/lib/busqueda/tipos';
import { blobADataUrl, colorDePortada, reducirFoto, srcPortada } from '@/lib/imagen';
import type { ConsolaId, Estado, Resena, Tipo } from '@/lib/tipos';

export interface FormularioDatos {
  tipo: Tipo;
  estado: Estado;
  titulo: string;
  autor: string;
  consola: ConsolaId;
  estrellas: number;
  cap: string;
  fecha: string;
  donde: string;
  opinion: string;
  nota: string;
  anio: number | null;
  /** URL de la portada elegida (API) o data URL de la foto subida */
  portada: string | null;
  /** La foto subida, para guardarla en el almacenamiento */
  foto: Blob | null;
  enlace: string;
  tambienEn: string[];
  temporadas?: number[];
  /** Color sacado de la portada */
  color: string | null;
  tinta: string | null;
  /** 0 a 1, se lleva a mano */
  progreso: number;
  /** Solo la veo yo */
  privada: boolean;
}

interface Props {
  tipoInicial: Tipo;
  onCerrar: () => void;
  onGuardar: (datos: FormularioDatos) => void;
  /** Si viene, el formulario edita esta reseña en vez de agregar una nueva */
  inicial?: Resena;
}

const MONO = 'var(--f-mono)';

export default function FormularioAgregar({ tipoInicial, onCerrar, onGuardar, inicial }: Props) {
  const editando = Boolean(inicial);
  const [f, setF] = useState<FormularioDatos>(() => (inicial ? {
    tipo: inicial.tipo, estado: inicial.estado, titulo: inicial.titulo, autor: inicial.autor, consola: inicial.consola ?? 'ps5',
    estrellas: inicial.estrellas, cap: inicial.cap, fecha: inicial.fecha, donde: inicial.donde, opinion: inicial.opinion, nota: inicial.nota,
    anio: inicial.anio, portada: inicial.portada ?? null, foto: null, enlace: inicial.enlace ?? '', tambienEn: inicial.tambienEn,
    temporadas: inicial.temporadas, color: inicial.color, tinta: inicial.tinta, progreso: inicial.progreso, privada: Boolean(inicial.privada),
  } : {
    tipo: tipoInicial, estado: 'En progreso', titulo: '', autor: '', consola: 'ps5', estrellas: 0,
    cap: '', fecha: '', donde: '', opinion: '', nota: '',
    anio: null, portada: null, foto: null, enlace: '', tambienEn: [], color: null, tinta: null, progreso: 0, privada: false,
  }));
  // Al editar no se busca hasta que cambie el título
  const [elegido, setElegido] = useState<string | null>(inicial ? 'editando' : null);
  const archivoRef = useRef<HTMLInputElement>(null);

  /** Eligió un resultado de la API: llena todo lo que se pueda */
  const elegir = async (r: ResultadoBusqueda) => {
    setElegido(`${r.fuente}:${r.id}`);
    setF((prev) => ({
      ...prev,
      titulo: r.titulo,
      autor: r.autor || prev.autor,
      anio: r.anio,
      portada: r.portada,
      foto: null,
      enlace: r.enlace ?? '',
      consola: r.consolas?.includes(prev.consola) ? prev.consola : r.consolas?.[0] ?? prev.consola,
      donde: prev.donde || (r.fuente === 'mangadex' ? 'MangaDex' : prev.donde),
      color: null,
      tinta: null,
    }));
    const src = srcPortada(r.portada);
    const [color, detalle] = await Promise.all([
      src ? colorDePortada(src) : Promise.resolve(null),
      r.fuente === 'tmdb' || r.fuente === 'deezer'
        ? fetch(`/api/detalle?fuente=${r.fuente}&tipo=${r.tipo}&id=${r.id}`).then((x) => x.json() as Promise<DetalleBusqueda>).catch(() => ({} as DetalleBusqueda))
        : Promise.resolve({} as DetalleBusqueda),
    ]);
    setF((prev) => ({
      ...prev,
      ...(color ?? {}),
      autor: detalle.autor ?? prev.autor,
      anio: detalle.anio ?? prev.anio,
      tambienEn: detalle.tambienEn ?? prev.tambienEn,
      temporadas: detalle.temporadas ?? prev.temporadas,
    }));
  };

  /** No lo encontró: sube su propia foto */
  const subirFoto = async (archivo: File | undefined) => {
    if (!archivo || !archivo.type.startsWith('image/')) return;
    const foto = await reducirFoto(archivo);
    const portada = await blobADataUrl(foto);
    const color = await colorDePortada(portada);
    setF((prev) => ({ ...prev, foto, portada, ...(color ?? {}) }));
  };
  const tituloRef = useRef<HTMLInputElement>(null);

  useEffect(() => { tituloRef.current?.focus(); }, []);

  const set = <K extends keyof FormularioDatos>(k: K, v: FormularioDatos[K]) => setF((prev) => ({ ...prev, [k]: v }));
  const puedeGuardar = f.titulo.trim().length > 0;

  const guardar = () => { if (puedeGuardar) onGuardar(f); };

  return (
    <div
      onClick={(e) => { if (e.target === e.currentTarget) onCerrar(); }}
      style={{
        position: 'fixed', inset: 0, zIndex: 100, background: 'rgba(8,6,4,0.72)', overflowY: 'auto', display: 'flex',
        justifyContent: 'center', alignItems: 'flex-start', padding: '40px 20px', boxSizing: 'border-box',
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={editando ? 'Editar reseña' : 'Agregar reseña'}
        style={{
          width: '100%', maxWidth: 680, background: '#2A2520', border: '1px solid #4A4036', borderRadius: 16, padding: 26,
          boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 18,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <h2 style={{ margin: 0, fontFamily: 'var(--f-titulo)', fontSize: 30, letterSpacing: 1 }}>{editando ? 'EDITAR RESEÑA' : 'AGREGAR AL ARCHIVO'}</h2>
          <button
            onClick={onCerrar}
            aria-label="Cerrar"
            style={{
              width: 40, height: 40, borderRadius: '50%', border: '1px solid #5A5046', background: '#35302A', cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none',
            }}
          >
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 2 L10 10 M10 2 L2 10" stroke="#F3EADB" strokeWidth="1.8" strokeLinecap="round" /></svg>
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
          <label>TIPO
            <select value={f.tipo} onChange={(e) => set('tipo', e.target.value as Tipo)}>
              {TIPOS_LISTA.map((t) => <option key={t} value={t}>{TIPOS[t].kind}</option>)}
            </select>
          </label>
          <label>ESTADO
            <select
              value={f.estado}
              onChange={(e) => {
                const estado = e.target.value as Estado;
                setF((prev) => ({ ...prev, estado, progreso: estado === 'Terminado' ? 1 : estado === 'Pendiente' ? 0 : prev.progreso }));
              }}
            >
              {ESTADOS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>
          <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 16, alignItems: 'flex-start' }}>
            {/* Portada: la de la API o la foto que subí */}
            <div style={{ flex: 'none', display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'center' }}>
              <div style={{ width: 96, height: f.tipo === 'vinyl' ? 96 : 140, borderRadius: 6, overflow: 'hidden', background: f.color ?? '#35302A', border: '1px solid #5A5046', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {f.portada
                  ? <img src={srcPortada(f.portada)!} alt={`Portada de ${f.titulo}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  : <span style={{ fontFamily: 'var(--f-texto)', fontSize: 11, color: '#8F8577', textAlign: 'center', padding: 8 }}>Sin portada</span>}
              </div>
              <button type="button" onClick={() => archivoRef.current?.click()} style={{ ...chip, height: 28, fontSize: 10 }}>
                {f.foto ? 'CAMBIAR FOTO' : 'SUBIR MI FOTO'}
              </button>
              <input ref={archivoRef} type="file" accept="image/*" hidden onChange={(e) => { void subirFoto(e.target.files?.[0]); e.target.value = ''; }} />
            </div>
            <label style={{ flex: 1, minWidth: 0 }}>TÍTULO
              <input
                ref={tituloRef}
                value={f.titulo}
                onChange={(e) => { set('titulo', e.target.value); setElegido(null); }}
                placeholder="Busca o escribe el nombre"
                autoComplete="off"
              />
              <Buscador tipo={f.tipo} q={f.titulo} elegido={elegido} onElegir={(r) => void elegir(r)} />
            </label>
          </div>
          <label>AUTOR / CREADOR
            <input value={f.autor} onChange={(e) => set('autor', e.target.value)} />
          </label>
          {f.tipo === 'game' && (
            <label>CONSOLA
              <select value={f.consola} onChange={(e) => set('consola', e.target.value as ConsolaId)}>
                {CONSOLAS_LISTA.map((id) => <option key={id} value={id}>{CONSOLAS[id].name}</option>)}
              </select>
            </label>
          )}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span style={{ fontSize: 11, letterSpacing: 1, color: '#CFC3B0' }}>CALIFICACIÓN</span>
            <div role="radiogroup" aria-label="Calificación" style={{ display: 'flex', gap: 2 }}>
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={f.estrellas === n}
                  aria-label={`${n} estrellas`}
                  onClick={() => set('estrellas', n)}
                  style={{ width: 40, height: 40, border: 'none', background: 'transparent', color: '#F2B84B', fontSize: 24, cursor: 'pointer', padding: 0 }}
                >
                  {n <= f.estrellas ? '★' : '☆'}
                </button>
              ))}
            </div>
          </div>
          <label>CAP.
            <input value={f.cap} onChange={(e) => set('cap', e.target.value)} placeholder="Cap. 12, T2 · E5, tomo 3…" />
          </label>
          <label>FECHA
            <input type="date" value={f.fecha} onChange={(e) => set('fecha', e.target.value)} />
          </label>
          <label style={{ gridColumn: '1 / -1' }}>
            <span style={{ display: 'flex', justifyContent: 'space-between' }}>PROGRESO <span>{Math.round(f.progreso * 100)}%</span></span>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={Math.round(f.progreso * 100)}
              onChange={(e) => set('progreso', Number(e.target.value) / 100)}
              style={{ padding: 0, border: 'none', background: 'transparent', accentColor: '#F2B84B', height: 28 }}
            />
          </label>
          <label style={{ gridColumn: '1 / -1' }}>DÓNDE
            <input value={f.donde} onChange={(e) => set('donde', e.target.value)} placeholder="Físico, Spotify, MangaDex…" />
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {SUGERENCIAS_DONDE[f.tipo].map((nombre) => (
                <button key={nombre} type="button" onClick={() => set('donde', nombre)} style={chip}>{nombre}</button>
              ))}
            </div>
          </label>
          <label style={{ gridColumn: '1 / -1' }}>MI OPINIÓN
            <textarea rows={3} value={f.opinion} onChange={(e) => set('opinion', e.target.value)} />
          </label>
          <label style={{ gridColumn: '1 / -1' }}>NOTA
            <textarea rows={2} value={f.nota} onChange={(e) => set('nota', e.target.value)} placeholder="Dónde me quedé, qué sigue…" />
          </label>
          <label style={{ gridColumn: '1 / -1', flexDirection: 'row', display: 'flex', alignItems: 'center', gap: 12, cursor: 'pointer' }}>
            <input type="checkbox" checked={f.privada} onChange={(e) => set('privada', e.target.checked)} style={{ width: 20, height: 20, padding: 0, accentColor: '#F2B84B', flex: 'none' }} />
            <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              PRIVADA
              <span style={{ fontFamily: 'var(--f-texto)', fontSize: 12, letterSpacing: 0, color: '#A99A86' }}>Solo tú la ves en tu archivo; los demás no.</span>
            </span>
          </label>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 10 }}>
          <button
            type="button"
            onClick={onCerrar}
            style={{
              height: 44, padding: '0 18px', borderRadius: 999, border: '1px solid #5A5046', background: 'transparent',
              color: '#F3EADB', fontFamily: MONO, fontSize: 12, fontWeight: 700, cursor: 'pointer',
            }}
          >
            CANCELAR
          </button>
          <button
            type="button"
            onClick={guardar}
            disabled={!puedeGuardar}
            style={{
              height: 44, padding: '0 20px', borderRadius: 999, border: 'none', fontFamily: MONO, fontSize: 12, fontWeight: 700,
              cursor: puedeGuardar ? 'pointer' : 'not-allowed',
              ...(puedeGuardar ? { background: '#F2B84B', color: '#1A1410' } : { background: '#4A4036', color: '#8F8577' }),
            }}
          >
            {editando ? 'GUARDAR CAMBIOS' : 'GUARDAR EN EL ESTANTE'}
          </button>
        </div>
      </div>
    </div>
  );
}

const chip: CSSProperties = {
  height: 30, padding: '0 12px', borderRadius: 999, border: '1px solid #5A5046', background: '#35302A', color: '#F3EADB',
  fontFamily: MONO, fontSize: 11, cursor: 'pointer',
};

// ---------- Resultados de la API mientras escribe ----------

function Buscador({ tipo, q, elegido, onElegir }: { tipo: Tipo; q: string; elegido: string | null; onElegir: (r: ResultadoBusqueda) => void }) {
  const [estado, setEstado] = useState<{ cargando: boolean; r: RespuestaBusqueda | null }>({ cargando: false, r: null });

  useEffect(() => {
    const texto = q.trim();
    if (elegido || texto.length < 2) { setEstado({ cargando: false, r: null }); return; }
    const ctrl = new AbortController();
    const reloj = setTimeout(async () => {
      setEstado((e) => ({ ...e, cargando: true }));
      try {
        const res = await fetch(`/api/buscar?tipo=${tipo}&q=${encodeURIComponent(texto)}`, { signal: ctrl.signal });
        setEstado({ cargando: false, r: (await res.json()) as RespuestaBusqueda });
      } catch {
        if (!ctrl.signal.aborted) setEstado({ cargando: false, r: { resultados: [], error: 'No se pudo buscar ahora.' } });
      }
    }, 350);
    return () => { clearTimeout(reloj); ctrl.abort(); };
  }, [tipo, q, elegido]);

  const aviso: CSSProperties = { fontFamily: 'var(--f-texto)', fontSize: 12, letterSpacing: 0, color: '#8F8577' };
  const { cargando, r } = estado;
  if (elegido) return <span style={aviso}>Datos tomados de la API. Puedes cambiar cualquier campo.</span>;
  if (cargando && !r) return <span style={aviso}>Buscando…</span>;
  if (!r) return <span style={aviso}>Escribe para buscar portada, autor y año. Si no aparece, sube tu foto.</span>;
  if (r.falta) return <span style={aviso}>Falta conectar {r.falta} para buscar aquí. Mientras, escríbelo a mano y sube tu foto.</span>;
  if (r.error) return <span style={aviso}>{r.error}</span>;
  if (!r.resultados.length) return <span style={aviso}>No encontré nada. Escríbelo a mano y sube tu foto.</span>;

  return (
    <div role="listbox" aria-label="Resultados" style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 260, overflowY: 'auto', opacity: cargando ? 0.6 : 1, transition: 'opacity 0.2s' }}>
      {r.resultados.map((x) => (
        <button
          key={`${x.fuente}:${x.id}`}
          type="button"
          role="option"
          aria-selected={false}
          onClick={() => onElegir(x)}
          style={{
            display: 'flex', alignItems: 'center', gap: 10, padding: 6, borderRadius: 8, border: '1px solid transparent', background: 'rgba(255,255,255,0.04)',
            color: '#F3EADB', cursor: 'pointer', textAlign: 'left', fontFamily: 'var(--f-texto)', letterSpacing: 0,
          }}
        >
          <span style={{ flex: 'none', width: 34, height: tipo === 'vinyl' ? 34 : 48, borderRadius: 3, overflow: 'hidden', background: '#35302A' }}>
            {x.portada && <img src={srcPortada(x.portada)!} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
          </span>
          <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
            <span style={{ fontSize: 14, fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{x.titulo}</span>
            <span style={{ fontSize: 12, color: '#A99A86', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {[x.autor, x.anio, x.extra].filter(Boolean).join(' · ')}
            </span>
          </span>
        </button>
      ))}
    </div>
  );
}
