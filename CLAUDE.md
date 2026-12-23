# KYZEN — reglas de trabajo

"Cada día es una oportunidad para evolucionar". PWA personal de Miza: hábitos, fitness, nutrición y progreso.

## Principios
- **Costo $0 y sin servidor obligatorio.** Todo vive en el dispositivo. Nada de cuentas, CDN, analítica ni fuentes remotas.
- **Sin dependencias ni compilación.** HTML + CSS + módulos ES nativos. No agregar npm, frameworks ni bundlers.
- **Español de México** en la interfaz, el código (nombres) y los comentarios.
- **Nunca perder datos.** Si cambia el esquema, subir `version` y migrar en `js/almacen.js`; jamás borrar el estado.
- **Nada falso.** No mostrar rachas, XP ni datos de ejemplo como si fueran reales.
- Fechas siempre locales (`YYYY-MM-DD`), nunca `toISOString()` para obtener el día.
- Todo texto escrito por el usuario o importado se escapa con `esc()` antes de ir a `innerHTML`.
- La API key de Gemini nunca se exporta en el respaldo.

## Equipo
Claude planifica, revisa y prueba en navegador real. Codex (`/codex:rescue`) escribe código pesado según el contrato de abajo.

## Comandos
- Abrir: doble clic en `abrir_kyzen.bat` (sirve en `http://localhost:4173`).
- Pruebas: `node --test pruebas/*.test.mjs` y `node pruebas/navegador.mjs` (Chrome real, ~2 min). `SOLO=texto` filtra escenarios, `MEDIR=1` mide el arranque, `KYZEN_URL=https://…/` prueba la versión publicada y un argumento indica la carpeta de capturas.
- Al cambiar cualquier archivo servido, subir `VERSION` en `sw.js` y `VERSION_APP` en `js/ui.js`; los archivos nuevos van en `sw.js` y como `modulepreload` en `index.html`.

## Estructura
- `index.html`, `manifest.webmanifest`, `sw.js`, `servidor.mjs`, `abrir_kyzen.bat`
- `css/` estilos y 6 temas · `iconos/` · `pruebas/`
- `js/app.js` arranque, navegación y eventos · `js/almacen.js` estado y persistencia · `js/ui.js` utilidades de interfaz
- `js/nucleo.js` pintado, XP, temporizador y acciones compartidas · `js/datos/alimentos.js` estimador local de comidas
- `js/fotos.js` cámara y fotos · `js/permisos.js` permisos y notificaciones · `js/ambiente.js` lluvia y ruido generados · `js/avisos.js` vigilancia de recordatorios
- `js/vistas/` una vista por pestaña · `js/datos/` catálogos · `js/logica/` funciones puras, sin DOM ni almacenamiento

## Estado (contrato)
```js
{
  version: 1,
  perfil: { nombre:'Miza', peso:null, estatura:null, edad:null, sexo:'h'|'m', objetivo:'volumen'|'definicion'|'mantenimiento',
            actividad:'ligera'|'moderada'|'alta', metaAgua:8 },
  ajustes: { tema:null /* null = automático por nivel */, sonido:true, geminiKey:'', geminiModelo:'gemini-2.5-flash' },
  habitos: [{ id, nombre, icono, xp, pilar }],
  suplementos: [{ id, nombre }],
  entrenos: [{ id, fecha, entorno:'gym'|'casa', series:[{ ejercicioId, reps, peso, rpe }] }], // peso en kg, 0 = corporal
  dias: { 'YYYY-MM-DD': {
    xp: { clave: cantidad },               // libro de XP: una clave solo cuenta una vez al día
    habitos: { id: 'hecho'|'saltado' },    // ausente = pendiente
    checkin: null | { animo:1..5, pilares:{ espiritual, mental, salud, estudio, finanzas, musica /* 0..10 */ }, reflexion:'' },
    comidas: [{ id, nombre, kcal, proteina, momento }], agua: 0, suplementos: { id:true },
    sueno: null | horas, descarga: false, pausas: 0 } }
}
```
Cualquier campo de un día puede faltar: la lógica debe tolerarlo.

