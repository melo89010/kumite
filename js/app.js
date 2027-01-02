const $ = id => document.getElementById(id);

let total = 10;
let pct = 0;
let limite = 1500;

let puerto;
let escritor;

let demo = false;
let activa = false;
let ocupado = false;

let reloj;
let siguiente;
let generacion = 0;

let tiempos = [];
let errores = 0;
// Detalle de los errores de la serie en curso
let fallos = { FALSO: 0, LENTO: 0, CAYO: 0 };
let hechos = 0;

let historial = [];
let ajustes = {};

try {
  historial = JSON.parse(
    localStorage.getItem('kumite')
  ) || [];
} catch (e) {}

try {
  ajustes = JSON.parse(
    localStorage.getItem('kumite_ajustes')
  ) || {};
} catch (e) {}

const clave = n =>
  String(n || '').trim().toLowerCase();

const promedio = () =>
  tiempos.length
    ? Math.round(
        tiempos.reduce((a, b) => a + b, 0) /
        tiempos.length
      )
    : null;


// ==========================================
// ESTADO DE LA INTERFAZ
// ==========================================

function estado(texto, clase = '') {
  $('estado').textContent = texto;
  $('marcador').className = clase;
}

function conexion(texto, tipo) {
  $('conexion').textContent = texto;
  $('conexion').dataset.estado = tipo;
}

function botones() {
  const listo = !!escritor || demo;

  $('iniciar').disabled =
    !listo || activa || ocupado;

  $('parar').disabled = !activa;

  const campos = [
    'nombre',
    'intentos',
    'pct',
    'limite',
    'meta',
    'guardarAjustes',
    'cargarAjustes'
  ];

  for (const id of campos) {
    $(id).disabled = activa || ocupado;
  }

  $('conectar').disabled =
    !!escritor || activa || ocupado;

  $('demo').disabled =
    !!escritor || activa || ocupado;
}


// ==========================================
// CONFIGURACIÓN
// ==========================================

function ajuste(id) {
  const campo = $(id);

  let valor = Number(campo.value);

  if (
    campo.value === '' ||
    !Number.isFinite(valor)
  ) {
    valor = Number(campo.defaultValue);
  }

  valor = Math.round(valor);

  valor = Math.max(
    Number(campo.min),
    valor
  );

  valor = Math.min(
    Number(campo.max),
    valor
  );

  campo.value = valor;

  return valor;
}


// ==========================================
// ESTADÍSTICAS DE LA SERIE
// ==========================================

function pintar() {
  $('prom').textContent =
    promedio() ?? '—';

  $('mejor').textContent =
    tiempos.length
      ? Math.min(...tiempos)
      : '—';

  $('errores').textContent = errores;

  $('cuenta').textContent =
    `Intento ${hechos} / ${total}`;

  const porcentaje =
    total > 0
      ? hechos / total * 100
      : 0;

  $('barra').style.width =
    `${Math.min(100, porcentaje)}%`;

  const datos = tiempos.map((tiempo, i) => ({
    valor: tiempo,
    etiqueta: String(i + 1)
  }));

  pintarGrafica(
    'grafica',
    'vacioSerie',
    datos,
    true
  );
}


// ==========================================
// GRÁFICAS
// ==========================================

