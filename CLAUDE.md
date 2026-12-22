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
- Pruebas: `node --test pruebas/*.test.mjs` y `node pruebas/navegador.mjs` (Chrome real, ~50 s). `SOLO=texto` filtra escenarios, `MEDIR=1` mide el arranque, `KYZEN_URL=https://…/` prueba la versión publicada y un argumento indica la carpeta de capturas.
- Al cambiar cualquier archivo servido, subir `VERSION` en `sw.js`.

## Estructura
- `index.html`, `manifest.webmanifest`, `sw.js`, `servidor.mjs`, `abrir_kyzen.bat`
- `css/` estilos y 6 temas · `iconos/` · `pruebas/`
- `js/app.js` arranque, navegación y eventos · `js/almacen.js` estado y persistencia · `js/ui.js` utilidades de interfaz
- `js/nucleo.js` pintado, XP, temporizador y acciones compartidas · `js/datos/alimentos.js` estimador local de comidas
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
