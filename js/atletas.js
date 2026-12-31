// ==========================================
// REACCIÓN KUMITE · Nombre obligatorio del atleta
// Debe cargarse después de app.js
// ==========================================

(() => {
  const campo = document.getElementById('nombre');
  document.querySelector('label[for="nombre"]').textContent = 'Nombre del atleta (obligatorio)';

  const limpiar = texto => texto.trim().replace(/\s+/g, ' ');
  // Ignora mayúsculas, tildes y espacios repetidos al comparar.
  const comparar = texto =>
    limpiar(texto).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  // Si el atleta ya existe, usa su nombre como se escribió antes.
  function unificar() {
    const escrito = limpiar(campo.value);
    const previo = historial.find(
      r => r.nombre && comparar(r.nombre) === comparar(escrito)
    );
    campo.value = previo ? previo.nombre : escrito;
    pintarFicha();
  }

  campo.addEventListener('change', unificar);

  // Se revisa antes de que la serie arranque.
  document.addEventListener('click', evento => {
    if (!evento.target.closest('#iniciar')) return;
    unificar();
    const nombre = comparar(campo.value);
    if (nombre && nombre !== 'sin nombre') return;

    evento.stopImmediatePropagation();
    estado('Escribe el nombre del atleta');
    campo.focus();
  }, true);
})();
