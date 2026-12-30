<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Reacción Kumite</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#0d0f14;color:#f2f2f2;font-family:system-ui,sans-serif}
header{display:flex;justify-content:space-between;align-items:center;padding:12px 16px;border-bottom:4px solid;border-image:linear-gradient(90deg,#d62b2b 50%,#1f5fd6 50%) 1}
h1{font-size:20px;margin:0;letter-spacing:2px}
main{max-width:900px;margin:auto;padding:16px}
.fila{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:12px}
button,input{max-width:100%;font:inherit;border-radius:8px;border:1px solid #3a3f4b;background:#1a1e27;color:#fff;padding:10px 14px}
button{cursor:pointer}button:disabled{opacity:.4;cursor:default}
#iniciar{background:#d62b2b;border:0;font-weight:700}
#marcador{border-radius:16px;background:#1a1e27;text-align:center;padding:28px 10px}
#estado{font-size:clamp(24px,5vw,40px);font-weight:700;text-transform:uppercase}
#tiempo{font-size:clamp(80px,22vw,190px);font-weight:900;line-height:1.1;font-variant-numeric:tabular-nums}
.ataca{background:#d62b2b!important}.amague{background:#1f5fd6!important}.guardia{background:#3a3120!important}
.datos{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:12px 0}
.dato,section{background:#1a1e27;border-radius:12px;padding:14px}
.dato b{display:block;font-size:32px}
section{margin-bottom:12px;overflow-x:auto}
h2{font-size:15px;margin:0 0 10px;color:#aab}
svg{width:100%;height:180px}
table{width:100%;border-collapse:collapse}td,th{padding:6px;text-align:left;border-bottom:1px solid #2c313c}
input[type=number]{width:6.5em}
</style>
</head>
<body>
<header><h1>REACCIÓN KUMITE</h1><span id="conexion">Sin conectar</span></header>
<main>
  <div class="fila">
    <button id="conectar">Conectar Arduino</button>
    <button id="demo">Modo demo</button>
    <input id="nombre" list="atletas" placeholder="Nombre del atleta" autocomplete="off">
    <datalist id="atletas"></datalist>
  </div>
  <div class="fila">
    <label>Intentos <input type="number" id="intentos" value="10" min="5" max="50"></label>
    <label>Amagues % <input type="number" id="pct" value="0" min="0" max="70" step="10"></label>
    <label>Tiempo límite (ms) <input type="number" id="limite" value="1500" min="300" max="3000" step="100"></label>
  </div>
  <div class="fila"><small>Los amagues requieren el LED en el pin 9. Para comparar tu progreso, usa siempre los mismos ajustes.</small></div>
  <div class="fila">
    <button id="iniciar" disabled>Iniciar serie</button>
    <button id="parar" disabled>Detener</button>
  </div>
  <div id="marcador"><div id="estado">Conecta el Arduino</div><div id="tiempo">---</div><div id="cuenta">Intento 0 / 10</div></div>
  <div class="datos">
    <div class="dato">Promedio<b id="prom">-</b></div>
    <div class="dato">Mejor<b id="mejor">-</b></div>
    <div class="dato">Errores<b id="errores">0</b></div>
  </div>
  <section><h2>Tiempos de la serie (ms)</h2><svg id="grafica" viewBox="0 0 500 180" preserveAspectRatio="none"></svg></section>
  <section>
    <h2 id="tituloFicha">Ficha del atleta</h2>
    <div id="ficha">Escribe o elige un nombre.</div>
    <svg id="progreso" viewBox="0 0 500 200"></svg>
  </section>
  <section>
    <h2>Historial</h2>
    <div class="fila"><button id="csv">Exportar a Excel (CSV)</button></div>
    <table><thead><tr><th>Fecha</th><th>Atleta</th><th>Promedio</th><th>Mejor</th><th>Errores</th></tr></thead><tbody id="historial"></tbody></table>
  </section>
</main>
