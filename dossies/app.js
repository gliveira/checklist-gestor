(function () {
  // Os dossiês vêm de dados.json, gravado por ferramentas/cifra-dossies.mjs. O site é público, então o
  // arquivo é criptografado e só abre com a senha, que fica guardada neste navegador.
  const CHAVE_SENHA = "dossies-suporte-eduq-senha";
  const $ = id => document.getElementById(id);
  const bytes = b64 => Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  const guardado = () => { try { return localStorage.getItem(CHAVE_SENHA); } catch (e) { return null; } };
  const guarda = v => { try { v === null ? localStorage.removeItem(CHAVE_SENHA) : localStorage.setItem(CHAVE_SENHA, v); } catch (e) { /* segue sem guardar */ } };
  let publicado = null, d = null, atual = null;

  function cria(tag, texto, classe) {
    const el = document.createElement(tag);
    if (texto != null) el.textContent = texto;
    if (classe) el.className = classe;
    return el;
  }
  function mensagem(texto, erro) { $("status").textContent = texto; $("status").classList.toggle("erro", !!erro); }

  async function abre(senha) {
    const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(senha), "PBKDF2", false, ["deriveKey"]);
    const chave = await crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: bytes(publicado.sal), iterations: publicado.iter },
      base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    const claro = await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes(publicado.iv) }, chave, bytes(publicado.dados));
    return JSON.parse(new TextDecoder().decode(claro));
  }

  async function entra(senha) {
    try { d = await abre(senha); } catch (e) { return false; }
    guarda(senha);
    mensagem("");
    $("form-senha").hidden = true;
    $("controles").hidden = $("painel").hidden = false;
    $("periodo").textContent = d.periodo;
    $("obs-semana").textContent = d.obs_semana || "";
    const s = d.resumo.filter(r => r.grupo === "suporte");
    const mais = s.reduce((a, b) => b.resolvidas > a.resolvidas ? b : a), rapida = s.reduce((a, b) => b.primeira < a.primeira ? b : a);
    $("lead").textContent = `Os atendentes do suporte neste painel resolveram ${s.reduce((t, r) => t + r.resolvidas, 0)} conversas. ${mais.nome} foi quem mais resolveu e ${rapida.nome} foi quem respondeu mais rápido.`;
    $("obs-equipe").textContent = "Clique em um nome para abrir o dossiê. " + d.observacao;
    const grupos = new Map();
    for (const r of d.resumo) {
      if (!grupos.has(r.papel)) { const g = cria("optgroup"); g.label = r.papel; grupos.set(r.papel, g); }
      grupos.get(r.papel).append(new Option(r.nome, r.id));
    }
    $("atendente").replaceChildren(...grupos.values());
    mostra(d.resumo[0].id);
    return true;
  }

  function barras(el, linhas) {
    const max = Math.max(1, ...linhas.map(l => l.valor));
    el.replaceChildren(...linhas.map(l => {
      const linha = cria("div", null, "drow"), trilho = cria("div", null, "dtrack"), barra = cria("i"), val = cria("div", null, "dval");
      barra.style.width = l.valor / max * 100 + "%";
      trilho.append(barra);
      val.append(cria("b", l.valor), l.extra ? ` · ${l.extra}` : "");
      linha.append(cria("div", l.rotulo), trilho, val);
      return linha;
    }));
  }

  function mostra(id) {
    atual = id;
    const r = d.resumo.find(x => x.id === id), meus = x => d[x].filter(l => l.id === id);
    $("atendente").value = id;
    for (const c of ["nome", "papel", "resumo", "atencao"]) $(c).textContent = r[c];
    for (const c of ["resolvidas", "mensagens_txt", "primeira_txt", "resposta_txt", "resolucao_txt", "nota_txt"]) $("k-" + c).textContent = r[c] ?? "—";
    $("k-nota-leg").textContent = r.avaliacoes ? `Nota média em ${r.avaliacoes} avaliações, ${r.satisfeitos_txt} com nota 4 ou 5` : "Sem avaliações no período";
    barras($("semanas"), meus("semanas").map(l => ({ rotulo: l.rotulo, valor: l.resolvidas, extra: l.primeira_txt })));
    const notas = meus("notas");
    $("c-notas").hidden = !notas.length;
    barras($("notas"), notas.map(l => ({ rotulo: "Nota " + l.nota, valor: l.quantidade })));
    for (const tipo of ["contexto", "forte", "melhorar", "sugestao"]) {
      const itens = meus("achados").filter(a => a.tipo === tipo);
      $("c-" + tipo).hidden = !itens.length;
      $("l-" + tipo).replaceChildren(...itens.map(a => {
        const li = cria("li");
        if (a.titulo) li.append(cria("b", a.titulo));
        li.append(a.texto);
        if (a.conversas) li.append(" ", cria("span", (a.conversas.includes(",") ? "Conversas " : "Conversa ") + a.conversas));
        return li;
      }));
    }
    $("lidas").textContent = `Os pontos e as sugestões vêm da leitura de ${r.lidas} conversas, escolhidas sem sorteio. Mostram exemplos, não a frequência de cada situação.`;
    $("equipe").replaceChildren(...d.resumo.map(x => {
      const tr = cria("tr", null, x.id === id ? "atual" : ""), nome = cria("td", null, "esq"), b = cria("button", x.nome, "nome-btn");
      b.type = "button";
      b.addEventListener("click", () => { mostra(x.id); $("nome").scrollIntoView({ block: "start" }); });
      nome.append(b);
      tr.append(nome, cria("td", x.papel, "esq"), ...["resolvidas", "mensagens_txt", "primeira_txt", "resposta_txt", "resolucao_txt", "avaliacoes", "nota_txt", "satisfeitos_txt"].map(c => cria("td", x[c] ?? "—")));
      return tr;
    }));
  }

  $("atendente").addEventListener("change", e => mostra(e.target.value));
  $("btn-imprimir").addEventListener("click", () => print());
  $("btn-esquecer").addEventListener("click", () => { guarda(null); location.reload(); });
  $("form-senha").addEventListener("submit", async e => {
    e.preventDefault();
    mensagem("Abrindo…");
    if (await entra($("senha").value.trim())) $("senha").value = "";
    else mensagem("Senha incorreta.", true);
  });

  (async () => {
    try {
      const r = await fetch("dados.json", { cache: "no-cache" });
      if (!r.ok) throw new Error(r.status);
      publicado = await r.json();
    } catch (e) { mensagem("Não foi possível carregar os dossiês. Recarregue a página.", true); return; }
    const senha = guardado();
    if (senha && await entra(senha)) return;
    $("form-senha").hidden = false;
  })();
})();
