// ==========================================
// REACCIÓN KUMITE · Sonido desde el navegador
// Debe cargarse después de app.js
// ==========================================

(() => {
  const campo = document.createElement('div');
  campo.className = 'campo';
  campo.innerHTML = `
    <label for="sonido">Sonido de la señal</label>
    <select id="sonido">
      <option value="no">Sin sonido</option>
      <option value="igual">Igual en ataque y amague</option>
      <option value="distinto">Distinto para cada señal</option>
    </select>
    <button type="button" id="probarSonido">Probar sonido</button>
  `;
  document.getElementById('iniciar').closest('.acciones').before(campo);

  const lista = document.getElementById('sonido');
  try { lista.value = localStorage.getItem('kumite_sonido') || 'no'; } catch {}
  if (!lista.value) lista.value = 'no';
  lista.onchange = () => {
    try { localStorage.setItem('kumite_sonido', lista.value); } catch {}
  };

  // El navegador solo permite sonar después de un clic
  let audio = null;
  function activar() {
    const Contexto = window.AudioContext || window.webkitAudioContext;
    if (!Contexto) return;
    audio = audio || new Contexto();
    if (audio.state === 'suspended') audio.resume();
  }
  document.addEventListener('click', activar, true);

  function pitido(frecuencia) {
    if (!audio) return;
    const oscilador = audio.createOscillator();
    const volumen = audio.createGain();
    const ahora = audio.currentTime;
    oscilador.type = 'square';
    oscilador.frequency.value = frecuencia;
    volumen.gain.setValueAtTime(0.3, ahora);
    volumen.gain.exponentialRampToValueAtTime(0.001, ahora + 0.2);
    oscilador.connect(volumen).connect(audio.destination);
    oscilador.start(ahora);
    oscilador.stop(ahora + 0.2);
  }

  function sonar(clase) {
    if (lista.value === 'no') return;
    pitido(lista.value === 'distinto' && clase === 'amague' ? 440 : 880);
  }

  document.getElementById('probarSonido').onclick = () => {
    if (lista.value === 'no') lista.value = 'igual', lista.onchange();
    sonar('ataca');
    if (lista.value === 'distinto') setTimeout(() => sonar('amague'), 500);
  };

  // Suena cuando el marcador cambia a ataque o amague
  const marcador = document.getElementById('marcador');
  let anterior = '';
  new MutationObserver(() => {
    const clase = ['ataca', 'amague'].find(c => marcador.classList.contains(c)) || '';
    if (clase && clase !== anterior) sonar(clase);
    anterior = clase;
  }).observe(marcador, { attributes: true, attributeFilter: ['class'] });
})();