function pintarGrafica(
  id,
  vacioId,
  datos,
  tendencia = false
) {
  const svg = $(id);
  const vacio = $(vacioId);

  if (!datos.length) {
    svg.innerHTML = '';
    svg.setAttribute('hidden', '');
    vacio.hidden = false;
    return;
  }

  svg.removeAttribute('hidden');
  vacio.hidden = true;

  const ancho = 500;
  const alto = 220;

  const izquierda = 38;
  const derecha = 12;
  const arriba = 20;
  const abajo = 35;

  const base = alto - abajo;
  const altura = base - arriba;

  const maximo =
    Math.max(
      1,
      ...datos.map(d => d.valor)
    ) * 1.15;

  const espacio =
    (ancho - izquierda - derecha) /
    datos.length;

  const anchoBarra =
    Math.max(2, espacio * 0.62);

  let contenido = '';
  const puntos = [];

  // Líneas horizontales

  for (let i = 0; i <= 4; i++) {
    const y =
      base - altura * i / 4;

    const valor =
      Math.round(maximo * i / 4);

    contenido += `
      <line
        x1="${izquierda}"
        y1="${y}"
        x2="${ancho - derecha}"
        y2="${y}"
        stroke="#303640"
      />

      <text
        x="${izquierda - 5}"
        y="${y + 4}"
        text-anchor="end"
        fill="#aeb5c1"
        font-size="10"
      >${valor}</text>
    `;
  }

  // Barras y etiquetas

  datos.forEach((dato, i) => {
    const x =
      izquierda +
      espacio * i +
      (espacio - anchoBarra) / 2;

    const h =
      dato.valor / maximo * altura;

    const y = base - h;

    const centro =
      x + anchoBarra / 2;

    puntos.push(`${centro},${y}`);

    const color =
      id === 'progreso'
        ? '#3674dc'
        : i % 2
          ? '#3674dc'
          : '#cf3639';

    contenido += `
      <rect
        x="${x}"
        y="${y}"
        width="${anchoBarra}"
        height="${h}"
        rx="${Math.min(5, anchoBarra / 3)}"
        fill="${color}"
      />
    `;

    if (datos.length <= 20) {
      contenido += `
        <text
          x="${centro}"
          y="${y - 5}"
          text-anchor="middle"
          fill="#f5f2eb"
          font-size="10"
        >${dato.valor}</text>
      `;
    }

    if (
      datos.length <= 20 ||
      i % 5 === 0
    ) {
      contenido += `
        <text
          x="${centro}"
          y="${base + 17}"
          text-anchor="middle"
          fill="#aeb5c1"
          font-size="10"
        >${dato.etiqueta}</text>
      `;
    }
  });

  // Línea de tendencia

  if (tendencia && datos.length > 1) {
    contenido += `
      <polyline
        points="${puntos.join(' ')}"
        fill="none"
        stroke="#d7b477"
        stroke-width="2"
        stroke-linejoin="round"
        stroke-linecap="round"
      />
    `;
  }

  svg.innerHTML = contenido;
}


// ==========================================
// HISTORIAL
// ==========================================

function fechaRegistro(registro) {
  if (registro.ts) {
    const fecha =
      new Date(registro.ts);

    if (!isNaN(fecha.getTime())) {
      return fecha;
    }
  }

  const partes =
    String(registro.fecha).match(
      /(\d+)\/(\d+)\/(\d{4})/
    );

  if (!partes) return null;

  const fecha = new Date(
    Number(partes[3]),
    Number(partes[2]) - 1,
    Number(partes[1])
  );

  return isNaN(fecha.getTime())
    ? null
    : fecha;
}

function registrosFiltrados() {
  const nombre =
    clave($('filtroNombre').value);

  const desde = $('desde').value;
  const hasta = $('hasta').value;

  return historial.filter(registro => {
    if (
      nombre &&
      !clave(registro.nombre).includes(nombre)
    ) {
      return false;
    }

    const fecha =
      fechaRegistro(registro);

    if ((desde || hasta) && !fecha) {
      return false;
    }

    if (fecha) {
      const dia =
        fecha.getFullYear() + '-' +
        String(fecha.getMonth() + 1)
          .padStart(2, '0') + '-' +
        String(fecha.getDate())
          .padStart(2, '0');

      if (desde && dia < desde) {
        return false;
      }

      if (hasta && dia > hasta) {
        return false;
      }
    }

    return true;
  });
}

function pintarHistorial() {
  const registros =
    registrosFiltrados().slice().reverse();

  $('historial').replaceChildren();

  for (const registro of registros) {
    const fila =
      document.createElement('tr');

    const valores = [
      registro.fecha,
      registro.nombre,
      registro.prom ?? '—',
      registro.mejor ?? '—',
      registro.errores ?? 0,
      registro.intentos ?? '—'
    ];

    for (const valor of valores) {
      fila.insertCell().textContent = valor;
    }

    $('historial').appendChild(fila);
  }

  $('vacioHistorial').hidden =
    registros.length > 0;
}

