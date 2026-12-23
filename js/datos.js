/* Catálogos. Para cambiar tipos, plazos o textos, edita sólo este archivo. */
const CATEGORIAS = {
  seguridad: { nombre: 'Seguridad', sigla: 'SEG', ayuda: 'Accidentes, riesgos, derrames',
    tipos: ['Accidente', 'Casi accidente', 'Condición insegura', 'Acto inseguro', 'Derrame o fuga', 'Incendio o eléctrico', 'Robo o intrusión', 'Otro'] },
  calidad: { nombre: 'Calidad', sigla: 'CAL', ayuda: 'Producto, equipos, reclamos',
    tipos: ['Producto defectuoso', 'Equipo con falla', 'Reclamo de cliente', 'Error de despacho', 'Envase o etiqueta', 'Materia prima', 'Proceso no cumplido', 'Otro'] },
  convivencia: { nombre: 'Convivencia', sigla: 'CON', ayuda: 'Trato, conflictos, acoso',
    tipos: ['Conflicto entre personas', 'Trato irrespetuoso', 'Acoso laboral', 'Acoso sexual', 'Violencia en el trabajo', 'Discriminación', 'Otro'] }
};
/* Tipos que en Chile pueden caer bajo la Ley 21.643 (Ley Karin). */
const TIPOS_LEY_KARIN = ['Acoso laboral', 'Acoso sexual', 'Violencia en el trabajo'];
/* dias: plazo sugerido para resolver, desde el reporte. */
const GRAVEDADES = {
  baja: { nombre: 'Baja', dias: 15, ayuda: 'Sin daño. Se corrige en la rutina.' },
  media: { nombre: 'Media', dias: 7, ayuda: 'Daño menor o puede repetirse.' },
  alta: { nombre: 'Alta', dias: 3, ayuda: 'Daño importante a personas, cliente o producto.' },
  critica: { nombre: 'Crítica', dias: 1, ayuda: 'Peligro grave o detiene la operación.' }
};
const ESTADOS = { abierto: 'Abierto', proceso: 'En proceso', cerrado: 'Cerrado' };
/* Código de la organización (Más → Código de la organización). Es público y no da acceso a nada.
   Con un código aquí, la app sólo acepta cuentas creadas por esos administradores y nadie más puede configurarla.
   Vacío: se puede configurar escribiendo CONFIGURAR en el cuadro del acceso. */
const ORGANIZACION = '';
if (typeof module !== 'undefined') module.exports = { CATEGORIAS, TIPOS_LEY_KARIN, GRAVEDADES, ESTADOS };
