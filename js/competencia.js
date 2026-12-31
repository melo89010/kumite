// ==========================================
// REACCIÓN KUMITE · Modo competencia (aka vs ao)
// Debe cargarse después de app.js
// ==========================================

(() => {
  const panel = document.createElement('section');
  panel.className = 'panel';
  panel.innerHTML = `
    <div class="etiqueta">Competencia</div>
    <h2>Aka contra Ao</h2>
    <div class="comp-nombres">
      <div class="campo">
        <label for="compAka">Atleta AKA (rojo)</label>
        <input id="compAka" placeholder="Escribe un nombre" list="atletas" autocomplete="off">
      </div>
      <div class="campo">
        <label for="compAo">Atleta AO (azul)</label>
        <input id="compAo" placeholder="Escribe un nombre" list="atletas" autocomplete="off">
      </div>
    </div>
    <div class="fila">
      <button id="compIniciar">Iniciar competencia</button>
      <button id="compCancelar" disabled>Cancelar</button>
    </div>
    <small class="ayuda">Cada atleta hace una serie con los ajustes del panel. Gana quien tenga menos errores; si empatan, el mejor promedio.</small>
    <div id="compResultado" role="status"></div>
  `;
  document.querySelector('.graficas').before(panel);

  const turno = document.createElement('div');
  turno.id = 'turno';
  turno.hidden = true;
  $('marcador').prepend(turno);

  let comp = null;      // competencia en curso
  let lanzando = false; // true mientras este archivo pulsa "Iniciar serie"

  const boton = $('compIniciar');
  const aviso = texto => { $('compResultado').textContent = texto; };

  function cerrar(mensaje) {
    comp = null;
    turno.hidden = true;
    boton.textContent = 'Iniciar competencia';
    $('compCancelar').disabled = true;
    $('compAka').disabled = $('compAo').disabled = false;
    if (mensaje) aviso(mensaje);
  }

  function mostrarTurno() {
    const lado = comp.marcas.length ? 'ao' : 'aka';
    turno.className = lado;
    turno.textContent = `${lado.toUpperCase()} · ${comp.nombres[comp.marcas.length]}`;
    turno.hidden = false;
  }

  function lanzarTurno() {
    if ($('iniciar').disabled) {
      aviso('Primero conecta el dispositivo o activa el modo demo.');
      return false;
    }
    $('nombre').value = comp.nombres[comp.marcas.length];
    for (const id of ['intentos', 'pct', 'limite']) $(id).value = comp.ajustes[id];
    pintarFicha();
    mostrarTurno();
    boton.disabled = true;
    boton.textContent = 'Turno en curso';
    aviso(`Serie de ${turno.textContent} en curso.`);
    lanzando = true;
    $('iniciar').click();
    lanzando = false;
    return true;
  }

  boton.onclick = () => {
    if (activa || ocupado) return;

    if (!comp) {
      const nombres = [$('compAka').value.trim(), $('compAo').value.trim()];
      if (!nombres[0] || !nombres[1] || clave(nombres[0]) === clave(nombres[1])) {
        aviso('Escribe dos nombres distintos.');
        return;
      }
      comp = {
        nombres,
        marcas: [],
        ajustes: { intentos: ajuste('intentos'), pct: ajuste('pct'), limite: ajuste('limite') }
      };
      aviso('');
      if (!lanzarTurno()) { cerrar(); aviso('Primero conecta el dispositivo o activa el modo demo.'); return; }
      $('compCancelar').disabled = false;
      $('compAka').disabled = $('compAo').disabled = true;
    } else {
      lanzarTurno();
    }
  };

  function resultado() {
    const [a, b] = comp.marcas;
    const orden = (a.errores - b.errores) || ((a.prom ?? Infinity) - (b.prom ?? Infinity)) || 0;
    const ganador = orden < 0 ? `Gana AKA: ${comp.nombres[0]}`
      : orden > 0 ? `Gana AO: ${comp.nombres[1]}`
      : 'Empate (hikiwake)';

    const caja = $('compResultado');
    caja.replaceChildren();
    const titulo = document.createElement('b');
    titulo.textContent = ganador;
    caja.appendChild(titulo);

    comp.marcas.forEach((m, i) => {
      const linea = document.createElement('div');
      linea.textContent = `${i ? 'AO' : 'AKA'} · ${comp.nombres[i]}: ${m.errores} errores, promedio ${m.prom == null ? '—' : m.prom + ' ms'}`;
      caja.appendChild(linea);
    });
    estado(ganador);
  }

  // Al terminar cada serie
  const terminarOriginal = terminar;
  terminar = function () {
    terminarOriginal();
    if (!comp) return;

    comp.marcas.push({ errores, prom: promedio() });
    boton.disabled = false;

    if (comp.marcas.length === 1) {
      boton.textContent = `Turno de AO: ${comp.nombres[1]}`;
      aviso('AKA terminó. Cuando AO esté en guardia, pulsa el botón.');
    } else {
      resultado();
      cerrar();
    }
  };

  // Errores de conexión o del sensor cancelan la competencia
  const falloOriginal = fallo;
  fallo = function (mensaje) {
    falloOriginal(mensaje);
    if (comp) { boton.disabled = false; cerrar('Competencia cancelada: ' + mensaje); }
  };

  function cancelar() {
    if (!comp) return;
    boton.disabled = false;
    cerrar('Competencia cancelada.');
  }

  $('compCancelar').onclick = () => {
    if (activa) $('parar').click();
    cancelar();
  };
  $('parar').addEventListener('click', cancelar);
  $('iniciar').addEventListener('click', () => { if (!lanzando) cancelar(); });
})();