function guardarHistorial() {
  try {
    localStorage.setItem(
      'kumite',
      JSON.stringify(historial)
    );
  } catch (e) {
    estado('No se pudo guardar el historial');
  }
}


// ==========================================
// PERFIL DEL ATLETA
// ==========================================

function semana(registro) {
  const fecha =
    fechaRegistro(registro);

  if (!fecha) return null;

  fecha.setHours(0, 0, 0, 0);

  fecha.setDate(
    fecha.getDate() -
    (fecha.getDay() + 6) % 7
  );

  return fecha.getTime();
}

function pintarFicha() {
  const nombres = new Map();

  for (const registro of historial) {
    if (registro.nombre) {
      nombres.set(
        clave(registro.nombre),
        registro.nombre
      );
    }
  }

  $('atletas').replaceChildren(
    ...[...nombres.values()].map(
      nombre => new Option(nombre, nombre)
    )
  );

  const nombre =
    clave($('nombre').value);

  const sesiones = historial.filter(
    registro =>
      clave(registro.nombre) === nombre
  );

  const marcas = sesiones
    .map(registro => registro.mejor)
    .filter(valor =>
      valor != null &&
      Number.isFinite(Number(valor))
    )
    .map(Number);

  $('recordInfo').textContent =
    nombre && marcas.length
      ? `Récord personal: ${Math.min(...marcas)} ms`
      : 'Récord personal: —';

  $('tituloFicha').textContent =
    nombre && sesiones.length
      ? `Progreso de ${sesiones[0].nombre}`
      : 'Progreso semanal';

  if (!nombre || !sesiones.length) {
    $('ficha').textContent =
      nombre
        ? 'Este atleta aún no tiene sesiones guardadas.'
        : 'Escribe o elige un nombre.';

    pintarGrafica(
      'progreso',
      'vacioProgreso',
      []
    );

    return;
  }

  $('ficha').textContent =
    `Series: ${sesiones.length} · Promedio semanal en ms`;

  const semanas = new Map();

  for (const registro of sesiones) {
    const inicio =
      semana(registro);

    if (
      inicio == null ||
      registro.prom == null
    ) {
      continue;
    }

    const grupo =
      semanas.get(inicio) || {
        suma: 0,
        n: 0
      };

    const peso =
      registro.aciertos || 1;

    grupo.suma +=
      Number(registro.prom) * peso;

    grupo.n += peso;

    semanas.set(inicio, grupo);
  }

  const datos = [...semanas]
    .sort((a, b) => a[0] - b[0])
    .slice(-10)
    .map(([inicio, grupo]) => {
      const fecha =
        new Date(inicio);

      return {
        valor: Math.round(
          grupo.suma / grupo.n
        ),
        etiqueta:
          `${fecha.getDate()}/${fecha.getMonth() + 1}`
      };
    });

  pintarGrafica(
    'progreso',
    'vacioProgreso',
    datos,
    true
  );
}


// ==========================================
// RESUMEN FINAL
// ==========================================

function mostrarResumen() {
  const media = promedio();

  const precision =
    hechos
      ? Math.round(
          (hechos - errores) /
          hechos * 100
        )
      : 0;

  let desviacion = null;

  if (tiempos.length > 1) {
    const mediaReal =
      tiempos.reduce(
        (a, b) => a + b,
        0
      ) / tiempos.length;

    const varianza =
      tiempos.reduce(
        (suma, tiempo) =>
          suma + Math.pow(
            tiempo - mediaReal,
            2
          ),
        0
      ) / tiempos.length;

    desviacion = Math.round(
      Math.sqrt(varianza)
    );
  }

  $('resumen').hidden = false;

  $('tituloResumen').textContent =
    demo
      ? 'Resumen de demostración'
      : 'Resumen de serie';

  $('precision').textContent =
    `${precision}%`;

  $('consistencia').textContent =
    desviacion == null
      ? '—'
      : `${desviacion} ms`;

  $('aciertos').textContent =
    `${tiempos.length}/${hechos}`;

  const meta =
    Number($('meta').value);

  if (meta > 0 && media != null) {
    $('avanceMeta').textContent =
      media <= meta
        ? `Meta alcanzada. Promedio ${meta - media} ms por debajo del objetivo.`
        : `Faltan ${media - meta} ms para alcanzar tu meta.`;
  } else {
    $('avanceMeta').textContent = '';
  }
}