## Módulos de lógica y datos (contrato)
- `js/logica/fechas.js`: `claveFecha(date=new Date())`, `sumarDias(clave,n)`, `semanaDe(clave)` → 7 claves de lunes a domingo.
- `js/logica/niveles.js`: `TEMAS` (`{id,nivel,nombre}`: inicio 1, disciplina 20, profesional 40, crecimiento 60, imparable 80, elite 100), `xpAcumulado(nivel)` (nivel 1 = 0), `nivelDesdeXP(xp)` → `{nivel,xpEnNivel,xpNivel,pct}` (tope 100, pct 0..100), `temaDeNivel(nivel)` → tema, `xpTotal(estado)`.
  Curva: con ~220 XP al día, nivel 20 ≈ 1 mes y nivel 100 ≈ 2 años.
- `js/logica/racha.js`: `calcularRacha(dias, hoy)` → `{actual, mejor}`. Un día cuenta si tiene XP > 0; un día con `descarga:true` mantiene la racha (no la rompe y cuenta). Hoy pendiente no la rompe.
- `js/logica/nutricion.js`: `calcularMacros(perfil)` → `null` si falta peso, o `{kcal,proteina,grasa,carbos}` enteros. Mifflin-St Jeor si hay estatura y edad; si no, estimación por kg. Menores de 18: ajuste calórico suave (déficit ≤ 10 %).
- `js/datos/ejercicios.js`: `GRUPOS`, `EJERCICIOS` (≥ 54): `{ id, nombre, grupo, patron, equipo:'gym'|'mancuernas'|'corporal', compuesto:bool, tecnica:[3], errores:[3], tips:[2] }`. Grupos: Pecho, Espalda, Piernas, Glúteos, Hombros, Bíceps, Tríceps, Core.
- `js/logica/entrenos.js`: `ejerciciosDe(entorno)` (casa = mancuernas + corporal; gym = todos), `reemplazos(id)` → exactamente 3 ejercicios del mismo patrón o grupo, variando equipo, `generarRutina({entorno,minutos,enfoque,semilla})` → `[{ejercicioId,series,reps,descanso}]` (enfoque: 'completo'|'superior'|'inferior'; minutos 20|40|60; descanso 60|90|120|180; que quepa en el tiempo), `ultimoRegistro(entrenos,ejercicioId)` → `{fecha,series}`|null, `sugerencia(entrenos,ejercicioId)` → texto|null de sobrecarga progresiva según RPE, `calcularPRs(entrenos)` → `[{ejercicioId,peso,reps,e1rm,fecha}]` (Epley; peso corporal ordena por reps y e1rm = 0).
- `js/datos/recetas.js`: `RECETAS` (≥ 32): `{ id, nombre, momento:'desayuno'|'comida'|'cena'|'snack', kcal, proteina, costo /* MXN aprox. por porción */, minutos, ingredientes:[], pasos:[] }`.
- `js/logica/mizaAI.js`: `recomendaciones(estado, hoy)` → 2 a 5 `{icono,titulo,texto,destino:'inicio'|'progreso'|'fitness'|'habitos'|'perfil'}` por prioridad, basadas en datos reales; con estado vacío invita a empezar.

## Publicación
- https://mizkaytreules-ai.github.io/kyzen/ (GitHub Pages, rama `main`, repositorio público). Cada `git push` publica: subir antes `VERSION` en `sw.js`.

## Cuentas, bienvenida y desbloqueos (v2, contrato)
- Las cuentas son **locales**: separan perfiles en el dispositivo. No cifran los datos ni permiten recuperar la contraseña; la interfaz debe decirlo. La contraseña se guarda solo como PBKDF2 con sal y nunca sale en el respaldo.
- Registro en `kyzen-cuentas`; estado de cada cuenta en `kyzen:<id>` (ambos con copia en IndexedDB). El estado v1 (`kyzen`) se adopta como cuenta `local` con todo visible y sin repetir la bienvenida.
- Cambios al estado, `version: 2`:
  - `perfil.objetivo`: `'volumen'|'definicion'|'mantenimiento'|'disciplina'`; nuevos `perfil.complexion: 'delgada'|'media'|'robusta'`, `perfil.entorno: 'casa'|'gym'|'ambos'`, `perfil.diasSemana: 1..7`.
  - `ajustes.creador: bool` (Modo Creador: abre todo). `bienvenida: { completada: bool, paso: 1..5 }`.
  - `recordatorios: { activos: bool, agua|comidas|entreno|habitos: { activo: bool, horas: ['HH:MM'] } }`.
  - `dias[f].avisos: { 'tipo@HH:MM': true }` = recordatorio descartado ese día.
