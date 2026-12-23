/* node tests/pruebas.js */
const assert = require('assert');
Object.assign(globalThis, require('../js/datos.js')); const { Logica: L } = require('../js/logica.js');
let n = 0; const prueba = (t, f) => { f(); n++; console.log('ok  ' + t); };
const H = '2026-12-23', base = x => L.normalizar({ id: 'a', categoria: 'seguridad', tipo: 'Accidente', gravedad: 'media', estado: 'abierto', fecha: H, hora: '10:00', reportado: H, descripcion: 'x', creado: 1, editado: 1, ...x });

prueba('fechas: fin de año, días hábiles y fechas imposibles', () => { assert.equal(L.sumar('2026-12-31', 1), '2027-01-01'); assert.equal(L.sumarHabiles('2026-12-24', 3), '2026-12-29'); assert.equal(L.dif('2026-04-01', '2026-04-10'), 9); assert(!L.esFecha('2026-02-30')); });
prueba('folio por categoría', () => { assert.match(L.folio('calidad', H), /^CAL-261223-[2-9A-Z]{4}$/); assert.equal(new Set(Array.from({ length: 200 }, () => L.folio('calidad', H))).size, 200); });
prueba('plazo por gravedad, vencidos y resumen', () => {
  assert.equal(base().plazo, '2026-12-30'); const v = base({ plazo: '2026-12-22' }); assert(L.vencido(v, H)); assert(!L.vencido({ ...v, estado: 'cerrado' }, H)); assert(!L.vencido(base({ plazo: H }), H));
  assert.deepEqual(L.resumen([v, base(), base({ estado: 'cerrado', cerrado: H })], H), { abiertos: 2, vencidos: 1, cerradosMes: 1 });
});
prueba('atención: vencidos antes que críticos; bajos al día no aparecen', () => assert.deepEqual(L.atencion([base({ id: '1', gravedad: 'baja' }), base({ id: '2', gravedad: 'critica' }), base({ id: '3', gravedad: 'baja', plazo: '2026-12-01' })], H).map(i => i.id), ['3', '2']));
prueba('por mes cruza el año', () => { const m = L.porMes([base({ fecha: '2026-12-01' })], '2027-02-10'); assert.deepEqual(m.map(x => x.mes), ['2026-09', '2026-10', '2026-11', '2026-12', '2027-01', '2027-02']); assert.equal(m[3].seguridad, 1); });
prueba('convivencia siempre reservada y no se encuentra por contenido', () => { const c = base({ categoria: 'convivencia', tipo: 'Acoso laboral', descripcion: 'secreto', reservado: false }); assert(c.reservado); assert.equal(L.filtrar([c], { q: 'secreto' }, H).length, 0); assert.equal(L.filtrar([c], { q: c.folio }, H).length, 1); assert(L.leyKarin(c)); assert.deepEqual(L.plazosLeyKarin(c), { derivar: '2026-12-28', concluir: '2027-01-22' }); });
prueba('buscar ignora tildes', () => assert.equal(L.filtrar([base({ lugar: 'Almacén' })], { q: 'almacen' }, H).length, 1));

const ac = (id, x) => ({ id, texto: id, plazo: H, mod: 1, ...x }), hi = (id, cuando) => ({ id, cuando, texto: id });
prueba('combinar: dos equipos editan el mismo caso y no se pierde nada', () => {
  const a = base({ editado: 5, lugar: 'nuevo', acciones: [ac('p'), ac('q')], historial: [hi('1', 1), hi('2', 2)] }), b = base({ editado: 3, lugar: 'viejo', acciones: [ac('p', { hecha: true, mod: 9 }), ac('r')], historial: [hi('1', 1), hi('3', 3)] });
  for (const [x, y] of [[a, b], [b, a]]) { const r = L.combinar({ incidentes: [x], eliminados: {} }, { incidentes: [y], eliminados: {} }).incidentes[0]; assert.equal(r.lugar, 'nuevo'); assert.deepEqual(r.acciones.map(z => z.id).sort(), ['p', 'q', 'r']); assert(r.acciones.find(z => z.id === 'p').hecha); assert.deepEqual(r.historial.map(z => z.id), ['1', '2', '3']); }
});
prueba('combinar: repetir no duplica; lo eliminado no revive', () => {
  const s = { incidentes: [base({ historial: [hi('1', 1)] })], eliminados: {} }, r = L.combinar(s, structuredClone(s)); assert.deepEqual([r.nuevos, r.actualizados, r.incidentes.length], [0, 0, 1]);
  assert.equal(L.combinar({ incidentes: [], eliminados: { a: 1 } }, s).incidentes.length, 0); assert.equal(L.combinar(s, { incidentes: [], eliminados: { a: 1 } }).incidentes.length, 0);
});
prueba('combinar: una foto quitada no vuelve', () => { const f = { id: 'f', src: 'data:image/jpeg;base64,AAAA' }, r = L.fusionar(base({ fotos: [], fotosBorradas: ['f'], editado: 2 }), base({ fotos: [f] })); assert.equal(r.fotos.length, 0); });
prueba('respaldo: ida y vuelta, archivos ajenos y registros dañados', () => {
  const i = base({ fotos: [{ id: 'f', src: 'data:image/jpeg;base64,AAAA', mod: 1 }, { id: 'g', src: 'javascript:alert(1)' }] }); assert.equal(i.fotos.length, 1);
  const r = L.leerRespaldo(JSON.parse(JSON.stringify({ app: 'incidentes-aromaker', version: 1, incidentes: [i, { id: 'z' }, null], eliminados: {} }))); assert.deepEqual(r.incidentes[0], i); assert.equal(r.descartados, 2);
  for (const m of [null, {}, [], { version: 1, registros: [] }]) assert.equal(L.leerRespaldo(m), null); assert.equal(L.normalizar({ ...i, categoria: 'constructor' }), null);
});
prueba('csv: comillas, saltos y fórmulas neutralizadas', () => { const t = L.csv([base({ descripcion: '=1+1', lugar: 'a "b";\nc' })], H); assert(t.includes(`"'=1+1"`)); assert(t.includes('"a ""b"";\nc"')); });
console.log(`\n${n} pruebas correctas`);
