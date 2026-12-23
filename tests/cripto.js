/* node tests/cripto.js */
const assert = require('assert'), { Cripto: C } = require('../js/cripto.js');
Object.assign(globalThis, require('../js/datos.js')); const { Logica: L } = require('../js/logica.js');
let n = 0; const prueba = async (t, f) => { await f(); n++; console.log('ok  ' + t); };
(async () => {
  const { org, secretos } = await C.crearOrg(), K = 'clave-admin-1';
  const [uA, uR, uO] = await Promise.all([C.crearUsuario('Ana', true, K, org, secretos), C.crearUsuario('Rosa', false, 'inicial', org, secretos, true), C.crearUsuario('Otto', false, 'otto12', org, secretos, true)]);
  const [A, R, O] = await Promise.all([C.entrar(uA, K), C.entrar(uR, 'inicial'), C.entrar(uO, 'otto12')]), i = { id: 'x1', descripcion: 'secreto', tocado: 5 };
  await prueba('clave incorrecta no entra', async () => assert.equal(await C.entrar(uA, 'otra-clave'), null));
  await prueba('el rol sale de las llaves: cambiar la etiqueta no da permisos', async () => { const f = await C.entrar({ ...uR, rol: 'admin' }, 'inicial'); assert.equal(f.admin, false); assert.equal(f.priv, null); });
  const { registro } = await C.sellar(i, R, org);
  await prueba('lo leen su autor y el administrador; otro reportante no', async () => { assert.deepEqual((await C.abrirRegistro(registro, R)).i, i); assert.deepEqual((await C.abrirRegistro(registro, A)).i, i); assert.equal(await C.abrirRegistro(registro, O), null); });
  await prueba('lo que crea el administrador no lo lee un reportante', async () => { const r = (await C.sellar(i, A, org)).registro; assert.equal(await C.abrirRegistro(r, R), null); });
  await prueba('el archivo no muestra contenido ni autor', () => { const t = JSON.stringify(registro); for (const x of ['secreto', 'Rosa', uR.id]) assert(!t.includes(x)); });
  await prueba('el autor puede leer la respuesta del administrador', async () => { const x = await C.abrirRegistro(registro, A), r = (await C.sellar({ ...i, estado: 'cerrado' }, A, org, x.sello)).registro; assert.equal((await C.abrirRegistro(r, R)).i.estado, 'cerrado'); });
  await prueba('un registro alterado o cambiado de id no abre', async () => { assert.equal(await C.abrirRegistro({ ...registro, id: 'x2' }, A), null); assert.equal(await C.abrirRegistro({ ...registro, datos: registro.datos.slice(0, -8) + 'AAAAAAA=' }, A), null); });
  await prueba('código de acceso: ida y vuelta dentro de un mensaje, sin llaves de rescate', () => { const t = `Hola\nhttps://x/#acceso=${C.codigo(org, uR)}\n\nEn iPhone: pega`; const c = C.leerCodigo(t); assert.equal(c.u.id, uR.id); assert.deepEqual(c.org, org); assert(!c.u.rescate && !c.u.inicial); assert.equal(C.leerCodigo('AROMAKER1.abc'), null); assert.equal(C.leerCodigo('hola'), null); });
  await prueba('cambiar y reponer clave conservan los reportes', async () => {
    const c = await C.cambiarClave(uR, R, 'propia1'); assert.equal(await C.entrar(c, 'inicial'), null); assert((await C.abrirRegistro(registro, await C.entrar(c, 'propia1')))); assert.equal(c.temporal, false); assert(!c.inicial);
    const p = await C.reponer(uR, A, 'NUEVA'); assert((await C.abrirRegistro(registro, await C.entrar(p, 'NUEVA')))); assert.equal(await C.abrir(A.aes, p.inicial, p.id), 'NUEVA');
    const q = await C.reponer(uA, A, 'NUEVA-ADM'); assert((await C.entrar(q, 'NUEVA-ADM')).admin);
  });
  const H = '2026-12-23', b = x => L.normalizar({ id: 'a', categoria: 'seguridad', tipo: 'Accidente', gravedad: 'media', estado: 'proceso', fecha: H, reportado: H, descripcion: 'real', creado: 1, editado: 1, historial: [], ...x });
  await prueba('un reportante no puede cerrar ni cambiar un caso ya recibido, sólo sumar notas', () => {
    const r = L.combinar({ incidentes: [b()], eliminados: {} }, { incidentes: [b({ estado: 'cerrado', descripcion: 'falso', editado: 99, acciones: [{ id: 'z', texto: 'z' }], historial: [{ id: 'n', cuando: 1, texto: 'mi nota', nota: true }, { id: 'm', cuando: 2, texto: 'Cerró el incidente' }] })], eliminados: {} }, 'notas');
    const x = r.incidentes[0]; assert.deepEqual([x.estado, x.descripcion, x.acciones.length, x.historial.map(h => h.id)], ['proceso', 'real', 0, ['n']]); assert.deepEqual(r.cambiados, ['a']);
  });
  await prueba('un reporte nuevo entra abierto y con el plazo que corresponde', () => { const x = L.comoNuevo(b({ estado: 'cerrado', plazo: '2030-01-01' })); assert.equal(x.estado, 'abierto'); assert.equal(x.plazo, '2026-12-30'); });
  await prueba('claves provisorias distintas y sin caracteres confusos', () => { const s = new Set(Array.from({ length: 200 }, C.claveInicial)); assert.equal(s.size, 200); for (const k of s) assert.match(k, /^[2-9A-HJ-NP-Z]{5}-[2-9A-HJ-NP-Z]{5}$/); });
  console.log(`\n${n} pruebas correctas`);
})().catch(e => { console.error(e); process.exit(1); });
