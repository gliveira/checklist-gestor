// Mostra os relatórios de https://gliveira.github.io/relatorios-suporte/ (mesmo domínio).
// O relatório mais recente é o primeiro destaque do índice, então a tela acompanha cada mês novo sozinha.
(function () {
  const INDICE = new URL("/relatorios-suporte/", location.origin).href;
  const quadro = document.getElementById("relatorio");
  const linkExterno = document.getElementById("link-externo");
  let observador;

  function abrir(url) {
    quadro.src = url;
  }

  async function abrirMaisRecente() {
    try {
      const resposta = await fetch(INDICE, { cache: "no-cache" });
      if (!resposta.ok) throw new Error(resposta.status);
      const pagina = new DOMParser().parseFromString(await resposta.text(), "text/html");
      const destaque = pagina.querySelector("a.destaque");
      abrir(destaque ? new URL(destaque.getAttribute("href"), INDICE).href : INDICE);
    } catch {
      abrir(INDICE);
    }
  }

  quadro.addEventListener("load", () => {
    const doc = quadro.contentDocument;
    if (!doc || doc.URL === "about:blank") return;
    linkExterno.href = doc.URL;
    const ajustar = () => { quadro.style.height = Math.ceil(doc.documentElement.getBoundingClientRect().height) + "px"; };
    if (observador) observador.disconnect();
    observador = new ResizeObserver(ajustar);
    observador.observe(doc.documentElement);
    ajustar();
  });

  document.getElementById("btn-recente").addEventListener("click", abrirMaisRecente);
  document.getElementById("btn-todos").addEventListener("click", () => abrir(INDICE));
  abrirMaisRecente();
})();
