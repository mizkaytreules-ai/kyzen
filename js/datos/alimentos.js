// Estimador local de comidas. Valores aproximados por porción casera habitual en México.
// [palabras clave, nombre, kcal, proteína g, porción, gramos de la porción]
const ALIMENTOS = [
  [['huevo'], 'Huevo', 75, 6, 'pieza', 50], [['clara'], 'Clara de huevo', 17, 4, 'pieza', 33],
  [['tortilla de harina'], 'Tortilla de harina', 95, 2.5, 'pieza', 30], [['tortilla', 'tortilla de maiz'], 'Tortilla de maíz', 60, 1.5, 'pieza', 28],
  [['frijol'], 'Frijoles', 120, 8, 'media taza', 100], [['lenteja'], 'Lentejas', 230, 18, 'taza', 200], [['garbanzo'], 'Garbanzos', 135, 7, 'media taza', 82],
  [['arroz'], 'Arroz cocido', 200, 4, 'taza', 155], [['pasta', 'espagueti', 'sopa de fideo'], 'Pasta cocida', 200, 7, 'taza', 140], [['papa'], 'Papa', 130, 3, 'pieza', 150],
  [['camote'], 'Camote', 115, 2, 'pieza', 130], [['avena'], 'Avena', 150, 5, 'media taza seca', 40], [['bolillo', 'telera'], 'Bolillo', 190, 6, 'pieza', 70],
  [['pan'], 'Pan de caja', 75, 3, 'rebanada', 28], [['pan dulce', 'concha'], 'Pan dulce', 280, 5, 'pieza', 70], [['galleta'], 'Galleta', 45, 0.6, 'pieza', 10],
  [['pollo', 'pechuga'], 'Pollo', 200, 36, 'porción de 120 g', 120], [['res', 'bistec', 'carne'], 'Carne de res', 250, 31, 'porción de 120 g', 120],
  [['cerdo', 'chuleta'], 'Cerdo', 270, 30, 'porción de 120 g', 120], [['pescado', 'mojarra', 'tilapia'], 'Pescado', 150, 30, 'porción de 120 g', 120],
  [['atun'], 'Atún en agua', 110, 25, 'lata', 100], [['sardina'], 'Sardinas', 190, 22, 'lata chica', 100], [['jamon'], 'Jamón de pavo', 30, 5, 'rebanada', 28], [['salchicha'], 'Salchicha', 100, 5, 'pieza', 45],
  [['queso', 'panela', 'oaxaca'], 'Queso', 85, 6, 'rebanada de 30 g', 30], [['leche'], 'Leche', 145, 8, 'vaso', 240], [['yogur', 'yogurt'], 'Yogur natural', 110, 9, 'vaso', 180],
  [['proteina', 'scoop'], 'Proteína en polvo', 120, 24, 'medida', 30], [['soya'], 'Soya texturizada', 100, 15, 'taza hidratada', 90], [['tofu'], 'Tofu', 95, 10, 'porción de 100 g', 100],
  [['platano'], 'Plátano', 105, 1.3, 'pieza', 118], [['manzana'], 'Manzana', 90, 0.5, 'pieza', 180], [['naranja'], 'Naranja', 65, 1.2, 'pieza', 130], [['papaya', 'melon', 'sandia', 'fruta'], 'Fruta picada', 60, 1, 'taza', 150],
  [['aguacate'], 'Aguacate', 120, 1.5, 'media pieza', 75], [['cacahuate'], 'Cacahuates', 170, 7, 'puño de 30 g', 30], [['crema de cacahuate'], 'Crema de cacahuate', 95, 4, 'cucharada', 16], [['almendra', 'nuez'], 'Nueces o almendras', 175, 6, 'puño de 30 g', 30],
  [['ensalada', 'verdura', 'nopal', 'brocoli', 'calabacita', 'espinaca'], 'Verduras', 40, 2, 'taza', 120], [['aceite'], 'Aceite', 120, 0, 'cucharada', 14], [['mayonesa', 'crema'], 'Crema o mayonesa', 70, 0.3, 'cucharada', 15],
  [['taco'], 'Taco', 170, 9, 'pieza', 90], [['quesadilla'], 'Quesadilla', 170, 8, 'pieza', 80], [['torta'], 'Torta', 520, 25, 'pieza', 280], [['tamal'], 'Tamal', 290, 7, 'pieza', 150],
  [['pizza'], 'Pizza', 285, 12, 'rebanada', 107], [['hamburguesa'], 'Hamburguesa', 540, 27, 'pieza', 220], [['pozole'], 'Pozole', 400, 27, 'plato', 450], [['refresco', 'coca'], 'Refresco', 150, 0, 'lata', 355], [['jugo'], 'Jugo', 110, 1.5, 'vaso', 240],
];
const PALABRAS = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, medio: 0.5, media: 0.5 };
const plano = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const CLAVES = ALIMENTOS.flatMap((a) => a[0].map((c) => [c, a])).sort((x, y) => y[0].length - x[0].length)
  .map(([c, a]) => [new RegExp(`\\b${c.replace(/ /g, '(?:e?s)? ')}(?:e?s)?\\b`), a]);

/** "2 huevos, 3 tortillas y 150 g de pollo" → { partes, sinReconocer, kcal, proteina } */
export function analizarComida(texto) {
  const partes = [];
  const sinReconocer = [];
  for (const trozo of plano(texto).split(/,(?!\d)|\n|;|\+|\by\b|\bcon\b/).map((t) => t.trim()).filter(Boolean)) {
    const hallado = CLAVES.find(([r]) => r.test(trozo));
    if (!hallado) { sinReconocer.push(trozo); continue; }
    const [, nombre, kcal, proteina, porcion, gramos] = hallado[1];
    const g = trozo.match(/(\d+(?:[.,]\d+)?)\s*(kg|gramos?|grs?|g|ml)\b/);
    const n = trozo.match(/\d+\s*\/\s*\d+|\d+(?:[.,]\d+)?/);
    let cantidad = 1;
    if (g) cantidad = (parseFloat(g[1].replace(',', '.')) * (g[2] === 'kg' ? 1000 : 1)) / gramos;
    else if (n) { const [a, b] = n[0].split('/'); cantidad = b ? (Number(b) ? a / b : 1) : parseFloat(a.replace(',', '.')); }
    else cantidad = PALABRAS[trozo.split(/\s+/).find((p) => p in PALABRAS)] ?? 1;
    cantidad = Math.min(cantidad, 50);
    partes.push({ nombre, porcion, cantidad, gramos: Math.round(cantidad * gramos), kcal: Math.round(kcal * cantidad), proteina: Math.round(proteina * cantidad) });
  }
  return { partes, sinReconocer, kcal: partes.reduce((a, p) => a + p.kcal, 0), proteina: partes.reduce((a, p) => a + p.proteina, 0) };
}
