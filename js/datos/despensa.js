// Valores aproximados por 100 g en la presentación indicada.
// Cada renglón incluye la preparación para esa presentación.
export const INGREDIENTES = [];
function grupo(rol, sabor, filas) {
  for (const [id, nombre, kcal100, prot100, gramos, medida, alias = '', etiqueta = '', paso] of filas) {
    const clave = nombre.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
    const claves = [...new Set([clave, id, ...alias.split('|').filter(Boolean)])];
    INGREDIENTES.push({ id, nombre, claves, rol, sabor, kcal100, prot100, gramos,
      medida: medida || gramos + ' g', etiquetas: etiqueta ? [etiqueta] : [], paso });
  }
}

grupo('proteina', 'salado', [
  ['pollo','Pollo',165,31,100,'100 g cocidos','pechuga|muslo','carne','Cuece el pollo en agua hasta que esté bien cocido al centro y deshébralo.'],
  ['huevo','Huevo',143,12.6,100,'2 piezas','clara|yema|blanquillo','huevo','Bate el huevo y revuelve en un sartén antiadherente hasta que cuaje por completo.'],
  ['atun','Atún',116,26,100,'100 g escurridos','','pescado','Escurre el atún de lata y sepáralo en hojuelas con un tenedor.'],
  ['res','Res',220,26,100,'100 g cocidos','bistec|carne molida|ternera|carne de res|carne','carne','Corta la res en tiras y ásalas en el sartén hasta que estén bien cocidas por dentro.'],
  ['cerdo','Cerdo',210,27,100,'100 g cocidos','puerco|cochino|marrano|lomo|chuleta','carne','Dora el cerdo en cubitos, tapa y cocina hasta que quede bien cocido al centro.'],
  ['jamon','Jamón',145,20,60,'60 g','','carne','Corta el jamón cocido en cuadritos y dóralo bien en el comal.'],
  ['pavo','Pavo',135,29,100,'100 g cocidos','','carne','Asa el pavo en filetes hasta que esté bien cocido por dentro y rebánalo.'],
  ['pescado','Pescado',128,26,100,'100 g cocidos','tilapia|mojarra','pescado','Cuece el pescado al vapor hasta que esté bien cocido y se separe en láminas.'],
  ['salmon','Salmón',206,22,100,'100 g cocidos','','pescado','Asa el salmón de ambos lados hasta que esté bien cocido al centro.'],
  ['sardina','Sardina',208,25,90,'90 g escurridos','','pescado','Escurre la sardina de lata y desmenúzala.'],
  ['camaron','Camarón',99,24,100,'100 g cocidos','','marisco','Pela y limpia el camarón. Cuécelo hasta que esté bien cocido, firme y opaco.'],
  ['frijol','Frijol',127,8.7,150,'150 g cocidos','habichuela','','Calienta los frijoles cocidos con un poco de su caldo y machácalos.'],
  ['lenteja','Lenteja',116,9,160,'160 g cocidas','','','Escurre las lentejas cocidas y caliéntalas a fuego bajo.'],
  ['garbanzo','Garbanzo',164,8.9,130,'130 g cocidos','','','Seca los garbanzos cocidos y dóralos en un sartén.'],
  ['soya','Soya texturizada',330,50,45,'45 g en seco','soja','','Hidrata la soya en agua caliente, exprímela y dórala en el sartén.'],
  ['queso','Queso panela',200,20,70,'70 g','queso|panela|quesillo|oaxaca|manchego','lacteo','Dora el queso panela en rebanadas en un comal antiadherente.'],
]);
grupo('proteina', 'ambos', [
  ['requeson','Requesón',110,12,100,'','cottage','lacteo','Suaviza el requesón con un tenedor y repártelo a cucharadas.'],
  ['yogur','Yogur griego natural',70,10,170,'','yogurt|yoghurt','lacteo','Bate el yogur frío hasta que quede cremoso y sírvelo en un tazón.'],
  ['tofu','Tofu',144,17,120,'','','','Escurre el tofu firme y desmorónalo con un tenedor.'],
]);
grupo('proteina', 'dulce', [
  ['leche','Leche',61,3.2,240,'1 taza','','lacteo','Sirve la leche fría en un vaso para acompañar.'],
]);
grupo('carbohidrato', 'salado', [
  ['tortilla','Tortilla de maíz',218,5.7,75,'3 piezas','','','Calienta las tortillas por ambos lados en el comal.'],
  ['harina','Tortilla de harina',310,8,60,'2 piezas','trigo','gluten','Calienta las tortillas de harina hasta que se inflen un poco.'],
  ['tostada','Tostada de maíz',400,8,30,'2 piezas','totopo','','Acomoda las tostadas en un plato justo antes de servir.'],
  ['arroz','Arroz',130,2.7,150,'150 g cocidos','','','Calienta el arroz cocido con un chorrito de agua hasta que suelte vapor.'],
  ['pasta','Pasta',158,5.8,150,'150 g cocidos','fideo|espagueti|macarron|spaghetti','gluten','Hierve la pasta hasta que esté suave y escúrrela.'],
  ['papa','Papa',87,2,170,'170 g cocidos','patata','','Hierve la papa en cubitos hasta que se pueda atravesar con un tenedor.'],
  ['bolillo','Bolillo',270,9,65,'1 pieza','telera','gluten','Abre el bolillo a lo largo y tuesta las dos mitades.'],
  ['elote','Elote',96,3.4,100,'100 g cocidos','choclo','','Desgrana el elote cocido y dora los granos en el comal.'],
  ['palomita','Maíz palomero',375,11,30,'','palomita de maiz','','Revienta el maíz palomero en una olla tapada a fuego medio, moviéndola con cuidado.'],
]);
grupo('carbohidrato', 'ambos', [
  ['pan','Pan integral',250,12,60,'2 rebanadas','','gluten','Tuesta el pan por los dos lados hasta que esté crujiente.'],
  ['camote','Camote',90,2,150,'150 g cocidos','','','Cuece el camote hasta que esté suave, pélalo y hazlo puré.'],
]);
grupo('carbohidrato', 'dulce', [
  ['avena','Avena',389,17,45,'45 g en seco','','gluten','Cuece la avena con el triple de agua a fuego bajo, moviendo hasta que espese.'],
]);
grupo('verdura', 'salado', [
  ['jitomate','Jitomate',18,0.9,100,'1 pieza','tomate|tomatillo','','Pica el jitomate en cubitos y conserva su jugo.'],
  ['cebolla','Cebolla',40,1.1,30,'¼ de pieza','','','Filetea la cebolla y ásala hasta que se suavice.'],
  ['nopal','Nopal',16,1.3,100,'1 penca','','','Asa el nopal limpio hasta que cambie a verde olivo y córtalo en tiras.'],
  ['pepino','Pepino',15,0.7,120,'½ pieza','','','Parte el pepino en medias lunas delgadas.'],
  ['lechuga','Lechuga',15,1.4,60,'','orejona','','Lava y desinfecta la lechuga, sécala y córtala en tiras.'],
  ['espinaca','Espinaca',23,2.9,70,'','','','Saltea la espinaca lavada hasta que reduzca su volumen.'],
  ['zanahoria','Zanahoria',41,0.9,80,'1 pieza','','','Pela la zanahoria y rállala finamente.'],
  ['calabacita','Calabacita',17,1.2,120,'1 pieza','calabaza','','Corta la calabacita en medias lunas y ásalas hasta que estén suaves.'],
  ['champinon','Champiñón',22,3.1,100,'','hongo','','Rebana los champiñones y saltéalos hasta que se evapore su jugo.'],
  ['brocoli','Brócoli',34,2.8,100,'','','','Cuece el brócoli en ramitos al vapor hasta que esté tierno.'],
  ['col','Col',25,1.3,80,'','repollo','','Rebana la col limpia en tiras muy finas.'],
  ['pimiento','Pimiento',31,1,80,'','morron','','Quita las semillas del pimiento y asa la pulpa en tiras.'],
  ['jicama','Jícama',38,0.7,130,'','','','Pela la jícama y córtala en bastones.'],
]);
grupo('fruta', 'dulce', [
  ['platano','Plátano',89,1.1,110,'1 pieza','banana|banano','','Pela el plátano y córtalo en rodajas.'],
  ['manzana','Manzana',52,0.3,150,'1 pieza','','','Retira el corazón de la manzana y corta la pulpa en gajos.'],
  ['fresa','Fresa',32,0.7,120,'','','','Lava y desinfecta las fresas, quita las hojas y rebánalas.'],
  ['papaya','Papaya',43,0.5,150,'','','','Quita las semillas de la papaya y corta la pulpa en cubos.'],
  ['mango','Mango',60,0.8,150,'','','','Corta los cachetes del mango y saca la pulpa en cubitos.'],
  ['guayaba','Guayaba',68,2.6,100,'','','','Rebana la guayaba y retira las semillas duras.'],
  ['pina','Piña',50,0.5,140,'','','','Quita el centro de la piña y pica la pulpa.'],
  ['naranja','Naranja',47,0.9,140,'1 pieza','','','Pela la naranja y separa los gajos.'],
  ['sandia','Sandía',30,0.6,180,'','','','Corta la sandía en dados y retira las semillas.'],
  ['uva','Uva',69,0.7,100,'','','','Lava las uvas y pártelas a la mitad.'],
]);
grupo('grasa', 'ambos', [
  ['cacahuate','Cacahuate',567,26,20,'','mani|cacahuete','cacahuate','Trocea los cacahuates tostados y espárcelos encima.'],
  ['nuez','Nuez',654,15,15,'','','cacahuate','Pica la nuez y repártela al servir.'],
  ['almendra','Almendra',579,21,20,'','','cacahuate','Rebana las almendras y tuéstalas en el comal antes de servir.'],
  ['pistache','Pistache',562,20,20,'','pistacho','cacahuate','Quita la cáscara de los pistaches y pícalos para decorar.'],
  ['avellana','Avellana',628,15,15,'','','cacahuate','Tuesta las avellanas y trocéalas sobre el plato.'],
  ['pepita','Pepita',559,30,20,'','semilla de calabaza','','Tuesta las pepitas en el comal y agrégalas al final.'],
  ['chia','Chía',486,17,10,'','','','Hidrata la chía en agua durante 15 minutos y añádela a cucharaditas.'],
]);
grupo('grasa', 'salado', [
  ['aguacate','Aguacate',160,2,60,'½ pieza','palta','','Rebana la pulpa del aguacate justo antes de servir.'],
  ['aceite','Aceite',884,0,5,'1 cucharadita','','','Rocía el aceite en un hilo fino al servir.'],
]);
grupo('condimento', 'salado', [
  ['limon','Limón',29,1,20,'1 pieza','','','Exprime el limón sobre el plato y retira las semillas.'],
  ['chile','Chile',40,2,10,'1 pieza','serrano|jalapeno|chipotle|pasilla|piquin','','Retira las semillas del chile, pícalo y agrégalo al gusto.'],
  ['cilantro','Cilantro',23,2,5,'','','','Desinfecta el cilantro, pícalo y espolvoréalo encima.'],
  ['ajo','Ajo',149,6,4,'1 diente','','','Asa el ajo, machácalo y mézclalo con el resto.'],
  ['salsa','Salsa mexicana',35,1,30,'2 cucharadas','pico de gallo','','Añade la salsa a cucharadas al servir.'],
]);
grupo('condimento', 'dulce', [
  ['canela','Canela',247,4,1,'1 pizca','','','Espolvorea la canela molida al final.'],
  ['miel','Miel',304,0,7,'1 cucharadita','','','Reparte la miel en un hilo fino.'],
  ['cacao','Cacao',228,20,5,'1 cucharadita','chocolate','','Pasa el cacao por un colador fino sobre la porción.'],
]);

export const DESPENSA_COMUN = ['huevo','pollo','atun','frijol','queso','leche','yogur','tortilla',
  'arroz','pan','avena','jitomate','cebolla','platano','manzana','aguacate'];

export const GUSTOS = [
  ['tacos','Tacos','taco'], ['huevo','Huevo','huevo|omelette'], ['pollo','Pollo','pollo|pechuga'],
  ['atun','Atún','atun'], ['licuados','Licuados','licuado|batido'], ['avena','Avena','avena'],
  ['quesadillas','Quesadillas','quesadilla'], ['ensaladas','Ensaladas','ensalada'],
  ['sopas','Sopas','sopa|caldo'], ['fruta','Fruta','fruta|' + INGREDIENTES.filter(i => i.rol === 'fruta').map(i => i.claves[0]).join('|')],
  ['botana','Botana con chile','chile|piquin|jicama'], ['frijoles','Frijoles','frijol|enfrijolada'],
].map(([id, nombre, claves]) => ({ id, nombre, claves: claves.split('|') }));
