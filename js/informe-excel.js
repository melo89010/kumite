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

    maximo = Math.ceil(maximo * 1.15);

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
    const id = libro.addImage({
      base64: imagen,
      extension: 'png'
    });

    hoja.addImage(id, {
      tl: { col: 0, row: fila },
      ext: {
        width: 740,
        height: 266
      }
    });
  }

  async function exportarExcel() {
    if (typeof ExcelJS === 'undefined') {
      alert('No se pudo cargar ExcelJS. Revisa tu conexión a internet.');
      return;
    }

    // Usa los mismos filtros del historial de la web.
    const registros = registrosFiltrados()
      .slice()
      .sort((a, b) => {
        const fechaA = fechaRegistro(a);
        const fechaB = fechaRegistro(b);

        return (fechaA?.getTime() || 0) -
               (fechaB?.getTime() || 0);
      });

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

      // ======================================
      // HOJA 1 — RESUMEN
      // ======================================

      const resumen = libro.addWorksheet('Resumen');

      for (let i = 1; i <= 8; i++) {
        resumen.getColumn(i).width = 15;
      }

      resumen.mergeCells('A1:H2');

      const titulo = resumen.getCell('A1');

      titulo.value = 'REACCIÓN KUMITE · INFORME';
      titulo.font = {
        size: 20,
        bold: true,
        color: { argb: colores.blanco }
      };

      titulo.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: colores.fondo }
      };

      titulo.alignment = {
        vertical: 'middle',
        horizontal: 'center'
      };

      resumen.mergeCells('A3:H3');

      resumen.getCell('A3').value =
        'Generado: ' + new Date().toLocaleString('es-CO');

      const promedios = registros
        .map(r => numero(r.prom))
        .filter(v => v != null);

      const mejores = registros
        .map(r => numero(r.mejor))
        .filter(v => v != null);

      const erroresTotales = registros.reduce(
        (suma, r) => suma + (numero(r.errores) || 0),
        0
      );

      const media = promedios.length
        ? Math.round(
            promedios.reduce((a, b) => a + b, 0) /
            promedios.length
          )
        : null;

      const mejor = mejores.length
        ? Math.min(...mejores)
        : null;

      resumen.getCell('A5').value = 'Sesiones';
      resumen.getCell('C5').value = 'Media sesiones';
      resumen.getCell('E5').value = 'Mejor tiempo';
      resumen.getCell('G5').value = 'Errores';

      resumen.getCell('A6').value = registros.length;
      resumen.getCell('C6').value = media;
      resumen.getCell('E6').value = mejor;
      resumen.getCell('G6').value = erroresTotales;

      for (const celda of ['A6', 'C6', 'E6', 'G6']) {
        resumen.getCell(celda).font = {
          size: 16,
          bold: true,
          color: { argb: colores.azul }
        };
      }

      // La gráfica muestra las últimas 12 sesiones filtradas.
      const recientes = registros.slice(-12);

      const etiquetas = recientes.map(
        (_, i) => 'S' + (registros.length - recientes.length + i + 1)
      );

      const graficaTiempos = crearGrafica(
        'Evolución de tiempos (ms)',
        [
          {
            nombre: 'Promedio',
            color: '#3674dc',
            valores: recientes.map(r => numero(r.prom))
          },
          {
            nombre: 'Mejor',
            color: '#d7b477',
            valores: recientes.map(r => numero(r.mejor))
          }
        ],
        etiquetas
      );

      insertarGrafica(
        libro,
        resumen,
        graficaTiempos,
        8
      );

      const graficaErrores = crearGrafica(
        'Errores por sesión',
        [
          {
            nombre: 'Errores',
            color: '#cf3639',
            valores: recientes.map(r => numero(r.errores) || 0)
          }
        ],
        etiquetas,
        true
      );

      insertarGrafica(
        libro,
        resumen,
        graficaErrores,
        24
      );

      // ======================================
      // HOJA 2 — HISTORIAL
      // ======================================

      const hoja = libro.addWorksheet('Historial');

      hoja.columns = [
        { header: 'Sesión', key: 'sesion', width: 12 },
        { header: 'Fecha', key: 'fecha', width: 26 },
        { header: 'Atleta', key: 'nombre', width: 25 },
        { header: 'Promedio (ms)', key: 'prom', width: 18 },
        { header: 'Mejor (ms)', key: 'mejor', width: 16 },
        { header: 'Errores', key: 'errores', width: 12 },
        { header: 'Intentos', key: 'intentos', width: 12 },
        { header: 'Amagues (%)', key: 'pct', width: 16 },
        { header: 'Límite (ms)', key: 'limite', width: 16 }
      ];

      encabezado(hoja.getRow(1));

      registros.forEach((r, i) => {
        const fila = hoja.addRow({
          sesion: i + 1,
          fecha: r.fecha || '',
          nombre: r.nombre || 'Sin nombre',
          prom: numero(r.prom),
          mejor: numero(r.mejor),
          errores: numero(r.errores),
          intentos: numero(r.intentos),
          pct: numero(r.pct),
          limite: numero(r.limite)
        });

        if (i % 2 === 0) {
          fila.eachCell(celda => {
            celda.fill = {
              type: 'pattern',
              pattern: 'solid',
              fgColor: { argb: colores.gris }
            };
          });
        }
      });

      hoja.views = [
        { state: 'frozen', ySplit: 1 }
      ];

      hoja.autoFilter = 'A1:I' + hoja.rowCount;

      // ======================================
      // HOJA 3 — DATOS PARA GRÁFICAS
      // ======================================

      const datos = libro.addWorksheet('Datos de evolución');

      datos.columns = [
        { header: 'Sesión', key: 'sesion', width: 14 },
        { header: 'Atleta', key: 'nombre', width: 25 },
        { header: 'Promedio (ms)', key: 'prom', width: 20 },
        { header: 'Mejor (ms)', key: 'mejor', width: 20 },
        { header: 'Errores', key: 'errores', width: 14 }
      ];

      encabezado(datos.getRow(1));

      registros.forEach((r, i) => {
        datos.addRow({
          sesion: i + 1,
          nombre: r.nombre || 'Sin nombre',
          prom: numero(r.prom),
          mejor: numero(r.mejor),
          errores: numero(r.errores) || 0
        });
      });

      datos.views = [
        { state: 'frozen', ySplit: 1 }
      ];

      // ======================================
      // DESCARGAR ARCHIVO XLSX
      // ======================================

      const buffer = await libro.xlsx.writeBuffer();

      const archivo = new Blob(
        [buffer],
        {
          type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        }
      );

      const url = URL.createObjectURL(archivo);
      const enlace = document.createElement('a');

      const fecha = new Date().toISOString().slice(0, 10);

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
