/* ==========================================================================
   UAI TREKKING — app.js
   Renderização dinâmica, filtros, detalhe, carrinho, checkout e galeria.
   Depende de data.js (window.DATA) e usa CSS/semântica de index.html.
   Nenhum dado pessoal é persistido: o localStorage guarda só {viagemId, qtd}.
   ========================================================================== */
(() => {
  "use strict";

  /* ---------------------------------------------------------------- chaves */
  const CHAVE_DADOS = "ut:dados:v1";      // usado também pelo admin.html
  const CHAVE_CARRINHO = "ut:carrinho:v1";

  /* --------------------------------------------------------------- helpers */
  const $ = (seletor, escopo = document) => escopo.querySelector(seletor);
  const $$ = (seletor, escopo = document) => Array.from(escopo.querySelectorAll(seletor));
  const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

  const fmtPreco = (valor) => moeda.format(Number(valor) || 0);

  function esc(valor) {
    return String(valor ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  const icone = (id, classe = "icone") =>
    `<svg class="${classe}" aria-hidden="true"><use href="#${id}"></use></svg>`;

  const soDigitos = (texto) => String(texto || "").replace(/\D/g, "");

  const urlSegura = (url) => {
    try {
      const u = new URL(String(url));
      return u.protocol === "http:" || u.protocol === "https:";
    } catch {
      return false;
    }
  };

  const slug = (texto) =>
    String(texto || "")
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .toLowerCase().replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "").slice(0, 48) || "expedicao";

  const plural = (n, singular, pluralTexto) => `${n} ${n === 1 ? singular : pluralTexto}`;

  function clonar(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function carregarIconeAlerta() {
    return `<svg class="icone" aria-hidden="true"><use href="#i-alerta"></use></svg>`;
  }

  /* ---------------------------------------------------------------- estado */
  const estado = {
    dados: null,
    filtros: { destino: "", preco: "", categoria: "", dificuldade: "todas" },
    carrinho: [],
    detalhe: { id: null, qtd: 1 },
    viewAtual: "carrinho",
    ultimoPedido: null,
    galeria: [],
    lightboxIndex: 0,
    focoAnterior: null,
    menuAberto: false
  };

  /* ----------------------------------------------------------- dados/sanit */
  function configPublicada() {
    const base = (window.DATA && window.DATA.config) || {};
    return {
      whatsapp: soDigitos(base.whatsapp) || "5531999999999",
      whatsappExibicao: base.whatsappExibicao || "(31) 99999-9999",
      email: base.email || "contato@uaitrekking.com.br",
      cidade: base.cidade || "Belo Horizonte & interior • MG",
      instagram: base.instagram || "",
      heroImagem: base.heroImagem || "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1920&q=80",
      heroImagemAlt: base.heroImagemAlt || "Picos de montanha ao amanhecer em Minas Gerais"
    };
  }

  function normalizarViagem(v) {
    if (!v || typeof v !== "object") return null;
    const titulo = String(v.titulo || "").trim();
    if (!titulo) return null;

    const id = String(v.id || slug(titulo));
    const dificuldade = ["Leve", "Moderado", "Intenso"].includes(v.dificuldade) ? v.dificuldade : "Leve";

    return {
      id,
      titulo,
      local: String(v.local || "").trim(),
      categoria: String(v.categoria || "Trilha").trim(),
      dificuldade,
      data: String(v.data || ""),
      dataLabel: String(v.dataLabel || v.data || ""),
      duracao: String(v.duracao || ""),
      dias: Math.max(0, parseInt(v.dias, 10) || 0),
      noites: Math.max(0, parseInt(v.noites, 10) || 0),
      preco: Math.max(0, Number(v.preco) || 0),
      vagas: Math.max(0, parseInt(v.vagas, 10) || 0),
      destaque: Boolean(v.destaque),
      ativo: v.ativo !== false,
      imagem: String(v.imagem || ""),
      imagemAlt: String(v.imagemAlt || titulo),
      resumo: String(v.resumo || ""),
      descricao: String(v.descricao || ""),
      itinerario: String(v.itinerario || ""),
      inclusos: Array.isArray(v.inclusos) ? v.inclusos.map(String).filter(Boolean) : [],
      oQueLevar: Array.isArray(v.oQueLevar) ? v.oQueLevar.map(String).filter(Boolean) : [],
      linkPagamento: urlSegura(v.linkPagamento) ? String(v.linkPagamento) : ""
    };
  }

  function normalizarFoto(f, indice) {
    if (!f || typeof f !== "object" || !f.url) return null;
    return {
      id: String(f.id || `g${indice + 1}`),
      url: String(f.url),
      alt: String(f.alt || f.legenda || "Foto da galeria Uai Trekking"),
      legenda: String(f.legenda || ""),
      local: String(f.local || ""),
      ordem: Number(f.ordem) || indice + 1
    };
  }

  function montarDadosPublicados() {
    const base = window.DATA || {};
    return {
      config: configPublicada(),
      viagens: (base.viagens || []).map(normalizarViagem).filter(Boolean),
      galeria: (base.galeria || []).map(normalizarFoto).filter(Boolean)
    };
  }

  function carregarDados() {
    let dados = montarDadosPublicados();
    try {
      const bruto = localStorage.getItem(CHAVE_DADOS);
      if (bruto) {
        const salvo = JSON.parse(bruto);
        if (salvo && Array.isArray(salvo.viagens) && Array.isArray(salvo.galeria)) {
          dados = {
            config: { ...dados.config, ...(salvo.config || {}) },
            viagens: salvo.viagens.map(normalizarViagem).filter(Boolean),
            galeria: salvo.galeria.map(normalizarFoto).filter(Boolean)
          };
          dados.config.whatsapp = soDigitos(dados.config.whatsapp) || "5531999999999";
        }
      }
    } catch {
      /* dados publicados continuam valendo */
    }
    return dados;
  }

  const viagensAtivas = () => estado.dados.viagens.filter((v) => v.ativo !== false);

  function acharViagem(id, incluirInativas = false) {
    return estado.dados.viagens.find(
      (v) => v.id === id && (incluirInativas || v.ativo !== false)
    ) || null;
  }

  /* --------------------------------------------------------------- config */
  function linkWhatsApp(mensagem) {
    const numero = estado.dados.config.whatsapp;
    return `https://wa.me/${numero}?text=${encodeURIComponent(mensagem)}`;
  }

  function aplicarConfig() {
    const cfg = estado.dados.config;
    const ola = linkWhatsApp("Olá, Uai Trekking! Quero saber mais sobre as expedições.");

    ["#hero-whatsapp", "#contato-whatsapp", "#rodape-whatsapp"].forEach((sel) => {
      const el = $(sel);
      if (el) el.href = ola;
    });

    const hero = $("#hero-imagem");
    if (hero && cfg.heroImagem) {
      hero.src = cfg.heroImagem;
      hero.alt = cfg.heroImagemAlt;
    }

    const rodapeWhats = $("#rodape-whatsapp");
    if (rodapeWhats) rodapeWhats.textContent = `WhatsApp ${cfg.whatsappExibicao}`;

    [["#contato-email", cfg.email], ["#rodape-email", cfg.email]].forEach(([sel, email]) => {
      const el = $(sel);
      if (el) {
        el.href = `mailto:${email}`;
        el.textContent = email;
      }
    });

    ["#contato-cidade", "#rodape-cidade"].forEach((sel) => {
      const el = $(sel);
      if (el) el.textContent = cfg.cidade;
    });

    const instaWrap = $("#rodape-instagram-wrap");
    const insta = $("#rodape-instagram");
    if (instaWrap && insta && urlSegura(cfg.instagram)) {
      insta.href = cfg.instagram;
      instaWrap.hidden = false;
    }

    const ano = $("#ano-atual");
    if (ano) ano.textContent = new Date().getFullYear();
  }

  /* --------------------------------------------------------------- filtros */
  function opcoesPreco() {
    return {
      ate150: "Até R$ 150",
      "150a250": "R$ 150 a R$ 250",
      "250a400": "R$ 250 a R$ 400",
      acima400: "Acima de R$ 400"
    };
  }

  function precoDentroDaFaixa(preco, faixa) {
    switch (faixa) {
      case "ate150": return preco <= 150;
      case "150a250": return preco > 150 && preco <= 250;
      case "250a400": return preco > 250 && preco <= 400;
      case "acima400": return preco > 400;
      default: return true;
    }
  }

  function temFiltroAtivo() {
    const f = estado.filtros;
    return Boolean(f.destino || f.preco || f.categoria || f.dificuldade !== "todas");
  }

  function renderFiltros() {
    const selectDestino = $("#filtro-destino");
    if (!selectDestino) return;

    const locais = [...new Set(viagensAtivas().map((v) => v.local).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b, "pt-BR"));

    selectDestino.innerHTML =
      `<option value="">Todos os destinos</option>` +
      locais.map((local) => `<option value="${esc(local)}">${esc(local)}</option>`).join("");

    const categorias = ["Trilha", "Cachoeira", "Travessia", "Gruta", "Mirante", "Camping"];
    const existentes = [...new Set(viagensAtivas().map((v) => v.categoria).filter(Boolean))];
    const todas = [...new Set([...categorias, ...existentes])];
    const selectCategoria = $("#filtro-categoria");
    if (selectCategoria) {
      selectCategoria.innerHTML =
        `<option value="">Todas</option>` +
        todas.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join("");
    }

    selectDestino.value = estado.filtros.destino;
    const selectPreco = $("#filtro-preco");
    if (selectPreco) selectPreco.value = estado.filtros.preco;
    if (selectCategoria) selectCategoria.value = estado.filtros.categoria;
    atualizarChipsDificuldade();
  }

  function atualizarChipsDificuldade() {
    $$("#chips-dificuldade .chip").forEach((chip) => {
      const ativo = chip.dataset.dificuldade === estado.filtros.dificuldade;
      chip.classList.toggle("is-ativo", ativo);
      chip.setAttribute("aria-pressed", String(ativo));
    });
  }

  function renderChipsAplicados() {
    const container = $("#chips-aplicados");
    if (!container) return;

    const pecas = [];
    const f = estado.filtros;
    if (f.destino) pecas.push({ filtro: "destino", rotulo: `Destino: ${f.destino}` });
    if (f.preco) pecas.push({ filtro: "preco", rotulo: `Preço: ${opcoesPreco()[f.preco] || f.preco}` });
    if (f.categoria) pecas.push({ filtro: "categoria", rotulo: `Categoria: ${f.categoria}` });
    if (f.dificuldade !== "todas") pecas.push({ filtro: "dificuldade", rotulo: f.dificuldade });

    container.hidden = pecas.length === 0;
    container.innerHTML = pecas
      .map(
        (p) => `<span class="chip-aplicado">${esc(p.rotulo)}
          <button type="button" data-acao="remover-filtro" data-filtro="${p.filtro}" aria-label="Remover filtro ${esc(p.rotulo)}">${icone("i-fechar")}</button>
        </span>`
      )
      .join("");
  }

  function limparFiltros() {
    estado.filtros = { destino: "", preco: "", categoria: "", dificuldade: "todas" };
    const destino = $("#filtro-destino");
    const preco = $("#filtro-preco");
    const categoria = $("#filtro-categoria");
    if (destino) destino.value = "";
    if (preco) preco.value = "";
    if (categoria) categoria.value = "";
    atualizarChipsDificuldade();
    renderVitrine();
  }

  /* --------------------------------------------------------------- vitrine */
  function viagensFiltradas() {
    const f = estado.filtros;
    return viagensAtivas()
      .filter((v) => (f.destino ? v.local === f.destino : true))
      .filter((v) => (f.categoria ? v.categoria === f.categoria : true))
      .filter((v) => (f.dificuldade !== "todas" ? v.dificuldade === f.dificuldade : true))
      .filter((v) => precoDentroDaFaixa(v.preco, f.preco))
      .sort((a, b) => {
        if (a.destaque !== b.destaque) return a.destaque ? -1 : 1;
        return String(a.data).localeCompare(String(b.data));
      });
  }

  function cardViagem(v) {
    const ultimas = v.vagas > 0 && v.vagas <= 3;
    const selo = ultimas
      ? `<span class="badge badge--ultimas">Últimas vagas</span>`
      : v.destaque
        ? `<span class="badge badge--destaque">Mais procurado</span>`
        : "";

    const inclusos = v.inclusos.slice(0, 2);
    const extras = v.inclusos.length - inclusos.length;

    return `
      <article class="card-viagem" data-id="${esc(v.id)}">
        <div class="card__midia">
          <img src="${esc(v.imagem)}" alt="${esc(v.imagemAlt)}" loading="lazy" width="800" height="500" onerror="utImgFallback(this)">
          <div class="card__badges">
            <span class="badge badge--${esc(v.dificuldade.toLowerCase())}">${esc(v.dificuldade)}</span>
            ${selo}
          </div>
          <span class="chip-local">${icone("i-pino")}<span>${esc(v.local)}</span></span>
        </div>
        <div class="card__corpo">
          <p class="card__meta">
            <span>${icone("i-calendario")}${esc(v.dataLabel)}</span>
            <span>${icone("i-relogio")}${esc(v.duracao)}</span>
          </p>
          <h3 class="card__titulo">${esc(v.titulo)}</h3>
          <p class="card__resumo">${esc(v.resumo)}</p>
          <p class="card__inclusos">
            ${inclusos.map((i) => `<span>${icone("i-check")}${esc(i)}</span>`).join("")}
            ${extras > 0 ? `<em>+${extras}</em>` : ""}
          </p>
        </div>
        <div class="card__rodape">
          <div class="card__preco">
            <span class="card__preco-label">Por pessoa</span>
            <strong>${fmtPreco(v.preco)}</strong>
          </div>
          <div class="card__acoes">
            <button class="btn btn--secundario" type="button" data-acao="ver-roteiro" data-id="${esc(v.id)}">Ver roteiro</button>
            <button class="btn btn--destaque" type="button" data-acao="reservar-card" data-id="${esc(v.id)}" aria-label="Reservar ${esc(v.titulo)}">Reservar</button>
          </div>
        </div>
      </article>`;
  }

  function renderVitrine() {
    const grid = $("#grid-viagens");
    const vazio = $("#estado-vazio");
    const contagem = $("#contagem-resultados");
    const limpar = $("#limpar-filtros");
    if (!grid) return;

    const lista = viagensFiltradas();
    grid.innerHTML = lista.map(cardViagem).join("");
    grid.setAttribute("aria-busy", "false");

    if (vazio) vazio.hidden = lista.length > 0;
    if (contagem) contagem.textContent = plural(lista.length, "expedição", "expedições");
    if (limpar) limpar.hidden = !temFiltroAtivo();

    renderChipsAplicados();
  }

  /* --------------------------------------------------------------- detalhe */
  const modal = $("#modal-detalhe");

  function abrirDetalhe(id, origem) {
    const v = acharViagem(id);
    if (!v) return;

    estado.detalhe = { id, qtd: 1 };
    estado.focoAnterior = origem || document.activeElement;

    const imagem = $("#detalhe-imagem");
    imagem.src = v.imagem;
    imagem.alt = v.imagemAlt;
    imagem.removeAttribute("data-fallback");

    $("#detalhe-local-chip").textContent = v.local;
    $("#detalhe-titulo").textContent = v.titulo;
    $("#detalhe-local").textContent = v.local;
    $("#detalhe-data").textContent = `${v.dataLabel} • ${v.duracao}`;
    $("#detalhe-descricao").textContent = v.descricao;
    $("#detalhe-itinerario").textContent = v.itinerario;

    ["#detalhe-inclusos", "#detalhe-levar"].forEach((sel) => { $(sel).innerHTML = ""; });
    $("#detalhe-inclusos").innerHTML = v.inclusos
      .map((item) => `<li>${icone("i-check")}<span>${esc(item)}</span></li>`).join("");
    $("#detalhe-levar").innerHTML = v.oQueLevar
      .map((item) => `<li>${icone("i-check")}<span>${esc(item)}</span></li>`).join("");

    const badgeDif = $("#detalhe-dificuldade");
    badgeDif.className = `badge badge--${v.dificuldade.toLowerCase()}`;
    badgeDif.textContent = v.dificuldade;
    $("#detalhe-duracao").textContent = v.duracao;
    $("#detalhe-destaque").hidden = !v.destaque;

    const nota = v.linkPagamento
      ? "Pagamento em ambiente seguro do organizador (link externo)."
      : "A reserva é confirmada pelo WhatsApp com nosso time.";
    $("#detalhe-nota").textContent = nota;

    $("#detalhe-vagas-label").textContent =
      v.vagas <= 0 ? "Esgotada" : v.vagas <= 3 ? `Últimas ${v.vagas} vagas` : `${v.vagas} vagas disponíveis`;

    const esgotada = v.vagas <= 0;
    $("#btn-adicionar").disabled = esgotada;
    $("#btn-reservar-agora").disabled = esgotada;

    $("#btn-adicionar").dataset.id = v.id;
    $("#btn-reservar-agora").dataset.id = v.id;

    atualizarDetalhe();
    abrirCamada(modal);
    $("#detalhe-conteudo").scrollTop = 0;
    $(".modal__fechar", modal).focus();
  }

  function atualizarDetalhe() {
    const v = acharViagem(estado.detalhe.id);
    if (!v) return;

    const qtd = estado.detalhe.qtd;
    $("#detalhe-qtd").textContent = qtd;
    $("#detalhe-total").textContent = fmtPreco(v.preco * qtd);
    $("#detalhe-porpessoa").textContent =
      `${fmtPreco(v.preco)} por pessoa × ${qtd} ${qtd === 1 ? "viajante" : "viajantes"}`;

    const menos = $('[data-acao="detalhe-menos"]');
    const mais = $('[data-acao="detalhe-mais"]');
    if (menos) menos.disabled = qtd <= 1;
    if (mais) mais.disabled = qtd >= v.vagas;

    $$("#detalhe-qtd").forEach((el) => {
      el.setAttribute("aria-label", `Quantidade de viajantes: ${qtd}`);
    });
  }

  function fecharDetalhe() {
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    atualizarScrollBody();
    restaurarFoco();
  }

  /* --------------------------------------------------------------- galeria */
  function renderGaleria() {
    const grid = $("#galeria-grid");
    if (!grid) return;

    estado.galeria = [...estado.dados.galeria].sort((a, b) => a.ordem - b.ordem);

    grid.innerHTML = estado.galeria
      .map(
        (foto, indice) => `
        <button class="galeria-item" type="button" data-acao="abrir-lightbox" data-index="${indice}" aria-label="Ampliar foto: ${esc(foto.legenda || foto.alt)}">
          <img src="${esc(foto.url)}" alt="${esc(foto.alt)}" loading="lazy" width="600" height="600" onerror="utImgFallback(this)">
          <span class="galeria-item__legenda">${esc(foto.legenda)}<small>${esc(foto.local)}</small></span>
        </button>`
      )
      .join("");
  }

  function abrirLightbox(indice, origem) {
    if (!estado.galeria.length) return;
    estado.focoAnterior = origem || document.activeElement;
    estado.lightboxIndex = ((indice % estado.galeria.length) + estado.galeria.length) % estado.galeria.length;
    atualizarLightbox();
    abrirCamada($("#lightbox"));
    $(".lightbox__fechar").focus();
  }

  function atualizarLightbox() {
    const foto = estado.galeria[estado.lightboxIndex];
    if (!foto) return;
    const img = $("#lightbox-imagem");
    img.src = foto.url;
    img.alt = foto.alt;
    img.removeAttribute("data-fallback");

    $("#lightbox-legenda").textContent = foto.legenda;
    $("#lightbox-contador").textContent = `${estado.lightboxIndex + 1} / ${estado.galeria.length}`;
    $("#lightbox").setAttribute(
      "aria-label",
      `Foto ${estado.lightboxIndex + 1} de ${estado.galeria.length}: ${foto.legenda}`
    );
  }

  function moverLightbox(passo) {
    if (!estado.galeria.length) return;
    estado.lightboxIndex =
      (estado.lightboxIndex + passo + estado.galeria.length) % estado.galeria.length;
    atualizarLightbox();
  }

  function fecharLightbox() {
    const lightbox = $("#lightbox");
    if (!lightbox || lightbox.hidden) return;
    lightbox.hidden = true;
    atualizarScrollBody();
    restaurarFoco();
  }

  /* --------------------------------------------------------------- carrinho */
  function carregarCarrinho() {
    let bruto = [];
    try {
      bruto = JSON.parse(localStorage.getItem(CHAVE_CARRINHO) || "[]");
    } catch {
      bruto = [];
    }
    if (!Array.isArray(bruto)) bruto = [];

    const mapa = new Map();
    bruto.forEach((item) => {
      if (!item || typeof item.viagemId !== "string") return;
      const v = acharViagem(item.viagemId);
      const qtd = Math.max(1, Math.min(parseInt(item.qtd, 10) || 1, v ? v.vagas : 0));
      if (!v || v.vagas < 1) return;
      mapa.set(v.id, (mapa.get(v.id) || 0) + qtd);
    });

    estado.carrinho = [...mapa.entries()].map(([viagemId, qtd]) => {
      const v = acharViagem(viagemId);
      return { viagemId, qtd: Math.min(qtd, v.vagas) };
    });

    salvarCarrinho();
  }

  function salvarCarrinho() {
    try {
      const limpo = estado.carrinho.map(({ viagemId, qtd }) => ({ viagemId, qtd }));
      localStorage.setItem(CHAVE_CARRINHO, JSON.stringify(limpo));
    } catch {
      /* modo privado ou armazenamento cheio: o carrinho segue em memória */
    }
  }

  function normalizarCarrinho() {
    const mapa = new Map();
    estado.carrinho.forEach((item) => {
      const v = acharViagem(item.viagemId);
      if (!v || v.vagas < 1) return;
      const qtd = Math.max(1, Math.min(parseInt(item.qtd, 10) || 1, v.vagas));
      mapa.set(v.id, Math.min((mapa.get(v.id) || 0) + qtd, v.vagas));
    });
    estado.carrinho = [...mapa.entries()].map(([viagemId, qtd]) => ({ viagemId, qtd }));
  }

  function itensDoCarrinho() {
    return estado.carrinho
      .map((item) => {
        const v = acharViagem(item.viagemId);
        return v ? { viagem: v, qtd: item.qtd, subtotal: v.preco * item.qtd } : null;
      })
      .filter(Boolean);
  }

  const totalCarrinho = () => itensDoCarrinho().reduce((soma, item) => soma + item.subtotal, 0);
  const totalViajantes = () => estado.carrinho.reduce((soma, item) => soma + item.qtd, 0);

  function renderCarrinho() {
    normalizarCarrinho();
    salvarCarrinho();

    const lista = $("#carrinho-itens");
    const vazio = $("#carrinho-vazio");
    const rodape = $("#carrinho-rodape");
    const btnCheckout = $("#btn-checkout");
    const itens = itensDoCarrinho();

    if (lista) {
      lista.innerHTML = itens
        .map(
          ({ viagem: v, qtd, subtotal }) => `
          <li class="carrinho-item" data-id="${esc(v.id)}">
            <img class="carrinho-item__thumb" src="${esc(v.imagem)}" alt="${esc(v.imagemAlt)}" width="72" height="72" loading="lazy" onerror="utImgFallback(this)">
            <div class="carrinho-item__info">
              <p class="carrinho-item__titulo">${esc(v.titulo)}</p>
              <p class="carrinho-item__meta">${esc(v.dataLabel)} • ${qtd} ${qtd === 1 ? "viajante" : "viajantes"}</p>
              <div class="carrinho-item__linha">
                <div class="stepper stepper--sm" role="group" aria-label="Quantidade de viajantes para ${esc(v.titulo)}">
                  <button type="button" class="stepper__btn" data-acao="carrinho-menos" data-id="${esc(v.id)}" aria-label="Diminuir viajantes de ${esc(v.titulo)}" ${qtd <= 1 ? "disabled" : ""}>
                    ${icone("i-menos")}
                  </button>
                  <span class="stepper__valor" aria-live="polite">${qtd}</span>
                  <button type="button" class="stepper__btn" data-acao="carrinho-mais" data-id="${esc(v.id)}" aria-label="Aumentar viajantes de ${esc(v.titulo)}" ${qtd >= v.vagas ? "disabled" : ""}>
                    ${icone("i-mais")}
                  </button>
                </div>
                <strong class="carrinho-item__preco">${fmtPreco(subtotal)}</strong>
                <button type="button" class="remover-btn" data-acao="remover-item" data-id="${esc(v.id)}" aria-label="Remover ${esc(v.titulo)}">
                  ${icone("i-lixeira")}
                </button>
              </div>
            </div>
          </li>`
        )
        .join("");
    }

    if (vazio) vazio.hidden = itens.length > 0;
    if (rodape) rodape.hidden = itens.length === 0;
    if (btnCheckout) btnCheckout.disabled = itens.length === 0;
    $("#carrinho-total").textContent = fmtPreco(totalCarrinho());

    const contador = $("#carrinho-contador");
    const total = totalViajantes();
    contador.textContent = total;
    contador.dataset.vazio = total === 0 ? "true" : "false";

    const btnCarrinho = $("#btn-carrinho");
    btnCarrinho.setAttribute(
      "aria-label",
      total === 0 ? "Abrir carrinho (vazio)" : `Abrir carrinho (${total} ${total === 1 ? "viajante" : "viajantes"})`
    );

    const sub = $("#drawer-subtitulo");
    if (estado.viewAtual === "carrinho" && sub) {
      sub.textContent = total === 0 ? "Seu carrinho de expedições" : `${total} ${total === 1 ? "viajante" : "viajantes"} na reserva`;
    }
  }

  function adicionarAoCarrinho(id, qtd, opcoes = {}) {
    const v = acharViagem(id);
    if (!v || v.vagas < 1) {
      mostrarToast("Esta expedição está sem vagas no momento.", "erro");
      return false;
    }

    const existente = estado.carrinho.find((item) => item.viagemId === id);
    const atual = existente ? existente.qtd : 0;
    const nova = Math.min(atual + qtd, v.vagas);

    if (nova === atual) {
      mostrarToast(`Limite de ${v.vagas} vagas para esta expedição.`, "erro");
      return false;
    }

    if (existente) existente.qtd = nova;
    else estado.carrinho.push({ viagemId: id, qtd: nova });

    salvarCarrinho();
    renderCarrinho();
    pulsarCarrinho();
    mostrarToast(
      `${qtd > 1 ? `${qtd} vagas adicionadas` : "Vaga adicionada"}: ${v.titulo}`,
      "sucesso",
      { acao: { rotulo: "Ver carrinho", aoClicar: abrirCarrinho } }
    );

    if (opcoes.irParaCheckout) abrirCheckout();
    else if (opcoes.abrirCarrinho) abrirCarrinho();

    return true;
  }

  function alterarQtdCarrinho(id, passo) {
    const v = acharViagem(id);
    const item = estado.carrinho.find((i) => i.viagemId === id);
    if (!v || !item) return;

    const nova = item.qtd + passo;
    if (nova < 1) return;
    if (nova > v.vagas) {
      mostrarToast(`Só há ${v.vagas} vagas para esta expedição.`, "erro");
      return;
    }
    item.qtd = nova;
    salvarCarrinho();
    renderCarrinho();
  }

  function removerItem(id) {
    const indice = estado.carrinho.findIndex((item) => item.viagemId === id);
    if (indice < 0) return;

    const v = acharViagem(id);
    const removido = { viagemId: id, qtd: estado.carrinho[indice].qtd };
    estado.carrinho.splice(indice, 1);
    salvarCarrinho();
    renderCarrinho();

    mostrarToast(`${v ? v.titulo : "Item"} removido da reserva.`, "info", {
      duracao: 5000,
      acao: {
        rotulo: "Desfazer",
        aoClicar: () => {
          if (estado.carrinho.some((i) => i.viagemId === id)) return;
          estado.carrinho.push(removido);
          salvarCarrinho();
          renderCarrinho();
        }
      }
    });
  }

  function pulsarCarrinho() {
    const btn = $("#btn-carrinho");
    btn.classList.remove("pulsar");
    void btn.offsetWidth;
    btn.classList.add("pulsar");
    window.setTimeout(() => btn.classList.remove("pulsar"), 500);
  }

  /* --------------------------------------------------------------- drawer */
  function mostrarView(view) {
    estado.viewAtual = view;
    $$("#drawer-carrinho [data-view]").forEach((secao) => {
      secao.hidden = secao.dataset.view !== view;
    });

    const titulo = $("#drawer-titulo");
    const sub = $("#drawer-subtitulo");
    const voltar = $("#btn-voltar-carrinho");

    if (voltar) voltar.hidden = view !== "checkout";

    if (view === "checkout") {
      titulo.textContent = "Sua reserva";
      sub.textContent = "Passo 2 de 3 — dados do responsável";
      renderResumoCheckout();
    } else if (view === "confirmacao") {
      titulo.textContent = "Reserva enviada";
      sub.textContent = "Protocolo e resumo da solicitação";
    } else {
      titulo.textContent = "Sua reserva";
      const total = totalViajantes();
      sub.textContent = total === 0 ? "Seu carrinho de expedições" : `${total} ${total === 1 ? "viajante" : "viajantes"} na reserva`;
    }

    $("#drawer-carrinho .drawer__rolagem").scrollTop = 0;
  }

  function abrirDrawer(view = "carrinho", origem) {
    const drawer = $("#drawer-carrinho");
    if (!drawer) return;

    if (drawer.hidden) {
      estado.focoAnterior = origem || document.activeElement;
      drawer.hidden = false;
      atualizarScrollBody();
    }
    renderCarrinho();
    mostrarView(view);
    $(".drawer__topo .icone-btn:last-child", drawer).focus();
  }

  function fecharDrawer() {
    const drawer = $("#drawer-carrinho");
    if (!drawer || drawer.hidden) return;
    drawer.hidden = true;
    atualizarScrollBody();
    restaurarFoco();
  }

  const abrirCarrinho = () => abrirDrawer("carrinho");

  function abrirCheckout() {
    if (!estado.carrinho.length) return;
    abrirDrawer("checkout");
    window.setTimeout(() => {
      const nome = $("#campo-nome");
      if (nome) nome.focus();
    }, 60);
  }

  function renderResumoCheckout() {
    const lista = $("#checkout-resumo");
    const total = $("#checkout-total");
    if (!lista) return;

    const itens = itensDoCarrinho();
    lista.innerHTML = itens
      .map(
        ({ viagem: v, qtd, subtotal }) => `
        <li><span>${qtd}× ${esc(v.titulo)}</span><strong>${fmtPreco(subtotal)}</strong></li>`
      )
      .join("");

    if (total) total.textContent = fmtPreco(totalCarrinho());
    renderLinksPagamento($("#checkout-links-pagamento"), itens);
  }

  function linksDePagamento(itens) {
    const vistos = new Set();
    const links = [];
    itens.forEach(({ viagem }) => {
      if (viagem.linkPagamento && !vistos.has(viagem.linkPagamento)) {
        vistos.add(viagem.linkPagamento);
        links.push({ titulo: viagem.titulo, url: viagem.linkPagamento });
      }
    });
    return links;
  }

  function renderLinksPagamento(container, itens) {
    if (!container) return;
    const links = linksDePagamento(itens);
    container.hidden = links.length === 0;
    if (!links.length) {
      container.innerHTML = "";
      return;
    }

    container.innerHTML =
      `<p class="nota">Prefere pagar agora? Ambiente seguro do organizador (link externo):</p>` +
      links
        .map(
          (link) => `<a class="btn btn--secundario" href="${esc(link.url)}" target="_blank" rel="noopener">
            ${icone("i-link-externo")} Pagar — ${esc(link.titulo)}
          </a>`
        )
        .join("");
  }

  /* --------------------------------------------------------------- checkout */
  const CAMPOS = {
    nome: {
      el: () => $("#campo-nome"),
      erro: () => $("#erro-nome"),
      validar: (valor) => valor.trim().length >= 3 && /[A-Za-zÀ-ÿ]/.test(valor),
      mensagem: "Informe seu nome completo."
    },
    whatsapp: {
      el: () => $("#campo-whatsapp"),
      erro: () => $("#erro-whatsapp"),
      validar: (valor) => {
        const d = soDigitos(valor);
        return (d.length === 10 || d.length === 11) && Number(d.slice(0, 2)) >= 11;
      },
      mensagem: "Informe um WhatsApp válido com DDD."
    },
    cpf: {
      el: () => $("#campo-cpf"),
      erro: () => $("#erro-cpf"),
      validar: (valor) => cpfValido(valor),
      mensagem: "CPF inválido. Confira os 11 dígitos."
    },
    aceite: {
      el: () => $("#aceite-termos"),
      erro: () => $("#erro-aceite"),
      validar: () => Boolean($("#aceite-termos") && $("#aceite-termos").checked),
      mensagem: "Aceite os termos para continuar."
    }
  };

  function cpfValido(valor) {
    const cpf = soDigitos(valor);
    if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false;

    let soma = 0;
    for (let i = 0; i < 9; i += 1) soma += Number(cpf[i]) * (10 - i);
    let digito = (soma * 10) % 11;
    if (digito === 10) digito = 0;
    if (digito !== Number(cpf[9])) return false;

    soma = 0;
    for (let i = 0; i < 10; i += 1) soma += Number(cpf[i]) * (11 - i);
    digito = (soma * 10) % 11;
    if (digito === 10) digito = 0;
    return digito === Number(cpf[10]);
  }

  function exibirErroCampo(chave, mensagem) {
    const campo = CAMPOS[chave];
    const el = campo.el();
    const erro = campo.erro();
    if (!el || !erro) return;
    if (mensagem) {
      el.setAttribute("aria-invalid", "true");
      if (chave !== "aceite") el.setAttribute("aria-describedby", `erro-${chave}`);
      erro.textContent = mensagem;
      erro.hidden = false;
    } else {
      el.removeAttribute("aria-invalid");
      if (chave === "cpf") el.setAttribute("aria-describedby", "erro-cpf ajuda-cpf");
      erro.hidden = true;
      erro.textContent = "";
    }
  }

  function validarCampo(chave, silencioso = false) {
    const campo = CAMPOS[chave];
    const el = campo.el();
    if (!el) return true;
    const valor = chave === "aceite" ? el.checked : el.value;
    const ok = campo.validar(valor);
    if (!silencioso || !ok) exibirErroCampo(chave, ok ? "" : campo.mensagem);
    return ok;
  }

  function validarFormulario() {
    const erros = [];
    Object.keys(CAMPOS).forEach((chave) => {
      if (!validarCampo(chave, true)) erros.push({ chave, mensagem: CAMPOS[chave].mensagem });
    });

    const resumo = $("#checkout-erros");
    if (erros.length) {
      resumo.hidden = false;
      resumo.innerHTML =
        `<strong>Confira estes campos:</strong><ul>` +
        erros.map((e) => `<li>${esc(e.mensagem)}</li>`).join("") +
        `</ul>`;
      const primeiro = CAMPOS[erros[0].chave].el();
      if (primeiro) primeiro.focus();
    } else {
      resumo.hidden = true;
      resumo.innerHTML = "";
    }

    return erros.length === 0;
  }

  function gerarProtocolo() {
    const ano = new Date().getFullYear();
    const numero = String(Math.floor(100000 + Math.random() * 900000));
    return `UT-${ano}-${numero}`;
  }

  function montarMensagemWhatsApp(pedido) {
    const itens = pedido.itens
      .map((item) => `- ${item.qtd}x ${item.titulo} — ${item.dataLabel} — ${fmtPreco(item.subtotal)}`)
      .join("\n");

    return [
      "Olá, Uai Trekking! Quero reservar uma expedição.",
      "",
      `*Protocolo:* ${pedido.protocolo}`,
      `*Nome:* ${pedido.cliente.nome}`,
      `*CPF:* ${pedido.cliente.cpf}`,
      `*WhatsApp:* ${pedido.cliente.whatsapp}`,
      "",
      "*Itens:*",
      itens,
      "",
      `*Total:* ${fmtPreco(pedido.total)}`,
      `*Observações:* ${pedido.cliente.observacoes || "Nenhuma"}`,
      "",
      "Pode me confirmar disponibilidade e as formas de pagamento?"
    ].join("\n");
  }

  /**
   * PONTO ÚNICO DE INTEGRAÇÃO COM PAGAMENTO
   * ----------------------------------------------------------------------
   * Hoje: apenas monta o link do WhatsApp e lista links externos de pagamento
   * (quando a viagem tiver `linkPagamento`). Nada é cobrado neste site.
   *
   * Para integrar Mercado Pago, Stripe, Asaas ou um webhook:
   * 1) envie `pedido` ao seu endpoint/API com o preço calculado no servidor;
   * 2) receba a URL de checkout ou o link de pagamento;
   * 3) devolva `{ whatsappUrl, linksPagamento }` no mesmo formato abaixo.
   * Nunca colete cartão/CVV/Pix neste front-end.
   */
  function processarCheckout(pedido) {
    const texto = montarMensagemWhatsApp(pedido);
    const whatsappUrl = `https://wa.me/${estado.dados.config.whatsapp}?text=${encodeURIComponent(texto)}`;

    const linksPagamento = linksDePagamento(
      pedido.itens
        .map((item) => ({ viagem: acharViagem(item.viagemId) }))
        .filter((item) => item.viagem)
    );

    return { whatsappUrl, linksPagamento, texto };
  }

  function enviarReserva(evento) {
    evento.preventDefault();
    if (!estado.carrinho.length) {
      mostrarToast("Sua mochila está vazia. Escolha uma expedição.", "erro");
      return;
    }
    if (!validarFormulario()) {
      mostrarToast("Confira os campos destacados para continuar.", "erro");
      return;
    }

    const itens = itensDoCarrinho();
    const pedido = {
      protocolo: gerarProtocolo(),
      criadoEm: new Date().toISOString(),
      cliente: {
        nome: $("#campo-nome").value.trim().replace(/\s+/g, " "),
        whatsapp: $("#campo-whatsapp").value.trim(),
        cpf: $("#campo-cpf").value.trim(),
        observacoes: $("#campo-obs").value.trim()
      },
      itens: itens.map(({ viagem, qtd, subtotal }) => ({
        viagemId: viagem.id,
        titulo: viagem.titulo,
        dataLabel: viagem.dataLabel,
        qtd,
        precoUnitario: viagem.preco,
        subtotal
      })),
      total: totalCarrinho()
    };

    const resultado = processarCheckout(pedido);
    estado.ultimoPedido = { pedido, resultado };

    const janela = window.open(resultado.whatsappUrl, "_blank", "noopener");
    if (!janela) {
      mostrarToast("Se o WhatsApp não abrir, use o botão na tela de confirmação.", "info", { duracao: 6000 });
    }

    renderConfirmacao(pedido, resultado);

    estado.carrinho = [];
    salvarCarrinho();
    renderCarrinho();
    mostrarView("confirmacao");
    mostrarToast("Reserva enviada! Confirme os detalhes no WhatsApp.", "sucesso", { duracao: 6000 });

    const tituloConfirmacao = $("#confirmacao h3");
    if (tituloConfirmacao) {
      tituloConfirmacao.setAttribute("tabindex", "-1");
      tituloConfirmacao.focus();
    }
  }

  function renderConfirmacao(pedido, resultado) {
    $("#protocolo").textContent = pedido.protocolo;

    $("#confirmacao-itens").innerHTML = pedido.itens
      .map(
        (item) => `<li><span>${item.qtd}× ${esc(item.titulo)}</span><strong>${fmtPreco(item.subtotal)}</strong></li>`
      )
      .join("");
    $("#confirmacao-total").textContent = fmtPreco(pedido.total);

    const botao = $("#btn-whatsapp");
    botao.href = resultado.whatsappUrl;

    const wrap = $("#btn-pagamento-wrap");
    wrap.hidden = resultado.linksPagamento.length === 0;
    wrap.innerHTML = resultado.linksPagamento
      .map(
        (link) => `<a class="btn btn--secundario" href="${esc(link.url)}" target="_blank" rel="noopener">
          ${icone("i-link-externo")} Pagar agora — ${esc(link.titulo)}
        </a>`
      )
      .join("");
  }

  function ligarFormulario() {
    const form = $("#form-checkout");
    if (!form) return;

    form.addEventListener("submit", enviarReserva);

    Object.keys(CAMPOS).forEach((chave) => {
      const el = CAMPOS[chave].el();
      if (!el) return;
      const evento = chave === "aceite" ? "change" : "blur";
      el.addEventListener(evento, () => validarCampo(chave));

      if (chave !== "aceite") {
        el.addEventListener("input", () => {
          if (el.getAttribute("aria-invalid") === "true") validarCampo(chave);
        });
      }
    });

    const whats = $("#campo-whatsapp");
    if (whats) {
      whats.addEventListener("input", () => {
        const mask = mascaraWhatsApp(whats.value);
        if (whats.value !== mask) whats.value = mask;
      });
    }

    const cpf = $("#campo-cpf");
    if (cpf) {
      cpf.addEventListener("input", () => {
        const mask = mascaraCPF(cpf.value);
        if (cpf.value !== mask) cpf.value = mask;
      });
    }
  }

  function mascaraWhatsApp(valor) {
    const d = soDigitos(valor).slice(0, 11);
    if (!d) return "";
    if (d.length <= 2) return `(${d}`;
    const ddd = d.slice(0, 2);
    const resto = d.slice(2);
    if (resto.length <= 4) return `(${ddd}) ${resto}`;
    const corte = resto.length > 8 ? 5 : 4;
    return `(${ddd}) ${resto.slice(0, corte)}-${resto.slice(corte)}`;
  }

  function mascaraCPF(valor) {
    const d = soDigitos(valor).slice(0, 11);
    if (d.length > 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
    if (d.length > 6) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
    if (d.length > 3) return `${d.slice(0, 3)}.${d.slice(3)}`;
    return d;
  }

  /* --------------------------------------------------------------- camadas */
  function abrirCamada(el) {
    if (!el) return;
    el.hidden = false;
    atualizarScrollBody();
  }

  function atualizarScrollBody() {
    const aberto = ["#modal-detalhe", "#drawer-carrinho", "#lightbox"].some((sel) => {
      const el = $(sel);
      return el && !el.hidden;
    });
    document.body.classList.toggle("sem-scroll", aberto);

    if (aberto) {
      const larguraBarra = window.innerWidth - document.documentElement.clientWidth;
      document.body.style.paddingRight = larguraBarra > 0 ? `${larguraBarra}px` : "";
    } else {
      document.body.style.paddingRight = "";
    }
  }

  function restaurarFoco() {
    const alvo = estado.focoAnterior;
    estado.focoAnterior = null;
    if (alvo && alvo.isConnected && alvo.offsetParent !== null) {
      alvo.focus();
    } else {
      $("#btn-carrinho")?.focus();
    }
  }

  function focaveis(container) {
    return $$(
      'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      container
    ).filter((el) => el.offsetParent !== null && !el.closest("[hidden]"));
  }

  function prenderFoco(evento, container) {
    if (evento.key !== "Tab") return;
    const lista = focaveis(container);
    if (!lista.length) return;
    const primeiro = lista[0];
    const ultimo = lista[lista.length - 1];
    const ativo = document.activeElement;

    if (evento.shiftKey && (ativo === primeiro || !container.contains(ativo))) {
      evento.preventDefault();
      ultimo.focus();
    } else if (!evento.shiftKey && (ativo === ultimo || !container.contains(ativo))) {
      evento.preventDefault();
      primeiro.focus();
    }
  }

  function camadaAtual() {
    if (!$("#lightbox").hidden) return $("#lightbox .lightbox__dialogo");
    if (!$("#drawer-carrinho").hidden) return $("#drawer-carrinho .drawer__painel");
    if (!$("#modal-detalhe").hidden) return $("#modal-detalhe .modal__dialogo");
    return null;
  }

  /* --------------------------------------------------------------- toasts */
  function mostrarToast(texto, tipo = "info", opcoes = {}) {
    const container = $("#toasts");
    if (!container) return;

    while (container.children.length >= 2) container.firstElementChild.remove();

    const toast = document.createElement("div");
    toast.className = `toast toast--${tipo}`;
    toast.setAttribute("role", tipo === "erro" ? "alert" : "status");

    const iconeId = tipo === "erro" ? "i-alerta" : tipo === "sucesso" ? "i-check-circulo" : "i-folha";
    toast.innerHTML = `
      <span class="toast__icone">${icone(iconeId)}</span>
      <p class="toast__texto">${esc(texto)}</p>`;

    if (opcoes.acao) {
      const acao = document.createElement("button");
      acao.type = "button";
      acao.className = "toast__acao";
      acao.textContent = opcoes.acao.rotulo;
      acao.addEventListener("click", () => {
        remover();
        opcoes.acao.aoClicar?.();
      });
      toast.appendChild(acao);
    }

    const fechar = document.createElement("button");
    fechar.type = "button";
    fechar.className = "toast__fechar";
    fechar.setAttribute("aria-label", "Fechar aviso");
    fechar.innerHTML = icone("i-fechar");
    fechar.addEventListener("click", () => remover());
    toast.appendChild(fechar);

    let tempo = window.setTimeout(remover, opcoes.duracao || 4000);

    function pausar() {
      window.clearTimeout(tempo);
    }
    function retomar() {
      window.clearTimeout(tempo);
      tempo = window.setTimeout(remover, 2000);
    }
    function remover() {
      window.clearTimeout(tempo);
      if (toast.isConnected) toast.remove();
    }

    toast.addEventListener("mouseenter", pausar);
    toast.addEventListener("focusin", pausar);
    toast.addEventListener("mouseleave", retomar);
    toast.addEventListener("focusout", retomar);

    container.appendChild(toast);
  }

  /* --------------------------------------------------------------- menu */
  function fecharMenu() {
    const menu = $("#menu-mobile");
    const btn = $("#btn-menu");
    if (!menu || menu.hidden) return;
    menu.hidden = true;
    estado.menuAberto = false;
    btn.setAttribute("aria-expanded", "false");
    btn.setAttribute("aria-label", "Abrir menu");
    btn.innerHTML = icone("i-menu");
  }

  function alternarMenu() {
    const menu = $("#menu-mobile");
    const btn = $("#btn-menu");
    if (!menu || !btn) return;

    estado.menuAberto = !estado.menuAberto;
    menu.hidden = !estado.menuAberto;
    btn.setAttribute("aria-expanded", String(estado.menuAberto));
    btn.setAttribute("aria-label", estado.menuAberto ? "Fechar menu" : "Abrir menu");
    btn.innerHTML = icone(estado.menuAberto ? "i-fechar" : "i-menu");
  }

  /* --------------------------------------------------------------- eventos */
  function ligarEventos() {
    /* Cabeçalho / menu */
    $("#btn-menu")?.addEventListener("click", alternarMenu);
    $("#btn-carrinho")?.addEventListener("click", (e) => abrirDrawer("carrinho", e.currentTarget));
    $$("#menu-mobile a").forEach((a) => a.addEventListener("click", fecharMenu));

    /* Filtros */
    $("#filtro-destino")?.addEventListener("change", (e) => {
      estado.filtros.destino = e.target.value;
      renderVitrine();
    });
    $("#filtro-preco")?.addEventListener("change", (e) => {
      estado.filtros.preco = e.target.value;
      renderVitrine();
    });
    $("#filtro-categoria")?.addEventListener("change", (e) => {
      estado.filtros.categoria = e.target.value;
      renderVitrine();
    });
    $("#chips-dificuldade")?.addEventListener("click", (e) => {
      const chip = e.target.closest("[data-dificuldade]");
      if (!chip) return;
      estado.filtros.dificuldade = chip.dataset.dificuldade;
      atualizarChipsDificuldade();
      renderVitrine();
    });
    $("#limpar-filtros")?.addEventListener("click", limparFiltros);

    /* Formulário */
    ligarFormulario();

    /* Voltar ao carrinho */
    $("#btn-voltar-carrinho")?.addEventListener("click", () => {
      mostrarView("carrinho");
      $("#btn-checkout")?.focus();
    });

    /* Clique global por data-acao / data-fechar */
    document.addEventListener("click", (e) => {
      const fechar = e.target.closest("[data-fechar]");
      if (fechar) {
        const tipo = fechar.dataset.fechar;
        if (tipo === "modal") fecharDetalhe();
        if (tipo === "drawer") fecharDrawer();
        if (tipo === "lightbox") fecharLightbox();
        return;
      }

      const alvo = e.target.closest("[data-acao]");
      if (!alvo) return;
      const acao = alvo.dataset.acao;
      const id = alvo.dataset.id;

      switch (acao) {
        case "ver-roteiro":
          abrirDetalhe(id, alvo);
          break;
        case "reservar-card":
          adicionarAoCarrinho(id, 1, { abrirCarrinho: true });
          break;
        case "limpar-filtros":
          limparFiltros();
          break;
        case "remover-filtro": {
          const filtro = alvo.dataset.filtro;
          if (filtro === "dificuldade") {
            estado.filtros.dificuldade = "todas";
            atualizarChipsDificuldade();
          } else {
            estado.filtros[filtro] = "";
            const mapa = { destino: "#filtro-destino", preco: "#filtro-preco", categoria: "#filtro-categoria" };
            const select = $(mapa[filtro]);
            if (select) select.value = "";
          }
          renderVitrine();
          break;
        }
        case "detalhe-menos":
          if (estado.detalhe.qtd > 1) {
            estado.detalhe.qtd -= 1;
            atualizarDetalhe();
          }
          break;
        case "detalhe-mais": {
          const v = acharViagem(estado.detalhe.id);
          if (v && estado.detalhe.qtd < v.vagas) {
            estado.detalhe.qtd += 1;
            atualizarDetalhe();
          }
          break;
        }
        case "adicionar": {
          const v = acharViagem(estado.detalhe.id);
          if (!v) break;
          const adicionou = adicionarAoCarrinho(v.id, estado.detalhe.qtd);
          if (adicionou) fecharDetalhe();
          break;
        }
        case "reservar-agora": {
          const v = acharViagem(estado.detalhe.id);
          if (!v) break;
          fecharDetalhe();
          adicionarAoCarrinho(v.id, estado.detalhe.qtd, { irParaCheckout: true });
          break;
        }
        case "abrir-checkout":
          abrirCheckout();
          break;
        case "continuar-explorando":
        case "fechar-ver-expedicoes":
          fecharDrawer();
          if (acao === "fechar-ver-expedicoes") {
            $("#roteiros")?.scrollIntoView({ behavior: "smooth", block: "start" });
          }
          break;
        case "fechar-drawer":
          fecharDrawer();
          break;
        case "carrinho-menos":
          alterarQtdCarrinho(id, -1);
          break;
        case "carrinho-mais":
          alterarQtdCarrinho(id, 1);
          break;
        case "remover-item":
          removerItem(id);
          break;
        case "abrir-lightbox":
          abrirLightbox(Number(alvo.dataset.index), alvo);
          break;
        case "lightbox-anterior":
          moverLightbox(-1);
          break;
        case "lightbox-proxima":
          moverLightbox(1);
          break;
        default:
          break;
      }
    });

    /* Teclado global */
    document.addEventListener("keydown", (e) => {
      const camada = camadaAtual();

      if (e.key === "Escape") {
        if (!$("#lightbox").hidden) fecharLightbox();
        else if (!$("#drawer-carrinho").hidden) fecharDrawer();
        else if (!$("#modal-detalhe").hidden) fecharDetalhe();
        else if (estado.menuAberto) fecharMenu();
        else return;
        return;
      }

      if (camada) {
        prenderFoco(e, camada);
        if (!$("#lightbox").hidden) {
          if (e.key === "ArrowLeft") moverLightbox(-1);
          if (e.key === "ArrowRight") moverLightbox(1);
        }
      }
    });

    /* Clique fora do menu mobile */
    document.addEventListener("click", (e) => {
      if (!estado.menuAberto) return;
      if (e.target.closest("#site-header")) return;
      fecharMenu();
    });

    /* Cabeçalho com sombra ao rolar */
    let ultimoRolado = false;
    window.addEventListener("scroll", () => {
      const rolado = window.scrollY > 8;
      if (rolado !== ultimoRolado) {
        $("#site-header")?.classList.toggle("is-rolado", rolado);
        ultimoRolado = rolado;
      }
    }, { passive: true });

    /* Swipe no lightbox */
    let toqueX = null;
    const lightbox = $("#lightbox");
    lightbox?.addEventListener("touchstart", (e) => {
      toqueX = e.changedTouches[0]?.clientX ?? null;
    }, { passive: true });
    lightbox?.addEventListener("touchend", (e) => {
      if (toqueX === null) return;
      const delta = (e.changedTouches[0]?.clientX ?? toqueX) - toqueX;
      if (Math.abs(delta) > 45) moverLightbox(delta > 0 ? -1 : 1);
      toqueX = null;
    }, { passive: true });
  }

  /* --------------------------------------------------------------- imagem */
  function garantirFallbackImagem() {
    if (window.utImgFallback) return;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500">
      <rect width="800" height="500" fill="#F1EEE5"/>
      <path d="M120 390l150-240 90 145 65-90 165 185H120Z" fill="#C3CCC2"/>
      <path d="M700 390l70-110v110h-70Z" fill="#DFE4DC"/>
      <text x="400" y="450" text-anchor="middle" font-family="sans-serif" font-size="22" fill="#5A6B62">Uai Trekking</text>
    </svg>`;
    window.utImgFallback = (img) => {
      if (!img || img.dataset.fallback === "1") return;
      img.dataset.fallback = "1";
      img.removeAttribute("srcset");
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    };
  }

  /* --------------------------------------------------------------- init */
  function iniciar() {
    garantirFallbackImagem();
    estado.dados = carregarDados();
    carregarCarrinho();
    aplicarConfig();
    renderFiltros();
    renderVitrine();
    renderGaleria();
    renderCarrinho();
    ligarEventos();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar, { once: true });
  } else {
    iniciar();
  }
})();
