/* Interfaz. Cada pantalla es una función que devuelve HTML; los botones llaman a A[data-a]. */
(() => {
  const $ = s => document.querySelector(s), vista = $('#vista'), nav = $('#nav'), hoja = $('#hoja');
  const L = Logica, D = Estado.d, hoy = () => L.iso(new Date()), uid = () => crypto.randomUUID?.() || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;
  const admin = () => !!D.sesion?.admin, usuarios = () => D.usuarios.filter(u => !u.quitado);
  const ui = { codigo: '', puerta: '',  filtros: { q: '', categoria: '', estado: 'pendientes' }, f: null, revelado: null, hechas: false, csvCon: false };

  const trazo = d => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const IC = {
    inicio: trazo('<path d="M3 11 12 4l9 7v9h-6v-6H9v6H3z"/>'), incidentes: trazo('<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>'),
    reportar: trazo('<path d="M12 5v14M5 12h14"/>'), acciones: trazo('<path d="m4 12 5 5L20 6"/>'), mas: trazo('<path d="M4 7h16M4 12h16M4 17h16"/>'),
    seguridad: trazo('<path d="M12 3 4 6v6c0 4.5 3.3 7.7 8 9 4.700-1.300 8-4.500 8-9V6z"/><path d="M12 8v5M12 16.500v.01"/>'),
    calidad: trazo('<circle cx="12" cy="9" r="6"/><path d="m9.500 9 1.800 1.800L14.700 7.500M8.500 14 7 21l5-2.500L17 21l-1.500-7"/>'),
    convivencia: trazo('<circle cx="8" cy="8" r="3.500"/><circle cx="17" cy="9" r="2.500"/><path d="M2 20c0-3.500 2.500-6 6-6s6 2.500 6 6M16 14.500c3.500 0 6 2 6 5"/>'),
    volver: trazo('<path d="m15 5-7 7 7 7"/>'), camara: trazo('<path d="M4 7h4l2-3h4l2 3h4v13H4z"/><circle cx="12" cy="13" r="4"/>'), x: trazo('<path d="M6 6l12 12M18 6 6 18"/>'),
    lista: trazo('<path d="m5 12 5 5L19 7"/>'), candado: trazo('<path d="M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3"/>'), nube: trazo('<path d="M7 18a4.500 4.500 0 0 1-.5-9A6 6 0 0 1 18 9.500a4.300 4.300 0 0 1-1 8.500M12 20v-8M9 14.500l3-3 3 3"/>')
  };
  const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const fecha = f => { const [a, m, d] = f.split('-').map(Number); return `${d} ${MES[m - 1]}${a === new Date().getFullYear() ? '' : ' ' + a}`; };
  const momento = ms => { const d = new Date(ms); return `${fecha(L.iso(d))}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  const plazo = f => { const n = L.dif(hoy(), f); return n < 0 ? `Venció hace ${plural(-n, 'día', 'días')}` : n === 0 ? 'Vence hoy' : n === 1 ? 'Vence mañana' : `Vence el ${fecha(f)}`; };

  let reloj; const avisar = t => { const a = $('#aviso'); a.textContent = t; a.className = 'visible'; clearTimeout(reloj); reloj = setTimeout(() => a.className = '', 4500); };
  /** Ejecuta algo que guarda; si falla lo dice y no aparenta que quedó guardado. */
  async function guardar(f, ok) { try { await f(); if (ok) avisar(ok); return true; } catch (e) { console.error(e); avisar('No se pudo guardar en este equipo. Libera espacio o guarda un respaldo desde Más.'); return false; } }
  const leerJson = async a => { try { return JSON.parse(await a.text()); } catch (e) { return null; } };
  const elegirArchivos = (varios, f) => { const e = document.createElement('input'); e.type = 'file'; e.accept = '.json,application/json'; e.multiple = varios; e.onchange = () => f([...e.files]); e.click(); };

  // ---- Hojas ----
  /** Devuelve los datos del formulario, o null si se canceló. */
  function abrirHoja(titulo, cuerpo, boton, peligro) {
    return new Promise(fin => {
      hoja.innerHTML = `<form method="dialog"><h2 id="hoja-titulo">${esc(titulo)}</h2>${cuerpo}<footer><button type="button" class="b2" data-cerrar>Cancelar</button><button class="${peligro ? 'bp' : 'b1'}">${esc(boton)}</button></footer></form>`;
      const f = hoja.querySelector('form');
      f.onsubmit = e => { e.preventDefault(); const r = Object.fromEntries(new FormData(f)); hoja.close(); fin(r); };
      hoja.querySelector('[data-cerrar]').onclick = () => { hoja.close(); fin(null); };
      /* El evento de una hoja anterior puede llegar cuando ésta ya está abierta: se ignora. */ hoja.onclose = () => { if (!hoja.open) fin(null); }; if (!hoja.open) hoja.showModal();
    });
  }
  const confirmar = (t, p, b, peligro) => abrirHoja(t, `<p>${esc(p)}</p>`, b, peligro).then(r => r !== null);
  const campo = (id, etiqueta, valor = '', extra = '') => `<label class="campo"><span>${etiqueta}</span><input name="${id}" value="${esc(valor)}" autocomplete="off" ${extra}></label>`;
  const area = (id, etiqueta, valor = '', extra = '') => `<label class="campo"><span>${etiqueta}</span><textarea name="${id}" rows="3" ${extra}>${esc(valor)}</textarea></label>`;
  const opciones = (id, l) => `<datalist id="${id}">${l.map(x => `<option value="${esc(x)}">`).join('')}</datalist>`;
  const listas = () => opciones('l-lugares', D.ajustes.lugares) + opciones('l-personas', D.ajustes.personas);

  // ---- Piezas ----
  const etiquetaEstado = i => L.vencido(i, hoy()) ? '<span class="est vencido">Vencido</span>' : `<span class="est ${i.estado}">${ESTADOS[i.estado]}</span>`;
  function fila(i) {
    const titulo = i.reservado ? 'Caso reservado' : i.tipo, detalle = i.reservado ? i.folio : i.descripcion;
    return `<li><a class="fila-inc" href="#i/${encodeURIComponent(i.id)}"><span class="ico ${i.categoria}">${i.reservado ? IC.candado : IC[i.categoria]}</span><span class="txt"><b>${esc(titulo)}</b><span class="det">${esc(detalle)}</span><small>${CATEGORIAS[i.categoria].nombre} · ${GRAVEDADES[i.gravedad].nombre} · ${i.estado === 'cerrado' ? `Cerrado el ${fecha(i.cerrado)}` : plazo(i.plazo)}</small></span>${etiquetaEstado(i)}</a></li>`;
  }
  const lista = l => `<ul class="lista">${l.map(fila).join('')}</ul>`;
  const cabecera = (t, sub = '') => `<header class="banda"><div class="ancho"><h1>${t}</h1>${sub}</div></header>`;

  /* Tras juntar datos de otro equipo, la mezcla completa queda sin copia. */
  const sinRespaldar = () => D.ajustes.mezclado ? D.incidentes.length : D.incidentes.filter(i => i.tocado > (D.ajustes.respaldo || 0)).length;
  const porEnviar = () => D.incidentes.filter(i => D.ajustes.porEnviar.includes(i.id));
  function tarjetaEnvio() {
    const n = porEnviar().length; return n ? `<section class="aviso-resp">${IC.nube}<div><h2>Falta enviar</h2><p>${plural(n, 'reporte tiene', 'reportes tienen')} novedades que el administrador aún no recibe.</p><button class="b1" data-a="enviar">Enviar al administrador</button></div></section>` : '';
  }
  function tarjetaRespaldo() {
    if (!admin()) return tarjetaEnvio();
    const n = sinRespaldar(), desde = D.ajustes.respaldo || Math.min(...D.incidentes.map(i => i.creado));
    if (!n || (D.ajustes.respaldo && Date.now() - desde < 7 * 864e5)) return '';
    return `<section class="aviso-resp">${IC.nube}<div><h2>Respalda en iCloud</h2><p>${plural(n, 'incidente', 'incidentes')} sin copia. Si se pierde este equipo, se pierden.</p><button class="b2" data-a="respaldar">Guardar respaldo</button></div></section>`;
  }

  function grafico() {
    const m = L.porMes(D.incidentes, hoy()), tot = x => x.seguridad + x.calidad + x.convivencia, max = Math.max(...m.map(tot));
    if (!max) return '';
    const K = Object.keys(CATEGORIAS), rot = x => MES[+x.mes.slice(5) - 1];
    return `<section><h2>Últimos 6 meses</h2><ul class="leyenda">${K.map(k => `<li><i class="c-${k}"></i>${CATEGORIAS[k].nombre}</li>`).join('')}</ul>
      <div class="barras">${m.map(x => `<div class="col" tabindex="0" aria-label="${rot(x)}: ${K.map(k => `${CATEGORIAS[k].nombre} ${x[k]}`).join(', ')}"><span class="n">${tot(x) || ''}</span><div class="pila" style="height:${tot(x) / max * 120}px">${[...K].reverse().filter(k => x[k]).map(k => `<i class="c-${k}" style="flex:${x[k]}"></i>`).join('')}</div><span class="m">${rot(x)}</span><span class="globo" aria-hidden="true">${K.map(k => `${CATEGORIAS[k].nombre}: <b>${x[k]}</b>`).join('<br>')}</span></div>`).join('')}</div>
      <details><summary>Ver como tabla</summary><table><thead><tr><th>Mes</th>${K.map(k => `<th>${CATEGORIAS[k].nombre}</th>`).join('')}</tr></thead><tbody>${m.map(x => `<tr><td>${rot(x)}</td>${K.map(k => `<td>${x[k]}</td>`).join('')}</tr>`).join('')}</tbody></table></details></section>`;
  }

  // ---- Pantallas ----
  function vInicio() {
    const r = L.resumen(D.incidentes, hoy()), at = admin() ? L.atencion(D.incidentes, hoy()) : L.filtrar(D.incidentes, { estado: 'pendientes' }, hoy());
    const cifra = (n, t, e, mal) => `<button data-a="ver" data-e="${e}" class="${mal && n ? 'mal' : ''}"><b>${n}</b><span>${t}</span></button>`;
    return `<header class="banda inicio"><div class="ancho"><img src="logo.png" alt="Aromaker" width="150" height="44"><h1>¿Qué pasó?</h1>
      <div class="cats">${Object.entries(CATEGORIAS).map(([k, c]) => `<button data-a="nuevo" data-c="${k}" class="cat"><span class="ico ${k}">${IC[k]}</span><span><b>${c.nombre}</b><small>${c.ayuda}</small></span></button>`).join('')}</div></div></header>
      <div class="ancho cuerpo">${D.borrador ? `<section class="aviso-resp"><div><h2>Reporte sin terminar</h2><p>Quedó guardado un borrador de ${CATEGORIAS[D.borrador.categoria]?.nombre || 'incidente'}.</p><div class="fila"><button class="b1" data-a="seguir">Continuar</button><button class="b2" data-a="descartar">Descartar</button></div></div></section>` : ''}
      ${D.incidentes.length ? `<div class="cifras">${cifra(r.abiertos, 'Pendientes', 'pendientes')}${cifra(r.vencidos, 'Vencidos', 'vencidos', true)}${cifra(r.cerradosMes, 'Cerrados este mes', 'cerrado')}</div>
      ${tarjetaRespaldo()}<section><h2>${admin() ? 'Requieren atención' : 'Mis reportes pendientes'}</h2>${at.length ? lista(at.slice(0, 5)) : `<p class="vacio">${admin() ? 'Nada vencido ni de gravedad alta.' : 'No tienes reportes pendientes.'}</p>`}${at.length > 5 ? '<button class="enlace" data-a="ver" data-e="pendientes">Ver todos los pendientes</button>' : ''}</section>${admin() ? grafico() : ''}`
      : `<section><h2>Aún no hay incidentes</h2><p>Elige arriba qué quieres reportar. ${admin() ? 'También puedes recibir los reportes que te manden.' : 'Aquí verás sólo los reportes que hagas tú.'}</p><button class="b2" data-a="importar">${admin() ? 'Recibir reportes' : 'Recibir respuesta'}</button></section>`}</div>`;
  }

  function vIncidentes() {
    const f = ui.filtros, chip = (k, v, t) => `<button data-a="filtro" data-k="${k}" data-v="${v}" aria-pressed="${f[k] === v}">${t}</button>`;
    return `${cabecera(admin() ? 'Incidentes' : 'Mis reportes')}<div class="ancho cuerpo"><input type="search" id="buscar" placeholder="Buscar folio, lugar, lote, cliente" aria-label="Buscar incidentes" value="${esc(f.q)}" autocomplete="off">
      <div class="chips" role="group" aria-label="Estado">${chip('estado', 'pendientes', 'Pendientes')}${chip('estado', 'vencidos', 'Vencidos')}${chip('estado', 'abierto', 'Abiertos')}${chip('estado', 'proceso', 'En proceso')}${chip('estado', 'cerrado', 'Cerrados')}${chip('estado', '', 'Todos')}</div>
      <div class="chips" role="group" aria-label="Categoría">${chip('categoria', '', 'Todas')}${Object.entries(CATEGORIAS).map(([k, c]) => chip('categoria', k, c.nombre)).join('')}</div><div id="resultados">${resultados()}</div></div>`;
  }
  function resultados() {
    const l = L.filtrar(D.incidentes, ui.filtros, hoy());
    return l.length ? `<p class="cuenta">${plural(l.length, 'incidente', 'incidentes')}</p>${lista(l)}` : '<p class="vacio">Ningún incidente coincide con estos filtros.</p>';
  }

  function vAcciones() {
    const t = D.incidentes.flatMap(i => L.acciones(i).map(a => ({ a, i }))).sort((x, y) => x.a.plazo.localeCompare(y.a.plazo)), h = hoy(), sem = L.sumar(h, 7);
    const p = t.filter(x => !x.a.hecha), grupo = (n, l) => l.length ? `<section><h2>${n}</h2><ul class="lista">${l.map(x => accion(x.a, x.i, true)).join('')}</ul></section>` : '';
    const hechas = t.filter(x => x.a.hecha);
    return `${cabecera('Acciones', `<p>${p.length ? plural(p.length, 'tarea pendiente', 'tareas pendientes') : 'Sin tareas pendientes'}</p>`)}<div class="ancho cuerpo">
      ${grupo('Vencidas', p.filter(x => x.a.plazo < h))}${grupo('Próximos 7 días', p.filter(x => x.a.plazo >= h && x.a.plazo <= sem))}${grupo('Más adelante', p.filter(x => x.a.plazo > sem))}
      ${p.length ? '' : '<section><p class="vacio">Las acciones se agregan dentro de cada incidente: qué hay que hacer, quién y para cuándo.</p></section>'}
      ${hechas.length ? `<button class="enlace" data-a="hechas">${ui.hechas ? 'Ocultar' : 'Ver'} ${plural(hechas.length, 'terminada', 'terminadas')}</button>${ui.hechas ? grupo('Terminadas', hechas.reverse()) : ''}` : ''}</div>`;
  }
  function accion(a, i, enlace) {
    const oculto = enlace && i.reservado, t = oculto ? 'Acción de un caso reservado' : a.texto;
    return `<li class="accion"><button class="check" ${admin() ? '' : 'disabled'} role="checkbox" aria-checked="${a.hecha}" aria-label="${esc(t)}" data-a="marcar" data-i="${esc(i.id)}" data-id="${esc(a.id)}">${a.hecha ? IC.lista : ''}</button><span class="txt"><b class="${a.hecha ? 'tachado' : ''}">${esc(t)}</b><small class="${!a.hecha && a.plazo < hoy() ? 'rojo' : ''}">${esc(oculto ? '' : (a.responsable || 'Sin responsable') + ' · ')}${a.hecha ? 'Terminada' : plazo(a.plazo)}</small>${enlace ? `<a href="#i/${encodeURIComponent(i.id)}">${esc(i.folio)}</a>` : ''}</span>${enlace || !admin() ? '' : `<button class="redondo" data-a="quitar-accion" data-i="${esc(i.id)}" data-id="${esc(a.id)}" aria-label="Eliminar acción ${esc(a.texto)}">${IC.x}</button>`}</li>`;
  }

  function vDetalle(id) {
    const i = D.incidentes.find(x => x.id === id);
    if (!i) return `${cabecera('Incidente')}<div class="ancho cuerpo"><section><p>Este incidente ya no está en este equipo.</p><a class="b2" href="#incidentes">Ver incidentes</a></section></div>`;
    const c = CATEGORIAS[i.categoria], cab = `<header class="banda"><div class="ancho"><a class="volver" href="#incidentes">${IC.volver} Incidentes</a><p class="folio">${esc(i.folio)}</p><h1>${i.reservado && ui.revelado !== id ? 'Caso reservado' : esc(i.tipo)}</h1><p>${c.nombre} · Gravedad ${GRAVEDADES[i.gravedad].nombre.toLowerCase()}</p></div></header>`;
    if (i.reservado && ui.revelado !== id) return `${cab}<div class="ancho cuerpo"><section><h2>Contenido reservado</h2><p>Revisa que nadie más esté viendo la pantalla. Ábrelo sólo si te corresponde gestionar este caso.</p><button class="b1" data-a="revelar" data-id="${esc(id)}">Mostrar caso</button></section></div>`;
    const dato = (t, v) => v ? `<div><dt>${t}</dt><dd>${esc(v)}</dd></div>` : '', k = L.leyKarin(i) && i.estado !== 'cerrado' ? L.plazosLeyKarin(i) : null, B = `data-id="${esc(id)}"`;
    return `${cab}<div class="ancho cuerpo">
      <div class="pasos" role="group" aria-label="Estado del incidente">${Object.entries(ESTADOS).map(([e, t]) => `<button data-a="estado" ${B} data-e="${e}" aria-pressed="${i.estado === e}" ${admin() ? '' : 'disabled'}>${t}</button>`).join('')}</div>
      <p class="plazo ${L.vencido(i, hoy()) ? 'rojo' : ''}">${i.estado === 'cerrado' ? `Cerrado el ${fecha(i.cerrado)}` : plazo(i.plazo)}${i.responsable ? ` · Responsable: ${esc(i.responsable)}` : ' · Sin responsable'}</p>
      ${k ? `<section class="ley"><h2>Posible caso Ley Karin (Chile)</h2><p>Iniciar la investigación interna o derivar a la Dirección del Trabajo: hasta el <b>${fecha(k.derivar)}</b>. Terminar la investigación: hasta el <b>${fecha(k.concluir)}</b>.</p><small>Fechas referenciales desde el reporte, sin descontar feriados. Esta app no reemplaza el canal formal de denuncia; confirma los plazos con tu asesor legal.</small></section>` : ''}
      <section><h2>Qué pasó</h2><p class="texto">${esc(i.descripcion)}</p>${i.fotos.length ? `<div class="fotos">${i.fotos.map((f, n) => `<button data-a="foto" ${B} data-n="${n}" aria-label="Ampliar foto ${n + 1}"><img src="${esc(f.src)}" alt=""></button>`).join('')}</div>` : ''}
        <dl>${dato('Cuándo', `${fecha(i.fecha)}, ${i.hora}`)}${dato('Dónde', i.lugar)}${dato('Lesionados', i.lesionados ? 'Sí' : '')}${dato('Producto o equipo', i.producto)}${dato('Lote o serie', i.lote)}${dato('Cliente', i.cliente)}${dato('Involucrados o testigos', i.involucrados)}${dato('Qué se hizo en el momento', i.inmediata)}${dato('Reporta', i.reporta || 'Anónimo')}</dl></section>
      ${i.estado === 'cerrado' ? `<section><h2>Cierre</h2><dl>${dato('Causa', i.causa)}${dato('Solución', i.solucion)}</dl></section>` : ''}
      <section><h2>Acciones</h2>${L.acciones(i).length ? `<ul class="lista">${L.acciones(i).map(a => accion(a, i)).join('')}</ul>` : '<p class="vacio">Sin acciones todavía.</p>'}${admin() ? `<button class="b2" data-a="nueva-accion" ${B}>Agregar acción</button>` : ''}</section>
      <section><h2>Seguimiento</h2><ol class="historial">${[...i.historial].reverse().map(h => `<li class="${h.nota ? 'nota' : ''}"><p>${esc(h.texto)}</p><small>${momento(h.cuando)}${h.quien ? ` · ${esc(h.quien)}` : ''}</small></li>`).join('')}</ol><button class="b2" data-a="nota" ${B}>Agregar nota</button></section>
      ${admin() ? '' : tarjetaEnvio()}${admin() && i.reporta && Estado.conAutor(id) ? `<section><h2>Responder a ${esc(i.reporta)}</h2><p>Le mandas el caso con su estado, notas y acciones para que lo vea en su teléfono.</p><button class="b2" data-a="responder" ${B}>Enviar respuesta</button></section>` : ''}
      <div class="fila">${admin() ? `<button class="b2" data-a="editar" ${B}>Editar</button>` : ''}<button class="b2" data-a="compartir" ${B}>Compartir</button><button class="b2" data-a="imprimir">Imprimir o PDF</button></div>
      ${admin() ? `<button class="enlace rojo" data-a="eliminar" ${B}>Eliminar incidente</button>` : ''}</div>`;
  }

  // ---- Reporte ----
  const nuevoF = c => { const d = new Date(); return { categoria: c, tipo: '', gravedad: '', fecha: hoy(), hora: `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`, descripcion: '', lugar: '', inmediata: '', involucrados: '', responsable: '', producto: '', lote: '', cliente: '', lesionados: false, anonimo: false, reporta: D.sesion.nombre, fotos: [], fotosBorradas: [] }; };
  function vReportar() {
    const f = ui.f ||= nuevoF('seguridad'), c = CATEGORIAS[f.categoria];
    const radios = (n, l) => l.map(([v, t]) => `<label><input type="radio" name="${n}" value="${esc(v)}" ${f[n] === v ? 'checked' : ''} required><span>${t}</span></label>`).join('');
    return `<header class="banda"><div class="ancho"><button class="volver" data-a="salir-reporte">${IC.volver} ${f.id ? 'Cancelar edición' : 'Salir'}</button><h1>${f.id ? 'Editar incidente' : 'Nuevo reporte'}</h1></div></header>
    <form id="reporte" class="ancho cuerpo">
      <fieldset><legend>Categoría</legend><div class="opc tres">${Object.entries(CATEGORIAS).map(([k, x]) => `<label><input type="radio" name="categoria" value="${k}" ${f.categoria === k ? 'checked' : ''}><span><span class="ico ${k}">${IC[k]}</span>${x.nombre}</span></label>`).join('')}</div></fieldset>
      ${f.categoria === 'convivencia' ? `<p class="reserva">${IC.candado}<span>Quedará como caso reservado: en las listas sólo se ve el folio.</span></p>` : ''}
      <fieldset><legend>Tipo</legend><div class="opc">${radios('tipo', c.tipos.map(t => [t, t]))}</div></fieldset>
      ${area('descripcion', '¿Qué pasó?', f.descripcion, 'required maxlength="4000" placeholder="Describe los hechos en orden, sin suponer culpables"')}
      <div class="fotos">${f.fotos.map((x, n) => `<span><img src="${esc(x.src)}" alt="Foto ${n + 1}"><button type="button" class="redondo" data-a="quitar-foto" data-n="${n}" aria-label="Quitar foto ${n + 1}">${IC.x}</button></span>`).join('')}${f.fotos.length < 6 ? `<label class="sacar">${IC.camara}<span>Agregar foto</span><input type="file" id="foto" accept="image/*" multiple></label>` : ''}</div>
      <fieldset><legend>Gravedad</legend><div class="opc grav">${radios('gravedad', Object.entries(GRAVEDADES).map(([k, g]) => [k, `<b>${g.nombre}</b><small>${g.ayuda}</small>`]))}</div></fieldset>
      ${campo('lugar', '¿Dónde?', f.lugar, 'required list="l-lugares" maxlength="120" placeholder="Bodega, taller, tienda, cliente"')}
      <div class="dos">${campo('fecha', 'Fecha', f.fecha, `type="date" required max="${hoy()}"`)}${campo('hora', 'Hora', f.hora, 'type="time" required')}</div>
      ${f.categoria === 'seguridad' ? `<label class="marca"><input type="checkbox" name="lesionados" ${f.lesionados ? 'checked' : ''}><span>Hay personas lesionadas<small>Atiende primero la emergencia; el reporte puede esperar.</small></span></label>` : ''}
      ${f.categoria === 'calidad' ? `${campo('producto', 'Producto o equipo', f.producto, 'maxlength="120"')}<div class="dos">${campo('lote', 'Lote o serie', f.lote, 'maxlength="60"')}${campo('cliente', 'Cliente', f.cliente, 'maxlength="120"')}</div>` : ''}
      ${area('inmediata', '¿Qué se hizo en el momento? (opcional)', f.inmediata, 'maxlength="2000"')}
      ${campo('involucrados', 'Involucrados o testigos (opcional)', f.involucrados, 'maxlength="300"')}
      ${admin() ? campo('responsable', 'Responsable del seguimiento (opcional)', f.responsable, 'list="l-personas" maxlength="80"') : ''}
      ${f.id ? campo('plazo', 'Plazo para resolver', f.plazo, 'type="date" required') : ''}
      ${f.categoria === 'convivencia' ? `<label class="marca"><input type="checkbox" name="anonimo" ${f.anonimo ? 'checked' : ''}><span>Reportar sin mi nombre</span></label>` : ''}
      ${f.anonimo && f.categoria === 'convivencia' ? '<p class="reserva">Tu nombre no irá en el reporte. Quien reciba el archivo igual sabrá desde qué contacto llegó.</p>' : !admin() ? `<p>Reporta: <b>${esc(D.sesion.nombre)}</b></p>` : campo('reporta', 'Quién reporta', f.reporta, 'required list="l-personas" maxlength="80"')}
      ${listas()}<button class="b1 full">${f.id ? 'Guardar cambios' : 'Enviar reporte'}</button></form>`;
  }
  let espera; const borrador = () => { if (ui.f.id) return; clearTimeout(espera); espera = setTimeout(() => D.sesion && ui.f && !ui.f.id && guardar(() => Estado.borrador(ui.f)), 500); };
  const finBorrador = () => { clearTimeout(espera); ui.f = null; return guardar(() => Estado.borrador(null)); };

  vista.addEventListener('input', e => {
    if (e.target.id === 'buscar') { ui.filtros.q = e.target.value; $('#resultados').innerHTML = resultados(); return; }
    if (e.target.id === 'csv-con') { ui.csvCon = e.target.checked; return; }
    if (!e.target.closest('#reporte') || !e.target.name) return;
    const { name, type, checked, value } = e.target; ui.f[name] = type === 'checkbox' ? checked : value;
    if (name === 'categoria') ui.f.tipo = '';
    if (name === 'categoria' || name === 'anonimo') { pintar(); vista.querySelector(`[name="${name}"]${name === 'categoria' ? ':checked' : ''}`)?.focus({ preventScroll: true }); }
    borrador();
  });
  vista.addEventListener('change', async e => {
    if (e.target.id !== 'foto') return;
    const f = ui.f, archivos = [...e.target.files], cabe = 6 - f.fotos.length; let malas = 0;
    for (const a of archivos.slice(0, cabe)) { try { f.fotos.push({ id: uid(), src: await reducir(a), mod: Date.now() }); } catch (x) { malas++; } }
    if (ui.f !== f) return;
    pintar(); borrador();
    if (malas) avisar(`No se pudo leer ${plural(malas, 'foto', 'fotos')}. Prueba con JPG o PNG.`); else if (archivos.length > cabe) avisar('Se permiten hasta 6 fotos por incidente.');
  });
  /** Achica la foto y, al redibujarla, elimina la ubicación GPS y otros metadatos. */
  function reducir(a) {
    return new Promise((ok, mal) => {
      const u = URL.createObjectURL(a), im = new Image();
      im.onload = () => { const k = Math.min(1, 1280 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = Math.max(1, im.naturalWidth * k); c.height = Math.max(1, im.naturalHeight * k); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok(c.toDataURL('image/jpeg', 0.72)); };
      im.onerror = () => { URL.revokeObjectURL(u); mal(new Error('foto')); }; im.src = u;
    });
  }
  const recordar = (l, ...v) => [...new Set([...v.map(x => (x || '').trim()).filter(Boolean), ...l])].slice(0, 40);
  /* En un reporte sin nombre, tampoco se firma lo que su autor agregue después. */
  const evento = (texto, nota, i) => ({ id: uid(), cuando: Date.now(), quien: i && !i.reporta && !admin() ? '' : D.sesion.nombre, texto, nota: !!nota });
  let enviando = false;
  vista.addEventListener('submit', async e => {
    e.preventDefault(); if (e.target.id !== 'reporte' || enviando) return; enviando = true;
    try {
      if (ui.f.id && !admin()) return; const { anonimo, ...f } = ui.f; if (!admin()) { f.reporta = D.sesion.nombre; f.responsable = ''; } const ahora = Date.now(), an = f.categoria === 'convivencia' && anonimo;
      for (const k of ['descripcion', 'lugar', 'inmediata', 'involucrados', 'responsable', 'producto', 'lote', 'cliente', 'reporta']) f[k] = (f[k] || '').trim();
      if (!f.descripcion || !f.lugar || (!an && !f.reporta)) return avisar('Completa qué pasó, dónde y quién reporta.');
      if (an) f.reporta = ''; if (f.categoria !== 'seguridad') f.lesionados = false; if (f.categoria !== 'calidad') f.producto = f.lote = f.cliente = '';
      const v = D.incidentes.find(x => x.id === f.id); let i;
      if (v) i = { ...v, ...f, reservado: f.categoria === 'convivencia', editado: ahora, historial: [...v.historial, evento('Editó el reporte')] };
      else i = { ...f, id: uid(), folio: L.folio(f.categoria, hoy()), estado: 'abierto', reportado: hoy(), plazo: L.sumar(hoy(), GRAVEDADES[f.gravedad].dias), reservado: f.categoria === 'convivencia', causa: '', solucion: '', cerrado: null, creado: ahora, editado: ahora, acciones: [], historial: [{ ...evento('Reportó el incidente'), quien: f.reporta }] };
      if (!await guardar(() => Estado.poner(i))) return;
      // Los nombres de un caso de convivencia no pasan a las sugerencias.
      const priv = f.categoria === 'convivencia'; await guardar(() => Estado.ajustar({ lugares: recordar(D.ajustes.lugares, f.lugar), personas: priv ? D.ajustes.personas : recordar(D.ajustes.personas, f.responsable, f.reporta) }));
      if (v) ui.f = null; else await finBorrador();
      ui.revelado = i.id; location.replace('#i/' + encodeURIComponent(i.id)); avisar(v ? 'Cambios guardados.' : `Reporte ${i.folio} guardado${admin() ? '' : '. Falta enviarlo al administrador'}.`); navigator.storage?.persist?.();
    } finally { enviando = false; }
  });

  // ---- Más ----
  function vMas() {
    const n = sinRespaldar(), r = D.ajustes.respaldo, e = porEnviar().length;
    const cuenta = `<section><h2>Tu cuenta</h2><p><b>${esc(D.sesion.nombre)}</b> · ${admin() ? 'Administrador' : 'Reportante'}</p><div class="fila"><button class="b2" data-a="clave">Cambiar clave</button><button class="b2" data-a="salir">Cerrar sesión</button></div></section>`;
    if (!admin()) return `${cabecera('Más')}<div class="ancho cuerpo">${cuenta}
      <section><h2>Enviar al administrador</h2><p>${e ? `${plural(e, 'reporte', 'reportes')} por enviar.` : 'No hay nada pendiente de envío.'} El archivo va cifrado: sólo un administrador puede leerlo.</p><button class="b1" data-a="enviar" ${D.incidentes.length ? '' : 'disabled'}>${e || !D.incidentes.length ? 'Enviar reportes' : 'Enviar todos de nuevo'}</button></section>
      <section><h2>Recibir respuesta</h2><p>Abre el archivo que te mandó el administrador para ver en qué va tu reporte.</p><button class="b2" data-a="importar">Abrir archivo</button></section>
      <section><h2>Este equipo</h2><p>Si lo vas a dejar de usar, quita tu cuenta. Se borran de aquí tus reportes.</p><button class="enlace rojo" data-a="quitar-acceso">Quitar mi cuenta de este equipo</button></section></div>`;
    return `${cabecera('Más')}<div class="ancho cuerpo">
      <section><h2>Usuarios</h2><p>${plural(usuarios().length, 'persona', 'personas')} con acceso.</p><a class="b1" href="#usuarios">Administrar usuarios</a></section>
      <section><h2>Recibir reportes</h2><p>Abre los archivos que te mandaron, uno o varios a la vez. También sirve para el respaldo de otro administrador.</p><button class="b2" data-a="importar">Abrir archivos</button></section>
      <section><h2>Respaldo en iCloud</h2><p>${r ? `Último respaldo: ${momento(r)}. ` : 'Aún no hay un respaldo. '}${n ? `${plural(n, 'incidente tiene', 'incidentes tienen')} cambios sin copia.` : D.incidentes.length ? 'Todo está respaldado.' : ''}</p>
        <button class="b1" data-a="respaldar">Guardar respaldo</button><p class="nota-p">En iPhone: «Guardar en Archivos» y luego iCloud Drive. En Mac se descarga; muévelo a iCloud Drive. Va cifrado e incluye a los usuarios: para recuperarlo necesitas la clave que tenías al guardarlo.</p></section>
      <section><h2>Informe para Excel</h2><label class="marca"><input type="checkbox" id="csv-con" ${ui.csvCon ? 'checked' : ''}><span>Incluir casos de Convivencia<small>Contiene nombres y relatos reservados. El informe no va cifrado.</small></span></label><button class="b2" data-a="csv" ${D.incidentes.length ? '' : 'disabled'}>Descargar informe</button></section>
      <section><h2>Código de la organización</h2><p>${ORGANIZACION ? 'La app está cerrada: sólo entran las personas que crean sus administradores.' : 'Falta cerrar la app. Copia este código y ponlo en la configuración para que nadie más pueda crear una cuenta de administrador. No es secreto.'}</p><button class="b2" data-a="copiar-org">Copiar código</button></section>
      ${cuenta}<section><h2>Este equipo</h2><p>Los datos se guardan cifrados. A GitHub sube el código de la app, nunca los incidentes ni los usuarios.</p><button class="enlace rojo" data-a="vaciar">Borrar todo en este equipo</button></section></div>`;
  }
  function vUsuarios() {
    const l = usuarios().sort((a, b) => (a.rol === 'admin' ? 0 : 1) - (b.rol === 'admin' ? 0 : 1) || a.nombre.localeCompare(b.nombre, 'es')), solo = l.filter(u => u.rol === 'admin').length === 1;
    return `<header class="banda"><div class="ancho"><a class="volver" href="#mas">${IC.volver} Más</a><h1>Usuarios</h1></div></header><div class="ancho cuerpo">
      ${solo ? '<section class="aviso-resp"><div><h2>Agrega otro administrador</h2><p>Si olvidas tu clave y eres el único, nadie podrá abrir los incidentes. No hay forma de recuperarla.</p></div></section>' : ''}
      <button class="b1 full" data-a="agregar-usuarios">Agregar personas</button>
      <section><ul class="lista">${l.map(u => `<li><button class="usuario" data-a="usuario" data-id="${esc(u.id)}"><span class="txt"><b>${esc(u.nombre)}${u.id === D.sesion.id ? ' (tú)' : ''}</b><small>${u.rol === 'admin' ? 'Administrador: ve y gestiona todo' : 'Reportante: crea y ve sólo lo suyo'}</small></span></button></li>`).join('')}</ul></section></div>`;
  }

  // ---- Ingreso ----
  /* En iPhone, Safari y la app instalada guardan por separado: el acceso hay que pegarlo en la instalada. */
  const enSafari = () => navigator.standalone === false && /iPhone|iPad/.test(navigator.userAgent);
  function vPuerta() {
    const us = usuarios(), marco = (t, c) => `<header class="banda inicio"><div class="ancho"><img src="logo.png" alt="Aromaker" width="150" height="44"><h1>${t}</h1></div></header><div class="ancho cuerpo">${c}</div>`;
    const instalar = enSafari() ? `<section class="aviso-resp"><div><h2>Primero instala la app</h2><p>Toca Compartir → «Agregar a pantalla de inicio». Ábrela desde el ícono y pega ahí el mensaje con tu acceso.</p>${ui.codigo ? '<button class="b2" data-a="copiar-codigo">Copiar mi acceso</button>' : ''}</div></section>` : '';
    const pegar = `<form id="f-codigo" class="hueco">${area('codigo', 'Pega el mensaje con tu acceso', ui.codigo, 'required autocapitalize="off" spellcheck="false"')}<button class="b1 full">Agregar mi acceso</button></form>`;
    if (!Cripto.disponible) return marco('No se puede abrir', '<section><p>Este navegador no permite cifrar los datos. Abre la app desde su dirección https en Safari o Chrome actualizado.</p></section>');
    if (D.ajena) return marco('Cuenta no válida', '<section><p>Las cuentas de este equipo no fueron creadas por el administrador de Aromaker. Bórralas y pega el acceso que él te mande.</p><button class="enlace rojo" data-a="borrar-equipo">Borrar todo en este equipo</button></section>');
    if (!us.length && (ORGANIZACION || ui.puerta !== 'admin')) return marco('Incidentes Aromaker', `${instalar}<section>${pegar}</section><section><h2>¿No tienes acceso?</h2><p>Pídeselo al administrador. Él te manda el mensaje y te da la clave.</p></section><details><summary>Soy administrador y cambié de equipo</summary><p>Trae tu respaldo y entra con tu misma clave.</p><button class="b2" data-a="restaurar">Traer un respaldo</button></details>`);
    if (!us.length) return marco('Crea tu cuenta', `<form id="f-admin" class="hueco">${campo('nombre', 'Tu nombre', '', 'required maxlength="80"')}${campo('clave', 'Clave (10 caracteres o más)', '', 'type="password" required minlength="10" autocomplete="new-password"')}${campo('clave2', 'Repite la clave', '', 'type="password" required autocomplete="new-password"')}<p class="reserva">Guárdala en un lugar seguro. Si se pierde y no hay otro administrador, los incidentes no se pueden recuperar.</p><button class="b1 full">Crear cuenta de administrador</button><button type="button" class="enlace" data-a="puerta" data-v="">Volver</button></form>`);
    return marco('Ingresar', `<form id="f-entrar" class="hueco"><label class="campo"><span>Persona</span><select name="persona">${us.map(u => `<option value="${esc(u.id)}" ${u.id === ui.ultimo ? 'selected' : ''}>${esc(u.nombre)}</option>`).join('')}</select></label>${campo('clave', 'Clave', '', 'type="password" required autocomplete="current-password"')}<button class="b1 full">Entrar</button></form>
      <details ${ui.codigo ? 'open' : ''}><summary>Agregar otra persona o una clave nueva</summary>${pegar}</details><details><summary>¿Olvidaste tu clave?</summary><p>Pide a un administrador que te genere una nueva: no pierdes tus reportes. Te mandará un mensaje para pegar aquí.</p><button class="enlace rojo" data-a="borrar-equipo">Borrar todo en este equipo</button></details>`);
  }
  /** Bloquea el botón mientras se calculan las llaves, que tarda a propósito. */
  async function ocupado(f, texto, hacer) { const b = f.querySelector('button.full'), t = b.textContent; if (b.disabled) return; b.disabled = true; b.textContent = texto; try { return await hacer(); } catch (e) { console.error(e); avisar('No se pudo completar. Inténtalo de nuevo.'); } finally { b.disabled = false; b.textContent = t; } }
  async function pedirClave(titulo, aviso) {
    const min = admin() ? 10 : 6, r = await abrirHoja(titulo, `<p>${aviso}</p>${campo('clave', `Clave nueva (${min} caracteres o más)`, '', `type="password" required minlength="${min}" autocomplete="new-password"`)}${campo('clave2', 'Repítela', '', 'type="password" required autocomplete="new-password"')}`, 'Guardar clave');
    if (!r) return false; if (r.clave !== r.clave2) { avisar('Las claves no coinciden.'); return pedirClave(titulo, aviso); } return guardar(() => Estado.cambiarClave(r.clave), 'Clave guardada.');
  }
  async function alEntrar() {
    ui.puerta = ui.codigo = ''; ui.ultimo = D.sesion.id; ui.f = null; ui.revelado = null; ui.filtros = { q: '', categoria: '', estado: 'pendientes' };
    if (location.hash !== '#inicio') history.replaceState(null, '', '#inicio'); pintar(); scrollTo(0, 0);
    if (D.usuarios.find(u => u.id === D.sesion.id)?.temporal && !await pedirClave('Crea tu propia clave', 'La que usaste es provisoria y la conoce el administrador.')) { cerrarSesion(); avisar('Debes crear tu clave para continuar.'); }
  }
  function cerrarSesion() { clearTimeout(espera); if (hoja.open) hoja.close(); hoja.innerHTML = ''; ui.f = null; ui.revelado = null; Estado.salir(); history.replaceState(null, '', '#inicio'); pintar(); }
  vista.addEventListener('submit', e => {
    const f = e.target, v = Object.fromEntries(new FormData(f));
    if (f.id === 'f-codigo') { e.preventDefault(); if (!ORGANIZACION && !D.org && v.codigo.trim() === 'CONFIGURAR') { ui.puerta = 'admin'; return pintar(); } const a = Cripto.leerCodigo(v.codigo); if (!a) return avisar('Ese texto no contiene un acceso válido. Copia el mensaje completo.'); guardar(async () => { const r = await Estado.agregarAcceso(a); if (r === 'otra') return avisar('Ese acceso no fue creado por el administrador de esta app.'); ui.codigo = ''; ui.ultimo = a.u.id; pintar(); avisar(`Listo, ${a.u.nombre}. Escribe la clave que te dieron.`); }); }
    if (f.id === 'f-entrar') { e.preventDefault(); ocupado(f, 'Abriendo…', async () => { if (await Estado.entrar(v.persona, v.clave)) await alEntrar(); else { avisar('La clave no corresponde a esa persona.'); f.clave.select(); } }); }
    if (f.id === 'f-admin') { e.preventDefault(); if (v.clave !== v.clave2) return avisar('Las claves no coinciden.'); if (!v.nombre.trim()) return avisar('Escribe tu nombre.'); ocupado(f, 'Creando…', async () => { await Estado.configurar(v.nombre.trim(), v.clave); await alEntrar(); navigator.storage?.persist?.(); }); }
  });
  function descargar(nombre, texto, tipo) { const a = document.createElement('a'), u = URL.createObjectURL(new Blob([texto], { type: tipo })); a.href = u; a.download = nombre; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 10000); }
  /** En el celular abre el menú de compartir (iPhone: Guardar en Archivos → iCloud Drive); si no se puede, descarga. */
  async function entregar(nombre, texto, tipo) {
    const archivo = new File([texto], nombre, { type: tipo });
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [archivo] })) {
      try { await navigator.share({ files: [archivo] }); return 'compartido'; } catch (e) { if (e.name === 'AbortError') return null; }
    }
    descargar(nombre, texto, tipo); return 'descargado';
  }
  const inc = b => D.incidentes.find(i => i.id === (b.dataset.i || b.dataset.id));
  const cambiar = (i, x, texto, ok) => guardar(() => Estado.poner({ ...i, ...x, editado: x.acciones ? i.editado : Date.now(), historial: texto ? [...i.historial, evento(texto)] : i.historial }), ok).then(r => { pintar(); return r; });

  const A = {
    async nuevo(b) {
      if (D.borrador && !await confirmar('Tienes un reporte sin terminar', 'Si empiezas uno nuevo, se borra el borrador anterior.', 'Empezar nuevo')) return;
      await finBorrador(); ui.f = nuevoF(b.dataset.c || 'seguridad'); location.hash = 'reportar'; if (ui.vista === 'reportar') pintar();
    },
    puerta(b) { ui.puerta = b.dataset.v; pintar(); },
    async 'copiar-codigo'() { try { await navigator.clipboard.writeText(ui.codigo); avisar('Acceso copiado.'); } catch (e) { avisar('No se pudo copiar. Vuelve al mensaje y cópialo desde ahí.'); } },
    restaurar() { elegirArchivos(false, async ([a]) => { if (await guardar(async () => { if (!await Estado.restaurar(await leerJson(a))) { avisar('Ese archivo no es un respaldo de administrador de esta app.'); return; } pintar(); avisar('Respaldo listo. Entra con tu clave.'); })) return; }); },
    async 'borrar-equipo'() { const r = await abrirHoja('Borrar todo en este equipo', `<p>Se borran los incidentes y las cuentas de todas las personas de este equipo. Sólo se recuperan desde un respaldo.</p>${campo('ok', 'Escribe BORRAR para confirmar', '', 'required pattern="BORRAR" autocapitalize="characters"')}`, 'Borrar todo', true); if (r) { await guardar(() => Estado.vaciar(), 'Datos borrados.'); pintar(); } },
    async 'copiar-org'() { const h = await Cripto.huella(D.org); try { await navigator.clipboard.writeText(h); avisar('Código copiado.'); } catch (e) { avisar(h); } },
    salir() { cerrarSesion(); }, clave() { pedirClave('Cambiar clave', admin() ? 'Los respaldos ya guardados se siguen abriendo con la clave anterior.' : 'Cambia sólo en este equipo.'); },
    async 'quitar-acceso'() { const n = porEnviar().length; if (await confirmar('Quitar mi cuenta', `${n ? `Tienes ${plural(n, 'reporte', 'reportes')} sin enviar que se perderán. ` : ''}Se borran de este equipo tu acceso y tus reportes.`, 'Quitar', true)) { await guardar(() => Estado.quitarAcceso(), 'Cuenta quitada de este equipo.'); cerrarSesion(); } },
    async 'agregar-usuarios'() {
      const r = await abrirHoja('Agregar personas', `${area('nombres', 'Nombres, uno por línea', '', 'required maxlength="4000" placeholder="Nombre Apellido"')}<label class="campo"><span>Permiso</span><select name="rol"><option value="">Reportante: crea y ve sólo lo suyo</option><option value="admin">Administrador: ve y gestiona todo, incluida Convivencia</option></select></label>`, 'Crear accesos'); if (!r) return;
      const ya = new Set(usuarios().map(u => L.norm(u.nombre))), pedidos = r.nombres.split('\n').map(x => x.trim().replace(/\s+/g, ' ').slice(0, 80)).filter(Boolean), n = pedidos.filter(x => !ya.has(L.norm(x)) && ya.add(L.norm(x))), rep = pedidos.length - n.length;
      if (!n.length) return avisar('Esas personas ya tienen acceso.'); avisar(`Creando ${plural(n.length, 'acceso', 'accesos')}…`);
      await guardar(() => Estado.crearUsuarios(n, !!r.rol), `${plural(n.length, 'acceso creado', 'accesos creados')}. ${rep ? `${plural(rep, 'nombre repetido se omitió', 'nombres repetidos se omitieron')}.` : 'Toca cada nombre para enviárselo.'}`); pintar();
    },
    async usuario(b) {
      const u = D.usuarios.find(x => x.id === b.dataset.id), yo = u.id === D.sesion.id, k = await Estado.verInicial(u).catch(() => null), D1 = `data-id="${esc(u.id)}"`;
      hoja.innerHTML = `<h2 id="hoja-titulo">${esc(u.nombre)}</h2><p>${u.rol === 'admin' ? 'Administrador' : 'Reportante'}</p>${yo ? '<p>Es tu cuenta. Cambia tu clave desde Más.</p>' : `${k ? `<p>1. Mándale su acceso. 2. Dale la clave provisoria por otro medio, idealmente en persona.</p><p class="provisoria">${esc(k)}</p>` : ''}<div class="pila-b">${k ? `<button class="b1" data-a="mandar-acceso" ${D1}>Enviar acceso</button>` : ''}<button class="b2" data-a="reponer" ${D1}>Generar clave nueva</button><button class="enlace rojo" data-a="quitar-usuario" ${D1}>Quitar usuario</button></div>`}<footer><button class="b2" data-cerrar>Cerrar</button></footer>`;
      hoja.querySelector('[data-cerrar]').onclick = () => hoja.close(); hoja.onclose = null; if (!hoja.open) hoja.showModal();
    },
    async 'mandar-acceso'(b) {
      const u = D.usuarios.find(x => x.id === b.dataset.id), dir = location.origin + location.pathname, t = `Hola ${u.nombre}. Este es tu acceso a Incidentes Aromaker:\n${dir}#acceso=${Cripto.codigo(D.org, u)}\n\nEn iPhone: abre el enlace en Safari, agrega la app a la pantalla de inicio, ábrela desde el ícono y pega este mensaje completo. La clave te la doy aparte.`;
      if (navigator.share) { try { await navigator.share({ text: t }); return; } catch (e) { if (e.name === 'AbortError') return; } }
      try { await navigator.clipboard.writeText(t); hoja.close(); avisar('Mensaje copiado. Pégalo en WhatsApp o correo.'); } catch (e) { avisar('Este navegador no permitió copiar el acceso.'); }
    },
    async reponer(b) { const u = D.usuarios.find(x => x.id === b.dataset.id); hoja.close(); if (!await confirmar('Generar clave nueva', `${u.nombre} tendrá que pegar el nuevo acceso en su teléfono y usar la clave nueva. No pierde sus reportes.`, 'Generar')) return; if (await guardar(() => Estado.reponer(u.id))) A.usuario(b); },
    async 'quitar-usuario'(b) {
      const u = D.usuarios.find(x => x.id === b.dataset.id); hoja.close();
      if (await confirmar(`Quitar a ${u.nombre}`, u.rol === 'admin' ? 'Deja de aparecer en la lista, pero su teléfono y sus respaldos conservan las llaves: podría seguir leyendo los archivos que reciba. No le mandes más archivos y borra la app de su equipo.' : 'Deja de aparecer en la lista. En su teléfono sigue viendo sus propios reportes hasta que se borre la app de ahí.', 'Quitar', true)) { await guardar(() => Estado.quitarUsuario(u.id), 'Usuario quitado.'); pintar(); }
    },
    async enviar() {
      const ids = (porEnviar().length ? porEnviar() : D.incidentes).map(i => i.id), r = await entregar(`reportes-${hoy()}-${Date.now().toString(36).slice(-5)}.json`, Estado.envio(ids), 'application/json'); if (!r) return avisar('No se envió. Los reportes siguen guardados.');
      await guardar(() => Estado.ajustar({ porEnviar: [] }), r === 'compartido' ? 'Archivo entregado.' : 'Archivo descargado. Mándaselo al administrador.'); pintar();
    },
    async responder(b) { const i = inc(b); if (!await confirmar('Enviar respuesta', `${i.reporta} verá el caso completo, con todas las notas y acciones que hayas agregado.`, 'Continuar')) return; const r = await entregar(`respuesta-${i.folio}.json`, Estado.envio([i.id]), 'application/json'); if (r === 'descargado') avisar(`Archivo descargado. Mándaselo a ${i.reporta}.`); },
    reportar() { if (ui.vista === 'reportar') return; ui.f = D.borrador ? D.borrador : nuevoF('seguridad'); location.hash = 'reportar'; },
    seguir() { ui.f = D.borrador; location.hash = 'reportar'; },
    async descartar() { if (await confirmar('Descartar borrador', 'Se borra el reporte sin terminar.', 'Descartar', true)) { await finBorrador(); pintar(); } },
    'salir-reporte'() { const id = ui.f?.id; if (id) { ui.f = null; location.replace('#i/' + encodeURIComponent(id)); } else location.hash = 'inicio'; },
    'quitar-foto'(b) { const [f] = ui.f.fotos.splice(+b.dataset.n, 1); ui.f.fotosBorradas.push(f.id); pintar(); borrador(); },
    ver(b) { ui.filtros = { q: '', categoria: '', estado: b.dataset.e }; location.hash = 'incidentes'; },
    filtro(b) { ui.filtros[b.dataset.k] = b.dataset.v; pintar(); },
    hechas() { ui.hechas = !ui.hechas; pintar(); },
    revelar(b) { ui.revelado = b.dataset.id; pintar(); },
    editar(b) { const i = inc(b); ui.f = { ...structuredClone(i), anonimo: i.categoria === 'convivencia' && !i.reporta }; delete ui.f.historial; delete ui.f.acciones; location.hash = 'reportar'; },
    async estado(b) {
      const i = inc(b), e = b.dataset.e; if (i.estado === e) return;
      if (e !== 'cerrado') return cambiar(i, { estado: e, cerrado: null }, i.estado === 'cerrado' ? `Reabrió el caso: ${ESTADOS[e].toLowerCase()}` : `Cambió el estado a ${ESTADOS[e].toLowerCase()}`);
      const p = L.acciones(i).filter(a => !a.hecha).length;
      const r = await abrirHoja('Cerrar incidente', `${p ? `<p class="rojo">Aún hay ${plural(p, 'acción pendiente', 'acciones pendientes')} en la lista de Acciones.</p>` : ''}${area('causa', '¿Por qué ocurrió?', i.causa, 'required maxlength="2000"')}${area('solucion', '¿Cómo se resolvió?', i.solucion, 'required maxlength="2000"')}`, 'Cerrar incidente');
      if (r) cambiar(i, { estado: 'cerrado', cerrado: hoy(), causa: r.causa.trim(), solucion: r.solucion.trim() }, 'Cerró el incidente', 'Incidente cerrado.');
    },
    async 'nueva-accion'(b) {
      const i = inc(b), r = await abrirHoja('Agregar acción', `${campo('texto', '¿Qué hay que hacer?', '', 'required maxlength="300"')}${campo('responsable', 'Responsable', i.responsable, 'required list="l-personas" maxlength="80"')}${campo('plazo', 'Para cuándo', i.plazo < hoy() ? hoy() : i.plazo, 'type="date" required')}${listas()}`, 'Agregar');
      if (!r || !r.texto.trim()) return;
      await cambiar(i, { acciones: [...i.acciones, { id: uid(), texto: r.texto.trim(), responsable: r.responsable.trim(), plazo: r.plazo, hecha: false, borrada: false, mod: Date.now() }] }, `Agregó la acción: ${r.texto.trim()}`);
      if (!i.reservado) guardar(() => Estado.ajustar({ personas: recordar(D.ajustes.personas, r.responsable) }));
    },
    marcar(b) { const i = inc(b), a = i.acciones.find(x => x.id === b.dataset.id); cambiar(i, { acciones: i.acciones.map(x => x === a ? { ...a, hecha: !a.hecha, mod: Date.now() } : x) }, `${a.hecha ? 'Reabrió' : 'Terminó'} la acción: ${a.texto}`); },
    async 'quitar-accion'(b) { const i = inc(b), a = i.acciones.find(x => x.id === b.dataset.id); if (await confirmar('Eliminar acción', a.texto, 'Eliminar', true)) cambiar(i, { acciones: i.acciones.map(x => x === a ? { ...a, borrada: true, mod: Date.now() } : x) }, `Eliminó la acción: ${a.texto}`); },
    async nota(b) { const i = inc(b), r = await abrirHoja('Agregar nota', area('texto', 'Avance o comentario', '', 'required maxlength="2000"'), 'Agregar'); if (r?.texto.trim()) guardar(() => Estado.poner({ ...i, historial: [...i.historial, evento(r.texto.trim(), true, i)] })).then(pintar); },
    foto(b) { const f = inc(b).fotos[+b.dataset.n]; hoja.innerHTML = `<h2 id="hoja-titulo" class="sr">Foto</h2><img class="grande" src="${esc(f.src)}" alt="Foto del incidente"><footer><button class="b2">Cerrar</button></footer>`; hoja.querySelector('button').onclick = () => hoja.close(); hoja.onclose = null; hoja.showModal(); },
    async compartir(b) {
      const i = inc(b), t = i.reservado ? `Aromaker · ${i.folio}\nCaso reservado de Convivencia. Estado: ${ESTADOS[i.estado]}. ${i.estado === 'cerrado' ? '' : plazo(i.plazo)}`
        : `Aromaker · ${i.folio}\n${CATEGORIAS[i.categoria].nombre}: ${i.tipo} (gravedad ${GRAVEDADES[i.gravedad].nombre.toLowerCase()})\n${fecha(i.fecha)}, ${i.hora} · ${i.lugar}\n\n${i.descripcion}\n\nEstado: ${ESTADOS[i.estado]}. ${i.estado === 'cerrado' ? `Solución: ${i.solucion}` : plazo(i.plazo)}${i.responsable ? `\nResponsable: ${i.responsable}` : ''}`;
      if (navigator.share) { try { await navigator.share({ text: t }); return; } catch (e) { if (e.name === 'AbortError') return; } }
      try { await navigator.clipboard.writeText(t); avisar(i.reservado ? 'Copiado sin el contenido reservado.' : 'Resumen copiado. Pégalo en WhatsApp o correo.'); } catch (e) { avisar('Este navegador no permitió copiar el resumen.'); }
    },
    imprimir() { print(); },
    async eliminar(b) { const i = inc(b); if (await confirmar(`Eliminar ${i.folio}`, 'Se borra con sus fotos y seguimiento. También desaparecerá de los equipos que abran tu próximo respaldo. No se puede deshacer.', 'Eliminar', true) && await guardar(() => Estado.eliminar(i.id), 'Incidente eliminado.')) location.replace('#incidentes'); },
    async respaldar() {
      const t = Date.now(), r = await entregar(`incidentes-respaldo-${hoy()}.json`, await Estado.respaldo(), 'application/json');
      if (!r) return avisar('No se guardó el respaldo.');
      await guardar(() => Estado.ajustar({ respaldo: t, mezclado: false }), r === 'compartido' ? 'Respaldo entregado.' : 'Respaldo descargado. Muévelo a iCloud Drive.'); pintar();
    },
    importar() {
      elegirArchivos(true, async archivos => {
        const js = await Promise.all(archivos.map(leerJson)), sirven = [], t = { nuevos: 0, actualizados: 0, menos: 0, ilegibles: 0 }; let mal = '';
        for (const j of js) { const r = await Estado.revisar(j); if (typeof r === 'string') { mal = r; continue; } sirven.push(j); for (const k in t) t[k] += r[k]; }
        if (!sirven.length) return avisar(mal || 'No se pudo leer el archivo.');
        const malos = js.length - sirven.length, p = [`${plural(t.nuevos, 'incidente nuevo', 'incidentes nuevos')} y ${plural(t.actualizados, 'actualizado', 'actualizados')}.`];
        if (t.menos) p.push(`${plural(t.menos, 'se borrará', 'se borrarán')} porque otro administrador lo eliminó.`); if (t.ilegibles) p.push(`${plural(t.ilegibles, 'registro se omite', 'registros se omiten')}: no tienes permiso para leerlo o está dañado.`); if (malos) p.push(`${plural(malos, 'archivo no sirve', 'archivos no sirven')}: ${mal}`);
        if (!t.nuevos && !t.actualizados && !t.menos) return avisar(t.ilegibles || malos ? p.slice(1).join(' ') : 'Ya tenías todo lo que trae el archivo.');
        if (!await confirmar(admin() ? 'Recibir reportes' : 'Recibir respuesta', p.join(' '), 'Recibir')) return;
        await guardar(async () => { for (const j of sirven) await Estado.aplicar(await Estado.revisar(j)); if (admin()) await Estado.ajustar({ mezclado: true }); }, 'Listo, recibido.'); pintar();
      });
    },
    csv() { const l = L.filtrar(D.incidentes, {}, hoy()).filter(i => ui.csvCon || !i.reservado); if (!l.length) return avisar('No hay incidentes para el informe. Los de Convivencia están excluidos.'); entregar(`incidentes-aromaker-${hoy()}.csv`, L.csv(l, hoy()), 'text/csv'); },
    async vaciar() { if (await confirmar('Borrar todo en este equipo', `Se borran ${plural(D.incidentes.length, 'incidente', 'incidentes')}, las cuentas de este equipo y los ajustes. Sólo podrás recuperarlos desde un respaldo.`, 'Borrar todo', true)) { await guardar(() => Estado.vaciar(), 'Datos borrados.'); cerrarSesion(); } }
  };
  /* Permisos: se revisan al ejecutar, no sólo al mostrar el botón. */
  const SIN_SESION = ['puerta', 'copiar-codigo', 'restaurar', 'borrar-equipo'], SOLO_ADMIN = ['copiar-org', 'editar', 'estado', 'nueva-accion', 'marcar', 'quitar-accion', 'eliminar', 'csv', 'respaldar', 'vaciar', 'agregar-usuarios', 'usuario', 'mandar-acceso', 'reponer', 'quitar-usuario', 'responder'];
  const puede = a => SIN_SESION.includes(a) || (!!D.sesion && (admin() || !SOLO_ADMIN.includes(a)));
  document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && puede(b.dataset.a)) A[b.dataset.a](b); });

  // ---- Navegación ----
  const VISTAS = { inicio: ['Inicio', vInicio], incidentes: ['Incidentes', vIncidentes], reportar: ['Reportar', vReportar], acciones: ['Acciones', vAcciones], mas: ['Más', vMas], usuarios: ['Usuarios', vUsuarios] };
  const enNav = k => k !== 'usuarios' && (admin() || k !== 'acciones');
  function pintar() {
    if (!D.sesion) { ui.vista = 'puerta'; nav.hidden = true; nav.innerHTML = ''; vista.innerHTML = vPuerta(); return; }
    const [v, id] = location.hash.slice(1).split('/'); ui.vista = v === 'i' ? 'i' : VISTAS[v] && (admin() || !['usuarios', 'acciones'].includes(v)) ? v : 'inicio';
    const activa = ui.vista === 'i' ? 'incidentes' : ui.vista === 'usuarios' ? 'mas' : ui.vista; nav.hidden = ui.vista === 'reportar';
    nav.innerHTML = Object.entries(VISTAS).filter(([k]) => enNav(k)).map(([k, [t]]) => k === 'reportar' ? `<button class="mas" data-a="reportar" ${activa === k ? 'aria-current="page"' : ''}><i>${IC[k]}</i><span>${t}</span></button>` : `<a href="#${k}" ${activa === k ? 'aria-current="page"' : ''}>${IC[k]}<span>${k === 'incidentes' && !admin() ? 'Mis reportes' : t}</span></a>`).join('');
    vista.innerHTML = ui.vista === 'i' ? vDetalle(decodeURIComponent(id || '')) : VISTAS[ui.vista][1]();
  }
  /* Un enlace de acceso abre la puerta con el código puesto y lo quita de la dirección. */
  function tomarCodigo() { if (!location.hash.startsWith('#acceso=')) return false; ui.codigo = decodeURIComponent(location.hash.slice(8)); history.replaceState(null, '', '#inicio'); return true; }
  addEventListener('hashchange', () => {
    if (tomarCodigo()) { if (D.sesion) avisar('Cierra tu sesión para agregar otro acceso.'); pintar(); return; }
    if (!D.sesion) return;
    if (hoja.open) hoja.close();
    const [v, id] = location.hash.slice(1).split('/');
    if (v !== 'i' || decodeURIComponent(id || '') !== ui.revelado) ui.revelado = null;
    if (v !== 'reportar' && ui.f?.id) ui.f = null;
    if (v === 'reportar' && !ui.f) ui.f = D.borrador;
    pintar(); scrollTo(0, 0); vista.focus({ preventScroll: true });
  });
  /* Al volver a la app: oculta el caso reservado y relee por si otra pestaña cambió algo. */
  document.addEventListener('visibilitychange', async () => {
    if (document.hidden) { ui.oculto = Date.now(); if (ui.f && !ui.f.id && D.sesion && D.borrador) { clearTimeout(espera); guardar(() => Estado.borrador(ui.f)); } if (ui.revelado && ui.vista === 'i' && !hoja.open) { ui.revelado = null; pintar(); } return; }
    if (!D.sesion) return; if (Date.now() - ui.oculto > 5 * 60000) { cerrarSesion(); return avisar('Sesión cerrada por seguridad.'); }
    if (ui.vista === 'reportar' || hoja.open) return; try { await Estado.cargar(); pintar(); } catch (e) { console.error(e); }
  });
  tomarCodigo(); Estado.iniciar().then(pintar).catch(e => { console.error(e); vista.innerHTML = `${cabecera('Incidentes')}<div class="ancho cuerpo"><section><h2>No se pudo abrir el almacenamiento</h2><p>Sal del modo privado del navegador y vuelve a abrir la app.</p></section></div>`; });
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(console.error);
})();
