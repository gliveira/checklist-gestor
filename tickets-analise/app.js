// Mostra o painel de https://gliveira.github.io/eduq-tickets-painel/ (mesmo domínio), atualizado todo dia
// pela rotina de tickets. Aqui só a altura do quadro é ajustada à do conteúdo.
(function () {
  const quadro = document.getElementById("painel");
  let observador;

  function acompanhar() {
    const doc = quadro.contentDocument;
    if (!doc || doc.URL === "about:blank" || doc.readyState !== "complete") return;
    const ajustar = () => { quadro.style.height = Math.ceil(doc.documentElement.getBoundingClientRect().height) + "px"; };
    if (observador) observador.disconnect();
    observador = new ResizeObserver(ajustar);
    observador.observe(doc.documentElement);
    ajustar();
  }

  quadro.addEventListener("load", acompanhar);
  acompanhar(); // o quadro pode ter carregado antes deste script
})();
