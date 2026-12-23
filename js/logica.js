/* Reglas sin interfaz ni guardado: se prueban con node. Las fechas son textos AAAA-MM-DD en hora local. */
const Logica = (() => {
  const p2 = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  const partes = f => { const [a, m, d] = f.split('-').map(Number); return new Date(a, m - 1, d, 12); };
  const sumar = (f, n) => { const d = partes(f); d.setDate(d.getDate() + n); return iso(d); };
  const dif = (a, b) => Math.round((partes(b) - partes(a)) / 864e5);
  /** Lunes a viernes. No descuenta feriados: el resultado nunca es posterior al plazo real. */
  function sumarHabiles(f, n) { while (n > 0) { f = sumar(f, 1); const s = partes(f).getDay(); if (s !== 0 && s !== 6) n--; } return f; }
  const esFecha = f => typeof f === 'string' && /^\d{4}-\d\d-\d\d$/.test(f) && iso(partes(f)) === f;

  const ALFABETO = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  /** Folio con parte al azar: dos teléfonos sin conexión no repiten número. */
  function folio(cat, fecha, azar = Math.random) {
    let s = ''; for (let i = 0; i < 4; i++) s += ALFABETO[Math.floor(azar() * ALFABETO.length)];
    return `${CATEGORIAS[cat].sigla}-${fecha.slice(2).replace(/-/g, '')}-${s}`;
  }
  const leyKarin = i => i.categoria === 'convivencia' && TIPOS_LEY_KARIN.includes(i.tipo);
  const plazosLeyKarin = i => ({ derivar: sumarHabiles(i.reportado, 3), concluir: sumar(i.reportado, 30) });
  const vencido = (i, hoy) => i.estado !== 'cerrado' && i.plazo < hoy;
  const acciones = i => i.acciones.filter(a => !a.borrada);

  /** Lo que alguien debe mirar hoy: vencidos primero, luego críticos y altos abiertos. */
  function atencion(lista, hoy) {
    const peso = { critica: 0, alta: 1, media: 2, baja: 3 };
    return lista.filter(i => i.estado !== 'cerrado' && (vencido(i, hoy) || peso[i.gravedad] < 2 || acciones(i).some(a => !a.hecha && a.plazo < hoy)))
      .sort((a, b) => vencido(b, hoy) - vencido(a, hoy) || peso[a.gravedad] - peso[b.gravedad] || a.plazo.localeCompare(b.plazo));
  }
  function resumen(lista, hoy) {
    const mes = hoy.slice(0, 7), abiertos = lista.filter(i => i.estado !== 'cerrado');
    return { abiertos: abiertos.length, vencidos: abiertos.filter(i => vencido(i, hoy)).length, cerradosMes: lista.filter(i => i.estado === 'cerrado' && i.cerrado?.slice(0, 7) === mes).length };
  }
  function porMes(lista, hoy, n = 6) {
    const r = []; let [a, m] = hoy.split('-').map(Number);
    for (let k = 0; k < n; k++) { r.unshift({ mes: `${a}-${p2(m)}`, seguridad: 0, calidad: 0, convivencia: 0 }); if (--m === 0) { m = 12; a--; } }
    for (const i of lista) { const f = r.find(x => x.mes === i.fecha.slice(0, 7)); if (f) f[i.categoria]++; }
    return r;
  }
  const norm = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  /** Un caso reservado sólo se encuentra por folio, para no revelar su contenido al buscar. */
  function filtrar(lista, { q = '', categoria = '', estado = '' }, hoy) {
    const t = norm(q.trim());
    return lista.filter(i => (!categoria || i.categoria === categoria)
      && (!estado || (estado === 'pendientes' ? i.estado !== 'cerrado' : estado === 'vencidos' ? vencido(i, hoy) : i.estado === estado))
      && (!t || norm(i.reservado ? i.folio : [i.folio, i.tipo, i.descripcion, i.lugar, i.responsable, i.producto, i.lote, i.cliente].join(' ')).includes(t)))
      .sort((a, b) => (b.fecha + b.hora).localeCompare(a.fecha + a.hora) || b.creado - a.creado);
  }

  // ---- Combinar copias de distintos equipos ----
  const ultimo = (a, b, k) => (b[k] || 0) > (a[k] || 0) ? b : a;
  function unir(a = [], b = [], k) { const m = new Map(a.map(x => [x.id, x])); for (const x of b) m.set(x.id, m.has(x.id) ? ultimo(m.get(x.id), x, k) : x); return [...m.values()]; }
  /** Campos: gana la edición más nueva. Historial, acciones y fotos: se suman. */
  function fusionar(a, b) {
    const fotosBorradas = [...new Set([...a.fotosBorradas, ...b.fotosBorradas])];
    return { ...ultimo(a, b, 'editado'), fotosBorradas, tocado: Math.max(a.tocado || 0, b.tocado || 0),
      fotos: unir(a.fotos, b.fotos, 'mod').filter(f => !fotosBorradas.includes(f.id)),
      acciones: unir(a.acciones, b.acciones, 'mod'),
      historial: unir(a.historial, b.historial, 'cuando').sort((x, y) => x.cuando - y.cuando) };
  }
  /** Lo que manda un reportante sobre un caso ya recibido: sólo se agregan sus notas. No puede cambiar estado, datos ni acciones. */
  function sumarNotas(a, b) { const ids = new Set(a.historial.map(h => h.id)), n = b.historial.filter(h => h.nota && !ids.has(h.id)); return n.length ? { ...a, tocado: Math.max(a.tocado, b.tocado), historial: [...a.historial, ...n].sort((x, y) => x.cuando - y.cuando) } : a; }
  /** Un reporte que llega por primera vez entra abierto y sin acciones, diga lo que diga el archivo. */
  const comoNuevo = i => ({ ...i, estado: 'abierto', cerrado: null, causa: '', solucion: '', acciones: [], plazo: sumar(i.reportado, GRAVEDADES[i.gravedad].dias) });
  /** modo 'todo': entre administradores. modo 'notas': lo que llega de un reportante. */
  function combinar(actual, otro, modo = 'todo') {
    const eliminados = { ...actual.eliminados, ...otro.eliminados }, m = new Map(actual.incidentes.map(i => [i.id, i]));
    let nuevos = 0, actualizados = 0; const cambiados = new Set();
    for (const i of otro.incidentes) {
      if (eliminados[i.id]) continue;
      if (!m.has(i.id)) { m.set(i.id, i); nuevos++; cambiados.add(i.id); continue; }
      const f = (modo === 'todo' ? fusionar : sumarNotas)(m.get(i.id), i);
      if (JSON.stringify(f) !== JSON.stringify(m.get(i.id))) { m.set(i.id, f); actualizados++; cambiados.add(i.id); }
    }
    return { incidentes: [...m.values()].filter(i => !eliminados[i.id]), eliminados, nuevos, actualizados, cambiados: [...cambiados] };
  }

  /** Revisa un incidente leído de un archivo. Devuelve null si no se puede usar. */
  function normalizar(i) {
    if (!i || typeof i !== 'object' || typeof i.id !== 'string' || !i.id || !Object.hasOwn(CATEGORIAS, i.categoria) || !Object.hasOwn(GRAVEDADES, i.gravedad) || !Object.hasOwn(ESTADOS, i.estado) || !esFecha(i.fecha)) return null;
    const t = v => typeof v === 'string' ? v : '', n = v => Number.isFinite(v) ? v : 0, l = v => (Array.isArray(v) ? v : []).filter(x => x && typeof x === 'object' && typeof x.id === 'string');
    const reportado = esFecha(i.reportado) ? i.reportado : i.fecha;
    return {
      id: i.id, folio: t(i.folio) || i.id.slice(0, 8), categoria: i.categoria, tipo: t(i.tipo) || 'Otro', gravedad: i.gravedad, estado: i.estado,
      fecha: i.fecha, hora: /^\d\d:\d\d$/.test(i.hora) ? i.hora : '00:00', reportado, plazo: esFecha(i.plazo) ? i.plazo : sumar(reportado, GRAVEDADES[i.gravedad].dias),
      descripcion: t(i.descripcion), lugar: t(i.lugar), inmediata: t(i.inmediata), involucrados: t(i.involucrados), responsable: t(i.responsable), reporta: t(i.reporta),
      producto: t(i.producto), lote: t(i.lote), cliente: t(i.cliente), lesionados: i.lesionados === true, reservado: i.categoria === 'convivencia' || i.reservado === true,
      causa: t(i.causa), solucion: t(i.solucion), cerrado: i.estado === 'cerrado' ? (esFecha(i.cerrado) ? i.cerrado : reportado) : null, creado: n(i.creado), editado: n(i.editado), tocado: n(i.tocado) || n(i.editado),
      fotos: l(i.fotos).filter(f => /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(f.src)).map(f => ({ id: f.id, src: f.src, mod: n(f.mod) })),
      fotosBorradas: (Array.isArray(i.fotosBorradas) ? i.fotosBorradas : []).filter(x => typeof x === 'string'),
      acciones: l(i.acciones).map(a => ({ id: a.id, texto: t(a.texto), responsable: t(a.responsable), plazo: esFecha(a.plazo) ? a.plazo : reportado, hecha: a.hecha === true, borrada: a.borrada === true, mod: n(a.mod) })),
      historial: l(i.historial).map(h => ({ id: h.id, cuando: n(h.cuando), quien: t(h.quien), texto: t(h.texto), nota: h.nota === true }))
    };
  }
  function leerRespaldo(j) {
    if (!j || j.app !== 'incidentes-aromaker' || j.version !== 1 || !Array.isArray(j.incidentes)) return null;
    const incidentes = j.incidentes.map(normalizar).filter(Boolean), e = j.eliminados && typeof j.eliminados === 'object' && !Array.isArray(j.eliminados) ? j.eliminados : {};
    return { incidentes, eliminados: { ...e }, descartados: j.incidentes.length - incidentes.length };
  }

  /** Separador «;» y BOM: Excel en español lo abre en columnas. El apóstrofo evita que un texto se ejecute como fórmula. */
  function csv(lista, hoy) {
    const c = v => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
    const filas = lista.map(i => [i.folio, CATEGORIAS[i.categoria].nombre, i.tipo, GRAVEDADES[i.gravedad].nombre, ESTADOS[i.estado], vencido(i, hoy) ? 'Sí' : 'No', i.fecha, i.hora, i.reportado, i.plazo, i.cerrado, i.lugar, i.descripcion, i.inmediata, i.involucrados, i.lesionados ? 'Sí' : 'No', i.producto, i.lote, i.cliente, i.reporta, i.responsable, i.causa, i.solucion,
      acciones(i).map(a => `${a.hecha ? '[lista]' : '[pendiente]'} ${a.texto} (${a.responsable || 'sin responsable'}, ${a.plazo})`).join(' | '), i.fotos.length]);
    return '\ufeff' + [['Folio', 'Categoría', 'Tipo', 'Gravedad', 'Estado', 'Vencido', 'Fecha', 'Hora', 'Reportado', 'Plazo', 'Cerrado', 'Lugar', 'Descripción', 'Acción inmediata', 'Involucrados', 'Lesionados', 'Producto', 'Lote', 'Cliente', 'Reporta', 'Responsable', 'Causa', 'Solución', 'Acciones', 'Fotos'], ...filas].map(f => f.map(c).join(';')).join('\r\n');
  }
  return { iso, sumar, dif, sumarHabiles, esFecha, folio, leyKarin, plazosLeyKarin, vencido, acciones, atencion, resumen, porMes, norm, filtrar, fusionar, comoNuevo, combinar, normalizar, leerRespaldo, csv };
})();
if (typeof module !== 'undefined') module.exports = { Logica };
