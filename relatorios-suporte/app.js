// Mostra os relatórios de https://gliveira.github.io/relatorios-suporte/ (mesmo domínio).
// O relatório mais recente é o primeiro destaque do índice, então a tela acompanha cada mês novo sozinha.
// O visual (relatorio.css) é aplicado aqui, sem alterar os arquivos dos relatórios.
(function () {
  const INDICE = new URL("/relatorios-suporte/", location.origin).href;
  const ESTILO = new URL("relatorio.css", document.currentScript.src).href;
  const FONTES = document.querySelector('link[rel="stylesheet"][href*="fonts.googleapis.com"]').href;
  const quadro = document.getElementById("relatorio");
  const linkExterno = document.getElementById("link-externo");
  const btnRecente = document.getElementById("btn-recente");
  const btnTodos = document.getElementById("btn-todos");
  let observador;
  let recente; // endereço do relatório mais recente

  function abrir(url) {
    esconder();
    quadro.src = url;
  }

  async function abrirMaisRecente() {
    try {
      const resposta = await fetch(INDICE, { cache: "no-cache" });
      if (!resposta.ok) throw new Error(resposta.status);
      const pagina = new DOMParser().parseFromString(await resposta.text(), "text/html");
      const destaque = pagina.querySelector("a.destaque");
      recente = destaque && new URL(destaque.getAttribute("href"), INDICE).href;
      abrir(recente || INDICE);
    } catch {
      abrir(INDICE);
    }
  }

  // O relatório fica escondido até receber o estilo, para não piscar com as cores originais.
  const esconder = () => quadro.classList.add("carregando");
  const mostrar = () => quadro.classList.remove("carregando");

  function aplicarEstilo(doc) {
    const incluir = href => {
      const link = doc.createElement("link");
      link.rel = "stylesheet";
      link.href = href;
      doc.head.appendChild(link);
      return link;
    };
    // Gráficos desenhados por script medem o texto, então são refeitos quando a fonte muda.
    const redesenhar = () => doc.defaultView?.dispatchEvent(new Event("resize"));
    incluir(FONTES).addEventListener("load", () => doc.fonts.ready.then(redesenhar));
    const estilo = incluir(ESTILO);
    estilo.addEventListener("load", () => { redesenhar(); mostrar(); });
    estilo.addEventListener("error", mostrar);
  }

  quadro.addEventListener("load", () => {
    const doc = quadro.contentDocument;
    if (!doc) return mostrar();
    if (doc.URL === "about:blank") return;
    linkExterno.href = doc.URL;
    btnRecente.classList.toggle("primary", doc.URL === recente);
    btnTodos.classList.toggle("primary", doc.URL.replace(/index\.html$/, "") === INDICE);
    aplicarEstilo(doc);
    doc.defaultView.addEventListener("pagehide", esconder);
    const ajustar = () => { quadro.style.height = Math.ceil(doc.documentElement.getBoundingClientRect().height) + "px"; };
    if (observador) observador.disconnect();
    observador = new ResizeObserver(ajustar);
    observador.observe(doc.documentElement);
    ajustar();
  });

  btnRecente.addEventListener("click", abrirMaisRecente);
  btnTodos.addEventListener("click", () => abrir(INDICE));
  abrirMaisRecente();
})();