- `js/logica/plan.js`: `OBJETIVOS` (`[id, nombre, descripción]`: Ganar masa muscular, Bajar grasa, Mantenerse en forma, Disciplina integral), `vasosRecomendados(peso)` (35 ml/kg en vasos de 250 ml, entero, límites 6..14; sin peso = 8), `actividadPorDias(dias)` (≤2 ligera, 3–5 moderada, ≥6 alta), `ordenarRecetas(recetas, objetivo)` → copia ordenada: volumen = más kcal; definicion = más proteína por kcal; resto = más proteína por peso mexicano.
- `js/logica/nutricion.js`: `disciplina` = mantenimiento. Volumen en adultos: delgada +12 %, media (o sin dato) +10 %, robusta +7 %. Con IMC < 18.5, `definicion` no aplica déficit. Con IMC > 27, proteína y grasa se calculan sobre el peso equivalente a IMC 27.
- `js/logica/recordatorios.js`: `TIPOS = ['agua','comidas','entreno','habitos']`, `recordatoriosPorHorario(horario)` (`'manana'|'tarde'|'noche'`) → configuración completa activa (comidas siempre 3 horas en orden desayuno, comida, cena; entreno y hábitos 1 hora según horario; agua 4 horas), `recordatoriosPendientes(estado, ahora: Date)` → `[{ clave:'tipo@HH:MM', tipo, hora, icono, titulo, texto, destino }]` (destino: `'nutricion'|'entrenar'|'habitos'`). Pendiente = la hora ya llegó hace ≤ 90 min, no descartado, tipo y general activos, y aún hace falta: agua < meta; comida de ese momento sin registrar; sin entreno ni hábito `entrenar` hecho ni descarga; algún hábito sin marcar y sin descarga. Máximo uno por tipo: el más reciente.
- `js/logica/desbloqueos.js`: `FUNCIONES` (`{id,nombre,nivel}`: tecnica 3 "Guía de Técnica", reemplazos 5 "Buscador de Reemplazos", records 8 "Récords Personales", gemini 12 "Conexión con Gemini"), `desbloqueada(id, nivel, creador)`, `temaDisponible(idTema, nivel, creador)` (usa `TEMAS`), `nuevasEntre(antes, ahora)` → funciones con `antes < nivel ≤ ahora`.

## Gustos, energía y Espejo (v3, contrato)
- Estado `version: 3`. Toda pregunta con opciones admite `'otro'` más su texto libre:
  - `perfil.sexo: 'h'|'m'|'otro'` + `sexoOtro`; `complexion` + `'otro'` + `complexionOtro`; `objetivo` + `'otro'` + `objetivoOtro`; `entorno` + `'otro'` + `entornoOtro`; `horario: 'manana'|'tarde'|'noche'|'otro'` + `horarioOtro`.
  - `perfil.restricciones: []` de `'vegetariana'|'sin-lacteos'|'sin-gluten'|'sin-cacahuate'|'sin-mariscos'|'rodilla'|'hombro'|'espalda'`, `perfil.restriccionesOtro` (texto, comida) y `perfil.lesionOtro` (texto, cuerpo).
  - `'sin-mariscos'` excluye pescado y mariscos.
  - `alimentacion: { gustos: [ids de GUSTOS], gustosOtro: '', evita: '', despensa: [ids de INGREDIENTES], despensaOtro: '', presupuesto: 'bajo'|'medio'|'libre'|'otro', presupuestoOtro: '' }`.
  - `dias[f].energia: null|'supervivencia'|'normal'|'guerra'` (null = normal). `bienvenida.paso: 1..6` (6 = resumen).
