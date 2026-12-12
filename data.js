/* ==========================================================================
   UAI TREKKING — DADOS DO SITE (arquivo editável pelo proprietário)
   --------------------------------------------------------------------------
   Este é o ÚNICO arquivo que precisa ser alterado para mudar:
   - WhatsApp, e-mail, site, Instagram
   - pacotes/expedições
   - fotos da galeria
   - imagem do topo (hero)

   Dica: você pode editar tudo pela Área do organizador (admin.html) e depois
   usar "Baixar data.js" para substituir este arquivo. Também é possível editar
   à mão, com atenção às vírgulas e aspas.

   Campos importantes:
   - config.whatsapp  → só números, com DDI 55 + DDD. Ex.: "5531999999999"
   - viagens[].preco  → número com ponto decimal (ex.: 179.90), sem "R$"
   - viagens[].data   → formato AAAA-MM-DD (usado para ordenar)
   - viagens[].ativo  → false esconde do site
   - viagens[].linkPagamento → "" quando não houver link externo
   ========================================================================== */

const CONFIG = {
  whatsapp: "5531999999999",          // ← troque pelo WhatsApp real (DDI+DDD+número)
  whatsappExibicao: "(31) 99999-9999",
  email: "contato@uaitrekking.com.br",
  site: "www.uaitrekking.com.br",
  cidade: "Belo Horizonte & interior • MG",
  instagram: "",                      // ex.: "https://instagram.com/uaitrekking"
  heroImagem: "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1920&q=80",
  heroImagemAlt: "Picos de montanha ao amanhecer em Minas Gerais",
  avisoDados: "Valores, datas e vagas são exemplos e devem ser confirmados com o cliente antes da publicação."
};

const VIAGENS = [
  {
    id: "serra-do-cipo",
    titulo: "Travessia da Serra do Cipó & Banho na Cachoeira Grande",
    local: "Santana do Riacho • MG",
    categoria: "Trilha",
    dificuldade: "Moderado",
    data: "2026-12-05",
    dataLabel: "Sáb, 05/12/2026",
    duracao: "Bate-volta (1 dia)",
    dias: 1,
    noites: 0,
    preco: 179.90,
    vagas: 12,
    destaque: true,
    ativo: true,
    imagem: "https://images.unsplash.com/photo-1501555088652-021faa106b9b?auto=format&fit=crop&w=1000&q=80",
    imagemAlt: "Grupo caminhando em trilha entre campos rupestres na Serra do Cipó, Minas Gerais",
    resumo: "12 km por campos rupestres, mirantes e um banho de cachoeira para fechar o dia. Ritmo firme, paisagem que recompensa.",
    descricao: "Um dia para sentir a Serra do Cipó de perto: trilha em terreno irregular, vegetação típica dos campos rupestres e parada para banho na Cachoeira Grande. O grupo segue com guia credenciado e briefing de segurança antes da saída.",
    itinerario: "06:30 — Encontro em Belo Horizonte (ponto combinado na reserva)\n08:30 — Chegada na região do parque, alongamento e briefing\n09:00 — Início da trilha (aprox. 12 km, ida e volta) com paradas em mirantes\n12:00 — Tempo livre para banho na Cachoeira Grande e lanche de trilha\n15:00 — Retorno pela trilha\n17:30 — Saída de volta para BH (chegada prevista à noite)\n\nHorários aproximados; podem variar por clima e ritmo do grupo.",
    inclusos: [
      "Guia de ecoturismo credenciado (Cadastur)",
      "Seguro aventura",
      "Kit de primeiros socorros do grupo",
      "Orientação pré-trilha (o que levar e ponto de encontro)"
    ],
    oQueLevar: [
      "Tênis ou bota de trilha já amaciada",
      "Mochila pequena (até 20 L), água (mín. 1,5 L) e lanche",
      "Protetor solar, boné/chapéu e repelente",
      "Roupa de banho e toalha leve",
      "Capa de chuva (o tempo na serra muda rápido)"
    ],
    linkPagamento: ""
  },
  {
    id: "pico-da-bandeira",
    titulo: "Nascer do Sol no Pico da Bandeira",
    local: "Alto Caparaó • MG/ES",
    categoria: "Travessia",
    dificuldade: "Intenso",
    data: "2026-11-14",
    dataLabel: "14 a 15/11/2026",
    duracao: "2 dias / 1 noite",
    dias: 2,
    noites: 1,
    preco: 389.00,
    vagas: 8,
    destaque: false,
    ativo: true,
    imagem: "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1000&q=80",
    imagemAlt: "Picos rochosos do Pico da Bandeira vistos ao amanhecer",
    resumo: "Suba ao terceiro ponto mais alto do Brasil e veja o sol nascer acima das nuvens. Uma travessia exigente, guiada com segurança.",
    descricao: "O Pico da Bandeira entrega um dos amanheceres mais marcantes do país. É uma expedição de alta montanha, com subida até o Terreirão, noite em acampamento e ataque ao cume na madrugada. Exige preparo físico e respeito ao ritmo da montanha.",
    itinerario: "Dia 1 — Chegada à portaria de acesso, conferência de equipamentos e subida até o acampamento Terreirão (2.370 m). Montagem de barracas, jantar de trilha e descanso.\n\nDia 2 — Saída por volta das 02:30 para o cume (2.892 m), contemplação do nascer do sol, retorno ao Terreirão para desmonte e descida.\n\nA operação pode ser ajustada conforme condições climáticas e regras do parque.",
    inclusos: [
      "Guia de montanha credenciado (Cadastur)",
      "Seguro aventura",
      "Orientação de aclimatação e planejamento da subida",
      "Suporte de grupo e kit de primeiros socorros"
    ],
    oQueLevar: [
      "Bota de trilha, mochila cargueira e saco de dormir",
      "Agasalho térmico, corta-vento e segunda pele (frio intenso no cume)",
      "Lanterna de cabeça com pilhas extras",
      "Água (mín. 2 L) e alimentação de trilha para os dois dias",
      "Documento com foto e itens pessoais de higiene"
    ],
    linkPagamento: ""
  },
  {
    id: "circuito-das-aguas",
    titulo: "Circuito das Águas & Gruta de Maquiné",
    local: "Cordisburgo • MG",
    categoria: "Gruta",
    dificuldade: "Leve",
    data: "2026-11-22",
    dataLabel: "Dom, 22/11/2026",
    duracao: "Bate-volta (1 dia)",
    dias: 1,
    noites: 0,
    preco: 145.00,
    vagas: 15,
    destaque: false,
    ativo: true,
    imagem: "https://upload.wikimedia.org/wikipedia/commons/thumb/6/6c/Gruta_de_Maquin%C3%A9%2C_MG.jpg/960px-Gruta_de_Maquin%C3%A9%2C_MG.jpg",
    imagemAlt: "Salão interno da Gruta de Maquiné com formações rochosas iluminadas, em Cordisburgo, Minas Gerais",
    resumo: "Caminhada leve, salões impressionantes da Gruta de Maquiné e banho em águas cristalinas. Perfeito para primeira trilha ou passeio em família.",
    descricao: "Um roteiro tranquilo para quem quer contato com a natureza sem encarar longas distâncias. O dia combina caminhada leve em mata preservada, visita guiada aos salões da Gruta de Maquiné e parada para banho em poço de água cristalina.",
    itinerario: "07:30 — Encontro em Belo Horizonte (ponto combinado na reserva)\n09:30 — Chegada em Cordisburgo e visita guiada à Gruta de Maquiné\n11:30 — Caminhada ecológica leve (aprox. 4 km) em área de mata\n13:00 — Pausa para almoço/lanche e banho em poço (tempo livre)\n15:30 — Retorno para BH\n\nIngressos de visitação e horários sujeitos à disponibilidade local no dia.",
    inclusos: [
      "Guia acompanhante credenciado (Cadastur)",
      "Seguro aventura",
      "Apoio na organização do grupo e do roteiro",
      "Kit de primeiros socorros do grupo"
    ],
    oQueLevar: [
      "Tênis confortável e roupa leve",
      "Água, lanche e dinheiro/cartão para almoço e ingressos locais",
      "Protetor solar, repelente e boné",
      "Roupa de banho e toalha",
      "Documento com foto"
    ],
    linkPagamento: ""
  }
];

