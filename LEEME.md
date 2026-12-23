# Incidentes Aromaker

App web para reportar y seguir incidentes de **Seguridad, Calidad y Convivencia**. Sin dependencias ni servidor de datos: los incidentes y sus fotos quedan cifrados en el navegador de cada equipo (IndexedDB).

- **En el celular:** publica esta carpeta en un hosting estático con HTTPS (GitHub Pages), ábrela y elige «Agregar a pantalla de inicio». Funciona también sin conexión.
- **En el computador:** abre la misma dirección, o `index.html` con doble clic.
- **Pruebas:** `node tests/pruebas.js` y `node tests/cripto.js`

## Dónde queda cada cosa

| Qué | Dónde |
|---|---|
| Código de la app y su historia | Git / GitHub |
| Incidentes, fotos y seguimiento | Sólo en cada equipo |
| Copia de seguridad | iCloud Drive: Más → Guardar respaldo (la app lo recuerda cada 7 días) |

Los incidentes **nunca** se suben a Git: contienen nombres y denuncias. `.gitignore` bloquea respaldos y CSV.

## Usuarios y permisos

| | Administrador | Reportante |
|---|---|---|
| Crear reportes y agregar notas | Sí | Sí |
| Ver incidentes | Todos | Sólo los suyos |
| Cambiar estado, acciones, editar, eliminar | Sí | No |
| Informe Excel, respaldo, usuarios | Sí | No |

- Cada incidente se cifra con una llave que sólo abren su autor y los administradores. No es un botón oculto: sin la llave no se puede leer.
- Las claves no se guardan en ninguna parte. **Si el único administrador olvida la suya, los datos no se recuperan**: conviene tener al menos dos.
- Quitar a alguien lo saca de la lista, pero no borra lo que ya tiene en su teléfono. Un administrador quitado conserva las llaves.
- En un reporte sin nombre, el archivo no dice quién lo hizo; quien lo recibe sí ve desde qué contacto llegó.

## Quién puede ser administrador

Sólo quien otro administrador crea en Más → Usuarios. El enlace de la app, por sí solo, no da acceso.

`ORGANIZACION` en `js/datos.js` amarra la app a una organización: con ese código puesto nadie puede configurar otra ni usar cuentas ajenas. Se copia desde Más → Código de la organización. Mientras está vacío, la primera cuenta se crea escribiendo `CONFIGURAR` en el cuadro del acceso.

## Cómo circulan los reportes

No hay sincronización automática.

1. El administrador crea a la persona en Más → Usuarios, le manda el acceso y le da la clave provisoria por otro medio.
2. La persona reporta y toca «Enviar al administrador» (sale un archivo cifrado).
3. El administrador abre uno o varios archivos en Más → Recibir reportes, gestiona y, si quiere, toca «Enviar respuesta».
4. Entre administradores se intercambia el respaldo completo, que también lleva usuarios y eliminaciones.

## Archivos

| Archivo | Contenido |
|---|---|
| `js/datos.js` | Categorías, tipos, gravedades y plazos (lo que más se edita) |
| `js/logica.js` | Vencimientos, filtros, combinación de respaldos, CSV |
| `js/cripto.js` | Cuentas, claves y cifrado |
| `js/estado.js` | Guardado en el equipo, envíos y respaldos |
| `js/app.js`, `css/estilos.css` | Pantallas |

Los avisos de Ley Karin son referenciales y la app no reemplaza el canal formal de denuncia.

Al publicar cambios, sube el número de versión (`?v=`) en `index.html` y `sw.js`.
