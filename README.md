# COMPÁS · Reuniones de planes locales de salud

Repositorio único de esta herramienta autónoma. La tarjeta de acceso permanece pública y mantiene sus URLs. La aplicación completa y sus fuentes se conservan **cifradas** en `vault/compas-reuniones.enc.json`. La clave no se publica, no se guarda en GitHub Secrets ni se entrega al invitado.

## Qué es público

- `index.html`, `acceso/` y `ensayo/`: tarjetas de acceso, sin la herramienta completa.
- `conexion.json`: dirección del servicio remoto protegido; no contiene claves.
- `tools/`: utilidades de cifrado y recuperación local, sin contenidos municipales.
- `vault/`: material cifrado y manifiesto de verificación.

## Herramienta integrada

Al recuperar el paquete, `mapeo/dist/index.html` es el único HTML de la aplicación: proceso municipal, Perfil, conclusiones y recomendaciones, validaciones, Plan de Acción, reuniones, presentaciones y activos. Zagra y Loja comparten metodología y mantienen cuadernos separados. El HTML no depende del Aula ni de COMPÁS para cargarse. Los archivos fuente se conservan para poder revisarlo y mantenerlo.

COMPÁS canónico: [bhermoso/compas-ng-renovado](https://github.com/bhermoso/compas-ng-renovado). Esta herramienta no modifica sus expedientes; el puente prepara una incorporación revisada.

## Uso del invitado y del administrador

El invitado abre la tarjeta personal ya recibida, se identifica con su buzón autorizado y utiliza un navegador remoto. Recibe imágenes e interacción; no recibe el HTML ni la clave. La caducidad la aplica el servidor. El ordenador anfitrión debe permanecer encendido y conectado. No se evitan fotografías o capturas de pantalla.

El administrador conserva el acceso local completo, sin la caducidad del invitado. El paquete cifrado es almacenamiento y recuperación; GitHub Pages no ejecuta la aplicación privada ni el navegador remoto.

## Clave y recuperación

Se utiliza una clave aleatoria de 256 bits protegida con DPAPI `CurrentUser` de Windows. El archivo protegido se conserva solo en el ordenador del administrador. Recuperar requiere ese archivo y la cuenta de Windows que lo protegió. La pérdida de esa clave o del perfil de Windows puede impedir recuperar el paquete; GitHub no puede restablecerla. No se crea una contraseña genérica de administrador.

Node.js basta para descifrar; no se instalan bibliotecas criptográficas. En los ejemplos, sustituir `RUTA-CLAVE-LOCAL` por el archivo DPAPI existente y usar una carpeta de destino que todavía no exista:

```powershell
node tools/vault.cjs verify vault/compas-reuniones.enc.json --key-file=RUTA-CLAVE-LOCAL
node tools/vault.cjs restore vault/compas-reuniones.enc.json CARPETA-PRIVADA-NUEVA --key-file=RUTA-CLAVE-LOCAL
```

No recuperar dentro del repositorio público. Leer primero `MIGRACION-LEER-PRIMERO.md` dentro del paquete. Para reconstruir el HTML, ejecutar `node build.cjs` dentro de `mapeo/` en la carpeta privada recuperada. Para la sesión remota se requieren además las dependencias y configuración local descritas en `remote-session/`.

## Actualizaciones

Editar y probar las fuentes en una carpeta privada. Construir el HTML y volver a cifrar únicamente las fuentes y materiales aprobados, sin claves, configuración de acceso, registros ni cuadernos. No usar `--init` en una actualización: la clave local existente debe conservarse.

```powershell
node tools/test-vault.cjs
node tools/vault.cjs pack CARPETA-FUENTES-PRIVADAS vault/compas-reuniones.enc.json --key-file=RUTA-CLAVE-LOCAL
```

Solo subir el paquete cifrado y la documentación pública. No subir `mapeo/dist/index.html`, fuentes municipales o credenciales legibles. Las utilidades rechazan directorios de ejecución habituales y archivos de clave, pero el administrador debe revisar el contenido antes de cifrarlo. El cifrado usa AES-256-GCM, un nonce aleatorio nuevo por paquete y autenticación de su cabecera. La utilidad verifica la recuperación antes de escribir el resultado.

## Pruebas

`node tools/test-vault.cjs` verifica retorno íntegro, rechazo de clave incorrecta, manipulación del contenido o cabecera, rutas inseguras y duplicadas. El manifiesto de esta entrega registra también la recuperación real con la clave local y la coincidencia del snapshot con el repositorio de origen. No contiene la clave ni decisiones de los cuadernos.

## Entrada de administrador desde la misma tarjeta

La tarjeta ofrece «Administración (equipo anfitrión)», que abre `http://127.0.0.1:43283/`. Solo funciona en el ordenador del administrador y requiere su clave local de propietario. No es una contraseña de Sergio ni permite usar su buzón. La clave de acceso y la clave de cifrado son distintas y permanecen locales.

El servicio `remote-session/admin-session.cjs`, incluido dentro del paquete cifrado actualizado, permite manejar el mismo navegador de trabajo del invitado a través de un intermediario solo local. El invitado conserva su identificación por correo y su horario. Esta vista comparte pantalla y datos con él; las ediciones son reales. La sesión administrativa usa cookie HttpOnly/SameSite Strict de una hora, rechaza orígenes ajenos y no expone archivos privados. Para trabajo propio fuera de la ventana del invitado, se conserva el panel completo de propietario.
