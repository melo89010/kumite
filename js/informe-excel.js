// ==========================================
// REACCIÓN KUMITE
// Exportación de informes Excel
// ==========================================

(() => {
  const boton = document.getElementById('csv');

  const C = {
    negro: 'FF101216', panel: 'FF1A1E25', rojo: 'FFCF3639', azul: 'FF3674DC',
    azulTexto: 'FF2457B0', dorado: 'FFD7B477', blanco: 'FFF5F2EB', puro: 'FFFFFFFF',
    gris: 'FFE9ECF2', suave: 'FFF1F3F7', texto: 'FF101216', tenue: 'FF4B5563',
    claro: 'FFAEB5C1', verde: 'FFCDEEDC', amarillo: 'FFFDEAB8', rosado: 'FFF8D0D1'
  };

  function numero(valor) {
    if (valor == null || valor === '') return null;
    const n = Number(valor);
    return Number.isFinite(n) ? n : null;
  }

  const dos = n => String(n).padStart(2, '0');
  const dia = f => `${dos(f.getDate())}/${dos(f.getMonth() + 1)}`;

  function fechaCorta(r, conHora = false) {
    const f = fechaRegistro(r);
    if (!f) return '';
    return conHora ? `${dia(f)} ${dos(f.getHours())}:${dos(f.getMinutes())}` : dia(f);
  }

  const nombreDe = r => r.nombre || 'Sin nombre';
  const tipoSerie = r => numero(r.pct) > 0 ? 'Con amagues' : 'Sin amagues';

  // Respuestas correctas: intentos sin error (incluye amagues bien leídos).
  function correctas(r) {
    const intentos = numero(r.intentos);
    const fallos = numero(r.errores);
    return intentos == null || fallos == null ? null : intentos - fallos;
  }

  function porcentaje(lista) {
    let bien = 0;
    let total = 0;
    for (const r of lista) {
      if (correctas(r) == null) continue;
      bien += correctas(r);
      total += numero(r.intentos);
    }
    return total ? bien / total : null;
  }

  // Promedio en el que cada toque pesa igual.
  function promedioPonderado(lista) {
    let suma = 0;
    let peso = 0;
    for (const r of lista) {
      const prom = numero(r.prom);
      if (prom == null) continue;
      const toques = numero(r.aciertos) || 1;
      suma += prom * toques;
      peso += toques;
    }
    return peso ? Math.round(suma / peso) : null;
  }

  function mejorTiempo(lista) {
    const v = lista.map(r => numero(r.mejor)).filter(x => x != null);
    return v.length ? Math.min(...v) : null;
  }

  // El valor del medio no se deja arrastrar por una serie rara.
  function mediana(v) {
    const o = [...v].sort((a, b) => a - b);
    const m = Math.floor(o.length / 2);
    return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2;
  }

  function tendencia(lista) {
    const v = lista.map(r => numero(r.prom)).filter(x => x != null);
    if (v.length < 6) return 'Faltan series';
    const mitad = Math.floor(v.length / 2);
    const cambio = mediana(v.slice(-mitad)) - mediana(v.slice(0, mitad));
    if (Math.abs(cambio) < 15) return '● Estable';
    return cambio < 0 ? '▲ Mejora' : '▼ Más lento';
  }

  const semaforo = p =>
    p == null ? { fondo: C.puro, texto: '—' }
      : p >= 0.8 ? { fondo: C.verde, texto: 'Bien' }
        : p >= 0.6 ? { fondo: C.amarillo, texto: 'Medio' }
          : { fondo: C.rosado, texto: 'Reforzar' };

  // Meta guardada por atleta con "Guardar ajustes".
  const metaDe = nombre => numero(ajustes[clave(nombre)]?.meta) || null;

  // Un grupo por atleta y tipo de serie, para no mezclar lo que no se compara.
  function agrupar(registros) {
    const grupos = new Map();
    for (const r of registros) {
      const llave = clave(nombreDe(r)) + '|' + tipoSerie(r);
      if (!grupos.has(llave)) {
        grupos.set(llave, { nombre: nombreDe(r), tipo: tipoSerie(r), lista: [] });
      }
      grupos.get(llave).lista.push(r);
    }
    return [...grupos.values()].sort(
      (a, b) => a.tipo.localeCompare(b.tipo) * -1 || a.nombre.localeCompare(b.nombre, 'es')
    );
  }

  const TIPOS_ERROR = [
    ['falsos', 'Salida en falso', 'esperar la señal antes de moverse'],
    ['lentos', 'Muy lento', 'trabajar la velocidad de salida (y revisar que el sensor detecte bien)'],
    ['caidas', 'Cayó en amague', 'trabajar la lectura del amague']
  ];

  // Solo cuentan las series que guardaron el tipo de error.
  function detalleErrores(lista) {
    const con = lista.filter(r => numero(r.falsos) != null);
    const cuentas = TIPOS_ERROR.map(([campo]) =>
      con.reduce((suma, r) => suma + (numero(r[campo]) || 0), 0)
    );
    return { series: con.length, cuentas, total: cuentas.reduce((a, b) => a + b, 0) };
  }

  function conclusiones(grupos) {
    const frases = [];
    for (const g of grupos) {
      const p = porcentaje(g.lista);
      const tipo = g.tipo.toLowerCase();
      if (g.lista.length >= 3 && p != null && p < 0.6) {
        frases.push(`${g.nombre} acierta el ${Math.round(p * 100)}% en series ${tipo}: trabajar control antes que velocidad.`);
      }
      const d = detalleErrores(g.lista);
      const mayor = Math.max(...d.cuentas);
      if (d.series >= 3 && mayor >= 3 && mayor / d.total >= 0.5) {
        const [, etiqueta, consejo] = TIPOS_ERROR[d.cuentas.indexOf(mayor)];
        frases.push(`${g.nombre}: su error más común en series ${tipo} es "${etiqueta}" (${mayor} de ${d.total}). Conviene ${consejo}.`);
      }
      const meta = metaDe(g.nombre);
      const ultimo = numero(g.lista[g.lista.length - 1].prom);
      if (meta && ultimo != null) {
        frases.push(ultimo <= meta
          ? `${g.nombre} alcanzó su meta de ${meta} ms en la última serie ${tipo}.`
          : `${g.nombre} está a ${ultimo - meta} ms de su meta en la última serie ${tipo}.`);
      }
      if (g.tipo === 'Con amagues' && g.lista.length >= 3) {
        const sin = grupos.find(x => x.tipo === 'Sin amagues' && clave(x.nombre) === clave(g.nombre));
        if (sin && sin.lista.length >= 3 && porcentaje(sin.lista) - p >= 0.1) {
          frases.push(`${g.nombre} acierta menos cuando hay amagues.`);
        }
      }
    }
    return frases.length
      ? frases.slice(0, 8)
      : ['Aún faltan series para sacar conclusiones.'];
  }

  // ---------- Celdas ----------

  const borde = { style: 'thin', color: { argb: 'FFC9CED8' } };
  const bordes = { top: borde, left: borde, bottom: borde, right: borde };
  const relleno = color => ({ type: 'pattern', pattern: 'solid', fgColor: { argb: color } });

  function escribir(hoja, rango, valor, estilo = {}) {
    if (rango.includes(':')) hoja.mergeCells(rango);
    const celda = hoja.getCell(rango.split(':')[0]);
    celda.value = valor;
    celda.font = {
      name: 'Arial', size: estilo.tam || 11, bold: !!estilo.negrita,
      color: { argb: estilo.color || C.texto }
    };
    celda.alignment = { vertical: 'middle', horizontal: estilo.lado || 'center', wrapText: true };
    if (estilo.fondo) celda.fill = relleno(estilo.fondo);
    if (estilo.formato) celda.numFmt = estilo.formato;
    if (estilo.borde) celda.border = estilo.borde;
  }

  function paraImprimir(hoja) {
    hoja.pageSetup = {
      paperSize: 1, orientation: 'landscape', fitToPage: true,
      fitToWidth: 1, fitToHeight: 0, horizontalCentered: true,
      margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 }
    };
  }

  // Franja roja, dorada y azul de la página.
  function franja(hoja, fila) {
    escribir(hoja, `A${fila}:D${fila}`, '', { fondo: C.rojo });
    escribir(hoja, `E${fila}:H${fila}`, '', { fondo: C.azul });
    hoja.getRow(fila).height = 5;
  }

  // Cuatro tarjetas de dos columnas cada una.
  function tarjetas(hoja, fila, lista) {
    [['A', 'B'], ['C', 'D'], ['E', 'F'], ['G', 'H']].forEach(([de, a], i) => {
      const t = lista[i];
      escribir(hoja, `${de}${fila}:${a}${fila}`, t.titulo, {
        fondo: C.gris, borde: { top: { style: 'thick', color: { argb: C.dorado } } }
      });
      escribir(hoja, `${de}${fila + 1}:${a}${fila + 1}`, t.valor ?? '—', {
        fondo: C.gris, tam: 24, negrita: true, color: C.azulTexto, formato: t.formato
      });
      escribir(hoja, `${de}${fila + 2}:${a}${fila + 2}`, t.nota || '', {
        fondo: C.gris, tam: 9, color: C.tenue
      });
    });
    hoja.getRow(fila).height = 22;
    hoja.getRow(fila + 1).height = 36;
  }

  function cabeceraTabla(hoja, fila, titulos) {
    titulos.forEach(([rango, texto]) => {
      escribir(hoja, rango.replace(/\d*(:|$)/g, fila + '$1'), texto, {
        fondo: C.panel, color: C.puro, negrita: true, tam: 10
      });
    });
    hoja.getRow(fila).height = 24;
  }

  // ---------- Gráficas ----------

  const ANCHO = 880;
  const ALTO = 270;
  const IZQ = 62;
  const DER = 854;
  const ARRIBA = 74;
  const BASE = 220;

  function lienzo(titulo, leyenda) {
    const canvas = document.createElement('canvas');
    canvas.width = ANCHO * 2;
    canvas.height = ALTO * 2;
    const ctx = canvas.getContext('2d');
    ctx.scale(2, 2);
    ctx.fillStyle = '#1a1e25';
    ctx.fillRect(0, 0, ANCHO, ALTO);
    ctx.fillStyle = '#d7b477';
    ctx.fillRect(0, 0, ANCHO, 4);
    rotulo(ctx, titulo, 20, 32, '#f5f2eb', 'bold 17px Arial', 'left');
    rotulo(ctx, leyenda, DER, 32, '#aeb5c1', '12px Arial', 'right');
    return { canvas, ctx };
  }

  function rotulo(ctx, texto, x, y, color = '#f5f2eb', fuente = '13px Arial', lado = 'center') {
    ctx.fillStyle = color;
    ctx.font = fuente;
    ctx.textAlign = lado;
    ctx.fillText(texto, x, y);
  }

  function linea(ctx, y, color, guiones = []) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.setLineDash(guiones);
    ctx.beginPath();
    ctx.moveTo(IZQ, y);
    ctx.lineTo(DER, y);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Con pocas series los puntos quedan agrupados al centro, no en los extremos.
  function posiciones(cantidad) {
    const paso = Math.min(180, (DER - IZQ) / cantidad);
    const inicio = (IZQ + DER) / 2 - paso * cantidad / 2;
    return { paso, x: i => inicio + paso * (i + 0.5) };
  }

  // Número de serie y fecha, para distinguir las del mismo día.
  function pie(ctx, r, i, x, primera) {
    rotulo(ctx, `Serie ${primera + i}`, x, BASE + 22, '#f5f2eb', 'bold 12px Arial');
    rotulo(ctx, fechaCorta(r), x, BASE + 38, '#aeb5c1', '11px Arial');
  }

  function graficaTiempos(lista, meta, primera) {
    const { canvas, ctx } = lienzo(
      'Tiempo promedio por serie',
      meta ? 'Más abajo es más rápido  ·  Línea dorada: meta' : 'Más abajo es más rápido'
    );
    const valores = lista.map(r => numero(r.prom));
    const todos = [...valores.filter(v => v != null), ...(meta ? [meta] : [])];

    // Escala con margen y en cientos, para no exagerar diferencias pequeñas.
    const min = todos.length ? Math.max(0, Math.floor(Math.min(...todos) / 100) * 100 - 100) : 0;
    const max = todos.length ? Math.ceil(Math.max(...todos) / 100) * 100 + 100 : 500;
    const y = v => BASE - (v - min) / (max - min) * (BASE - ARRIBA);

    for (let i = 0; i <= 4; i++) {
      const v = min + (max - min) * i / 4;
      linea(ctx, y(v), '#30363f');
      rotulo(ctx, `${Math.round(v)} ms`, IZQ - 8, y(v) + 4, '#8d95a3', '11px Arial', 'right');
    }

    if (meta) {
      linea(ctx, y(meta), '#d7b477', [7, 5]);
      rotulo(ctx, `Meta ${meta}`, DER, y(meta) - 6, '#d7b477', '11px Arial', 'right');
    }

    const { x } = posiciones(lista.length);
    const puntos = valores
      .map((v, i) => v == null ? null : { x: x(i), y: y(v), v })
      .filter(Boolean);

    if (puntos.length > 1) {
      const sombra = ctx.createLinearGradient(0, ARRIBA, 0, BASE);
      sombra.addColorStop(0, 'rgba(54,116,220,0.35)');
      sombra.addColorStop(1, 'rgba(54,116,220,0)');
      ctx.fillStyle = sombra;
      ctx.beginPath();
      ctx.moveTo(puntos[0].x, BASE);
      puntos.forEach(q => ctx.lineTo(q.x, q.y));
      ctx.lineTo(puntos[puntos.length - 1].x, BASE);
      ctx.fill();

      ctx.strokeStyle = '#5b92ea';
      ctx.lineWidth = 3;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      puntos.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y));
      ctx.stroke();
    }

    puntos.forEach(q => {
      ctx.fillStyle = '#1a1e25';
      ctx.strokeStyle = '#5b92ea';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(q.x, q.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      rotulo(ctx, `${q.v} ms`, q.x, q.y - 13, '#f5f2eb', 'bold 13px Arial');
    });

    lista.forEach((r, i) => pie(ctx, r, i, x(i), primera));
    return canvas.toDataURL('image/png');
  }

  function barra(ctx, x, y, ancho, alto, color) {
    const radio = Math.min(6, alto);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y + alto);
    ctx.lineTo(x, y + radio);
    ctx.quadraticCurveTo(x, y, x + radio, y);
    ctx.lineTo(x + ancho - radio, y);
    ctx.quadraticCurveTo(x + ancho, y, x + ancho, y + radio);
    ctx.lineTo(x + ancho, y + alto);
    ctx.fill();
  }

  function graficaAciertos(lista, primera) {
    const { canvas, ctx } = lienzo(
      'Respuestas correctas por serie',
      'Verde: 80% o más  ·  Amarillo: 60 a 79%  ·  Rojo: menos de 60%'
    );
    const y = p => BASE - p * (BASE - ARRIBA);

    for (const p of [0, 0.5, 1]) {
      linea(ctx, y(p), '#30363f');
      rotulo(ctx, `${p * 100}%`, IZQ - 8, y(p) + 4, '#8d95a3', '11px Arial', 'right');
    }

    const { x, paso } = posiciones(lista.length);
    const ancho = Math.min(52, paso * 0.55);

    lista.forEach((r, i) => {
      const p = porcentaje([r]);
      const izquierda = x(i) - ancho / 2;
      // Fondo hasta el 100% para comparar de un vistazo.
      barra(ctx, izquierda, ARRIBA, ancho, BASE - ARRIBA, '#262c35');
      if (p != null) {
        if (p > 0) {
          barra(ctx, izquierda, y(p), ancho, BASE - y(p),
            p >= 0.8 ? '#42c98b' : p >= 0.6 ? '#f2bd50' : '#cf3639');
        }
        rotulo(ctx, `${Math.round(p * 100)}%`, x(i), ARRIBA - 9, '#f5f2eb', 'bold 13px Arial');
      }
      pie(ctx, r, i, x(i), primera);
    });

    return canvas.toDataURL('image/png');
  }

  function insertar(libro, hoja, imagen, fila) {
    const id = libro.addImage({ base64: imagen, extension: 'png' });
    hoja.addImage(id, { tl: { col: 0, row: fila }, ext: { width: ANCHO, height: ALTO } });
  }

  // Logo dibujado en el navegador: no depende de cargar ningún archivo.
  function insertarLogo(libro, hoja) {
    const canvas = document.createElement('canvas');
    canvas.width = 352;
    canvas.height = 400;
    const ctx = canvas.getContext('2d');
    ctx.scale(2, 2);
    ctx.translate(-12, 0);

    const figura = (color, puntos) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      puntos.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.fill();
    };
    figura('#cf3639', [[104, 12], [38, 112], [88, 108], [70, 152], [100, 100], [104, 88]]);
    figura('#3674dc', [[96, 188], [162, 88], [112, 92], [130, 48], [100, 100], [96, 112]]);
    ctx.fillStyle = '#d7b477';
    ctx.beginPath();
    ctx.arc(100, 100, 10, 0, Math.PI * 2);
    ctx.fill();

    const id = libro.addImage({ base64: canvas.toDataURL('image/png'), extension: 'png' });
    hoja.addImage(id, { tl: { col: 7.15, row: 0.15 }, ext: { width: 84, height: 95 } });
  }

  // ---------- Hojas ----------

  function hojaResumen(libro, registros, grupos) {
    const hoja = libro.addWorksheet('Resumen', { views: [{ showGridLines: false }] });
    paraImprimir(hoja);
    hoja.pageSetup.fitToHeight = 1;
    [22, 12, 12, 12, 12, 12, 16, 16].forEach((a, i) => { hoja.getColumn(i + 1).width = a; });

    const desde = fechaRegistro(registros[0]);
    const hasta = fechaRegistro(registros[registros.length - 1]);
    const periodo = desde && hasta
      ? `Informe del ${desde.toLocaleDateString('es-CO')} al ${hasta.toLocaleDateString('es-CO')}`
      : 'Informe de entrenamiento';

    escribir(hoja, 'A1:H1', 'ENTRENAMIENTO DE KARATE', {
      fondo: C.negro, color: C.dorado, negrita: true, tam: 10, lado: 'left'
    });
    escribir(hoja, 'A2:H2', 'REACTION KUMITE', {
      fondo: C.negro, color: C.blanco, negrita: true, tam: 28, lado: 'left'
    });
    escribir(hoja, 'A3:H3', periodo, { fondo: C.negro, color: C.claro, lado: 'left' });
    hoja.getRow(1).height = 22;
    hoja.getRow(2).height = 42;
    hoja.getRow(3).height = 22;
    franja(hoja, 4);
    insertarLogo(libro, hoja);

    const atletas = new Set(registros.map(r => clave(nombreDe(r)))).size;
    tarjetas(hoja, 6, [
      { titulo: 'Atletas', valor: atletas },
      { titulo: 'Series', valor: registros.length },
      { titulo: 'Respuestas correctas', valor: porcentaje(registros), formato: '0%' },
      { titulo: 'Mejor tiempo', valor: mejorTiempo(registros), formato: '0 "ms"' }
    ]);

    let fila = 10;
    for (const tipo of ['Sin amagues', 'Con amagues']) {
      const deTipo = grupos.filter(g => g.tipo === tipo);
      if (!deTipo.length) continue;

      escribir(hoja, `A${fila}:H${fila}`, `Comparativo · series ${tipo.toLowerCase()}`, {
        tam: 13, negrita: true, lado: 'left'
      });
      hoja.getRow(fila).height = 24;
      fila++;
      cabeceraTabla(hoja, fila, [
        ['A', 'Atleta'], ['B', 'Series'], ['C:D', '% correctas'], ['E', 'Mejor'],
        ['F', 'Promedio'], ['G:H', 'Evolución']
      ]);
      fila++;

      for (const g of deTipo) {
        const p = porcentaje(g.lista);
        const s = semaforo(p);
        const base = { borde: bordes };
        escribir(hoja, `A${fila}`, g.nombre, base);
        escribir(hoja, `B${fila}`, g.lista.length, base);
        escribir(hoja, `C${fila}:D${fila}`,
          p == null ? '—' : `${Math.round(p * 100)}% · ${s.texto}`,
          { borde: bordes, fondo: s.fondo, negrita: true });
        escribir(hoja, `E${fila}`, mejorTiempo(g.lista) ?? '—', { borde: bordes, formato: '0 "ms"' });
        escribir(hoja, `F${fila}`, promedioPonderado(g.lista) ?? '—', { borde: bordes, formato: '0 "ms"' });
        escribir(hoja, `G${fila}:H${fila}`, tendencia(g.lista), base);
        hoja.getRow(fila).height = 22;
        fila++;
      }
      fila++;
    }

    const oscuro = { fondo: C.negro, lado: 'left' };
    escribir(hoja, `A${fila}:H${fila}`, 'PARA EL PRÓXIMO ENTRENAMIENTO', {
      ...oscuro, color: C.dorado, negrita: true
    });
    hoja.getRow(fila).height = 24;
    for (const frase of conclusiones(grupos)) {
      fila++;
      escribir(hoja, `A${fila}:H${fila}`, frase, { ...oscuro, color: C.blanco });
      hoja.getRow(fila).height = frase.length > 100 ? 32 : 22;
    }

    escribir(hoja, `A${fila + 2}:H${fila + 3}`,
      'Verde: 80% o más · Amarillo: 60 a 79% · Rojo: menos de 60%. La evolución necesita al menos 6 series del mismo tipo.',
      { tam: 9, color: C.tenue });
    hoja.getRow(fila + 2).height = 18;
    hoja.getRow(fila + 3).height = 18;
  }

  function hojasFicha(libro, grupos) {
    const usados = new Set(['resumen', 'historial']);

    for (const g of grupos) {
      const base = `${g.nombre} ${g.tipo === 'Con amagues' ? 'con am.' : 'sin am.'}`
        .replace(/[\[\]:*?\/\\']/g, ' ').slice(-31);
      let titulo = base;
      for (let n = 2; usados.has(titulo.toLowerCase()); n++) titulo = `${n} ${base}`.slice(0, 31);
      usados.add(titulo.toLowerCase());

      const hoja = libro.addWorksheet(titulo, { views: [{ showGridLines: false }] });
      paraImprimir(hoja);
      hoja.pageSetup.fitToHeight = 1;
      for (let i = 1; i <= 8; i++) hoja.getColumn(i).width = 15;

      const lista = g.lista;
      const ultima = lista[lista.length - 1];
      const previa = lista[lista.length - 2];
      const meta = metaDe(g.nombre);
      const prom = numero(ultima.prom);
      const antes = previa ? numero(previa.prom) : null;
      const p = porcentaje([ultima]);

      escribir(hoja, 'A1:H1', g.nombre, {
        fondo: C.negro, color: C.blanco, negrita: true, tam: 22, lado: 'left'
      });
      escribir(hoja, 'A2:H2', `Series ${g.tipo.toLowerCase()} · ${lista.length} ${lista.length === 1 ? 'serie' : 'series'}`, {
        fondo: C.negro, color: C.claro, lado: 'left'
      });
      hoja.getRow(1).height = 36;
      franja(hoja, 3);

      let cambio = 'Sin serie anterior';
      if (prom != null && antes != null) {
        cambio = prom === antes ? 'Igual que la anterior'
          : prom < antes ? `▲ ${antes - prom} ms más rápido` : `▼ ${prom - antes} ms más lento`;
      }

      tarjetas(hoja, 5, [
        { titulo: 'Récord personal', valor: mejorTiempo(lista), formato: '0 "ms"' },
        { titulo: 'Última serie', valor: prom, formato: '0 "ms"', nota: cambio },
        {
          titulo: 'Última: correctas', valor: p, formato: '0%',
          nota: previa && porcentaje([previa]) != null
            ? `Antes: ${Math.round(porcentaje([previa]) * 100)}%` : ''
        },
        meta
          ? {
              titulo: `Meta: ${meta} ms`,
              valor: prom == null ? '—' : prom <= meta ? 'Lograda' : `Faltan ${prom - meta}`,
              nota: 'Según la última serie'
            }
          : { titulo: 'Meta', valor: '—', nota: 'Sin meta guardada en este equipo' }
      ]);

      // Reparto de los errores por tipo
      const d = detalleErrores(lista);
      escribir(hoja, 'A9:B9', d.series
        ? `Errores (${d.series} ${d.series === 1 ? 'serie' : 'series'} con detalle)`
        : 'Errores: sin detalle todavía', { fondo: C.negro, color: C.dorado, negrita: true, tam: 10 });
      [['C9:D9'], ['E9:F9'], ['G9:H9']].forEach(([rango], i) => {
        escribir(hoja, rango,
          d.series ? `${TIPOS_ERROR[i][1]}: ${d.cuentas[i]}` : `${TIPOS_ERROR[i][1]}: —`,
          { fondo: C.gris, negrita: true, borde: bordes });
      });
      hoja.getRow(9).height = 30;

      const recientes = lista.slice(-10);
      const primera = lista.length - recientes.length + 1;
      insertar(libro, hoja, graficaTiempos(recientes, meta, primera), 10);
      insertar(libro, hoja, graficaAciertos(recientes, primera), 25);
    }
  }

  function hojaHistorial(libro, registros) {
    const hoja = libro.addWorksheet('Historial');
    paraImprimir(hoja);
    hoja.pageSetup.printTitlesRow = '1:1';

    hoja.columns = [
      { header: 'Fecha', key: 'fecha', width: 16 },
      { header: 'Atleta', key: 'nombre', width: 24 },
      { header: 'Tipo', key: 'tipo', width: 16 },
      { header: 'Correctas', key: 'bien', width: 13 },
      { header: '%', key: 'porc', width: 9 },
      { header: 'Errores', key: 'errores', width: 10 },
      { header: 'Salida en falso', key: 'falsos', width: 16 },
      { header: 'Muy lento', key: 'lentos', width: 12 },
      { header: 'Cayó en amague', key: 'caidas', width: 17 },
      { header: 'Promedio', key: 'prom', width: 13 },
      { header: 'Mejor', key: 'mejor', width: 13 },
      { header: 'Amagues (%)', key: 'pct', width: 14 },
      { header: 'Límite', key: 'limite', width: 12 }
    ];

    hoja.getRow(1).height = 28;
    hoja.getRow(1).eachCell(celda => {
      celda.font = { name: 'Arial', bold: true, color: { argb: C.puro } };
      celda.fill = relleno(C.negro);
      celda.alignment = { vertical: 'middle', horizontal: 'center' };
      celda.border = { bottom: { style: 'thick', color: { argb: C.dorado } } };
    });

    // Récord de cada atleta en cada tipo de serie.
    const records = new Map(
      agrupar(registros).map(g => [clave(g.nombre) + '|' + g.tipo, mejorTiempo(g.lista)])
    );

    [...registros].reverse().forEach((r, i) => {
      const p = porcentaje([r]);
      const mejor = numero(r.mejor);
      const fila = hoja.addRow({
        fecha: fechaCorta(r, true),
        nombre: nombreDe(r),
        tipo: tipoSerie(r),
        bien: correctas(r) == null ? null : `${correctas(r)} / ${r.intentos}`,
        porc: p,
        errores: numero(r.errores),
        falsos: numero(r.falsos),
        lentos: numero(r.lentos),
        caidas: numero(r.caidas),
        prom: numero(r.prom),
        mejor: mejor,
        pct: numero(r.pct),
        limite: numero(r.limite)
      });

      fila.eachCell({ includeEmpty: true }, celda => {
        celda.font = { name: 'Arial', size: 11 };
        celda.alignment = { vertical: 'middle', horizontal: 'center' };
        celda.border = bordes;
        if (i % 2 === 0) celda.fill = relleno(C.suave);
      });
      fila.height = 20;

      fila.getCell('porc').numFmt = '0%';
      if (p != null) {
        fila.getCell('porc').fill = relleno(semaforo(p).fondo);
        fila.getCell('porc').font = { name: 'Arial', bold: true };
      }
      fila.getCell('prom').numFmt = '0 "ms"';
      fila.getCell('limite').numFmt = '0 "ms"';
      fila.getCell('mejor').numFmt =
        mejor != null && mejor === records.get(clave(nombreDe(r)) + '|' + tipoSerie(r))
          ? '0 "ms ★"' : '0 "ms"';
    });

    hoja.views = [{ state: 'frozen', ySplit: 1 }];
    hoja.autoFilter = 'A1:M' + hoja.rowCount;
  }

  async function exportarExcel() {
    if (typeof ExcelJS === 'undefined') {
      alert('No se pudo cargar ExcelJS. Revisa tu conexión a internet.');
      return;
    }

    // Usa los mismos filtros del historial de la web.
    const registros = registrosFiltrados()
      .slice()
      .sort((a, b) =>
        (fechaRegistro(a)?.getTime() || 0) - (fechaRegistro(b)?.getTime() || 0)
      );

    if (!registros.length) {
      alert('No hay sesiones para exportar con estos filtros.');
      return;
    }

    boton.disabled = true;
    boton.textContent = 'Generando informe...';

    try {
      const libro = new ExcelJS.Workbook();
      libro.creator = 'Reaction Kumite';
      libro.created = new Date();

      const grupos = agrupar(registros);
      hojaResumen(libro, registros, grupos);
      hojasFicha(libro, grupos);
      hojaHistorial(libro, registros);

      const buffer = await libro.xlsx.writeBuffer();
      const url = URL.createObjectURL(new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      }));
      const enlace = document.createElement('a');

      // Fecha del equipo, no la hora universal.
      const hoy = new Date();
      enlace.href = url;
      enlace.download =
        `Reaction_Kumite_${hoy.getFullYear()}-${dos(hoy.getMonth() + 1)}-${dos(hoy.getDate())}.xlsx`;

      document.body.appendChild(enlace);
      enlace.click();
      enlace.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);

    } catch (error) {
      console.error(error);
      alert('No se pudo generar el informe Excel.');

    } finally {
      boton.disabled = false;
      boton.textContent = 'Exportar informe Excel';
    }
  }

  // Sustituye la exportación CSV anterior.
  boton.onclick = exportarExcel;
})();