const GALERIA = [
  {
    id: "g1",
    url: "https://images.unsplash.com/photo-1501555088652-021faa106b9b?auto=format&fit=crop&w=1200&q=80",
    alt: "Grupo em trilha entre campos rupestres na Serra do Cipó, Minas Gerais.",
    legenda: "Travessia nos campos rupestres",
    local: "Serra do Cipó, Santana do Riacho • MG",
    ordem: 1
  },
  {
    id: "g2",
    url: "https://images.unsplash.com/photo-1432405972618-c60b0225b8f9?auto=format&fit=crop&w=1200&q=80",
    alt: "Cachoeira de grande queda cercada por paredões de pedra em Minas Gerais.",
    legenda: "Queda d'água no fim da trilha",
    local: "Cachoeira do Tabuleiro, Conceição do Mato Dentro • MG",
    ordem: 2
  },
  {
    id: "g3",
    url: "https://images.unsplash.com/photo-1533240332313-0db49b459ad6?auto=format&fit=crop&w=1200&q=80",
    alt: "Montanhas ao amanhecer vistas do alto do Pico da Bandeira.",
    legenda: "Amanhecer acima das nuvens",
    local: "Pico da Bandeira, Alto Caparaó • MG/ES",
    ordem: 3
  },
  {
    id: "g4",
    url: "https://images.unsplash.com/photo-1519904981063-b0cf448d479e?auto=format&fit=crop&w=1200&q=80",
    alt: "Formação rochosa de cânion com água esverdeada em Capitólio, Minas Gerais.",
    legenda: "Cânions e águas claras",
    local: "Cânions de Capitólio • MG",
    ordem: 4
  }
];

/* Não é preciso mexer daqui para baixo. */
window.CONFIG = CONFIG;
window.VIAGENS = VIAGENS;
window.GALERIA = GALERIA;
window.DATA = { config: CONFIG, viagens: VIAGENS, galeria: GALERIA };
