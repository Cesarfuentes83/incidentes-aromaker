/* Guardado en IndexedDB, siempre cifrado. En memoria sólo está lo que la persona que entró puede leer. */
const Estado = (() => {
  const C = Cripto, APP = 'incidentes-aromaker', vacios = () => ({ lugares: [], personas: [], respaldo: null, mezclado: false, porEnviar: [] });
  let bd; const abiertos = new Map(), sellos = new Map(); // abiertos: id → { registro, i, sello }; sellos: llaves de lo que se está por recibir
  const d = { org: null, usuarios: [], sesion: null, incidentes: [], eliminados: {}, ajustes: vacios(), borrador: null };
  const conectar = () => new Promise((ok, mal) => {
    const r = indexedDB.open(APP, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('incidentes', { keyPath: 'id' }); r.result.createObjectStore('varios'); };
    r.onsuccess = () => ok(r.result); r.onerror = () => mal(r.error);
  });
  const pedir = r => new Promise((ok, mal) => { r.onsuccess = () => ok(r.result); r.onerror = () => mal(r.error); });
  /** Se resuelve cuando la transacción terminó: recién ahí el dato está guardado. */
  const escribir = f => new Promise((ok, mal) => { const t = bd.transaction(['incidentes', 'varios'], 'readwrite'); t.oncomplete = () => ok(); t.onerror = t.onabort = () => mal(t.error); f(t.objectStore('incidentes'), t.objectStore('varios')); });
  const leer = async (...k) => { const v = bd.transaction('varios').objectStore('varios'); return Promise.all(k.map(x => pedir(v.get(x)))); };
  const mia = k => `${k}:${d.sesion.id}`, refrescar = () => { d.incidentes = [...abiertos.values()].map(x => x.i); };

  async function iniciar() { bd ||= await conectar(); const [o, u] = await leer('org', 'usuarios'); d.org = o || null; d.usuarios = u || []; d.ajena = !!o && !await propia(o); }
  /** Si la app está amarrada a una organización, sólo vale esa. */
  const propia = async org => !ORGANIZACION || await C.huella(org) === ORGANIZACION;
  /** Descifra sólo lo nuevo o cambiado desde la última lectura. */
  async function cargar() {
    const s = d.sesion, todos = await pedir(bd.transaction('incidentes').objectStore('incidentes').getAll());
    const [e, a, b] = await leer('eliminados', mia('ajustes'), mia('borrador'));
    const ids = new Set(todos.map(r => r.id)); for (const id of abiertos.keys()) if (!ids.has(id)) abiertos.delete(id);
    await Promise.all(todos.filter(r => r.llaves && abiertos.get(r.id)?.registro.datos !== r.datos).map(async r => { const x = await C.abrirRegistro(r, s); if (x && d.sesion === s) abiertos.set(r.id, { registro: r, ...x }); }));
    if (d.sesion !== s) return;
    d.eliminados = e || {}; d.ajustes = { ...vacios(), ...(a ? await C.abrir(s.datos, a, 'ajustes') : {}) }; d.borrador = b ? await C.abrir(s.datos, b, 'borrador') : null; refrescar();
  }
  /** Lo guardado antes de que existieran las cuentas queda a nombre de quien entra primero, y se borra la versión sin cifrar. */
  async function migrar() {
    const viejos = (await pedir(bd.transaction('incidentes').objectStore('incidentes').getAll())).filter(r => !r.llaves), [a, b] = await leer('ajustes', 'borrador'); if (!viejos.length && !a && !b) return;
    const regs = await Promise.all(viejos.map(v => Logica.normalizar(v)).filter(Boolean).map(async i => (await C.sellar(i, d.sesion, d.org)).registro));
    const aj = await C.cerrar(d.sesion.datos, { ...vacios(), lugares: a?.lugares || [], personas: a?.personas || [], porEnviar: d.sesion.admin ? [] : regs.map(r => r.id) }, 'ajustes');
    await escribir((s, v) => { regs.forEach(r => s.put(r)); v.put(aj, mia('ajustes')); v.delete('ajustes'); v.delete('borrador'); });
  }
  async function abrirSesion(s) {
    d.sesion = s;
    try {
      await migrar();
      const [sel] = await leer('sellado');
      if (sel && s.admin) { let x = null; try { x = await C.abrir(s.aes, sel, 'admin'); } catch (e) { /* de otra organización */ } if (x) { const us = unirUsuarios(d.usuarios, x.usuarios); await escribir((_, v) => { v.put(us, 'usuarios'); v.put(x.eliminados, 'eliminados'); v.delete('sellado'); }); d.usuarios = us; } }
      await cargar();
    } catch (e) { salir(); throw e; }
  }
  const unirUsuarios = (a, b) => { const m = new Map(a.map(u => [u.id, u])); for (const u of b) { const x = m.get(u.id); if (!x || (u.mod || 0) > (x.mod || 0)) m.set(u.id, { ...x, ...u, inicial: u.inicial }); } return [...m.values()]; };
  function salir() { d.sesion = null; d.incidentes = []; d.ajustes = vacios(); d.borrador = null; abiertos.clear(); }
  async function ponerUsuarios(us) { await escribir((_, v) => v.put(us, 'usuarios')); d.usuarios = us; }
  async function cerrarVarios(lista) { return Promise.all(lista.map(async i => { const { registro, sello } = await C.sellar(i, d.sesion, d.org, abiertos.get(i.id)?.sello); return { registro, sello, i }; })); }

  return {
    d, iniciar, cargar, salir,
    async configurar(nombre, clave) { if (ORGANIZACION || d.org) throw new Error('La app ya tiene organización'); const { org, secretos } = await C.crearOrg(), u = await C.crearUsuario(nombre, true, clave, org, secretos); await escribir((_, v) => { v.put(org, 'org'); v.put([u], 'usuarios'); }); d.org = org; d.usuarios = [u]; await abrirSesion(await C.entrar(u, clave)); },
    async entrar(id, clave) { if (!await propia(d.org)) return false; const s = await C.entrar(d.usuarios.find(u => u.id === id), clave); if (!s) return false; await abrirSesion(s); return true; },
    /** 'ok', 'otra' si el equipo ya es de otra organización. */
    async agregarAcceso({ org, u }) { if (!await propia(org)) return 'otra'; if (d.org && (d.org.id !== org.id || d.org.pub !== org.pub)) return 'otra'; const us = [...d.usuarios.filter(x => x.id !== u.id), u]; await escribir((_, v) => { v.put(org, 'org'); v.put(us, 'usuarios'); }); d.org = org; d.usuarios = us; return 'ok'; },
    async crearUsuarios(nombres, admin) { const n = []; for (const x of nombres) n.push(await C.crearUsuario(x, admin, C.claveInicial(), d.org, d.sesion.cofre.secretos, true)); await ponerUsuarios([...d.usuarios, ...n]); },
    verInicial: u => u.inicial ? C.abrir(d.sesion.aes, u.inicial, u.id) : Promise.resolve(null),
    async reponer(id) { const n = await C.reponer(d.usuarios.find(u => u.id === id), d.sesion, C.claveInicial()); await ponerUsuarios(d.usuarios.map(u => u.id === id ? n : u)); },
    async cambiarClave(clave) { const n = await C.cambiarClave(d.usuarios.find(u => u.id === d.sesion.id), d.sesion, clave); await ponerUsuarios(d.usuarios.map(u => u.id === n.id ? n : u)); },
    /** Se conserva marcado como quitado, para que no reaparezca desde el respaldo de otro administrador. */
    quitarUsuario: id => ponerUsuarios(d.usuarios.map(u => u.id === id ? { ...u, quitado: true, mod: Date.now() } : u)),
    async quitarAcceso() { const id = d.sesion.id, ids = [...abiertos.keys()], us = d.usuarios.filter(u => u.id !== id); await escribir((s, v) => { ids.forEach(x => s.delete(x)); v.delete(mia('ajustes')); v.delete(mia('borrador')); v.put(us, 'usuarios'); if (!us.length) v.delete('org'); }); d.usuarios = us; if (!us.length) d.org = null; salir(); },

    async poner(i) {
      const [x] = await cerrarVarios([{ ...i, tocado: Date.now() }]), a = d.sesion.admin ? d.ajustes : { ...d.ajustes, porEnviar: [...new Set([...d.ajustes.porEnviar, i.id])] }, ca = await C.cerrar(d.sesion.datos, a, 'ajustes');
      await escribir((s, v) => { s.put(x.registro); v.put(ca, mia('ajustes')); }); d.ajustes = a; abiertos.set(i.id, x); refrescar();
    },
    async eliminar(id) { const e = { ...d.eliminados, [id]: Date.now() }; await escribir((s, v) => { s.delete(id); v.put(e, 'eliminados'); }); d.eliminados = e; abiertos.delete(id); refrescar(); },
    async ajustar(x) { const a = { ...d.ajustes, ...x }, c = await C.cerrar(d.sesion.datos, a, 'ajustes'); await escribir((_, v) => v.put(c, mia('ajustes'))); d.ajustes = a; },
    async borrador(b) { const k = mia('borrador'); d.borrador = b; const c = b && await C.cerrar(d.sesion.datos, b, 'borrador'); await escribir((_, v) => c ? v.put(c, k) : v.delete(k)); },
    async vaciar() { await escribir((s, v) => { s.clear(); v.clear(); }); salir(); d.org = null; d.usuarios = []; d.eliminados = {}; d.ajena = false; },

    conAutor: id => !!abiertos.get(id)?.sello.llaves.autor,
    envio: ids => JSON.stringify({ app: APP, version: 2, tipo: 'envio', org: d.org.id, registros: ids.map(i => abiertos.get(i)?.registro).filter(Boolean) }),
    /** Copia completa. Todo va cifrado; sin la clave de un administrador no se puede leer. */
    async respaldo() { return JSON.stringify({ app: APP, version: 2, tipo: 'respaldo', generado: new Date().toISOString(), org: d.org, accesos: d.usuarios.filter(u => u.rol === 'admin' && !u.quitado).map(({ inicial, ...u }) => u), sellado: await C.cerrar(d.sesion.aes, { usuarios: d.usuarios, eliminados: d.eliminados }, 'admin'), registros: [...abiertos.values()].map(x => x.registro) }); },
    /** En un equipo nuevo: deja todo cifrado y listo para que entre un administrador. */
    async restaurar(j) {
      if (!j || j.app !== APP || j.version !== 2 || j.tipo !== 'respaldo' || !C.orgValida(j.org) || !Array.isArray(j.accesos) || !Array.isArray(j.registros) || typeof j.sellado !== 'string') return false;
      const us = j.accesos.filter(C.usuarioValido); if (!us.length || !await propia(j.org)) return false;
      await escribir((s, v) => { j.registros.filter(C.registroValido).forEach(r => s.put(r)); v.put(j.org, 'org'); v.put(us, 'usuarios'); v.put(j.sellado, 'sellado'); }); d.org = j.org; d.usuarios = us; return true;
    },
    /** Revisa un archivo sin guardar nada. Devuelve qué cambiaría, o un texto con el problema. */
    async revisar(j) {
      const s = d.sesion; let otro, modo, usuarios = null, ilegibles = 0;
      if (j?.app === APP && j.version === 1) { if (!s.admin) return 'Ese respaldo antiguo sólo lo puede abrir un administrador.'; const r = Logica.leerRespaldo(j); if (!r) return 'Ese archivo no es de esta app.'; otro = { incidentes: r.incidentes, eliminados: {} }; ilegibles = r.descartados; modo = 'notas'; }
      else {
        if (j?.app !== APP || j.version !== 2 || !Array.isArray(j.registros)) return 'Ese archivo no es de esta app.';
        if ((j.org?.id || j.org) !== d.org.id) return 'Ese archivo es de otra organización.';
        // Sólo un administrador pudo cerrar esta parte: por eso se confía en sus cambios y eliminaciones.
        let adm = null; if (s.admin && typeof j.sellado === 'string') { try { adm = await C.abrir(s.aes, j.sellado, 'admin'); } catch (e) { return 'Ese respaldo está dañado o fue alterado.'; } }
        const nuevos = [], regs = j.registros.filter(C.registroValido), ab = await Promise.all(regs.map(r => C.abrirRegistro(r, s))); ilegibles = j.registros.length - regs.length;
        ab.forEach((x, k) => { const i = x && Logica.normalizar(x.i); if (!i) return ilegibles++; if (s.admin && !adm && !abiertos.has(i.id)) Object.assign(i, Logica.comoNuevo(i)); nuevos.push({ i, sello: x.sello }); });
        nuevos.forEach(x => sellos.set(x.i.id, x.sello)); otro = { incidentes: nuevos.map(x => x.i), eliminados: adm?.eliminados || {} }; usuarios = adm?.usuarios || null; modo = s.admin && !adm ? 'notas' : 'todo';
      }
      const c = Logica.combinar(d, otro, modo); return { ...c, ilegibles, usuarios, menos: d.incidentes.filter(i => c.eliminados[i.id]).length };
    },
    async aplicar(r) {
      const m = new Map(r.incidentes.map(i => [i.id, i])), xs = await Promise.all(r.cambiados.map(async id => { const i = m.get(id), { registro, sello } = await C.sellar(i, d.sesion, d.org, abiertos.get(id)?.sello || sellos.get(id)); return { registro, sello, i }; }));
      const fuera = d.incidentes.filter(i => r.eliminados[i.id]).map(i => i.id), us = r.usuarios ? unirUsuarios(d.usuarios, r.usuarios) : d.usuarios;
      await escribir((s, v) => { xs.forEach(x => s.put(x.registro)); fuera.forEach(id => s.delete(id)); v.put(r.eliminados, 'eliminados'); v.put(us, 'usuarios'); });
      d.eliminados = r.eliminados; d.usuarios = us; xs.forEach(x => abiertos.set(x.i.id, x)); fuera.forEach(id => abiertos.delete(id)); refrescar(); sellos.clear();
    }
  };
})();
if (typeof module !== 'undefined') module.exports = { Estado };
