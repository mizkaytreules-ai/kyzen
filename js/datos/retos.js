export const RETOS = []

function grupo(tipo, icono, filas) {
  for (const [id, titulo, texto, segundos, evita = []] of filas)
    RETOS.push({ id, tipo, icono, titulo, texto, segundos, evita, gym: false })
}

grupo('fisico', '👟', [
  ['pasillo', 'Vuelta por el pasillo', 'Camina tres minutos a un ritmo que te permita platicar. Baja el paso al final.', 180, ['rodilla']],
  ['tobillos', 'Ruedas pequeñas', 'Sentado, dibuja círculos con un pie durante 30 segundos. Cambia de pie y repite.', 60],
  ['palmas', 'Suelta las manos', 'Apoya los antebrazos y abre los dedos en abanico. Cierra sin apretar y repite despacio.', 60],
  ['talones', 'Punta y talón', 'Sentado, alterna levantar las puntas y los talones sin despegar ambos a la vez.', 90],
  ['hombros', 'Pausa de escritorio', 'Haz círculos pequeños con los hombros hacia atrás. Descansa y cambia de dirección a la mitad.', 120, ['hombro']],
  ['dedos', 'Coordinación de dedos', 'Toca con el pulgar cada dedo de la misma mano, de ida y vuelta. Prueba con ambas manos a la vez.', 90],
  ['lateral', 'Dos pasos por lado', 'Da dos pasos cortos a la derecha y dos a la izquierda sin cruzar los pies. Mantén un ritmo cómodo.', 240, ['rodilla']],
  ['gato', 'Espalda en movimiento', 'En cuatro puntos, redondea un poco la espalda al soltar el aire y vuelve a neutral al inhalar. Sin forzar.', 120, ['rodilla','hombro','espalda']],
  ['paseo', 'Caminata en tres partes', 'Camina dos minutos despacio, cuatro a paso cómodo y otros dos despacio por un lugar despejado.', 480, ['rodilla']],
])

grupo('mental', '💭', [
  ['recuerdo', 'Reconstruye tu mañana', 'Recuerda en orden inverso cinco cosas que hiciste desde que despertaste.', 0],
  ['sentidos', 'Ubícate aquí', 'Nombra cinco cosas que ves, tres sonidos y dos texturas que puedes tocar.', 60],
  ['gracias', 'Un favor concreto', 'Piensa en alguien que te ayudó esta semana y escribe qué cambió gracias a ese gesto.', 120],
  ['alternativa', 'Otra explicación', 'Elige un malentendido de hoy. Separa lo que viste de lo que supusiste y plantea otra explicación.', 180],
  ['memoria', 'Cinco objetos', 'Observa cinco objetos, cierra los ojos y recuerda el color y la posición de cada uno. Comprueba al abrirlos.', 90],
  ['control', 'Lo que sí depende de ti', 'Escribe una preocupación y encierra en un círculo una acción que esté en tus manos hoy.', 120],
  ['ritmo', 'Eco de cuatro tiempos', 'Marca cuatro pulsos con los dedos. Inventa un ritmo corto y repítelo tres veces sin acelerar.', 120],
  ['logro', 'Detecta un avance', 'Completa la frase «Antes me costaba… y hoy pude…» con un ejemplo de esta semana.', 0],
])

grupo('hidratacion', '💧', [
  ['vaso', 'Agua a la vista', 'Deja un vaso limpio con agua potable a la vista, lejos del teclado, para cuando tengas sed.', 0],
  ['tapa', 'Limpia la tapa', 'Lava la rosca y la tapa de tu botella con agua y jabón. Enjuaga bien y deja secar.', 120],
  ['salida', 'Antes de salir', 'Prepara tu botella con agua potable, ciérrala y revisa que no gotee antes de guardarla.', 0],
  ['sed', 'Pausa para notar la sed', 'Haz una pausa y nota si tienes sed. Si la tienes, toma unos sorbos de agua a tu ritmo.', 60],
  ['mesa', 'Agua en la mesa', 'Cuando pongas la mesa hoy, incluye agua simple como opción para acompañar la comida.', 0],
  ['registro', 'Revisa tus vasos', 'Compara lo que tomaste hoy con tu registro. Agrega solo el agua que recuerdes haber tomado y falte anotar.', 60],
  ['ruta', 'Punto de recarga', 'Identifica dónde puedes rellenar gratis tu botella con agua potable en tu recorrido habitual.', 60],
  ['botella', 'Botella lista para mañana', 'Lava por dentro tu botella con agua y jabón, enjuágala y déjala escurrir destapada.', 180],
])

grupo('enfoque', '🎯', [
  ['pestanas', 'Una sola pestaña', 'Guarda tu trabajo, deja abierta solo la pestaña que necesitas y avanza un párrafo.', 300],
  ['ejercicio', 'Un problema a la vez', 'Elige un ejercicio pendiente. Anota los datos y resuelve el primer paso sin consultar la solución.', 240],
  ['mesa-libre', 'Despeja tu espacio', 'Guarda tres objetos que te distraen y deja listo lo que usarás en la siguiente tarea.', 120],
  ['lectura', 'Lee con una pregunta', 'Formula una pregunta sobre el tema que estudias. Lee una página buscando la respuesta.', 300],
  ['primeras-lineas', 'Rompe la hoja en blanco', 'Escribe tres líneas del trabajo pendiente sin editar ni borrar mientras avanzas.', 180],
  ['prioridad', 'Define la entrega', 'Elige un pendiente y escribe cómo sabrás que quedó terminado. Empieza por la primera acción.', 240],
  ['repaso', 'Repaso sin apuntes', 'Cierra tus apuntes, anota tres ideas del último tema y luego verifica cuál te faltó precisar.', 300],
  ['cierre', 'Deja una pista', 'Antes de cerrar tu proyecto, anota el archivo y el paso exacto por donde vas a retomarlo.', 90],
  ['bloque', 'Diez minutos sin cambios', 'Silencia las alertas no urgentes y trabaja en una sola tarea. Al terminar, restablece las alertas.', 600],
])
