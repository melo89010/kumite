// ==========================================
// REACCIÓN KUMITE
// Exportación de informes Excel
// ==========================================

(() => {
  const boton = document.getElementById('csv');

  const colores = {
    fondo: 'FF1A1E25',
    rojo: 'FFCF3639',
    azul: 'FF3674DC',
    dorado: 'FFD7B477',
    blanco: 'FFF5F2EB',
    gris: 'FFE8EBF0'
  };

  function encabezado(fila) {
    fila.height = 28;

    fila.eachCell(celda => {
      celda.font = {
        bold: true,
        color: { argb: colores.blanco }
      };

      celda.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: colores.fondo }
      };

      celda.alignment = {
        vertical: 'middle',
        horizontal: 'center'
      };
    });
  }

  function numero(valor) {
    if (valor == null || valor === '') {
      return null;
    }

    const n = Number(valor);

    return Number.isFinite(n) ? n : null;
  }

  // Crea una gráfica como imagen PNG.
  function crearGrafica(titulo, series, etiquetas, barras = false) {
    const canvas = document.createElement('canvas');

    canvas.width = 1000;
    canvas.height = 360;

    const ctx = canvas.getContext('2d');

    const izquierda = 65;
    const derecha = 970;
    const arriba = 75;
    const abajo = 305;

    ctx.fillStyle = '#1a1e25';
    ctx.fillRect(0, 0, 1000, 360);

    ctx.fillStyle = '#f5f2eb';
    ctx.font = 'bold 25px Arial';
    ctx.fillText(titulo, 25, 35);

    let maximo = 1;

    for (const serie of series) {
      for (const valor of serie.valores) {
        if (valor != null) {
          maximo = Math.max(maximo, valor);
        }
      }
    }

    // En los conteos (barras) el eje usa solo números enteros.
    maximo = barras
      ? Math.ceil(maximo / 4) * 4
      : Math.ceil(maximo * 1.15 / 100) * 100;

    const cantidad = etiquetas.length;
    const espacio = (derecha - izquierda) / cantidad;

    const x = i => izquierda + espacio * (i + 0.5);

    const y = valor =>
      abajo - valor / maximo * (abajo - arriba);

    // Líneas del eje vertical.
    ctx.font = '15px Arial';
    ctx.textAlign = 'right';

    for (let i = 0; i <= 4; i++) {
      const valor = maximo * i / 4;
      const posicion = y(valor);

      ctx.strokeStyle = '#414651';
      ctx.beginPath();
      ctx.moveTo(izquierda, posicion);
      ctx.lineTo(derecha, posicion);
      ctx.stroke();

      ctx.fillStyle = '#b0b5bf';
      ctx.fillText(
        String(Math.round(valor * 10) / 10),
        izquierda - 8,
        posicion + 5
      );
    }

    // Dibujar cada serie.
    for (const serie of series) {
      ctx.strokeStyle = serie.color;
      ctx.fillStyle = serie.color;
      ctx.lineWidth = 3;

      if (barras) {
        serie.valores.forEach((valor, i) => {
          if (valor == null) return;

          const ancho = espacio * 0.58;

          ctx.fillRect(
            x(i) - ancho / 2,
            y(valor),
            ancho,
            abajo - y(valor)
          );
        });
      } else {
        ctx.beginPath();

        let anterior = false;

        serie.valores.forEach((valor, i) => {
          if (valor == null) {
            anterior = false;
            return;
          }

          if (anterior) {
            ctx.lineTo(x(i), y(valor));
          } else {
            ctx.moveTo(x(i), y(valor));
          }

          anterior = true;
        });

        ctx.stroke();

        serie.valores.forEach((valor, i) => {
          if (valor == null) return;

          ctx.beginPath();
          ctx.arc(x(i), y(valor), 4, 0, Math.PI * 2);
          ctx.fill();
        });
      }
    }

    // Etiquetas de sesiones.
    ctx.fillStyle = '#b0b5bf';
    ctx.textAlign = 'center';
    ctx.font = '14px Arial';

    const salto = Math.max(1, Math.ceil(cantidad / 15));

    etiquetas.forEach((etiqueta, i) => {
      if (i % salto === 0) {
        ctx.fillText(etiqueta, x(i), abajo + 23);
      }
    });

    // Leyenda.
    ctx.textAlign = 'left';
    ctx.font = '15px Arial';

    let posicion = 25;

    for (const serie of series) {
      ctx.fillStyle = serie.color;
      ctx.fillRect(posicion, 48, 12, 12);

      ctx.fillStyle = '#f5f2eb';
      ctx.fillText(serie.nombre, posicion + 18, 59);

      posicion += ctx.measureText(serie.nombre).width + 45;
    }

    return canvas.toDataURL('image/png');
  }

  function insertarGrafica(libro, hoja, imagen, fila) {
    const id = libro.addImage({ base64: imagen, extension: 'png' });

    hoja.addImage(id, {
      tl: { col: 0, row: fila },
      ext: { width: 740, height: 266 }
    });
  }

  const borde = { style: 'thin', color: { argb: 'FFC9CED8' } };
  const bordes = { top: borde, left: borde, bottom: borde, right: borde };

  function relleno(color) {
    return { type: 'pattern', pattern: 'solid', fgColor: { argb: color } };
  }

  function escribir(hoja, rango, valor, estilo = {}) {
    if (rango.includes(':')) hoja.mergeCells(rango);

    const celda = hoja.getCell(rango.split(':')[0]);
    celda.value = valor;
    celda.font = { name: 'Arial', size: 11, ...estilo.font };
    celda.alignment = {
      vertical: 'middle',
      horizontal: 'center',
      wrapText: true,
      ...estilo.alignment
    };

    if (estilo.fill) celda.fill = relleno(estilo.fill);
    if (estilo.numFmt) celda.numFmt = estilo.numFmt;
    if (estilo.border) celda.border = estilo.border;
  }

  // Horizontal y ajustado al ancho de una página.
  function paraImprimir(hoja) {
    hoja.pageSetup = {
      paperSize: 1,
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      horizontalCentered: true,
      margins: {
        left: 0.4, right: 0.4, top: 0.5,
        bottom: 0.5, header: 0.2, footer: 0.2
      }
    };
  }

  function titular(hoja, texto) {
    escribir(hoja, 'A1:H2', texto, {
      font: { size: 20, bold: true, color: { argb: colores.blanco } },
      fill: colores.fondo
    });
  }

  const dos = n => String(n).padStart(2, '0');

  function fechaCorta(registro) {
    const f = fechaRegistro(registro);
    if (!f) return '';
    return `${dos(f.getDate())}/${dos(f.getMonth() + 1)} ${dos(f.getHours())}:${dos(f.getMinutes())}`;
  }

  const tipoSerie = r =>
    numero(r.pct) > 0 ? 'Con amagues' : 'Sin amagues';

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
    const valores = lista.map(r => numero(r.mejor)).filter(v => v != null);
    return valores.length ? Math.min(...valores) : null;
  }

  // Compara la primera mitad de las sesiones con la segunda.
  function tendencia(lista) {
    const validas = lista.filter(r => numero(r.prom) != null);
    if (validas.length < 4) return 'Faltan sesiones';

    const mitad = Math.floor(validas.length / 2);
    const cambio =
      promedioPonderado(validas.slice(-mitad)) -
      promedioPonderado(validas.slice(0, mitad));

    if (Math.abs(cambio) < 15) return 'Se mantiene';

    return cambio < 0
      ? `Mejora: ${-cambio} ms más rápido`
      : `Baja: ${cambio} ms más lento`;
  }

  // Un grupo por atleta y tipo de serie, para no mezclar lo que no se compara.
  function agrupar(registros) {
    const grupos = new Map();

    for (const r of registros) {
      const nombre = r.nombre || 'Sin nombre';
      const tipo = tipoSerie(r);
      const llave = clave(nombre) + '|' + tipo;

      if (!grupos.has(llave)) grupos.set(llave, { nombre, tipo, lista: [] });
      grupos.get(llave).lista.push(r);
    }

    return [...grupos.values()].sort(
      (a, b) =>
        a.nombre.localeCompare(b.nombre, 'es') ||
        a.tipo.localeCompare(b.tipo)
    );
  }

  function hojaResumen(libro, registros, grupos) {
    const hoja = libro.addWorksheet('Resumen');
    paraImprimir(hoja);

    [24, 16, 11, 13, 13, 15, 17, 17].forEach((ancho, i) => {
      hoja.getColumn(i + 1).width = ancho;
    });

    titular(hoja, 'REACCIÓN KUMITE · INFORME');
    escribir(hoja, 'A3:H3', 'Generado: ' + new Date().toLocaleString('es-CO'), {
      font: { color: { argb: 'FF6B7280' } }
    });

    const errores = registros.reduce(
      (suma, r) => suma + (numero(r.errores) || 0), 0
    );

    const tarjetas = [
      ['A', 'B', 'Sesiones', registros.length, '0'],
      ['C', 'D', 'Respuestas correctas', porcentaje(registros), '0%'],
      ['E', 'F', 'Mejor tiempo', mejorTiempo(registros), '0 "ms"'],
      ['G', 'H', 'Errores', errores, '0']
    ];

    for (const [de, a, etiqueta, valor, formato] of tarjetas) {
      escribir(hoja, `${de}5:${a}5`, etiqueta, {
        font: { bold: true, color: { argb: colores.dorado } },
        fill: colores.fondo
      });
      escribir(hoja, `${de}6:${a}6`, valor ?? '—', {
        font: { size: 24, bold: true, color: { argb: colores.azul } },
        fill: colores.gris,
        numFmt: formato
      });
    }

    hoja.getRow(5).height = 22;
    hoja.getRow(6).height = 40;

    escribir(hoja, 'A8:H8', 'Resumen por atleta', {
      font: { size: 14, bold: true },
      alignment: { horizontal: 'left' }
    });

    const titulos = [
      'Atleta', 'Tipo de serie', 'Sesiones', '% correctas',
      'Mejor (ms)', 'Promedio (ms)', 'Evolución'
    ];
    const columnas = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];

    titulos.forEach((texto, i) => {
      const rango = i === 6 ? 'G9:H9' : columnas[i] + '9';
      escribir(hoja, rango, texto, {
        font: { bold: true, color: { argb: colores.blanco } },
        fill: colores.fondo
      });
    });

    hoja.getRow(9).height = 26;

    let fila = 10;

    for (const g of grupos) {
      const valores = [
        g.nombre, g.tipo, g.lista.length, porcentaje(g.lista),
        mejorTiempo(g.lista), promedioPonderado(g.lista), tendencia(g.lista)
      ];

      valores.forEach((valor, i) => {
        const rango = i === 6 ? `G${fila}:H${fila}` : columnas[i] + fila;
        escribir(hoja, rango, valor ?? '—', {
          border: bordes,
          numFmt: i === 3 ? '0%' : undefined
        });
      });

      hoja.getRow(fila).height = 30;
      fila++;
    }

    escribir(
      hoja,
      `A${fila + 1}:H${fila + 2}`,
      'El promedio da el mismo peso a cada toque. La evolución compara la primera mitad de las sesiones con la segunda y necesita al menos 4.',
      { font: { size: 9, color: { argb: 'FF6B7280' } } }
    );
  }

  function hojaGraficas(libro, grupos) {
    const conDatos = grupos.filter(g => g.lista.length >= 2);
    if (!conDatos.length) return;

    const hoja = libro.addWorksheet('Gráficas');
    paraImprimir(hoja);

    for (let i = 1; i <= 8; i++) hoja.getColumn(i).width = 14;

    let fila = 0;

    conDatos.forEach((g, indice) => {
      const recientes = g.lista.slice(-12);
      const etiquetas = recientes.map(fechaCorta);

      escribir(hoja, `A${fila + 1}:H${fila + 1}`, `${g.nombre} · ${g.tipo}`, {
        font: { size: 14, bold: true, color: { argb: colores.blanco } },
        fill: colores.fondo
      });

      insertarGrafica(libro, hoja, crearGrafica(
        'Tiempos de reacción (ms)',
        [
          { nombre: 'Promedio', color: '#3674dc', valores: recientes.map(r => numero(r.prom)) },
          { nombre: 'Mejor', color: '#d7b477', valores: recientes.map(r => numero(r.mejor)) }
        ],
        etiquetas
      ), fila + 2);

      insertarGrafica(libro, hoja, crearGrafica(
        'Errores por sesión',
        [{ nombre: 'Errores', color: '#cf3639', valores: recientes.map(r => numero(r.errores) || 0) }],
        etiquetas,
        true
      ), fila + 17);

      fila += 32;

      // Cada atleta empieza en una página nueva.
      if (indice < conDatos.length - 1) hoja.getRow(fila).addPageBreak();
    });
  }

  function hojaHistorial(libro, registros) {
    const hoja = libro.addWorksheet('Historial');
    paraImprimir(hoja);
    hoja.pageSetup.printTitlesRow = '1:1';

    hoja.columns = [
      { header: 'Sesión', key: 'sesion', width: 9 },
      { header: 'Fecha', key: 'fecha', width: 25 },
      { header: 'Atleta', key: 'nombre', width: 24 },
      { header: 'Tipo de serie', key: 'tipo', width: 16 },
      { header: 'Intentos', key: 'intentos', width: 11 },
      { header: 'Correctas', key: 'bien', width: 12 },
      { header: '% correctas', key: 'porc', width: 14 },
      { header: 'Errores', key: 'errores', width: 10 },
      { header: 'Promedio (ms)', key: 'prom', width: 16 },
      { header: 'Mejor (ms)', key: 'mejor', width: 13 },
      { header: 'Amagues (%)', key: 'pct', width: 14 },
      { header: 'Límite (ms)', key: 'limite', width: 13 }
    ];

    encabezado(hoja.getRow(1));

    registros.forEach((r, i) => {
      const fila = hoja.addRow({
        sesion: i + 1,
        fecha: r.fecha || '',
        nombre: r.nombre || 'Sin nombre',
        tipo: tipoSerie(r),
        intentos: numero(r.intentos),
        bien: correctas(r),
        porc: porcentaje([r]),
        errores: numero(r.errores),
        prom: numero(r.prom),
        mejor: numero(r.mejor),
        pct: numero(r.pct),
        limite: numero(r.limite)
      });

      fila.eachCell({ includeEmpty: true }, celda => {
        celda.font = { name: 'Arial', size: 11 };
        celda.alignment = { horizontal: 'center' };
        celda.border = bordes;
        if (i % 2 === 0) celda.fill = relleno(colores.gris);
      });

      fila.getCell('porc').numFmt = '0%';
    });

    hoja.views = [{ state: 'frozen', ySplit: 1 }];
    hoja.autoFilter = 'A1:L' + hoja.rowCount;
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
        (fechaRegistro(a)?.getTime() || 0) -
        (fechaRegistro(b)?.getTime() || 0)
      );

    if (!registros.length) {
      alert('No hay sesiones para exportar con estos filtros.');
      return;
    }

    boton.disabled = true;
    boton.textContent = 'Generando informe...';

    try {
      const libro = new ExcelJS.Workbook();

      libro.creator = 'Reacción Kumite';
      libro.created = new Date();

      const grupos = agrupar(registros);

      hojaResumen(libro, registros, grupos);
      hojaGraficas(libro, grupos);
      hojaHistorial(libro, registros);

      const buffer = await libro.xlsx.writeBuffer();

      const archivo = new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      });

      const url = URL.createObjectURL(archivo);
      const enlace = document.createElement('a');

      // Fecha del equipo, no la hora universal.
      const hoy = new Date();
      const fecha = `${hoy.getFullYear()}-${dos(hoy.getMonth() + 1)}-${dos(hoy.getDate())}`;

      enlace.href = url;
      enlace.download = 'Reaccion_Kumite_' + fecha + '.xlsx';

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
