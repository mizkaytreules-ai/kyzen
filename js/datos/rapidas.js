// Cada estación dura un minuto, incluida la transición a la siguiente.
const ejercicios = {
  pies: ['Punta y talón', 'Acostado boca arriba, acerca las puntas de los pies a ti y luego aléjalas sin tensar los dedos.'],
  rueda: ['Círculos de tobillo', 'Sentado en el piso, gira los tobillos sin mover las piernas. Invierte el giro a la mitad.'],
  manos: ['Giros de muñecas', 'Con los codos pegados al torso, gira las manos en círculos cortos en ambos sentidos.'],
  cuello: ['Mirada lateral', 'Gira la cabeza lentamente hacia cada lado sin levantar la barbilla ni buscar el límite.'],
  dedos: ['Abanico de manos', 'Separa los dedos y ciérralos uno por uno, sin apretar el puño.'],
  hombros: ['Ruedas de hombros', 'Con los brazos sueltos, lleva los hombros arriba, atrás y abajo sin arquear la espalda.', 'hombro'],
  pared: ['Deslizamiento en pared', 'De frente a la pared, desliza las manos hacia arriba hasta una altura cómoda sin sacar las costillas.', 'hombro'],
  cadera: ['Balanceo de cadera', 'De pie con las rodillas suaves, cambia el peso de lado sin inclinar el tronco.', 'rodilla'],
  gato: ['Gato a neutral', 'En cuatro puntos, redondea suavemente la espalda al exhalar y vuelve a neutral.', 'rodilla hombro espalda'],
  giro: ['Rotación de costillas', 'De pie, cruza los brazos al pecho y gira un poco el torso sin mover la pelvis.', 'espalda'],
  inicio: ['Calentamiento suave', 'De pie, alterna despegar apenas los talones y aumenta el ritmo poco a poco.'],
  fin: ['Vuelta a la calma', 'Reduce poco a poco el ritmo de los talones hasta parar. Suelta las manos y respira con naturalidad.'],
  talon: ['Talones rápidos', 'Alterna elevar los talones sin despegar las puntas. Conserva el cuerpo vertical.'],
  punos: ['Boxeo corto', 'Alterna golpes al frente a la altura del pecho sin bloquear los codos ni girar la cintura.', 'hombro'],
  palmas: ['Palmas alternadas', 'Con los codos junto al cuerpo, toca rápido cada muslo con la mano del mismo lado sin encorvarte.'],
  empuje: ['Empuje de antebrazos', 'Mantén los codos junto a la cintura y alterna flexión y extensión rápidas sin llegar al tope.'],
  marcha: ['Marcha viva', 'Eleva un pie a la vez a poca altura y pisa suave debajo de la cadera.', 'rodilla'],
  paso: ['Paso lateral rápido', 'Abre y junta los pies alternando lados, con pasos cortos y sin brincar.', 'rodilla'],
  tijera: ['Tijeras con salto', 'Abre y cierra los pies con saltos bajos. Aterriza suave y eleva los brazos solo hasta los hombros.', 'rodilla hombro espalda'],
  sentadilla: ['Media sentadilla', 'Lleva la cadera atrás, alinea las rodillas con los pies y sube sin impulso.', 'rodilla espalda'],
  abdomen: ['Activación abdominal', 'Boca arriba, exhala y tensa suavemente el abdomen. Inhala sin levantar las costillas ni contener el aire.'],
  presion: ['Presión de talones', 'Boca arriba con piernas largas, presiona ambos talones contra el piso al exhalar sin levantar la pelvis.'],
  alterna: ['Presión alternada', 'Acostado boca arriba, presiona un talón y luego el otro contra el piso. Mantén quieta la cintura.'],
  costillas: ['Control de costillas', 'Boca arriba, apoya las manos sobre las costillas. Siente cómo bajan al exhalar y mantén el abdomen activo.'],
  desliza: ['Talón deslizante', 'Boca arriba con rodillas flexionadas, desliza un talón hacia adelante y regresa sin arquear la cintura. Alterna.', 'rodilla espalda'],
  puente: ['Puente corto', 'Con los pies apoyados y rodillas dobladas, aprieta los glúteos y eleva la pelvis sin arquear la espalda.', 'rodilla espalda'],
  plancha: ['Plancha en pared', 'Apoya antebrazos en la pared, aleja un poco los pies y mantén cabeza, cadera y tobillos alineados.', 'hombro espalda'],
  cruzado: ['Extensión cruzada', 'En cuatro puntos, alarga brazo y pierna opuestos sin girar la pelvis. Alterna despacio.', 'rodilla hombro espalda'],
}

export const RAPIDAS = []
function rutina(tipo, icono, id, nombre, secuencia) {
  const evita = new Set()
  const pasos = secuencia.split(' ').map(clave => {
    const [nombre, nota, restricciones] = ejercicios[clave]
    if (restricciones) restricciones.split(' ').forEach(r => evita.add(r))
    const descanso = ['inicio','fin'].includes(clave) ? 0 : tipo === 'hiit' ? 25 : 15
    return { nombre, segundos: 60 - descanso, descanso, nota }
  })
  RAPIDAS.push({ id, tipo, icono, nombre, minutos: pasos.length, evita: [...evita], pasos })
}

const movilidad = rutina.bind(null, 'movilidad', '🌀')
movilidad('escritorio', 'Descanso de pantalla', 'cuello manos dedos rueda')
movilidad('extremos', 'Movilidad de manos y pies', 'dedos manos rueda pies')
movilidad('brazos', 'Hombros después de estudiar', 'manos hombros pared hombros cuello')
movilidad('piernas', 'Antes de caminar', 'rueda pies cadera marcha cadera')
movilidad('columna', 'Movilidad de columna', 'cuello hombros giro gato giro cuello')
movilidad('completa', 'De los tobillos al cuello', 'pies rueda cadera giro pared hombros manos cuello')

const hiit = rutina.bind(null, 'hiit', '⚡')
hiit('ritmo', 'Ritmo sin saltos', 'inicio talon empuje talon palmas fin')
hiit('coordinacion', 'Coordinación en el sitio', 'inicio palmas empuje talon palmas talon empuje fin')
hiit('boxeo', 'Boxeo sin desplazamiento', 'inicio punos talon punos empuje punos fin')
hiit('lados', 'Desplazamientos sin salto', 'inicio marcha paso talon paso marcha fin')
hiit('potencia', 'Tijeras y sentadillas', 'inicio marcha tijera sentadilla paso tijera marcha fin')
hiit('circuito', 'Dos vueltas sin brincar', 'inicio paso punos marcha sentadilla paso punos marcha sentadilla fin')

const core = rutina.bind(null, 'core', '🔆')
core('base', 'Control abdominal en el piso', 'costillas abdomen presion alterna')
core('estable', 'Pelvis estable', 'abdomen alterna presion alterna presion costillas')
core('gluteos', 'Puente y abdomen', 'abdomen desliza puente desliza puente costillas')
core('vertical', 'Estabilidad frente a la pared', 'plancha empuje plancha talon plancha')
core('diagonal', 'Control en cuatro puntos', 'gato cruzado gato cruzado abdomen')
core('mixto', 'Estabilidad de cuerpo completo', 'plancha cruzado puente desliza alterna puente abdomen')