- `js/datos/despensa.js`: `INGREDIENTES` (≥ 60, comunes en México): `{ id, nombre, claves:[texto sin acentos, singular], rol:'proteina'|'carbohidrato'|'verdura'|'fruta'|'grasa'|'condimento', sabor:'salado'|'dulce'|'ambos', kcal100, prot100, gramos /* porción de una persona */, medida /* "2 piezas" */, etiquetas:[] de 'carne','pescado','marisco','lacteo','gluten','cacahuate' (incluye nueces),'huevo' }`; `GUSTOS` (12: `{ id, nombre, claves }`, p. ej. tacos, huevo, pollo, atún, licuados, avena, quesadillas, ensaladas, sopas, fruta, botana con chile, frijoles); `DESPENSA_COMUN` (≈ 16 ids de INGREDIENTES).
- `js/logica/comida.js` (texto sin distinguir acentos, mayúsculas ni plurales; palabras completas: "res" no coincide con "fresa"):
  - `reconocer(texto)` → `{ ingredientes: [INGREDIENTE…sin repetir], sinReconocer: [texto] }`; separa por comas, "y", "con", saltos de línea.
  - `recetaPermitida(receta, estado)` → bool: respeta `restricciones` de comida, `alimentacion.evita` y `perfil.restriccionesOtro` (palabra o categoría: "mariscos", "lácteos", "carne", "puerco"…; "sin X", "no X", "alergia a X" cuentan como X).
  - `presupuestoMaximo(alimentacion)` → bajo 20, medio 35, libre `Infinity`, otro = primer número del texto (sin número = `Infinity`).
  - `recomendarRecetas(recetas, estado)` → copia sin las no permitidas, cada una con `{ ...receta, tengo: [nombres], gusta: bool, dentroPresupuesto: bool }`; primero dentro del presupuesto, luego gustos y despensa, y como desempate `ordenarRecetas` de plan.js.
  - `crearConLoQueTengo(texto, estado, { momento, variante = 0 })` → `{ error: texto }` o `{ nombre, momento, kcal, proteina, usa: [{ nombre, cantidad }], agrega: [{ nombre, cantidad, loTienes: bool }], pasos: [≥3], sinReconocer: [], excluidos: [nombres], nota }`. Usa los ingredientes escritos que sean compatibles; completa lo que falte (proteína, energía, verdura o fruta) con la despensa y, si no hay, con algo barato, como máximo 2 agregados. No mezcla dulce con salado de forma absurda. Snack 100–350 kcal, comidas 300–750 kcal; proteína ≥ 8 g en snack y ≥ 20 g en comidas cuando los ingredientes lo permitan. Pasos reales de cocina: carne, pescado y huevo siempre bien cocidos. Nunca usa algo evitado o restringido, aunque el usuario lo escriba: va en `excluidos`. `variante` cambia la propuesta.
- `js/logica/horario.js`: `interpretarHora(texto)` → `'HH:MM'|null` ("6:30 am", "7 de la noche", "a las 18", "mediodía", "5pm", "18:45 h"); `recordatoriosDesde(hora)` → configuración de `recordatoriosPorHorario('tarde')` con entreno a esa hora y hábitos 90 min después (tope 23:00).
- `js/logica/energia.js`: `MODOS` (`[id, icono, nombre, descripción]`: supervivencia, normal, guerra), `habitoDelDia(habito, modo)` → `{ nombre, xp }`: supervivencia = versión mínima de ≤ 5 min específica por id (biblia, entrenar, agua, bateria, estudiar, proyectos, dormir, finanzas) o "5 minutos: <nombre>" y la mitad del XP redondeada a múltiplo de 5; los otros modos no cambian. `BONO_GUERRA = 30`.
- `js/logica/entrenos.js`: `generarRutina` acepta `restricciones` (rodilla evita sentadilla y desplante; hombro evita vertical, inclinado, frances; espalda evita bisagra; nunca devuelve vacío) y `soloCorporal`; nueva `rutinaMinima({ semilla, restricciones })` → 3 ejercicios corporales de grupos distintos, sin material ni barra (`dominada` y `remo-invertido` no), `{ejercicioId, series:1, reps:10, descanso:30}`.
- `js/logica/espejo.js`: `descubrimientos(estado, hoy)` → `{ dias, faltan, hallazgos: [{ icono, titulo, texto, muestra }] }`. Usa los 60 días anteriores a hoy con registros reales; `dias` = días con datos, `faltan` = los que faltan para 7. Compara grupos de ≥ 4 días cada uno: sueño ≥ 7 h contra < 7 h y cumplimiento; meta de agua y ánimo; entrenar y ánimo; entrenar y cumplimiento de los demás hábitos; sueño y ánimo; mejor y peor día de la semana (≥ 3 de cada uno). Solo informa diferencias relevantes (≥ 15 puntos porcentuales o ≥ 0.7 de ánimo), ordenadas por tamaño, máximo 4, en ambos sentidos (también si contradicen lo esperado). El texto da los números y el tamaño de muestra sin afirmar causa; la tarjeta aclara que son coincidencias. Un dato ausente no cuenta como cero; excepción: en un día con algún hábito marcado, los hábitos sin marcar (desde la primera vez que se usaron) cuentan como pendientes y no haber entrenado cuenta como "sin entreno".

