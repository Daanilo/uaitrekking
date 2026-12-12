# Uai Trekking — site de ecoturismo

Site estático (HTML5 + CSS3 + JavaScript ES6+, sem frameworks) para venda de
expedições guiadas em Minas Gerais. Inclui catálogo com filtros, galeria com
lightbox, carrinho local e checkout que envia a reserva pelo WhatsApp — além de
uma área do organizador para editar o catálogo sem mexer em código.

## Arquivos

| Arquivo | Função |
| --- | --- |
| `index.html` | Página pública (hero, vitrine, galeria, sobre, FAQ, contato, rodapé). |
| `styles.css` | Design system público, mobile-first, tokens em `:root`. |
| `data.js` | **Único arquivo de conteúdo**: `CONFIG`, `VIAGENS` e `GALERIA`. |
| `app.js` | Renderização, filtros, modal, carrinho, checkout, lightbox, menu, toasts. |
| `admin.html` / `admin.css` / `admin.js` | Área do organizador (login local, CRUD, backup). |
| `legal.html` | Página de privacidade e termos apontada pelo rodapé. |
| `README.md` | Este guia. |

Não há build, dependências ou instalação. Basta abrir `index.html` no navegador.

## Ver o site localmente

Opção mais simples: dê duplo clique em `index.html`.

Para testar com um servidor local (recomendado, evita restrições de `file://`
em alguns navegadores):

```bash
cd /data/OpenBot/Shared/uaitrekking/site
python3 -m http.server 8123
# abra http://127.0.0.1:8123/index.html
```

A área do organizador fica em `http://127.0.0.1:8123/admin.html`.

## Área do organizador

- **Senha inicial:** `uaitrekking2026`
- A senha não fica em texto no código: `admin.js` guarda apenas o hash SHA-256 e
  compara no navegador (com fallback para navegadores sem `crypto.subtle`).
- Sessão de **8 horas** em `sessionStorage` (`ut:admin:sessao`).
- Após **5 tentativas erradas**, o acesso é bloqueado por **60 segundos**
  (`ut:admin:tentativas`). O bloqueio persiste ao recarregar a página.

### Trocar a senha

1. Gere o hash SHA-256 da nova senha:

   ```bash
   printf '%s' 'minha-nova-senha' | sha256sum
   # ou
   printf '%s' 'minha-nova-senha' | openssl dgst -sha256
   ```

2. Em `admin.js`, substitua o valor de `SENHA_HASH` (procure por
   `const SENHA_HASH = "..."`).
3. Recarregue o admin e teste o login.

> **Importante:** essa proteção é apenas local, para afastar curiosos. Não é
> autenticação de servidor: qualquer pessoa com acesso aos arquivos pode ler o
> hash, e o conteúdo do site é público. Para produção com vários editores,
> coloque o admin atrás de autenticação real na hospedagem (ex.: `.htpasswd`,
> login do provedor ou uma área privada). Nunca cadastre dados sensíveis ali.

## Editar o conteúdo

### Pelo admin (recomendado)

1. Abra `admin.html` e entre com a senha.
2. Edite em **Expedições** e **Galeria** (criar, editar, duplicar, publicar,
   remover, reordenar fotos com ↑/↓).
3. Clique em **Salvar no navegador**. As mudanças aparecem só neste navegador
   (chave `ut:dados:v1`) e são usadas como prévia pelo site.
4. Para publicar de verdade:
   - **Dados → Baixar data.js** e substitua o `data.js` do site na hospedagem; ou
   - **Exportar JSON** para guardar um backup e, depois, **Importar JSON** em
     outro navegador/dispositivo.
5. Confira o resultado em uma aba anônima/outro navegador.
6. **Restaurar dados publicados** descarta as alterações locais e volta ao que
   está no `data.js`.

O rodapé do admin mostra **“Salvo neste navegador às HH:MM”** quando há dados
locais, e avisa quando existem alterações não salvas.

### Direto no `data.js`

O arquivo é comentado e pode ser editado à mão. Pontos de atenção:

- `config.whatsapp`: somente números, com DDI + DDD (ex.: `5531999999999`).
- `config.whatsappExibicao`: texto mostrado no site (ex.: `(31) 99999-9999`).
- `viagens[].preco`: número com ponto decimal (`179.90`), sem `R$`.
- `viagens[].data`: formato `AAAA-MM-DD` (usado na ordenação); `dataLabel` é o
  texto exibido.