function terminar() {
  activa = false;
  ocupado = false;

  clearTimeout(reloj);
  clearTimeout(siguiente);

  estado('Serie terminada');

  mostrarResumen();

  $('resFalsos').textContent = fallos.FALSO;
  $('resLentos').textContent = fallos.LENTO;
  $('resCaidas').textContent = fallos.CAYO;

  // Las sesiones demo no se guardan.

  if (!demo) {
    historial.push({
      fecha: new Date().toLocaleString('es-CO'),

      nombre:
        $('nombre').value.trim() ||
        'Sin nombre',

      prom: promedio(),

      mejor:
        tiempos.length
          ? Math.min(...tiempos)
          : null,

      errores: errores,

      falsos: fallos.FALSO,
      lentos: fallos.LENTO,
      caidas: fallos.CAYO,

      ts: Date.now(),

      aciertos: tiempos.length,

      intentos: total,

      pct: pct,

      limite: limite
    });

    guardarHistorial();
    pintarHistorial();
    pintarFicha();
  }

  botones();
}


// ==========================================
// COMUNICACIÓN CON ARDUINO
// ==========================================

function fallo(mensaje) {
  clearTimeout(reloj);
  clearTimeout(siguiente);

  generacion++;

  activa = false;
  ocupado = false;

  estado(mensaje);
  botones();
}

async function pedir() {
  if (!activa) return;

  ocupado = true;
  botones();

  estado('Retira el puño');

  $('tiempo').textContent = '---';

  if (demo) {
    simular();
    return;
  }

  if (!escritor) {
    fallo('Arduino desconectado');
    return;
  }

  clearTimeout(reloj);

  reloj = setTimeout(() => {
    fallo(
      'El Arduino no responde. Revisa la conexión.'
    );
  }, 15000);

  try {
    await escritor.write(
      new TextEncoder().encode(
        `G,${pct},${limite}\n`
      )
    );
  } catch (e) {
    fallo('Se perdió la conexión');
  }
}

function recibir(linea) {
  if (linea === 'LISTO') return;

  if (linea === 'GUARDIA') {
    if (activa) {
      estado('En guardia', 'guardia');
    }
    return;
  }

  if (linea === 'ATACA') {
    if (activa) {
      estado('¡Ataca!', 'ataca');
    }
    return;
  }

  if (linea === 'AMAGUE') {
    if (activa) {
      estado('Amague', 'amague');
    }
    return;
  }

  if (!ocupado) return;

  if (linea === 'ERR') {
    fallo(
      'El sensor detecta algo. Despéjalo y ajusta el tornillo'
    );
    return;
  }

  const [tipo, ms] =
    linea.split(',');

  const textos = {
    OK: '¡Bien!',
    FALSO: 'Salida en falso',
    LENTO: 'Muy lento',
    CAYO: 'Caíste en el amague',
    CONTROL: 'Buen control'
  };

  if (!Object.hasOwn(textos, tipo)) {
    return;
  }

  if (
    tipo === 'OK' &&
    !Number.isFinite(Number(ms))
  ) {
    return;
  }

  clearTimeout(reloj);

  ocupado = false;

  if (!activa) {
    botones();
    return;
  }

  hechos++;

  if (tipo === 'OK') {
    tiempos.push(Number(ms));

    $('tiempo').textContent = ms;
  }

  if (
    ['FALSO', 'LENTO', 'CAYO'].includes(tipo)
  ) {
    errores++;
    fallos[tipo]++;
  }

  estado(textos[tipo]);

  pintar();

  if (hechos >= total) {
    terminar();
  } else {
    siguiente = setTimeout(
      pedir,
      2000
    );
  }

  botones();
}