## Permisos, apuntes, enfoque, retos y metas (v3.1, contrato)
- Estado `version: 4`. Campos nuevos (ausentes = vacíos):
  - `propios: [{ id, titulo, etiqueta:'gym'|'comida'|'agua'|'estudio'|'personal', fecha:'YYYY-MM-DD', hora:'HH:MM', repetir:'no'|'diario'|'laborables'|'semanal', activo:bool }]` (`fecha` = primera vez; semanal repite ese día de la semana).
  - `apuntes: [{ id, texto, etiqueta, creado: ms, editado: ms }]` · `capsulas: [{ id, texto, creada:'YYYY-MM-DD', abre:'YYYY-MM-DD', abierta:bool }]`
  - `metas: [{ id, titulo, inicio, fin /* fechas */, hitos:[{ id, texto, hecho:bool }] }]` (máximo 3).
  - `dias[f].reto: null|{ id, hecho:bool }`, `dias[f].enfoque: minutos`, `comidas[].foto: id|null`, `perfil.foto: id|null`, `ajustes.notificaciones|camara: bool`, `ajustes.ambiente: 'lluvia'|'blanco'|'silencio'`.
- **Avisos:** sin servidor no hay avisos a hora exacta con la app cerrada; la interfaz lo dice y ofrece `.ics` para el calendario del teléfono.
- **Fotos:** solo en IndexedDB (`kyzen-fotos`), reducidas a JPEG (sin GPS). No van en el respaldo `.json` y la interfaz lo dice. Sin Gemini no se analiza la imagen: nunca fingir que sí.
- `js/logica/apuntes.js` (puro):
  - `ETIQUETAS` = `[[id, icono, nombre]]` en el orden de arriba. `REPETIR` = `[[id, nombre]]`.
  - `ocurreEn(recordatorio, fecha)` → bool (nunca antes de `fecha`; inactivo = false).
  - `propiosPendientes(estado, ahora: Date)` → `[{ clave:'p:<id>@HH:MM', id, hora, fecha, icono, titulo, texto, destino:'apuntes' }]`, ordenados: los que se repiten, si hoy ocurre, ya llegó la hora y `dias[hoy].avisos[clave]` no es true; los de una vez, activos y con fecha y hora ya cumplidas (también de días anteriores, el texto dice de cuándo).
  - `proximaVez(recordatorio, ahora)` → `{ fecha, hora }|null`.
  - `buscarApuntes(apuntes, consulta, etiqueta='')` → copia, más recientes primero; sin distinguir acentos ni mayúsculas; todas las palabras deben aparecer (en texto o nombre de etiqueta).
  - `capsulasListas(capsulas, hoy)` → las que ya abren y siguen sin abrirse. `diasPara(hoy, fecha)` → días de calendario (sin errores por cambio de horario).
  - `aICS(recordatorios, ahora)` → texto iCalendar válido (RFC 5545): CRLF, líneas ≤ 75 octetos UTF-8 plegadas sin partir caracteres, escapes de `\ ; ,` y saltos, hora local flotante, `UID` estable, `DTSTAMP` UTC, `RRULE` según repetición (laborables = `BYDAY=MO,TU,WE,TH,FR`, con DTSTART en un día que ocurra), duración 10 min y `VALARM` DISPLAY a la hora exacta. Omite inactivos.
- `js/logica/metas.js`: `avanceMeta(meta)` → 0..100 entero (sin hitos = 0; 100 solo si todos están hechos), `estadoMeta(meta, hoy)` → `{ pct, dia /* 1..90 */, quedan, ritmo:'lista'|'vencida'|'bien'|'atrasada' }` (atrasada: avance más de 15 puntos por debajo del tiempo transcurrido).
- `js/datos/retos.js`: `RETOS` (≥ 32, al menos 8 por tipo): `{ id, tipo:'fisico'|'mental'|'hidratacion'|'enfoque', icono, titulo, texto, segundos: 0|n /* temporizador opcional */, evita:[restricciones de cuerpo], gym:false }`; realizables hoy, ≤ 15 min, sin gastar, seguros (nada de ayunos, exceso de agua, aguantar la respiración ni esfuerzos máximos). `js/logica/retos.js`: `XP_RETO = 50`, `retoDelDia(estado, fecha)` → reto: si `dias[fecha].reto.id` existe, ese; si no, determinista por fecha, respeta `restricciones`, prefiere tipos según objetivo y pilares o hábitos, varía el tipo entre días seguidos y no repite el mismo reto en 7 días; en `supervivencia` solo retos de ≤ 5 min.
- `js/datos/rapidas.js`: `RAPIDAS` (≥ 18, al menos 5 por tipo): `{ id, tipo:'movilidad'|'hiit'|'core', icono, nombre, minutos /* 4..15, coherente con la suma */, evita:[...], pasos:[{ nombre, segundos, descanso, nota /* técnica concreta */ }] }`, sin material. Cada restricción de cuerpo deja al menos 2 opciones por tipo. HIIT incluye calentamiento y vuelta a la calma, y opciones sin saltos.
- `js/datos/recetas.js`: además de los 4 momentos, `'escuela'` (para llevar a escuela o trabajo: aguanta sin refrigerar 4 h o lo indica) y `'preentreno'` (ligero, carbohidrato fácil). Total ≥ 64: ≥ 10 por momento. Al registrar: escuela → comida, preentreno → snack.

