// ==========================================
// REACCIÓN KUMITE · Cuentas y base de datos
// Debe cargarse de último
// ==========================================

(() => {
  const URL_BASE = 'https://gsvcszkxvmpfqjubwroo.supabase.co';
  // Clave pública: la protegen las reglas RLS de la tabla.
  const CLAVE = 'sb_publishable_OdWHgumEDJSv4_YUFEyS4g_eL2gswUM';
  const CAMPOS = ['ts', 'fecha', 'nombre', 'prom', 'mejor', 'errores', 'aciertos', 'intentos', 'pct', 'limite', 'falsos', 'lentos', 'caidas'];

  const panel = document.createElement('section');
  panel.className = 'panel';
  panel.innerHTML = `
    <div class="etiqueta titulo-logo"><img src="img/logo.svg" alt="" width="21" height="24">Cuenta del entrenador</div>
    <form id="formCuenta">
      <div class="comp-nombres">
        <div class="campo">
          <label for="correo">Correo</label>
          <input type="email" id="correo" autocomplete="username" required>
        </div>
        <div class="campo">
          <label for="clave">Contraseña (mínimo 6 caracteres)</label>
          <input type="password" id="clave" autocomplete="current-password" minlength="6" required>
        </div>
      </div>
      <div class="fila">
        <button type="submit" id="entrar">Iniciar sesión</button>
        <button type="button" id="registrar">Crear cuenta</button>
        <button type="button" id="olvide">¿Olvidaste tu contraseña?</button>
      </div>
    </form>
    <form id="formNueva" hidden>
      <div class="campo">
        <label for="claveNueva">Nueva contraseña (mínimo 6 caracteres)</label>
        <input type="password" id="claveNueva" autocomplete="new-password" minlength="6" required>
      </div>
      <div class="fila">
        <button type="submit" id="cambiar">Guardar contraseña</button>
      </div>
    </form>
    <div id="cuentaActiva" hidden>
      <div class="fila">
        <span id="quien"></span>
        <button id="subirLocales" hidden></button>
        <button id="salir">Cerrar sesión</button>
      </div>
    </div>
    <div id="avisoCuenta" class="ayuda" role="status"></div>
  `;
  document.querySelector('.espacio-trabajo').before(panel);

  const aviso = texto => { $('avisoCuenta').textContent = texto; };
  const leer = (llave, defecto) => {
    try { return JSON.parse(localStorage.getItem(llave)) || defecto; } catch { return defecto; }
  };
  const escribir = (llave, valor) => localStorage.setItem(llave, JSON.stringify(valor));

  let cuenta = leer('kumite_sesion', null);
  // Cada cuenta guarda su copia aparte, para no mezclar entrenadores.
  const llave = () => cuenta ? 'kumite_u_' + cuenta.id : 'kumite';

  async function pedirA(ruta, opciones = {}, token) {
    const respuesta = await fetch(URL_BASE + ruta, {
      ...opciones,
      headers: {
        apikey: CLAVE,
        'Content-Type': 'application/json',
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
        ...opciones.headers
      }
    });
    const texto = await respuesta.text();
    let datos = null;
    try { datos = JSON.parse(texto); } catch {}
    if (!respuesta.ok) {
      const error = new Error(datos?.msg || datos?.message || datos?.error_description || 'Error ' + respuesta.status);
      error.estado = respuesta.status;
      error.codigo = datos?.error_code;
      throw error;
    }
    return datos;
  }

  function traducir(error) {
    if (error instanceof TypeError) return 'No hay conexión con la base de datos.';
    const conocidos = {
      invalid_credentials: 'Correo o contraseña incorrectos.',
      email_not_confirmed: 'Falta confirmar el correo. Revisa tu bandeja.',
      over_email_send_rate_limit: 'Se enviaron demasiados correos. Espera un rato.',
      email_address_not_authorized: 'Todavía no se pueden enviar correos a esa dirección.',
      user_already_exists: 'Ese correo ya tiene cuenta. Inicia sesión.',
      same_password: 'La contraseña nueva debe ser distinta a la anterior.',
      weak_password: 'Usa una contraseña más segura.',
      over_request_rate_limit: 'Demasiados intentos. Espera un momento.'
    };
    return conocidos[error.codigo] || error.message;
  }

  function guardarCuenta(datos) {
    cuenta = {
      id: datos.user.id,
      correo: datos.user.email,
      token: datos.access_token,
      renovar: datos.refresh_token,
      vence: Date.now() + datos.expires_in * 1000
    };
    escribir('kumite_sesion', cuenta);
  }

  // Devuelve un token vigente, renovándolo si hace falta.
  async function token() {
    if (Date.now() < cuenta.vence - 60000) return cuenta.token;
    try {
      guardarCuenta(await pedirA('/auth/v1/token?grant_type=refresh_token', {
        method: 'POST',
        body: JSON.stringify({ refresh_token: cuenta.renovar })
      }));
    } catch (error) {
      if (error.estado === 400 || error.estado === 401) {
        cerrarEnEquipo(false);
        aviso('La sesión venció. Inicia sesión de nuevo.');
      }
      throw error;
    }
    return cuenta.token;
  }

  function mostrar() {
    historial = leer(llave(), []);
    pintarHistorial();
    pintarFicha();
    $('formNueva').hidden = !recuperacion;
    $('formCuenta').hidden = !!cuenta || !!recuperacion;
    $('cuentaActiva').hidden = !cuenta || !!recuperacion;
    $('quien').textContent = cuenta ? 'Sesión: ' + cuenta.correo : '';
    const locales = cuenta ? leer('kumite', []).length : 0;
    $('subirLocales').hidden = !locales;
    $('subirLocales').textContent = `Subir ${locales} sesiones de este equipo`;
  }

  function cerrarEnEquipo(borrarCopia) {
    if (borrarCopia) localStorage.removeItem(llave());
    localStorage.removeItem('kumite_sesion');
    cuenta = null;
    mostrar();
  }

  const fila = r => Object.fromEntries(CAMPOS.map(c => [c, r[c] ?? null]));

  let cola = Promise.resolve();

  // Sube lo pendiente y trae el historial de la cuenta.
  function sincronizar() {
    cola = cola.then(async () => {
      if (!cuenta) return;
      const id = cuenta.id;
      const copia = llave();
      try {
        const pendientes = leer(copia, []).filter(r => !r.nube);
        if (pendientes.length) {
          await pedirA('/rest/v1/sesiones?on_conflict=user_id,ts', {
            method: 'POST',
            headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
            body: JSON.stringify(pendientes.map(fila))
          }, await token());
        }

        const todas = [];
        for (let desde = 0; ; desde += 1000) {
          const parte = await pedirA(
            `/rest/v1/sesiones?select=${CAMPOS.join(',')}&order=ts.asc&limit=1000&offset=${desde}`,
            {}, await token()
          );
          todas.push(...parte);
          if (parte.length < 1000) break;
        }

        if (!cuenta || cuenta.id !== id) return;
        // Conserva lo que se haya entrenado mientras se sincronizaba.
        const guardadas = new Set(todas.map(r => Number(r.ts)));
        const nuevas = leer(copia, []).filter(r => !r.nube && !guardadas.has(r.ts));
        escribir(copia, [
          ...todas.map(r => ({ ...r, ts: Number(r.ts), nube: true })),
          ...nuevas
        ]);
        mostrar();
        aviso(nuevas.length ? 'Quedan sesiones por subir.' : 'Historial guardado en tu cuenta.');
        if (nuevas.length) sincronizar();
      } catch (error) {
        if (cuenta) aviso(traducir(error) + ' Las sesiones quedan en este equipo y se subirán después.');
      }
    });
    return cola;
  }

  // Reemplaza el guardado original de app.js
  guardarHistorial = function () {
    try {
      escribir(llave(), historial);
    } catch {
      estado('No se pudo guardar el historial');
      return;
    }
    if (cuenta) sincronizar();
  };

  const enSerie = () => {
    if (activa || ocupado) aviso('Termina o detén la serie primero.');
    return activa || ocupado;
  };

  async function acceder(crear) {
    if (enSerie() || !$('formCuenta').reportValidity()) return;
    const cuerpo = JSON.stringify({ email: $('correo').value.trim(), password: $('clave').value });
    $('entrar').disabled = $('registrar').disabled = true;
    aviso('Un momento...');
    try {
      const pagina = encodeURIComponent('https://melo89010.github.io/kumite/');
      const datos = await pedirA(
        crear ? '/auth/v1/signup?redirect_to=' + pagina : '/auth/v1/token?grant_type=password',
        { method: 'POST', body: cuerpo }
      );
      if (datos.access_token) {
        guardarCuenta(datos);
        $('clave').value = '';
        mostrar();
        sincronizar();
      } else {
        aviso('Revisa tu correo, confirma la cuenta y después inicia sesión.');
      }
    } catch (error) {
      aviso(traducir(error));
    } finally {
      $('entrar').disabled = $('registrar').disabled = false;
    }
  }

  $('formCuenta').onsubmit = e => { e.preventDefault(); acceder(false); };
  $('registrar').onclick = () => acceder(true);

  $('subirLocales').onclick = async () => {
    if (enSerie()) return;
    const locales = leer('kumite', []);
    if (!confirm(`Se moverán ${locales.length} sesiones de este equipo a ${cuenta.correo}. ¿Son de tus atletas?`)) return;

    const listas = locales.map((r, i) => ({
      ...r,
      ts: r.ts || (fechaRegistro(r)?.getTime() || 0) + i,
      nombre: r.nombre || 'Sin nombre',
      errores: r.errores ?? 0,
      intentos: r.intentos ?? 0,
      pct: r.pct ?? 0,
      limite: r.limite ?? 0,
      nube: false
    }));

    escribir(llave(), [...leer(llave(), []), ...listas]);
    localStorage.removeItem('kumite');
    mostrar();
    await sincronizar();
  };

  $('salir').onclick = async () => {
    if (enSerie()) return;
    await sincronizar();
    if (!cuenta) return;
    const pendientes = leer(llave(), []).some(r => !r.nube);
    try {
      await pedirA('/auth/v1/logout?scope=local', { method: 'POST' }, cuenta.token);
    } catch {}
    cerrarEnEquipo(!pendientes);
    aviso(pendientes
      ? 'Sesión cerrada. Hay series sin subir: se subirán cuando vuelvas a entrar.'
      : 'Sesión cerrada.');
  };

  $('olvide').onclick = async () => {
    const correo = $('correo');
    if (!correo.value.trim() || !correo.checkValidity()) {
      aviso('Escribe tu correo arriba y vuelve a pulsar.');
      correo.focus();
      return;
    }
    $('olvide').disabled = true;
    aviso('Un momento...');
    try {
      const pagina = encodeURIComponent('https://melo89010.github.io/kumite/');
      await pedirA('/auth/v1/recover?redirect_to=' + pagina, {
        method: 'POST',
        body: JSON.stringify({ email: correo.value.trim() })
      });
      aviso('Si ese correo tiene cuenta, recibirás un enlace. Revisa también la carpeta de spam.');
    } catch (error) {
      aviso(traducir(error));
    } finally {
      $('olvide').disabled = false;
    }
  };

  let recuperacion = null; // token que llega en el enlace del correo

  $('formNueva').onsubmit = async e => {
    e.preventDefault();
    if (enSerie()) return;
    $('cambiar').disabled = true;
    aviso('Un momento...');
    try {
      await pedirA('/auth/v1/user', {
        method: 'PUT',
        body: JSON.stringify({ password: $('claveNueva').value })
      }, recuperacion);
      recuperacion = null;
      $('claveNueva').value = '';
      // Se cierra cualquier sesión abierta para entrar con la nueva.
      cerrarEnEquipo(false);
      aviso('Contraseña cambiada. Ya puedes iniciar sesión.');
    } catch (error) {
      aviso(error.estado === 401 || error.estado === 403
        ? 'El enlace venció. Pide uno nuevo.'
        : traducir(error));
      if (error.estado === 401 || error.estado === 403) {
        recuperacion = null;
        mostrar();
      }
    } finally {
      $('cambiar').disabled = false;
    }
  };

  // Al volver desde un enlace enviado por correo
  const enlace = new URLSearchParams(location.hash.slice(1));
  if (enlace.has('access_token') || enlace.has('error')) {
    history.replaceState(null, '', location.pathname);
    if (enlace.has('error')) {
      aviso('El enlace venció o no es válido.');
    } else if (enlace.get('type') === 'recovery') {
      recuperacion = enlace.get('access_token');
      aviso('Escribe tu contraseña nueva.');
    } else {
      aviso('Correo confirmado. Ya puedes iniciar sesión.');
    }
  }

  mostrar();
  if (cuenta) sincronizar();
  window.addEventListener('online', () => sincronizar());
})();