// ==========================================
// MODO DEMO
// ==========================================

function simular() {
  const turno = generacion;

  setTimeout(() => {
    if (
      activa &&
      demo &&
      turno === generacion
    ) {
      recibir('GUARDIA');
    }
  }, 300);

  setTimeout(() => {
    if (
      !activa ||
      !demo ||
      turno !== generacion
    ) {
      return;
    }

    const amague =
      Math.random() * 100 < pct;

    recibir(
      amague
        ? 'AMAGUE'
        : 'ATACA'
    );

    setTimeout(() => {
      if (
        !activa ||
        !demo ||
        turno !== generacion
      ) {
        return;
      }

      recibir(
        amague
          ? 'CONTROL'
          : 'OK,' + Math.round(
              250 + Math.random() * 300
            )
      );

    }, 500);

  }, 1500);
}


// ==========================================
// CONECTAR DISPOSITIVO
// ==========================================

$('conectar').onclick = async () => {
  if (!('serial' in navigator)) {
    estado(
      'Abre esta página en Chrome o Edge del computador'
    );
    return;
  }

  try {
    conexion(
      'Conectando...',
      'conectando'
    );

    puerto =
      await navigator.serial.requestPort();

    await puerto.open({
      baudRate: 9600
    });

  } catch (e) {
    conexion(
      'Sin conectar',
      'desconectado'
    );

    estado(
      'No se pudo conectar. Cierra el Serial Monitor y el IDE'
    );

    return;
  }

  demo = false;
  activa = false;
  ocupado = false;

  $('conectar').disabled = true;
  $('demo').disabled = true;

  estado('Conectando...');

  leer();

  // Espera al reinicio del Arduino.

  setTimeout(() => {
    if (!puerto?.writable) return;

    try {
      escritor =
        puerto.writable.getWriter();

      conexion(
        'Arduino conectado',
        'conectado'
      );

      estado('Listo');

      botones();

    } catch (e) {
      estado(
        'No se pudo abrir la comunicación'
      );

      botones();
    }

  }, 2000);
};

async function leer() {
  const lector =
    puerto.readable.getReader();

  const decodificador =
    new TextDecoder();

  let resto = '';

  try {
    while (true) {
      const { value, done } =
        await lector.read();

      if (done) break;

      const lineas = (
        resto +
        decodificador.decode(value, {
          stream: true
        })
      ).split('\n');

      resto = lineas.pop();

      lineas.forEach(
        linea => recibir(linea.trim())
      );
    }

  } catch (e) {}

  escritor = null;

  conexion(
    'Desconectado',
    'desconectado'
  );

  $('conectar').disabled = false;
  $('demo').disabled = false;

  fallo(
    'Arduino desconectado. Recarga la página'
  );
}


// ==========================================
// ACTIVAR DEMO
// ==========================================

$('demo').onclick = () => {
  demo = true;

  conexion(
    'Modo demo',
    'demo'
  );

  estado('Listo para demo');

  botones();
};


// ==========================================
// INICIAR SERIE
// ==========================================

$('iniciar').onclick = () => {
  if (activa || ocupado) return;

  clearTimeout(siguiente);
  clearTimeout(reloj);

  generacion++;

  total = ajuste('intentos');
  pct = ajuste('pct');
  limite = ajuste('limite');

  tiempos = [];
  errores = 0;
  hechos = 0;
  fallos = { FALSO: 0, LENTO: 0, CAYO: 0 };

  activa = true;

  $('resumen').hidden = true;

  pintar();
  pedir();
};


// ==========================================
// DETENER SERIE
// ==========================================

$('parar').onclick = () => {
  activa = false;

  generacion++;

  clearTimeout(siguiente);

  if (demo) {
    ocupado = false;
  }

  estado('Serie detenida');

  if (hechos > 0) {
    mostrarResumen();

    $('tituloResumen').textContent =
      'Resumen de serie interrumpida';
  }

  botones();
};


