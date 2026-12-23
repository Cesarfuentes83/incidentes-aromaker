/* Guardado en IndexedDB (caben las fotos). Nada sale del equipo salvo que la persona respalde, exporte o comparta. */
const Estado = (() => {
  let bd; const d = { incidentes: [], eliminados: {}, ajustes: { nombre: '', lugares: [], personas: [], respaldo: null }, borrador: null };
  const abrir = () => new Promise((ok, mal) => {
    const r = indexedDB.open('incidentes-aromaker', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('incidentes', { keyPath: 'id' }); r.result.createObjectStore('varios'); };
    r.onsuccess = () => ok(r.result); r.onerror = () => mal(r.error);
  });
  const pedir = r => new Promise((ok, mal) => { r.onsuccess = () => ok(r.result); r.onerror = () => mal(r.error); });
  /** Se resuelve cuando la transacción terminó: recién ahí el dato está guardado. */
  const escribir = f => new Promise((ok, mal) => { const t = bd.transaction(['incidentes', 'varios'], 'readwrite'); t.oncomplete = () => ok(); t.onerror = t.onabort = () => mal(t.error); f(t.objectStore('incidentes'), t.objectStore('varios')); });
  async function cargar() {
    bd ||= await abrir();
    const t = bd.transaction(['incidentes', 'varios']), v = t.objectStore('varios');
    const [i, e, a, b] = await Promise.all([pedir(t.objectStore('incidentes').getAll()), pedir(v.get('eliminados')), pedir(v.get('ajustes')), pedir(v.get('borrador'))]);
    d.incidentes = i; d.eliminados = e || {}; Object.assign(d.ajustes, a); d.borrador = b || null;
  }
  return {
    d, cargar,
    async poner(i) { await escribir(s => s.put(i)); const k = d.incidentes.findIndex(x => x.id === i.id); if (k < 0) d.incidentes.push(i); else d.incidentes[k] = i; },
    async eliminar(id) { const e = { ...d.eliminados, [id]: Date.now() }; await escribir((s, v) => { s.delete(id); v.put(e, 'eliminados'); }); d.eliminados = e; d.incidentes = d.incidentes.filter(i => i.id !== id); },
    async ajustar(x) { const a = { ...d.ajustes, ...x }; await escribir((s, v) => v.put(a, 'ajustes')); d.ajustes = a; },
    async borrador(b) { d.borrador = b; await escribir((s, v) => b ? v.put(b, 'borrador') : v.delete('borrador')); },
    async reemplazar(incidentes, eliminados) { await escribir((s, v) => { s.clear(); incidentes.forEach(i => s.put(i)); v.put(eliminados, 'eliminados'); }); d.incidentes = incidentes; d.eliminados = eliminados; },
    async vaciar() { await escribir((s, v) => { s.clear(); v.clear(); }); d.incidentes = []; d.eliminados = {}; d.ajustes = { nombre: '', lugares: [], personas: [], respaldo: null }; d.borrador = null; },
    respaldo: () => JSON.stringify({ app: 'incidentes-aromaker', version: 1, generado: new Date().toISOString(), incidentes: d.incidentes, eliminados: d.eliminados })
  };
})();
