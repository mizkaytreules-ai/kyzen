// Los navegadores basados en Chromium también anuncian Chrome y Safari.
const navegadores = [
  [/Edg(?:e|A|iOS)?\//i, 'edge'], [/SamsungBrowser/i, 'samsung'],
  [/OPR\/|Opera|OPiOS/i, 'opera'], [/Firefox|FxiOS/i, 'firefox'],
  [/Chrome|CriOS|Chromium/i, 'chrome'], [/Safari/i, 'safari'],
]
const apps = [
  [/Instagram/i, 'Instagram'], [/FBAN|FBAV|FB_IAB|Facebook/i, 'Facebook'],
  [/TikTok|musical_ly|BytedanceWebview/i, 'TikTok'], [/WhatsApp/i, 'WhatsApp'],
  [/;\s*wv\b|WebView/i, 'otra app'],
]

export function detectar({ ua = '', plataforma = '', toques = 0, plataformaUA = '' } = {}) {
  const datos = [ua, plataforma, plataformaUA].join(' ')
  const so = /Android/i.test(datos) ? 'android'
    : /iPad/i.test(datos) || (plataforma === 'MacIntel' && toques > 1) ? 'ipados'
    : /iPhone|iPod|\biOS\b/i.test(datos) ? 'ios'
    : /Windows|Win32|Win64/i.test(datos) ? 'windows'
    : /CrOS|Chrome OS/i.test(datos) ? 'chromeos'
    : /Mac/i.test(datos) ? 'mac' : /Linux/i.test(datos) ? 'linux' : 'otro'
  const familia = ['ios', 'ipados'].includes(so) ? 'apple'
    : ['android', 'otro'].includes(so) ? so : 'computadora'
  const navegador = navegadores.find(([re]) => re.test(ua))?.[1] ?? 'otro'
  const webView = familia === 'apple' && navegador === 'otro' && /AppleWebKit.*Mobile/i.test(ua)
  const dentroDe = apps.find(([re]) => re.test(ua))?.[1] ?? (webView ? 'otra app' : null)
  return { so, familia, navegador, dentroDe }
}

export function pasosInstalar({ so, familia, navegador, dentroDe }) {
  const paso = (titulo, texto) => ({ titulo, texto })
  const guia = (...pasos) => ({ titulo: 'Instalar KYZEN App', pasos })
  const abrir = paso('Abre el enlace en el navegador',
    'Usa el menú de la app o copia el enlace y pégalo en el navegador.')
  if (familia === 'apple') return guia(
    dentroDe ? paso('Abre en Safari', 'Desde el menú de la app, abre el enlace en Safari y toca "Compartir".')
      : paso('Toca "Compartir"', navegador === 'safari' && so === 'ipados' ? 'Está arriba a la derecha: un cuadro con una flecha hacia arriba.'
        : navegador === 'safari' ? 'Es el cuadro con una flecha hacia arriba. Si no lo ves, toca primero el botón de tres puntos.'
        : 'Busca el botón junto a la dirección o en el menú.'),
    paso('Elige "Agregar a inicio"', 'Desliza hacia arriba si hace falta y toca "Agregar".'))
  if (dentroDe) return guia(abrir)
  if (so === 'mac' && navegador === 'safari') return guia(
    paso('Abre "Archivo"', 'En Safari, usa la barra de menús de macOS Sonoma o posterior.'),
    paso('Elige "Agregar al Dock"', 'Confirma con "Agregar".'))
  if (familia === 'android' && ['chrome', 'samsung', 'edge'].includes(navegador)) return guia(
    paso('Abre el menú', navegador === 'samsung' ? 'Toca las tres líneas y "Agregar página a".' : 'Toca los tres puntos.'),
    paso('Agrega a la pantalla principal', 'Elige "Pantalla de inicio" o "Instalar app" y confirma.'))
  if (familia === 'computadora' && navegador === 'chrome') return guia(
    paso('Abre "Más"', 'Haz clic en los tres puntos y elige "Enviar, guardar y compartir".'),
    paso('Elige "Instalar página como aplicación"', 'Confirma con "Instalar".'))
  if (familia === 'computadora' && navegador === 'edge') return guia(
    paso('Abre "Configuración y más"', 'Ve a "Más herramientas" y luego a "Aplicaciones".'),
    paso('Elige "Instalar este sitio como una aplicación"', 'Confirma con "Instalar".'))
  return guia(paso('Abre en Chrome o Edge', 'Copia el enlace y pégalo en ese navegador para instalar KYZEN App.'))
}