// ==========================================
// PANTALLA COMPLETA
// ==========================================

$('pantallaCompleta').onclick = async () => {
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else {
      await $('marcador').requestFullscreen();
    }

  } catch (e) {
    $('mensajeAjustes').textContent =
      'El navegador no permitió la pantalla completa.';
  }
};

document.addEventListener(
  'fullscreenchange',
  () => {
    $('pantallaCompleta').textContent =
      document.fullscreenElement
        ? 'Salir de pantalla completa'
        : 'Pantalla completa';
  }
);


// ==========================================
// GUARDAR AJUSTES DEL ATLETA
// ==========================================

$('guardarAjustes').onclick = () => {
  const nombre =
    clave($('nombre').value);

  if (!nombre) {
    $('mensajeAjustes').textContent =
      'Escribe el nombre del atleta.';

    return;
  }

  ajustes[nombre] = {
    intentos: ajuste('intentos'),
    pct: ajuste('pct'),
    limite: ajuste('limite'),
    meta: $('meta').value
  };

  try {
    localStorage.setItem(
      'kumite_ajustes',
      JSON.stringify(ajustes)
    );

    $('mensajeAjustes').textContent =
      'Ajustes guardados para este atleta.';

  } catch (e) {
    $('mensajeAjustes').textContent =
      'No se pudieron guardar los ajustes.';
  }
};


// ==========================================
// CARGAR AJUSTES DEL ATLETA
// ==========================================

$('cargarAjustes').onclick = () => {
  const nombre =
    clave($('nombre').value);

  const guardados =
    ajustes[nombre];

  if (!nombre || !guardados) {
    $('mensajeAjustes').textContent =
      'No hay ajustes guardados para este atleta.';

    return;
  }

  $('intentos').value =
    guardados.intentos;

  $('pct').value =
    guardados.pct;

  $('limite').value =
    guardados.limite;

  $('meta').value =
    guardados.meta || '';

  $('mensajeAjustes').textContent =
    'Ajustes recuperados.';
};


// ==========================================
// BUSCAR ATLETA
// ==========================================

$('nombre').oninput = () => {
  pintarFicha();

  $('mensajeAjustes').textContent = '';
};


// ==========================================
// FILTROS DEL HISTORIAL
// ==========================================

for (const id of [
  'filtroNombre',
  'desde',
  'hasta'
]) {
  $(id).addEventListener(
    'input',
    pintarHistorial
  );
}

$('limpiarFiltros').onclick = () => {
  $('filtroNombre').value = '';
  $('desde').value = '';
  $('hasta').value = '';

  pintarHistorial();
};


// ==========================================
// EXPORTAR CSV
// ==========================================

$('csv').onclick = () => {
  const celda = valor => {
    let texto =
      String(valor ?? '');

    if (/^[=+\-@]/.test(texto)) {
      texto = "'" + texto;
    }

    return '"' +
      texto.replace(/"/g, '""') +
      '"';
  };

  const filas = [
    [
      'Fecha',
      'Atleta',
      'Promedio ms',
      'Mejor ms',
      'Errores',
      'Intentos',
      'Amagues %',
      'Límite ms'
    ],

    ...registrosFiltrados().map(registro => [
      registro.fecha,
      registro.nombre,
      registro.prom,
      registro.mejor,
      registro.errores,
      registro.intentos,
      registro.pct,
      registro.limite
    ])
  ];

  const contenido =
    '\ufeff' +
    filas.map(
      fila => fila.map(celda).join(';')
    ).join('\r\n');

  const archivo = new Blob(
    [contenido],
    { type: 'text/csv;charset=utf-8' }
  );

  const url =
    URL.createObjectURL(archivo);

  const enlace =
    document.createElement('a');

  enlace.href = url;

  enlace.download =
    'reaction_kumite.csv';

  document.body.appendChild(enlace);

  enlace.click();

  enlace.remove();

  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
};


// ==========================================
// INICIAR LA APLICACIÓN
// ==========================================

pintar();
pintarHistorial();
pintarFicha();
botones();
