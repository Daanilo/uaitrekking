/* ==========================================================================
   UAI TREKKING — admin.js
   Área do organizador: login local (SHA-256), CRUD de expedições e galeria,
   persistência em localStorage, exportação/importação e geração de data.js.

   IMPORTANTE: esta proteção é LOCAL (client-side). Ela evita acesso casual,
   mas não substitui autenticação de servidor. Não publique dados sensíveis.
   ========================================================================== */
(() => {
  "use strict";

  /* ------------------------------------------------------------- constantes */
  const CHAVE_DADOS = "ut:dados:v1";
  const CHAVE_SESSAO = "ut:admin:sessao";
  const CHAVE_TENTATIVAS = "ut:admin:tentativas";

  /* SHA-256 de "uaitrekking2026" — nunca guarde a senha em texto puro. */
  const SENHA_HASH = "b8d14f5fd10e59b63b1b59b6a6cf0e4782db09b91e1689ec951d8b18833a6733";
  const DURACAO_SESSAO = 8 * 60 * 60 * 1000; // 8 horas
  const MAX_TENTATIVAS = 5;
  const BLOQUEIO_MS = 60 * 1000;

  const CATEGORIAS = ["Trilha", "Cachoeira", "Travessia", "Gruta", "Mirante", "Camping"];
  const DIFICULDADES = ["Leve", "Moderado", "Intenso"];
  const DIAS_SEMANA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

  /* --------------------------------------------------------------- helpers */
  const $ = (seletor, escopo = document) => escopo.querySelector(seletor);
  const $$ = (seletor, escopo = document) => Array.from(escopo.querySelectorAll(seletor));
  const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
  const fmtPreco = (valor) => moeda.format(Number(valor) || 0);
  const soDigitos = (texto) => String(texto || "").replace(/\D/g, "");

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

  const clonar = (obj) => JSON.parse(JSON.stringify(obj));

  function slug(texto) {
    return String(texto || "")
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .toLowerCase().replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "").slice(0, 56) || "expedicao";
  }

  function urlHttp(valor) {
    try {
      const url = new URL(String(valor), window.location.href);
      return url.protocol === "http:" || url.protocol === "https:";
    } catch {
      return false;
    }
  }

  function urlImagemValida(valor) {
    const texto = String(valor || "").trim();
    if (!texto) return false;
    if (/^https?:\/\//i.test(texto)) return urlHttp(texto);
    return /^(\.{0,2}\/)/.test(texto); // caminho local do site
  }

  function formatarDataLabel(iso) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
    if (!match) return "";
    const [, ano, mes, dia] = match;
    const data = new Date(Number(ano), Number(mes) - 1, Number(dia));
    return `${DIAS_SEMANA[data.getDay()]}, ${dia}/${mes}/${ano}`;
  }

  function horaCurta(timestamp) {
    return new Date(timestamp).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  }

  function hojeIso() {
    const agora = new Date();
    return `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, "0")}-${String(agora.getDate()).padStart(2, "0")}`;
  }

  function plural(n, singular, pluralTexto) {
    return `${n} ${n === 1 ? singular : pluralTexto}`;
  }

  function idUnico(base, existentes, ignorar) {
    const usados = new Set(existentes.filter((id) => id && id !== ignorar));
    const raiz = slug(base);
    let id = raiz;
    let contador = 2;
    while (usados.has(id)) {
      id = `${raiz}-${contador}`;
      contador += 1;
    }
    return id;
  }

  function garantirIdsUnicos(lista) {
    const usados = new Set();
    lista.forEach((item) => {
      if (!item.id || usados.has(item.id)) {
        let n = 2;
        const base = item.id || "item";
        item.id = base;
        while (usados.has(item.id)) {
          item.id = `${base}-${n}`;
          n += 1;
        }
      }
      usados.add(item.id);
    });
    return lista;
  }

  /* -------------------------------------------------------------- sha-256 */
  const SHA_K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];

  const rotr = (x, n) => (x >>> n) | (x << (32 - n));

  /** SHA-256 em bytes, usado apenas se crypto.subtle não estiver disponível. */
  function sha256Hex(bytes) {
    const tamanho = bytes.length;
    const total = (((tamanho + 8) >> 6) + 1) << 6;
    const padded = new Uint8Array(total);
    padded.set(bytes);
    padded[tamanho] = 0x80;

    const view = new DataView(padded.buffer);
    view.setUint32(total - 8, Math.floor(tamanho / 0x20000000));
    view.setUint32(total - 4, (tamanho << 3) >>> 0);

    let h0 = 0x6a09e667;
    let h1 = 0xbb67ae85;
    let h2 = 0x3c6ef372;
    let h3 = 0xa54ff53a;
    let h4 = 0x510e527f;
    let h5 = 0x9b05688c;
    let h6 = 0x1f83d9ab;
    let h7 = 0x5be0cd19;

    const w = new Uint32Array(64);

    for (let offset = 0; offset < total; offset += 64) {
      for (let i = 0; i < 16; i += 1) w[i] = view.getUint32(offset + i * 4);
      for (let i = 16; i < 64; i += 1) {
        const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }

      let a = h0;
      let b = h1;
      let c = h2;
      let d = h3;
      let e = h4;
      let f = h5;
      let g = h6;
      let h = h7;

      for (let i = 0; i < 64; i += 1) {
        const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = (e & f) ^ (~e & g);
        const t1 = (h + S1 + ch + SHA_K[i] + w[i]) >>> 0;
        const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) >>> 0;

        h = g;
        g = f;
        f = e;
        e = (d + t1) >>> 0;
        d = c;
        c = b;
        b = a;
        a = (t1 + t2) >>> 0;
      }

      h0 = (h0 + a) >>> 0;
      h1 = (h1 + b) >>> 0;
      h2 = (h2 + c) >>> 0;
      h3 = (h3 + d) >>> 0;
      h4 = (h4 + e) >>> 0;
      h5 = (h5 + f) >>> 0;
      h6 = (h6 + g) >>> 0;
      h7 = (h7 + h) >>> 0;
    }

    return [h0, h1, h2, h3, h4, h5, h6, h7]
      .map((valor) => valor.toString(16).padStart(8, "0"))
      .join("");
  }

  async function hashSenha(texto) {
    const bytes = new TextEncoder().encode(texto);
    try {
      if (window.crypto && window.crypto.subtle) {
        const buffer = await window.crypto.subtle.digest("SHA-256", bytes);
        return Array.from(new Uint8Array(buffer))
          .map((b) => b.toString(16).padStart(2, "0"))
          .join("");
      }
    } catch {
      /* file:// ou contexto sem crypto.subtle: usa o fallback abaixo */
    }
    return sha256Hex(bytes);
  }

  /* ---------------------------------------------------------------- estado */
  const estado = {
    dados: null,
    publicado: null,
    temLocal: false,
    sujo: false,
    salvoEm: null,
    secao: "viagens",
    busca: "",
    editandoViagemId: null,
    editandoFotoId: null,
    confirmacao: null,
    previewViagem: "",
    previewFoto: ""
  };

  /* -------------------------------------------------------------- dados */
  function normalizarConfig(config = {}) {
    const base = (window.DATA && window.DATA.config) || {};
    const fonte = { ...base, ...(config && typeof config === "object" ? config : {}) };
    return {
      whatsapp: soDigitos(fonte.whatsapp) || "5537998671199",
      whatsappExibicao: String(fonte.whatsappExibicao || "(37) 99867-1199"),
      email: String(fonte.email || "contato@uaitrekking.com.br"),
      site: String(fonte.site || "www.uaitrekking.com.br"),
      cidade: String(fonte.cidade || "Belo Horizonte & interior • MG"),
      instagram: String(fonte.instagram || ""),
      heroImagem: String(fonte.heroImagem || ""),
      heroImagemAlt: String(fonte.heroImagemAlt || "Paisagem de Minas Gerais"),
      avisoDados: String(fonte.avisoDados || "")
    };
  }

  function normalizarViagem(v) {
    if (!v || typeof v !== "object") return null;
    const titulo = String(v.titulo || "").trim();
    if (!titulo) return null;

    const data = String(v.data || "");
    const dificuldade = DIFICULDADES.includes(v.dificuldade) ? v.dificuldade : "Leve";
    const categoria = CATEGORIAS.includes(v.categoria) ? v.categoria : "Trilha";

    return {
      id: String(v.id || slug(titulo)),
      titulo,
      local: String(v.local || "").trim(),
      categoria,
      dificuldade,
      data,
      dataLabel: String(v.dataLabel || formatarDataLabel(data) || ""),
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
      linkPagamento: /^https?:\/\//i.test(String(v.linkPagamento || "")) ? String(v.linkPagamento) : ""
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

  function normalizarDados(fonte) {
    const base = fonte && typeof fonte === "object" ? fonte : {};
    const viagens = garantirIdsUnicos(
      (Array.isArray(base.viagens) ? base.viagens : []).map(normalizarViagem).filter(Boolean)
    );
    const galeria = garantirIdsUnicos(
      (Array.isArray(base.galeria) ? base.galeria : []).map(normalizarFoto).filter(Boolean)
    ).sort((a, b) => a.ordem - b.ordem);
    galeria.forEach((foto, indice) => { foto.ordem = indice + 1; });

    return {
      config: normalizarConfig(base.config),
      viagens,
      galeria
    };
  }

  function carregarDadosIniciais() {
    const publicado = normalizarDados(window.DATA);
    let dados = clonar(publicado);
    let temLocal = false;

    try {
      const bruto = localStorage.getItem(CHAVE_DADOS);
      if (bruto) {
        const salvo = JSON.parse(bruto);
        if (salvo && Array.isArray(salvo.viagens) && Array.isArray(salvo.galeria)) {
          dados = normalizarDados(salvo);
          temLocal = true;
        }
      }
    } catch {
      /* dados publicados continuam valendo */
    }

    estado.publicado = publicado;
    estado.dados = dados;
    estado.temLocal = temLocal;
  }

  /* --------------------------------------------------------------- sessão */
  function lerTentativas() {
    try {
      const valor = JSON.parse(localStorage.getItem(CHAVE_TENTATIVAS) || "null");
      if (valor && typeof valor === "object") {
        return {
          contagem: Math.max(0, parseInt(valor.contagem, 10) || 0),
          bloqueadoAte: Math.max(0, Number(valor.bloqueadoAte) || 0)
        };
      }
    } catch {
      /* ignora */
    }
    return { contagem: 0, bloqueadoAte: 0 };
  }

  function salvarTentativas(valor) {
    try {
      localStorage.setItem(CHAVE_TENTATIVAS, JSON.stringify(valor));
    } catch {
      /* modo privado: bloqueio só dura a página */
    }
  }

  function sessaoValida() {
    try {
      const sessao = JSON.parse(sessionStorage.getItem(CHAVE_SESSAO) || "null");
      return Boolean(sessao && Number(sessao.expiraEm) > Date.now());
    } catch {
      return false;
    }
  }

  function abrirSessao() {
    try {
      sessionStorage.setItem(
        CHAVE_SESSAO,
        JSON.stringify({ expiraEm: Date.now() + DURACAO_SESSAO, criadaEm: Date.now() })
      );
    } catch {
      /* sem sessionStorage a sessão fica apenas na memória desta página */
    }
  }

  function mostrarErroLogin(mensagem) {
    const erro = $("#erro-login");
    if (!erro) return;
    erro.textContent = mensagem || "";
    erro.hidden = !mensagem;
  }

  async function entrar(evento) {
    evento.preventDefault();
    const campo = $("#campo-senha");
    const botao = $("#btn-entrar");
    const senha = campo ? campo.value : "";

    if (!senha) {
      mostrarErroLogin("Digite a senha para entrar.");
      campo?.focus();
      return;
    }

    const tentativas = lerTentativas();
    if (tentativas.bloqueadoAte > Date.now()) {
      const segundos = Math.ceil((tentativas.bloqueadoAte - Date.now()) / 1000);
      mostrarErroLogin(`Muitas tentativas. Tente novamente em ${segundos}s.`);
      campo.select();
      return;
    }

    if (botao) {
      botao.disabled = true;
      botao.innerHTML = `${icone("a-cadeado")} Verificando…`;
    }
    mostrarErroLogin("");

    const hash = await hashSenha(senha);

    if (botao) {
      botao.disabled = false;
      botao.innerHTML = `${icone("a-cadeado")} Entrar`;
    }

    if (hash === SENHA_HASH) {
      salvarTentativas({ contagem: 0, bloqueadoAte: 0 });
      abrirSessao();
      campo.value = "";
      entrarNoApp();
      return;
    }

    const proxima = { contagem: tentativas.contagem + 1, bloqueadoAte: 0 };
    if (proxima.contagem >= MAX_TENTATIVAS) {
      proxima.contagem = 0;
      proxima.bloqueadoAte = Date.now() + BLOQUEIO_MS;
      mostrarErroLogin("Muitas tentativas. Acesso bloqueado por 60 segundos.");
    } else {
      const restantes = MAX_TENTATIVAS - proxima.contagem;
      mostrarErroLogin(`Senha incorreta. ${restantes} tentativa${restantes === 1 ? "" : "s"} restante${restantes === 1 ? "" : "s"}.`);
    }
    salvarTentativas(proxima);
    campo.select();
  }

  function entrarNoApp() {
    $("#login-admin").hidden = true;
    $("#admin-app").hidden = false;
    mostrarSecao(estado.secao);
    renderTudo();
    atualizarStatus();

    const titulo = estado.secao === "viagens" ? $("#titulo-viagens") : $("#admin-app h1");
    if (titulo) {
      titulo.setAttribute("tabindex", "-1");
      titulo.focus({ preventScroll: true });
    }
  }

  function sair(forcar = false) {
    if (!forcar && estado.sujo) {
      abrirConfirmacao({
        titulo: "Sair sem salvar?",
        texto: "Há alterações que ainda não foram salvas neste navegador. Se sair agora, elas serão perdidas.",
        rotulo: "Sair sem salvar",
        perigo: true,
        aoConfirmar: () => sair(true)
      });
      return;
    }

    try {
      sessionStorage.removeItem(CHAVE_SESSAO);
    } catch {
      /* ignora */
    }
    estado.sujo = false;
    $("#admin-app").hidden = true;
    $("#login-admin").hidden = false;
    $("#form-login").reset();
    mostrarErroLogin("");
    $("#campo-senha")?.focus();
  }

  function verificarExpiracao() {
    if ($("#admin-app").hidden) return;
    if (!sessaoValida()) {
      sair(true);
      mostrarToast("Sessão expirada. Entre novamente.", "info");
    }
  }

  /* ----------------------------------------------------------- navegação */
  function mostrarSecao(secao) {
    estado.secao = secao;
    $$("#nav-admin button").forEach((botao) => {
      const ativo = botao.dataset.secao === secao;
      botao.classList.toggle("is-ativo", ativo);
      if (ativo) botao.setAttribute("aria-current", "page");
      else botao.removeAttribute("aria-current");
    });

    ["viagens", "galeria", "dados"].forEach((nome) => {
      const bloco = $(`#secao-${nome}`);
      if (bloco) bloco.hidden = nome !== secao;
    });

    if (secao === "dados") atualizarResumo();
    if (secao === "viagens") renderViagens();
    if (secao === "galeria") renderGaleria();

    const titulo = $(`#titulo-${secao}`);
    if (titulo && document.activeElement !== $("#busca-viagens")) {
      titulo.setAttribute("tabindex", "-1");
      titulo.focus({ preventScroll: true });
    }
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  /* ------------------------------------------------------- status / toasts */
  function atualizarStatus() {
    const status = $("#status-salvo");
    if (!status) return;

    if (estado.sujo) {
      status.textContent = "Alterações não salvas. Clique em “Salvar no navegador”.";
      status.dataset.estado = "pendente";
    } else if (estado.salvoEm) {
      status.textContent = `Salvo neste navegador às ${horaCurta(estado.salvoEm)}.`;
      status.dataset.estado = "salvo";
    } else if (estado.temLocal) {
      status.textContent = "Dados editados neste navegador. Baixe o data.js para publicar.";
      status.dataset.estado = "local";
    } else {
      status.textContent = "Nenhuma alteração local. O site usa o data.js publicado.";
      status.dataset.estado = "publicado";
    }
  }

  function marcarSujo() {
    estado.sujo = true;
    estado.salvoEm = null;
    atualizarStatus();
  }

  function mostrarToast(texto, tipo = "info", opcoes = {}) {
    const container = $("#toasts");
    if (!container) return;

    while (container.children.length >= 2) container.firstElementChild.remove();

    const toast = document.createElement("div");
    toast.className = `toast toast--${tipo}`;
    toast.setAttribute("role", tipo === "erro" ? "alert" : "status");

    const iconeId = tipo === "erro" ? "a-alerta" : tipo === "sucesso" ? "a-check" : "a-montanha";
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
    fechar.innerHTML = icone("a-fechar");
    fechar.addEventListener("click", () => remover());
    toast.appendChild(fechar);

    let tempo = window.setTimeout(remover, opcoes.duracao || 4200);

    function pausar() {
      window.clearTimeout(tempo);
    }
    function retomar() {
      window.clearTimeout(tempo);
      tempo = window.setTimeout(remover, 2200);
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

  /* -------------------------------------------------------- tabela viagens */
  function viagensVisiveis() {
    const termo = estado.busca.trim().toLocaleLowerCase("pt-BR");
    const lista = estado.dados.viagens.filter((v) => {
      if (!termo) return true;
      return `${v.titulo} ${v.local} ${v.categoria}`.toLocaleLowerCase("pt-BR").includes(termo);
    });

    return lista.sort((a, b) => {
      const dataA = a.data || "9999-12-31";
      const dataB = b.data || "9999-12-31";
      if (dataA !== dataB) return dataA.localeCompare(dataB);
      return a.titulo.localeCompare(b.titulo, "pt-BR");
    });
  }

  function linhaViagem(v) {
    const publicada = v.ativo !== false;
    return `
      <tr>
        <td data-label="Expedição">
          <div class="celula-viagem">
            <img src="${esc(v.imagem)}" alt="" width="56" height="56" loading="lazy" onerror="adminImgFallback(this)">
            <div>
              <strong>${esc(v.titulo)}</strong>
              <small>${esc(v.categoria)}${v.destaque ? " • destaque" : ""}</small>
            </div>
          </div>
        </td>
        <td data-label="Local">${esc(v.local || "—")}</td>
        <td data-label="Data">${esc(v.dataLabel || "—")}</td>
        <td data-label="Nível"><span class="badge badge--${esc(v.dificuldade.toLowerCase())}">${esc(v.dificuldade)}</span></td>
        <td data-label="Preço"><strong>${fmtPreco(v.preco)}</strong></td>
        <td data-label="Vagas">${v.vagas}</td>
        <td data-label="Status">
          <span class="status ${publicada ? "status--publicada" : "status--rascunho"}">${publicada ? "Publicada" : "Rascunho"}</span>
        </td>
        <td data-label="Ações">
          <div class="acoes-tabela">
            <button class="icone-btn" type="button" data-acao="editar-viagem" data-id="${esc(v.id)}" aria-label="Editar ${esc(v.titulo)}" title="Editar">
              ${icone("a-editar")}
            </button>
            <button class="icone-btn" type="button" data-acao="duplicar-viagem" data-id="${esc(v.id)}" aria-label="Duplicar ${esc(v.titulo)}" title="Duplicar">
              ${icone("a-duplicar")}
            </button>
            <button class="icone-btn ${publicada ? "is-publicado" : ""}" type="button" data-acao="publicar-viagem" data-id="${esc(v.id)}" aria-label="${publicada ? "Despublicar" : "Publicar"} ${esc(v.titulo)}" title="${publicada ? "Despublicar" : "Publicar"}">
              ${icone("a-olho")}
            </button>
            <button class="icone-btn perigo" type="button" data-acao="excluir-viagem" data-id="${esc(v.id)}" aria-label="Excluir ${esc(v.titulo)}" title="Excluir">
              ${icone("a-lixeira")}
            </button>
          </div>
        </td>
      </tr>`;
  }

  function renderViagens() {
    const corpo = $("#lista-viagens");
    const contagem = $("#contagem-viagens");
    const vazio = $("#viagens-vazio");
    const tabelaWrap = $("#tabela-viagens")?.closest(".tabela-wrap");
    if (!corpo) return;

    const lista = viagensVisiveis();
    const total = estado.dados.viagens.length;
    const publicadas = estado.dados.viagens.filter((v) => v.ativo !== false).length;

    corpo.innerHTML = lista.map(linhaViagem).join("");

    if (contagem) {
      if (estado.busca.trim()) {
        contagem.textContent = `${lista.length} de ${total} ${total === 1 ? "expedição" : "expedições"}`;
      } else {
        contagem.textContent = `${plural(total, "expedição", "expedições")} • ${publicadas} publicada${publicadas === 1 ? "" : "s"}`;
      }
    }

    const vazia = lista.length === 0;
    if (vazio) {
      vazio.hidden = !vazia;
      const titulo = $("h3", vazio);
      const texto = $("p", vazio);
      const botao = $("#btn-nova-viagem-vazio");
      if (total === 0) {
        if (titulo) titulo.textContent = "Nenhuma expedição cadastrada";
        if (texto) texto.textContent = "Cadastre o primeiro roteiro para ele aparecer no site.";
        if (botao) botao.hidden = false;
      } else {
        if (titulo) titulo.textContent = "Nenhum resultado";
        if (texto) texto.textContent = "Tente outro título, local ou categoria.";
        if (botao) botao.hidden = true;
      }
    }
    if (tabelaWrap) tabelaWrap.hidden = vazia;
  }

  function acaoViagem(acao, id) {
    const viagem = estado.dados.viagens.find((v) => v.id === id);
    if (!viagem) return;

    switch (acao) {
      case "editar-viagem":
        abrirDialogoViagem(id);
        break;

      case "duplicar-viagem": {
        const copia = clonar(viagem);
        copia.titulo = `${viagem.titulo} (cópia)`.slice(0, 80);
        copia.id = idUnico(copia.titulo, estado.dados.viagens.map((v) => v.id));
        copia.destaque = false;
        estado.dados.viagens.push(copia);
        marcarSujo();
        renderViagens();
        mostrarToast("Expedição duplicada. Revise data, vagas e publicação.", "sucesso", {
          acao: { rotulo: "Editar cópia", aoClicar: () => abrirDialogoViagem(copia.id) }
        });
        break;
      }

      case "publicar-viagem": {
        viagem.ativo = viagem.ativo === false;
        marcarSujo();
        renderViagens();
        mostrarToast(
          viagem.ativo ? `“${viagem.titulo}” publicada.` : `“${viagem.titulo}” agora é rascunho.`,
          viagem.ativo ? "sucesso" : "info"
        );
        break;
      }

      case "excluir-viagem":
        abrirConfirmacao({
          titulo: "Excluir expedição",
          texto: `Excluir “${viagem.titulo}”? A ação remove o roteiro da lista e não pode ser desfeita depois de salvar.`,
          rotulo: "Excluir",
          perigo: true,
          aoConfirmar: () => {
            estado.dados.viagens = estado.dados.viagens.filter((v) => v.id !== id);
            marcarSujo();
            renderViagens();
            mostrarToast("Expedição excluída. Salve no navegador para aplicar.", "info");
          }
        });
        break;

      default:
        break;
    }
  }

  /* ------------------------------------------------------- diálogo viagem */
  function limparErros(container) {
    $$("[aria-invalid='true']", container).forEach((el) => el.removeAttribute("aria-invalid"));
    $$(".campo__erro[data-dinamico='1']", container).forEach((el) => el.remove());
    const resumo = $("#erros-viagem", container);
    if (resumo) {
      resumo.hidden = true;
      resumo.innerHTML = "";
    }
    const resumoFoto = $("#erros-foto", container);
    if (resumoFoto) {
      resumoFoto.hidden = true;
      resumoFoto.innerHTML = "";
    }
  }

  function definirErro(input, mensagem) {
    if (!input) return;
    const campo = input.closest(".campo");
    if (!campo) return;

    let erro = campo.querySelector(".campo__erro[data-dinamico='1']");
    if (mensagem) {
      input.setAttribute("aria-invalid", "true");
      if (!erro) {
        erro = document.createElement("p");
        erro.className = "campo__erro";
        erro.dataset.dinamico = "1";
        campo.appendChild(erro);
      }
      erro.textContent = mensagem;
      erro.hidden = false;
    } else {
      input.removeAttribute("aria-invalid");
      if (erro) erro.remove();
    }
  }

  function mostrarResumoErros(resumo, erros) {
    if (!resumo) return;
    resumo.hidden = erros.length === 0;
    resumo.innerHTML = erros.length
      ? `<strong>Confira estes campos:</strong><ul>${erros.map((e) => `<li>${esc(e)}</li>`).join("")}</ul>`
      : "";
  }

  function criarLinhaLista(container, valor = "") {
    const linha = document.createElement("div");
    linha.className = "linha-lista";
    linha.innerHTML = `
      <input type="text" value="${esc(valor)}" maxlength="120" aria-label="Item da lista">
      <button class="icone-btn" type="button" data-remover-linha aria-label="Remover item">
        ${icone("a-lixeira")}
      </button>`;
    container.appendChild(linha);
    return linha;
  }

  function valoresDaLista(container) {
    return $$("input", container)
      .map((input) => input.value.trim())
      .filter(Boolean);
  }

  function preencherLista(container, valores) {
    container.innerHTML = "";
    (valores && valores.length ? valores : [""]).forEach((valor) => criarLinhaLista(container, valor));
  }

  function atualizarPreview(input, wrap, img, tipo) {
    if (!input || !wrap || !img) return;
    const valor = input.value.trim();
    const valido = urlImagemValida(valor);

    if (valido) {
      wrap.classList.add("tem-imagem");
      img.removeAttribute("data-fallback");
      img.src = valor;
      if (tipo === "viagem") estado.previewViagem = valor;
      else estado.previewFoto = valor;
    } else {
      wrap.classList.remove("tem-imagem");
      img.removeAttribute("src");
      if (tipo === "viagem") estado.previewViagem = "";
      else estado.previewFoto = "";
    }
  }

  function abrirDialogoViagem(id) {
    const dialogo = $("#dialogo-viagem");
    const form = $("#form-viagem");
    if (!dialogo || !form) return;

    form.reset();
    limparErros(form);
    estado.editandoViagemId = id || null;

    const viagem = id ? estado.dados.viagens.find((v) => v.id === id) : null;
    $("#titulo-dialogo-viagem").textContent = viagem ? "Editar expedição" : "Nova expedição";

    $("#v-titulo").value = viagem?.titulo || "";
    $("#v-local").value = viagem?.local || "";
    $("#v-data").value = viagem?.data || "";
    $("#v-categoria").value = viagem?.categoria || "Trilha";
    $("#v-dificuldade").value = viagem?.dificuldade || "Leve";
    $("#v-duracao").value = viagem?.duracao || "";
    $("#v-preco").value = viagem ? Number(viagem.preco).toFixed(2) : "";
    $("#v-dias").value = viagem ? viagem.dias : 1;
    $("#v-noites").value = viagem ? viagem.noites : 0;
    $("#v-vagas").value = viagem ? viagem.vagas : 12;
    $("#v-imagem").value = viagem?.imagem || "";
    $("#v-imagem-alt").value = viagem?.imagemAlt || "";
    $("#v-resumo").value = viagem?.resumo || "";
    $("#v-descricao").value = viagem?.descricao || "";
    $("#v-itinerario").value = viagem?.itinerario || "";
    $("#v-link").value = viagem?.linkPagamento || "";
    $("#v-destaque").checked = Boolean(viagem?.destaque);
    $("#v-ativo").checked = viagem ? viagem.ativo !== false : true;

    preencherLista($("#lista-inclusos"), viagem?.inclusos || [""]);
    preencherLista($("#lista-levar"), viagem?.oQueLevar || [""]);
    $("#contador-resumo").textContent = String($("#v-resumo").value.length);

    atualizarPreview($("#v-imagem"), $("#v-preview").closest(".preview-imagem"), $("#v-preview"), "viagem");

    dialogo.showModal();
    window.setTimeout(() => $("#v-titulo")?.focus(), 40);
  }

  function validarViagem() {
    const form = $("#form-viagem");
    limparErros(form);
    const erros = [];

    const pegar = (seletor) => $(seletor);
    const valor = (seletor) => (pegar(seletor)?.value || "").trim();

    const titulo = valor("#v-titulo");
    const local = valor("#v-local");
    const data = valor("#v-data");
    const categoria = valor("#v-categoria");
    const dificuldade = valor("#v-dificuldade");
    const duracao = valor("#v-duracao");
    const precoTexto = valor("#v-preco");
    const preco = Number(precoTexto.replace(",", "."));
    const dias = parseInt(valor("#v-dias"), 10);
    const noites = parseInt(valor("#v-noites"), 10);
    const vagas = parseInt(valor("#v-vagas"), 10);
    const imagem = valor("#v-imagem");
    const imagemAlt = valor("#v-imagem-alt");
    const resumo = valor("#v-resumo");
    const descricao = valor("#v-descricao");
    const itinerario = valor("#v-itinerario");
    const link = valor("#v-link");
    const inclusos = valoresDaLista($("#lista-inclusos"));
    const oQueLevar = valoresDaLista($("#lista-levar"));

    const checar = (condicao, seletor, mensagem) => {
      const campo = pegar(seletor);
      definirErro(campo, condicao ? "" : mensagem);
      if (!condicao) erros.push(mensagem);
      return condicao;
    };

    checar(titulo.length >= 8 && titulo.length <= 80, "#v-titulo", "Título deve ter entre 8 e 80 caracteres.");
    checar(Boolean(local), "#v-local", "Informe o local (cidade/parque + UF).");
    checar(/^\d{4}-\d{2}-\d{2}$/.test(data), "#v-data", "Informe a data de saída.");
    checar(CATEGORIAS.includes(categoria), "#v-categoria", "Selecione uma categoria válida.");
    checar(DIFICULDADES.includes(dificuldade), "#v-dificuldade", "Selecione a dificuldade.");
    checar(Boolean(duracao), "#v-duracao", "Informe a duração (ex.: Bate-volta (1 dia)).");
    checar(Number.isFinite(preco) && preco >= 10, "#v-preco", "Preço mínimo de R$ 10,00 por pessoa.");
    checar(Number.isInteger(dias) && dias >= 0, "#v-dias", "Dias deve ser um número inteiro maior ou igual a zero.");
    checar(Number.isInteger(noites) && noites >= 0, "#v-noites", "Noites deve ser um número inteiro maior ou igual a zero.");
    checar(Number.isInteger(vagas) && vagas >= 1 && vagas <= 50, "#v-vagas", "Vagas deve estar entre 1 e 50.");
    checar(urlImagemValida(imagem), "#v-imagem", "Use uma URL http(s) de imagem ou um caminho local.");
    checar(Boolean(imagemAlt), "#v-imagem-alt", "Descreva a imagem para acessibilidade.");
    checar(Boolean(resumo) && resumo.length <= 160, "#v-resumo", "Resumo obrigatório (até 160 caracteres).");
    checar(Boolean(descricao), "#v-descricao", "Informe a descrição completa.");
    checar(Boolean(itinerario), "#v-itinerario", "Informe o itinerário.");
    checar(!link || urlHttp(link), "#v-link", "O link de pagamento deve começar com https://.");
    checar(inclusos.length >= 1, "#btn-add-incluso", "Adicione pelo menos um item incluso.");

    const resumoErros = $("#erros-viagem");
    mostrarResumoErros(resumoErros, erros);

    if (erros.length) {
      const primeiroInvalido = $("[aria-invalid='true']", form) || $("#btn-add-incluso");
      primeiroInvalido?.focus();
      return null;
    }

    return {
      titulo,
      local,
      categoria,
      dificuldade,
      data,
      dataLabel: formatarDataLabel(data),
      duracao,
      dias,
      noites,
      preco: Math.round(preco * 100) / 100,
      vagas,
      destaque: $("#v-destaque").checked,
      ativo: $("#v-ativo").checked,
      imagem,
      imagemAlt,
      resumo,
      descricao,
      itinerario,
      inclusos,
      oQueLevar,
      linkPagamento: link
    };
  }

  function salvarViagem(evento) {
    evento.preventDefault();
    const dados = validarViagem();
    if (!dados) {
      mostrarToast("Confira os campos destacados.", "erro");
      return;
    }

    if (estado.editandoViagemId) {
      const indice = estado.dados.viagens.findIndex((v) => v.id === estado.editandoViagemId);
      if (indice >= 0) {
        dados.id = estado.editandoViagemId;
        estado.dados.viagens[indice] = dados;
      } else {
        dados.id = idUnico(dados.titulo, estado.dados.viagens.map((v) => v.id));
        estado.dados.viagens.push(dados);
      }
    } else {
      dados.id = idUnico(dados.titulo, estado.dados.viagens.map((v) => v.id));
      estado.dados.viagens.push(dados);
    }

    $("#dialogo-viagem").close();
    marcarSujo();
    renderViagens();
    mostrarToast("Expedição salva na lista. Salve no navegador para aplicar.", "sucesso");
  }

  /* -------------------------------------------------------------- galeria */
  function fotoCard(foto, indice, total) {
    return `
      <article class="foto-card" data-id="${esc(foto.id)}">
        <div class="foto-card__imagem">
          <img src="${esc(foto.url)}" alt="${esc(foto.alt)}" width="400" height="300" loading="lazy" onerror="adminImgFallback(this)">
          <span class="foto-card__ordem">${indice + 1}º</span>
        </div>
        <div class="foto-card__corpo">
          <strong>${esc(foto.legenda || foto.alt)}</strong>
          <small>${esc(foto.local || "Sem local informado")}</small>
        </div>
        <div class="foto-card__acoes">
          <button class="icone-btn" type="button" data-acao="foto-subir" data-id="${esc(foto.id)}" aria-label="Mover ${esc(foto.legenda || "foto")} para cima" title="Mover para cima" ${indice === 0 ? "disabled" : ""}>
            ${icone("a-cima")}
          </button>
          <button class="icone-btn" type="button" data-acao="foto-descer" data-id="${esc(foto.id)}" aria-label="Mover ${esc(foto.legenda || "foto")} para baixo" title="Mover para baixo" ${indice === total - 1 ? "disabled" : ""}>
            ${icone("a-baixo")}
          </button>
          <button class="icone-btn" type="button" data-acao="editar-foto" data-id="${esc(foto.id)}" aria-label="Editar ${esc(foto.legenda || "foto")}" title="Editar">
            ${icone("a-editar")}
          </button>
          <button class="icone-btn perigo" type="button" data-acao="excluir-foto" data-id="${esc(foto.id)}" aria-label="Excluir ${esc(foto.legenda || "foto")}" title="Excluir">
            ${icone("a-lixeira")}
          </button>
        </div>
      </article>`;
  }

  function renderGaleria() {
    const grid = $("#lista-galeria");
    const vazio = $("#galeria-vazio");
    if (!grid) return;

    const fotos = [...estado.dados.galeria].sort((a, b) => a.ordem - b.ordem);
    grid.innerHTML = fotos.map((foto, indice) => fotoCard(foto, indice, fotos.length)).join("");
    if (vazio) vazio.hidden = fotos.length > 0;
  }

  function abrirDialogoFoto(id) {
    const dialogo = $("#dialogo-foto");
    const form = $("#form-foto");
    if (!dialogo || !form) return;

    form.reset();
    limparErros(form);
    estado.editandoFotoId = id || null;

    const foto = id ? estado.dados.galeria.find((f) => f.id === id) : null;
    $("#titulo-dialogo-foto").textContent = foto ? "Editar foto" : "Nova foto";

    $("#f-url").value = foto?.url || "";
    $("#f-alt").value = foto?.alt || "";
    $("#f-legenda").value = foto?.legenda || "";
    $("#f-local").value = foto?.local || "";

    atualizarPreview($("#f-url"), $("#f-preview").closest(".preview-imagem"), $("#f-preview"), "foto");
    dialogo.showModal();
    window.setTimeout(() => $("#f-url")?.focus(), 40);
  }

  function validarFoto() {
    const form = $("#form-foto");
    limparErros(form);
    const erros = [];
    const url = $("#f-url").value.trim();
    const alt = $("#f-alt").value.trim();
    const legenda = $("#f-legenda").value.trim();
    const local = $("#f-local").value.trim();

    const checar = (condicao, seletor, mensagem) => {
      definirErro($(seletor), condicao ? "" : mensagem);
      if (!condicao) erros.push(mensagem);
    };

    checar(urlImagemValida(url), "#f-url", "Use uma URL http(s) ou um caminho local válido.");
    checar(Boolean(alt), "#f-alt", "Descreva a foto para acessibilidade.");
    checar(Boolean(legenda), "#f-legenda", "Informe a legenda.");
    checar(Boolean(local), "#f-local", "Informe o local da foto.");

    mostrarResumoErros($("#erros-foto"), erros);
    if (erros.length) {
      $("[aria-invalid='true']", form)?.focus();
      return null;
    }

    return { url, alt, legenda, local };
  }

  function salvarFoto(evento) {
    evento.preventDefault();
    const dados = validarFoto();
    if (!dados) {
      mostrarToast("Confira os campos da foto.", "erro");
      return;
    }

    if (estado.editandoFotoId) {
      const foto = estado.dados.galeria.find((f) => f.id === estado.editandoFotoId);
      if (foto) Object.assign(foto, dados);
    } else {
      const maiorOrdem = estado.dados.galeria.reduce((maior, f) => Math.max(maior, f.ordem), 0);
      estado.dados.galeria.push({
        id: idUnico(`foto-${dados.legenda}`, estado.dados.galeria.map((f) => f.id)),
        ...dados,
        ordem: maiorOrdem + 1
      });
    }

    ordenarGaleria();
    $("#dialogo-foto").close();
    marcarSujo();
    renderGaleria();
    mostrarToast("Foto salva na galeria. Salve no navegador para aplicar.", "sucesso");
  }

  function ordenarGaleria() {
    const fotos = [...estado.dados.galeria].sort((a, b) => a.ordem - b.ordem);
    fotos.forEach((foto, indice) => { foto.ordem = indice + 1; });
    estado.dados.galeria = fotos;
  }

  function moverFoto(id, passo) {
    const fotos = [...estado.dados.galeria].sort((a, b) => a.ordem - b.ordem);
    const indice = fotos.findIndex((f) => f.id === id);
    const destino = indice + passo;
    if (indice < 0 || destino < 0 || destino >= fotos.length) return;

    [fotos[indice], fotos[destino]] = [fotos[destino], fotos[indice]];
    fotos.forEach((foto, i) => { foto.ordem = i + 1; });
    estado.dados.galeria = fotos;
    marcarSujo();
    renderGaleria();
  }

  function acaoFoto(acao, id) {
    const foto = estado.dados.galeria.find((f) => f.id === id);
    if (!foto) return;

    if (acao === "foto-subir") moverFoto(id, -1);
    if (acao === "foto-descer") moverFoto(id, 1);
    if (acao === "editar-foto") abrirDialogoFoto(id);
    if (acao === "excluir-foto") {
      abrirConfirmacao({
        titulo: "Excluir foto",
        texto: `Excluir “${foto.legenda || foto.alt}” da galeria?`,
        rotulo: "Excluir",
        perigo: true,
        aoConfirmar: () => {
          estado.dados.galeria = estado.dados.galeria.filter((f) => f.id !== id);
          ordenarGaleria();
          marcarSujo();
          renderGaleria();
          mostrarToast("Foto excluída da galeria.", "info");
        }
      });
    }
  }

  /* --------------------------------------------------------- confirmações */
  function abrirConfirmacao({ titulo, texto, rotulo, perigo, aoConfirmar }) {
    const dialogo = $("#dialogo-confirmar");
    if (!dialogo) return;

    estado.confirmacao = typeof aoConfirmar === "function" ? aoConfirmar : null;
    $("#titulo-confirmar").textContent = titulo || "Confirmar ação";
    $("#texto-confirmar").textContent = texto || "Tem certeza?";
    const botao = $("#btn-confirmar-acao");
    botao.textContent = rotulo || "Confirmar";
    botao.className = `btn ${perigo ? "btn--perigo" : "btn--destaque"}`;

    dialogo.showModal();
    $("#btn-cancelar-confirmar")?.focus();
  }

  function fecharConfirmacao(confirmado) {
    const dialogo = $("#dialogo-confirmar");
    const acao = estado.confirmacao;
    estado.confirmacao = null;
    if (dialogo?.open) dialogo.close();
    if (confirmado && typeof acao === "function") acao();
  }

  /* ------------------------------------------------------------- dados */
  function atualizarResumo() {
    const alvo = $("#resumo-dados");
    if (!alvo || !estado.dados) return;

    const total = estado.dados.viagens.length;
    const publicadas = estado.dados.viagens.filter((v) => v.ativo !== false).length;
    const fotos = estado.dados.galeria.length;
    alvo.textContent =
      `${plural(total, "expedição cadastrada", "expedições cadastradas")} ` +
      `(${publicadas} publicada${publicadas === 1 ? "" : "s"}) e ` +
      `${plural(fotos, "foto", "fotos")} na galeria.`;
  }

  function dadosParaExportar() {
    return {
      config: estado.dados.config,
      viagens: estado.dados.viagens.map((v) => ({ ...v })),
      galeria: [...estado.dados.galeria].sort((a, b) => a.ordem - b.ordem).map((f) => ({ ...f }))
    };
  }

  function gerarDataJs() {
    const dados = dadosParaExportar();
    const carimbo = new Date().toLocaleString("pt-BR");
    return `/* ==========================================================================
   UAI TREKKING — DADOS DO SITE
   Gerado pela Área do organizador em ${carimbo}.
   Substitua o data.js do site por este arquivo para publicar.
   ========================================================================== */

const CONFIG = ${JSON.stringify(dados.config, null, 2)};

const VIAGENS = ${JSON.stringify(dados.viagens, null, 2)};

const GALERIA = ${JSON.stringify(dados.galeria, null, 2)};

window.CONFIG = CONFIG;
window.VIAGENS = VIAGENS;
window.GALERIA = GALERIA;
window.DATA = { config: CONFIG, viagens: VIAGENS, galeria: GALERIA };
`;
  }

  function baixarArquivo(nome, conteudo, tipo) {
    const blob = new Blob([conteudo], { type: tipo || "application/octet-stream" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = nome;
    link.rel = "noopener";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function salvarNoNavegador() {
    try {
      localStorage.setItem(CHAVE_DADOS, JSON.stringify(dadosParaExportar()));
    } catch {
      mostrarToast("Não foi possível salvar: armazenamento cheio ou modo privado.", "erro", { duracao: 7000 });
      return;
    }

    estado.sujo = false;
    estado.salvoEm = Date.now();
    estado.temLocal = true;
    atualizarStatus();
    mostrarToast("Dados salvos neste navegador.", "sucesso", {
      acao: { rotulo: "Ver site", aoClicar: () => window.open("index.html", "_blank", "noopener") }
    });
  }

  function exportarJson() {
    const nome = `uai-trekking-data-${hojeIso()}.json`;
    baixarArquivo(nome, JSON.stringify(dadosParaExportar(), null, 2), "application/json");
    mostrarToast("JSON exportado. Guarde o arquivo como backup.", "sucesso");
  }

  function baixarDataJs() {
    baixarArquivo("data.js", gerarDataJs(), "text/javascript");
    mostrarToast("data.js gerado. Substitua o arquivo do site para publicar.", "sucesso", { duracao: 6000 });
  }

  function validarImportacao(obj) {
    const erros = [];
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
      return { ok: false, erros: ["O arquivo deve conter um objeto JSON com config, viagens e galeria."] };
    }
    if (!Array.isArray(obj.viagens)) erros.push("A lista “viagens” está ausente ou não é uma lista.");
    if (!Array.isArray(obj.galeria)) erros.push("A lista “galeria” está ausente ou não é uma lista.");
    if (erros.length) return { ok: false, erros };

    const ids = new Set();
    const viagens = [];

    obj.viagens.forEach((bruta, indice) => {
      const numero = indice + 1;
      if (!bruta || typeof bruta !== "object") {
        erros.push(`Viagem ${numero}: formato inválido.`);
        return;
      }
      const viagem = normalizarViagem(bruta);
      if (!viagem) {
        erros.push(`Viagem ${numero}: título obrigatório.`);
        return;
      }
      if (viagem.titulo.length < 8 || viagem.titulo.length > 80) erros.push(`Viagem ${numero}: título deve ter entre 8 e 80 caracteres.`);
      if (!viagem.local) erros.push(`Viagem ${numero}: local obrigatório.`);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(viagem.data)) erros.push(`Viagem ${numero}: data inválida (use AAAA-MM-DD).`);
      if (!(viagem.preco >= 10)) erros.push(`Viagem ${numero}: preço deve ser pelo menos 10.`);
      if (!(viagem.vagas >= 1 && viagem.vagas <= 50)) erros.push(`Viagem ${numero}: vagas devem ficar entre 1 e 50.`);
      if (!urlImagemValida(viagem.imagem)) erros.push(`Viagem ${numero}: URL de imagem inválida.`);
      if (!viagem.imagemAlt) erros.push(`Viagem ${numero}: texto alternativo da imagem obrigatório.`);
      if (!viagem.resumo) erros.push(`Viagem ${numero}: resumo obrigatório.`);
      if (!viagem.descricao) erros.push(`Viagem ${numero}: descrição obrigatória.`);
      if (!viagem.itinerario) erros.push(`Viagem ${numero}: itinerário obrigatório.`);
      if (!viagem.inclusos.length) erros.push(`Viagem ${numero}: inclua pelo menos um item incluso.`);
      if (viagem.linkPagamento && !urlHttp(viagem.linkPagamento)) erros.push(`Viagem ${numero}: link de pagamento inválido.`);
      if (ids.has(viagem.id)) erros.push(`Viagem ${numero}: id duplicado (${viagem.id}).`);
      ids.add(viagem.id);
      viagens.push(viagem);
    });

    const idsFotos = new Set();
    const galeria = [];

    obj.galeria.forEach((bruta, indice) => {
      const numero = indice + 1;
      if (!bruta || typeof bruta !== "object") {
        erros.push(`Foto ${numero}: formato inválido.`);
        return;
      }
      const foto = normalizarFoto(bruta, indice);
      if (!foto) {
        erros.push(`Foto ${numero}: URL obrigatória.`);
        return;
      }
      if (!urlImagemValida(foto.url)) erros.push(`Foto ${numero}: URL de imagem inválida.`);
      if (!foto.alt) erros.push(`Foto ${numero}: texto alternativo obrigatório.`);
      if (!foto.legenda) erros.push(`Foto ${numero}: legenda obrigatória.`);
      if (!foto.local) erros.push(`Foto ${numero}: local obrigatório.`);
      if (idsFotos.has(foto.id)) erros.push(`Foto ${numero}: id duplicado (${foto.id}).`);
      idsFotos.add(foto.id);
      galeria.push(foto);
    });

    if (erros.length) return { ok: false, erros };

    galeria.sort((a, b) => a.ordem - b.ordem);
    galeria.forEach((foto, indice) => { foto.ordem = indice + 1; });

    return {
      ok: true,
      erros: [],
      dados: { config: normalizarConfig(obj.config), viagens, galeria }
    };
  }

  function importarArquivo(arquivo) {
    if (!arquivo) return;
    if (arquivo.size > 2 * 1024 * 1024) {
      mostrarToast("Arquivo muito grande (limite de 2 MB).", "erro");
      return;
    }

    const leitor = new FileReader();
    leitor.onload = () => {
      let obj;
      try {
        obj = JSON.parse(String(leitor.result || ""));
      } catch {
        mostrarToast("JSON inválido: verifique vírgulas, aspas e chaves.", "erro", { duracao: 7000 });
        return;
      }

      const resultado = validarImportacao(obj);
      if (!resultado.ok) {
        mostrarToast(`Importação recusada: ${resultado.erros[0]}`, "erro", { duracao: 8000 });
        return;
      }

      const { viagens, galeria } = resultado.dados;
      abrirConfirmacao({
        titulo: "Importar dados",
        texto: `Substituir os dados atuais por ${plural(viagens.length, "expedição", "expedições")} e ${plural(galeria.length, "foto", "fotos")}? Nada é salvo até você clicar em “Salvar no navegador”.`,
        rotulo: "Importar",
        perigo: false,
        aoConfirmar: () => {
          estado.dados = resultado.dados;
          estado.temLocal = true;
          marcarSujo();
          renderTudo();
          mostrarToast("JSON importado. Confira a prévia e salve no navegador.", "sucesso", { duracao: 6000 });
        }
      });
    };
    leitor.onerror = () => mostrarToast("Não foi possível ler o arquivo.", "erro");
    leitor.readAsText(arquivo, "utf-8");
  }

  function restaurarPublicados() {
    abrirConfirmacao({
      titulo: "Restaurar dados publicados",
      texto: "Isto apaga as alterações salvas neste navegador e volta ao conteúdo do data.js publicado. Deseja continuar?",
      rotulo: "Restaurar",
      perigo: true,
      aoConfirmar: () => {
        try {
          localStorage.removeItem(CHAVE_DADOS);
        } catch {
          /* ignora */
        }
        estado.dados = clonar(estado.publicado);
        estado.temLocal = false;
        estado.sujo = false;
        estado.salvoEm = null;
        renderTudo();
        atualizarStatus();
        mostrarToast("Dados publicados restaurados neste navegador.", "sucesso");
      }
    });
  }

  /* ------------------------------------------------------------ render tudo */
  function renderTudo() {
    if (!estado.dados) return;
    renderViagens();
    renderGaleria();
    atualizarResumo();
    atualizarStatus();
  }

  /* --------------------------------------------------------------- eventos */
  function ligarEventos() {
    $("#form-login")?.addEventListener("submit", entrar);
    $("#btn-sair")?.addEventListener("click", () => sair(false));

    $("#nav-admin")?.addEventListener("click", (evento) => {
      const botao = evento.target.closest("[data-secao]");
      if (botao) mostrarSecao(botao.dataset.secao);
    });

    $("#btn-nova-viagem")?.addEventListener("click", () => abrirDialogoViagem(null));
    $("#btn-nova-viagem-vazio")?.addEventListener("click", () => abrirDialogoViagem(null));

    $("#busca-viagens")?.addEventListener("input", (evento) => {
      estado.busca = evento.target.value;
      renderViagens();
    });

    $("#lista-viagens")?.addEventListener("click", (evento) => {
      const botao = evento.target.closest("[data-acao]");
      if (!botao) return;
      acaoViagem(botao.dataset.acao, botao.dataset.id);
    });

    $("#btn-add-incluso")?.addEventListener("click", () => {
      criarLinhaLista($("#lista-inclusos")).querySelector("input")?.focus();
    });
    $("#btn-add-levar")?.addEventListener("click", () => {
      criarLinhaLista($("#lista-levar")).querySelector("input")?.focus();
    });

    ["#lista-inclusos", "#lista-levar"].forEach((seletor) => {
      $(seletor)?.addEventListener("click", (evento) => {
        const botao = evento.target.closest("[data-remover-linha]");
        if (botao) botao.closest(".linha-lista")?.remove();
      });
    });

    $("#form-viagem")?.addEventListener("submit", salvarViagem);
    $("#v-imagem")?.addEventListener("input", () => {
      atualizarPreview($("#v-imagem"), $("#v-preview").closest(".preview-imagem"), $("#v-preview"), "viagem");
    });
    $("#v-resumo")?.addEventListener("input", (evento) => {
      $("#contador-resumo").textContent = String(evento.target.value.length);
    });

    $("#btn-nova-foto")?.addEventListener("click", () => abrirDialogoFoto(null));
    $("#btn-nova-foto-vazio")?.addEventListener("click", () => abrirDialogoFoto(null));
    $("#form-foto")?.addEventListener("submit", salvarFoto);
    $("#f-url")?.addEventListener("input", () => {
      atualizarPreview($("#f-url"), $("#f-preview").closest(".preview-imagem"), $("#f-preview"), "foto");
    });

    $("#lista-galeria")?.addEventListener("click", (evento) => {
      const botao = evento.target.closest("[data-acao]");
      if (!botao) return;
      acaoFoto(botao.dataset.acao, botao.dataset.id);
    });

    $("#btn-salvar")?.addEventListener("click", salvarNoNavegador);
    $("#btn-exportar")?.addEventListener("click", exportarJson);
    $("#btn-baixar-datajs")?.addEventListener("click", baixarDataJs);
    $("#btn-importar")?.addEventListener("click", () => $("#input-importar")?.click());
    $("#input-importar")?.addEventListener("change", (evento) => {
      const arquivo = evento.target.files?.[0];
      evento.target.value = "";
      importarArquivo(arquivo);
    });
    $("#btn-restaurar")?.addEventListener("click", restaurarPublicados);

    $("#btn-confirmar-acao")?.addEventListener("click", () => fecharConfirmacao(true));
    $("#btn-cancelar-confirmar")?.addEventListener("click", () => fecharConfirmacao(false));

    document.addEventListener("click", (evento) => {
      const fechar = evento.target.closest("[data-fechar-dialogo]");
      if (fechar) fechar.closest("dialog")?.close();
    });

    $$("dialog.admin-dialogo").forEach((dialogo) => {
      dialogo.addEventListener("click", (evento) => {
        if (evento.target === dialogo) dialogo.close();
      });
      dialogo.addEventListener("close", () => {
        if (dialogo.id === "dialogo-confirmar") estado.confirmacao = null;
      });
    });

    window.addEventListener("beforeunload", (evento) => {
      if (!estado.sujo) return;
      evento.preventDefault();
      evento.returnValue = "";
    });

    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) verificarExpiracao();
    });
  }

  /* ------------------------------------------------------- fallback imagem */
  function garantirFallbackImagem() {
    if (window.adminImgFallback) return;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500">
      <rect width="800" height="500" fill="#F1EEE5"/>
      <path d="M120 390l150-240 90 145 65-90 165 185H120Z" fill="#C3CCC2"/>
      <text x="400" y="450" text-anchor="middle" font-family="sans-serif" font-size="22" fill="#5A6B62">Uai Trekking</text>
    </svg>`;
    window.adminImgFallback = (img) => {
      if (!img || img.dataset.fallback === "1") return;
      img.dataset.fallback = "1";
      img.removeAttribute("srcset");
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    };
  }

  /* ------------------------------------------------------------------ init */
  function iniciar() {
    garantirFallbackImagem();
    carregarDadosIniciais();
    ligarEventos();

    if (sessaoValida()) {
      entrarNoApp();
    } else {
      $("#admin-app").hidden = true;
      $("#login-admin").hidden = false;
      $("#campo-senha")?.focus();
    }

    window.setInterval(verificarExpiracao, 60 * 1000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar, { once: true });
  } else {
    iniciar();
  }
})();
