// Botón «Más juegos» en el menú de cada juego. Lo configura tools/istarijuegos/importar.mjs.
(() => {
  const d = document.currentScript.dataset;
  const sitios = [[d.en, d.clase], [d.y, d.yClase]].filter(([s]) => s);
  const css = document.createElement('style');
  css.textContent = `[data-mas-juegos]{${d.estilo || ''}}${d.oculto ? `${d.oculto}~[data-mas-juegos]{display:none!important}` : ''}`;
  document.head.append(css);
  const poner = () => {
    for (const [donde, clase] of sitios) {
      for (const caja of document.querySelectorAll(donde)) {
        if (caja.querySelector('[data-mas-juegos]')) continue;
        const b = document.createElement('button');
        b.type = 'button';
        b.className = clase || '';
        b.dataset.masJuegos = '';
        b.textContent = 'Más juegos';
        b.addEventListener('click', (e) => { e.stopPropagation(); location.href = '/istarijuegos'; });
        caja.append(b);
      }
    }
  };
  poner();
  setInterval(poner, 800);
})();