## App Android (v3.2, contrato)
- `movil/` empaqueta la misma web con Capacitor 9. Es la única carpeta con npm; la web sigue sin dependencias. `movil/copiar-web.mjs` genera `movil/www` (no se versiona). `movil/android` sí se versiona. Capacitor 9 pide Node 24; compila GitHub Actions (`.github/workflows/android.yml`), porque la laptop no tiene Java ni SDK.
- Identificador permanente `app.kyzen.movil`. Todas las versiones deben firmarse con la misma llave (secretos `KYZEN_KEYSTORE`, `KYZEN_KEYSTORE_CLAVE`); **la llave nunca se versiona**. Sin ella no se puede actualizar la app instalada.
- Cada push a `main` publica `KYZEN.apk` en GitHub Releases; enlace fijo: `https://github.com/mizkaytreules-ai/kyzen/releases/latest/download/KYZEN.apk`. `descargar.html` es la página de descarga.
- `js/nativo.js` es el único puente con Capacitor (`window.Capacitor.nativePromise`, sin paquetes). En la web `esNativa` es false y nada cambia. En la app no hay service worker, `Notification` ni descargas con `<a download>`: se usan notificaciones locales, y Compartir para archivos.
- Los datos de la app y los de la web son independientes: se pasan con el respaldo `.json`.
- `js/logica/programar.js` (puro): `programarAvisos(estado, ahora: Date, { enfoque = null /* { fin: ms, minutos } */, maximo = 400 } = {})` → `[{ id, titulo, texto, fecha: ms, ruta }]` ordenado por fecha, solo futuros (> ahora), sin ids repetidos.
  - `id`: entero 1..2147483647 estable para el mismo aviso y día (hash de clave + fecha; si choca, se resuelve de forma determinista). Reserva 1..99 para usos fijos: enfoque = 1.
  - Automáticos (`estado.recordatorios`): próximos 14 días. Incluye cada hora solo si `recordatoriosPendientes(estado, esaFechaYHora)` devuelve esa clave (así respeta lo ya cumplido o descartado hoy). `ruta`: nutricion y entrenar → `fitness`; habitos → `habitos`.
  - Propios (`estado.propios` activos): cada ocurrencia de los próximos 60 días según `ocurreEn`, salvo descartes de hoy en `avisos`; `ruta: 'apuntes'`, título con el icono de su etiqueta. Los de una vez se incluyen aunque falte más de 60 días.
  - Cápsulas sin abrir: a las 09:00 de su fecha `abre`, sin revelar el texto. `ruta: 'apuntes'`.
  - Enfoque en curso: al terminar; `ruta: 'habitos'`.
  - Si se supera `maximo`: se conservan enfoque, cápsulas y propios de una vez; luego, el resto por cercanía. Con bienvenida sin completar o `ajustes.notificaciones === false` devuelve `[]`.
- Las ramas `prueba-*` compilan y prueban en el emulador (`movil/prueba-emulador.mjs`) sin publicar; `main` publica solo si esa prueba pasa. `versionCode` crece con cada compilación.
- El emulador de GitHub no tiene gráfica real y a veces congela el WebView (`qemu_pipe` en la traza): `movil/probar.sh` repite solo en ese caso comprobado. Cualquier otro cierre es un fallo de KYZEN.
- El puente de Capacitor puede perder la respuesta de una llamada hecha al cargar: nada del arranque espera sin límite. Llamadas que no dependen del usuario → `insistir()`.
- Ningún `AudioContext` queda abierto sin sonar en la app: gasta batería.
- `movil/android/.../Barras.java` es el único código Java propio: pinta tras las barras del sistema el fondo del tema.
- Las imágenes de `descargar.html` están en `descarga/` y usan datos de ejemplo (la página lo dice). No van en `sw.js`.