- `viagens[].ativo: false` esconde a expedição do site sem apagar.
- `viagens[].linkPagamento`: deixe `""` para enviar pelo WhatsApp; se houver um
  link externo (Pix/checkout do organizador), preencha com `https://...`.
- `viagens[].id` e `galeria[].id`: únicos e estáveis (o carrinho usa o id).
- `galeria[].ordem`: define a ordem de exibição.
- Imagens: use URL `https://` ou caminho relativo. Prefira cerca de 1200 px de
  largura e formato WebP/JPEG otimizado.

Depois de editar, recarregue o site. Se houver dados salvos no navegador
(`ut:dados:v1`), eles têm prioridade sobre o `data.js`; use **Restaurar dados
publicados** no admin para limpar.

## Reserva e pagamento

- O carrinho guarda apenas `{ viagemId, qtd }` em `localStorage`
  (`ut:carrinho:v1`), sem nome, CPF ou qualquer dado pessoal.
- O checkout pede nome, WhatsApp, CPF, observações e aceite dos termos. O total
  é sempre `preço × quantidade`.
- **Não existe campo de cartão, CVV ou senha.** Nada é cobrado neste site.
- Ao confirmar, o site monta um resumo e abre o WhatsApp (`wa.me`) com os dados
  da reserva; se a viagem tiver `linkPagamento`, oferece também o link externo.
- O CPF aparece na mensagem/URL do WhatsApp para identificação no atendimento.
  Isso é aceitável para esta versão, mas está registrado como ponto de melhoria:
  o ideal é enviá-lo apenas dentro da conversa.
- A confirmação na tela gera um protocolo local (ex.: `UT-2026-000000`) apenas
  para referência; ele não é validado em servidor.

## Acessibilidade e comportamento

- HTML semântico, um `<h1>` por página, links “pular para o conteúdo”,
  `aria-label`/`aria-expanded`/`aria-live`, foco preso em modais e retorno de
  foco ao fechar.
- `Esc` fecha modal, drawer, lightbox e menu. O lightbox navega com setas e swipe.
- FAQ usa `<details>` nativo (funciona sem JavaScript).
- Imagens têm `alt` descritivo e fallback visual em caso de erro (`onerror`).
- Layout mobile-first com Flexbox/Grid, testado de 375 px a desktop.
- `prefers-reduced-motion` desliga animações.

## Antes de publicar — checklist

- [ ] Trocar `config.whatsapp` e `whatsappExibicao` pelo número real.
- [ ] Revisar e-mail, Instagram, cidade e textos de contato.
- [ ] **Atualizar as datas das expedições**: as do material aprovado
      (05/12/2026, 14–15/11/2026 e 22/11/2026) já passaram; troque por novas
      saídas antes de publicar.
- [ ] Confirmar preços, vagas e o que está incluso em cada roteiro.
- [ ] Substituir os depoimentos de exemplo por relatos reais autorizados.
- [ ] Substituir as imagens de banco por fotos próprias (ver créditos abaixo).
- [ ] Revisar `legal.html` (privacidade, cancelamento, termos) com o responsável.
- [ ] Trocar a senha do admin e, se possível, proteger a área na hospedagem.
- [ ] Testar o fluxo completo em celular: filtro → detalhe → carrinho → checkout →
      WhatsApp.
- [ ] Conferir o site em aba anônima para garantir que o `data.js` publicado é o
      que está no ar.

## Imagens e créditos

- Fotos de paisagem: [Unsplash](https://unsplash.com/license) (uso gratuito,
  atribuição não obrigatória). Recomenda-se substituir por fotos reais das
  expedições.
- **Gruta de Maquiné:** foto de **Bárbara Gondim**, licença
  [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), via
  [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Gruta_de_Maquin%C3%A9,_MG.jpg).
  A licença exige crédito e compartilhamento sob a mesma licença em adaptações;
  se não quiser essa obrigação, troque a imagem por uma foto própria.
- Fontes: Google Fonts (Inter e Montserrat), com fallback para `system-ui`.

## Limitações conhecidas

- Conteúdo e carrinho ficam no navegador; não há banco de dados nem painel
  remoto. A publicação depende de substituir o `data.js`.
- A senha do admin é uma barreira local, não autenticação segura.
- O protocolo é ilustrativo e não há confirmação automática de vaga/pagamento.
- Datas e valores iniciais são exemplos do material aprovado e precisam ser
  confirmados com o cliente.
