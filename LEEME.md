# Incidentes Aromaker

App web para reportar y seguir incidentes de **Seguridad, Calidad y Convivencia**. Sin dependencias ni servidor de datos: los incidentes y sus fotos quedan en el navegador de cada equipo (IndexedDB).

- **En el celular:** publica esta carpeta en un hosting estático con HTTPS (GitHub Pages), ábrela y elige «Agregar a pantalla de inicio». Funciona también sin conexión.
- **En el computador:** abre la misma dirección, o `index.html` con doble clic.
- **Pruebas:** `node tests/pruebas.js`

## Dónde queda cada cosa

| Qué | Dónde |
|---|---|
| Código de la app y su historia | Git / GitHub |
| Incidentes, fotos y seguimiento | Sólo en cada equipo |
| Copia de seguridad | iCloud Drive: Más → Guardar respaldo (la app lo recuerda cada 7 días) |

Los incidentes **nunca** se suben a Git: contienen nombres y denuncias. `.gitignore` bloquea respaldos y CSV.

## Varios equipos

No hay sincronización automática. Cada persona guarda su respaldo y quien consolida lo abre en Más → Abrir respaldo. Los datos se suman: en los datos del reporte gana la edición más nueva, y se conservan todas las notas, acciones y fotos.

## Archivos

| Archivo | Contenido |
|---|---|
| `js/datos.js` | Categorías, tipos, gravedades y plazos (lo que más se edita) |
| `js/logica.js` | Vencimientos, filtros, combinación de respaldos, CSV |
| `js/estado.js` | Guardado en el equipo |
| `js/app.js`, `css/estilos.css` | Pantallas |

Los avisos de Ley Karin son referenciales y la app no reemplaza el canal formal de denuncia.
