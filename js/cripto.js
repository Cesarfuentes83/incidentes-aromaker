/* Cuentas y cifrado (WebCrypto). No hay servidor que revise permisos: quien no tiene la llave no puede leer.
   - Cada incidente se cifra con una llave propia. Una copia de esa llave se cierra para la organización (administradores) y otra para su autor.
   - La clave de cada persona abre su «cofre»: ahí está su llave y, si administra, también las de la organización. */
const Cripto = (() => {
  const S = globalThis.crypto?.subtle, VUELTAS = 600000, RSA = { name: 'RSA-OAEP', hash: 'SHA-256' };
  const azar = n => crypto.getRandomValues(new Uint8Array(n)), id = () => aTexto(azar(12)).replace(/[+/]/g, 'x');
  function aTexto(b) { b = new Uint8Array(b); let s = ''; for (let k = 0; k < b.length; k += 32768) s += String.fromCharCode(...b.subarray(k, k + 32768)); return btoa(s); }
  const aBytes = t => Uint8Array.from(atob(t), c => c.charCodeAt(0)), cod = t => new TextEncoder().encode(t);
  const aes = b => S.importKey('raw', typeof b === 'string' ? aBytes(b) : b, 'AES-GCM', false, ['encrypt', 'decrypt']);
  const publica = org => S.importKey('spki', aBytes(org.pub), RSA, false, ['encrypt']);
  const paraOrg = async (org, b) => aTexto(await S.encrypt(RSA, await publica(org), b));

  /** ctx amarra el contenido a su lugar: no se puede cambiar un registro por otro sin que falle. */
  async function cerrar(llave, obj, ctx = '') { const iv = azar(12); return aTexto(iv) + '.' + aTexto(await S.encrypt({ name: 'AES-GCM', iv, additionalData: cod(ctx) }, llave, cod(JSON.stringify(obj)))); }
  async function abrir(llave, t, ctx = '') { const [iv, d] = t.split('.'); return JSON.parse(new TextDecoder().decode(await S.decrypt({ name: 'AES-GCM', iv: aBytes(iv), additionalData: cod(ctx) }, llave, aBytes(d)))); }
  async function deClave(clave, sal, vueltas) { const k = await S.importKey('raw', cod(clave.normalize('NFC')), 'PBKDF2', false, ['deriveKey']); return S.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: aBytes(sal), iterations: vueltas }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); }

  async function crearOrg() {
    const p = await S.generateKey({ ...RSA, modulusLength: 3072, publicExponent: new Uint8Array([1, 0, 1]) }, true, ['encrypt', 'decrypt']);
    return { org: { id: id(), pub: aTexto(await S.exportKey('spki', p.publicKey)) }, secretos: { priv: aTexto(await S.exportKey('pkcs8', p.privateKey)), aes: aTexto(azar(32)) } };
  }
  async function cofre(u, clave, datos, secretos) { const sal = aTexto(azar(16)); return { ...u, sal, vueltas: VUELTAS, cofre: await cerrar(await deClave(clave, sal, VUELTAS), secretos ? { datos, secretos } : { datos }, u.id), mod: Date.now() }; }
  async function crearUsuario(nombre, admin, clave, org, secretos, temporal) {
    const datos = azar(32), u = { id: id(), nombre, rol: admin ? 'admin' : 'reportante', temporal: !!temporal, rescate: await paraOrg(org, datos) };
    if (temporal) u.inicial = await cerrar(await aes(secretos.aes), clave, u.id);
    return cofre(u, clave, aTexto(datos), admin ? secretos : null);
  }
  /** null si la clave no corresponde. El rol sale de las llaves que hay en el cofre, no de la etiqueta. */
  async function entrar(u, clave) {
    let c; try { c = await abrir(await deClave(clave, u.sal, u.vueltas), u.cofre, u.id); } catch (e) { return null; }
    const s = c.secretos; return { id: u.id, nombre: u.nombre, admin: !!s, cofre: c, datos: await aes(c.datos), priv: s ? await S.importKey('pkcs8', aBytes(s.priv), RSA, false, ['decrypt']) : null, aes: s ? await aes(s.aes) : null };
  }
  async function cambiarClave(u, ses, clave) { const { inicial, ...r } = u; return cofre({ ...r, temporal: false }, clave, ses.cofre.datos, ses.cofre.secretos); }
  /** El administrador repone la clave sin que la persona pierda sus reportes. */
  async function reponer(u, ses, clave) { const datos = aTexto(await S.decrypt(RSA, ses.priv, aBytes(u.rescate))); return cofre({ ...u, temporal: true, inicial: await cerrar(ses.aes, clave, u.id) }, clave, datos, u.rol === 'admin' ? ses.cofre.secretos : null); }

  async function sellar(i, ses, org, sello) {
    if (!sello) { const k = azar(32); sello = { clave: await aes(k), llaves: { org: await paraOrg(org, k) } }; if (!ses.admin) sello.llaves.autor = await cerrar(ses.datos, aTexto(k), i.id); }
    return { sello, registro: { id: i.id, v: 2, tocado: i.tocado, datos: await cerrar(sello.clave, i, i.id), llaves: sello.llaves } };
  }
  /** null si esta persona no tiene permiso para leerlo. */
  async function abrirRegistro(r, ses) {
    try {
      const k = ses.admin ? new Uint8Array(await S.decrypt(RSA, ses.priv, aBytes(r.llaves.org))) : await abrir(ses.datos, r.llaves.autor, r.id), clave = await aes(k), i = await abrir(clave, r.datos, r.id);
      return i.id === r.id ? { i, sello: { clave, llaves: r.llaves } } : null;
    } catch (e) { return null; }
  }

  /** Identifica a la organización sin revelar nada: resumen de su llave pública. */
  const huella = async org => url(aTexto(await S.digest('SHA-256', cod(org.id + '.' + org.pub))));
  const PRE = 'AROMAKER1.', url = t => t.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  /** Texto para llevar una cuenta a un teléfono. Sin la clave no sirve. */
  function codigo(org, u) { const { rescate, inicial, ...x } = u; return PRE + url(aTexto(cod(JSON.stringify({ org, u: x })))); }
  /** Acepta el código solo, el enlace o el mensaje completo. */
  function leerCodigo(t) {
    const m = /AROMAKER1\.([\w-]+)/.exec(t || ''); if (!m) return null;
    try { const j = JSON.parse(new TextDecoder().decode(aBytes(m[1].replace(/-/g, '+').replace(/_/g, '/')))); return orgValida(j.org) && usuarioValido(j.u) ? { org: { id: j.org.id, pub: j.org.pub }, u: j.u } : null; } catch (e) { return null; }
  }
  const txt = v => typeof v === 'string' && v.length > 0, orgValida = o => !!o && txt(o.id) && txt(o.pub);
  const usuarioValido = u => !!u && [u.id, u.nombre, u.sal, u.cofre].every(txt) && ['admin', 'reportante'].includes(u.rol) && Number.isInteger(u.vueltas) && u.vueltas >= 100000 && u.vueltas <= 5000000;
  const registroValido = r => !!r && txt(r.id) && txt(r.datos) && !!r.llaves && txt(r.llaves.org);
  function claveInicial() { const A = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; const s = [...azar(10)].map(b => A[b % 32]).join(''); return s.slice(0, 5) + '-' + s.slice(5); }
  return { disponible: !!S, crearOrg, crearUsuario, entrar, cambiarClave, reponer, sellar, abrirRegistro, cerrar, abrir, huella, codigo, leerCodigo, orgValida, usuarioValido, registroValido, claveInicial };
})();
if (typeof module !== 'undefined') module.exports = { Cripto };
