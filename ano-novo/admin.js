/* =========================================================
   Ano Novo das Imolas — área do administrador
   Consulta, pesquisa, filtro e exportação do que os convidados enviaram.
   ========================================================= */

(function () {
  "use strict";

  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));

  function el(tag, props = {}, filhos = []) {
    const no = document.createElement(tag);
    Object.entries(props).forEach(([chave, valor]) => {
      if (chave === "class") no.className = valor;
      else if (chave === "text") no.textContent = valor;
      else if (chave in no) no[chave] = valor;
      else no.setAttribute(chave, valor);
    });
    filhos.forEach((filho) => filho && no.appendChild(filho));
    return no;
  }

  const normalizar = (texto) =>
    String(texto).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
  const dataHora = (iso) => new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
  const unicos = (lista) => Array.from(new Set(lista.filter(Boolean)));
  const ehLink = (texto) => /^https?:\/\/\S+$/.test(texto);
  const plural = (n, um, varios) => n + " " + (n === 1 ? um : varios);

  /* ---------- O que cada aba mostra ----------
     montar(registros, filtro) devolve { colunas, linhas, resumo? };
     cada linha é uma lista de textos, na ordem das colunas. */
  const ABAS = {
    bebidas: {
      titulo: "Bebidas",
      tabela: "bebidas",
      cor: "cor-amarelo",
      filtros: [["consolidada", "Lista consolidada"], ["itens", "Item por item"]],
      montar(registros, filtro) {
        if (filtro === "itens") {
          return {
            colunas: ["Produto", "Quantidade", "Quem pediu", "Observação", "Link", "Enviado em"],
            linhas: registros.map((r) => [r.produto, r.quantidade, r.nome_pessoa, r.observacao, r.link, dataHora(r.criado_em)]),
          };
        }
        const grupos = new Map();
        registros.forEach((r) => {
          const chave = normalizar(r.produto);
          if (!grupos.has(chave)) grupos.set(chave, { produto: r.produto, total: 0, pedidos: [], observacoes: [], links: [] });
          const grupo = grupos.get(chave);
          grupo.total += r.quantidade;
          grupo.pedidos.push(r.nome_pessoa + " (" + r.quantidade + ")");
          grupo.observacoes.push(r.observacao);
          grupo.links.push(r.link);
        });
        const lista = Array.from(grupos.values()).sort((a, b) => a.produto.localeCompare(b.produto, "pt-BR"));
        return {
          colunas: ["Produto", "Total", "Quem pediu", "Observações", "Links"],
          linhas: lista.map((g) => [g.produto, g.total, g.pedidos.join(", "), unicos(g.observacoes).join("; "), unicos(g.links).join(" ")]),
          resumo: plural(lista.reduce((soma, g) => soma + g.total, 0), "unidade", "unidades") + " no total",
        };
      },
    },

    presencas: {
      titulo: "Presenças",
      tabela: "presencas",
      cor: "cor-rosa",
      filtros: [["todas", "Todas as respostas"], ["sim", "Só quem vai"], ["nao", "Só quem não vai"]],
      montar(registros, filtro) {
        const vao = registros.filter((r) => r.vai);
        const acompanhantes = vao.reduce((soma, r) => soma + r.convidados.length, 0);
        return {
          colunas: ["Nome", "Vai?", "Convidados", "Respondido em"],
          linhas: registros
            .filter((r) => filtro === "todas" || r.vai === (filtro === "sim"))
            .map((r) => [r.nome, r.vai ? "Sim" : "Não", r.vai ? r.convidados.map((c) => c.nome).join(", ") : "", dataHora(r.criado_em)]),
          resumo:
            plural(vao.length + acompanhantes, "pessoa confirmada", "pessoas confirmadas") +
            " (" + plural(vao.length, "resposta", "respostas") + " + " + plural(acompanhantes, "convidado", "convidados") + ")",
        };
      },
    },

    convidados: {
      titulo: "Convidados",
      tabela: "presencas",
      cor: "cor-rosa",
      filtros: [["todos", "Todos os convidados"], ["com", "Com telefone autorizado"], ["sem", "Sem telefone"]],
      montar(registros, filtro) {
        const linhas = [];
        registros.filter((r) => r.vai).forEach((r) =>
          r.convidados.forEach((c) => {
            // Telefone sem autorização registrada não é exibido nem exportado.
            const telefone = c.consentimento && c.telefone ? c.telefone : "";
            if (filtro === "com" && !telefone) return;
            if (filtro === "sem" && telefone) return;
            linhas.push([c.nome, telefone, telefone ? "Sim" : "", r.nome]);
          })
        );
        return { colunas: ["Convidado", "Telefone", "Autorizou o grupo de WhatsApp", "Convidado por"], linhas };
      },
    },

    comidas: {
      titulo: "Comidas",
      tabela: "comidas",
      cor: "cor-verde",
      filtros: [["todas", "Todas as comidas"]],
      montar: (registros) => ({
        colunas: ["Comida", "Quantidade ou observação", "Quem leva", "Enviado em"],
        linhas: registros.map((r) => [r.comida, r.detalhe, r.nome_pessoa, dataHora(r.criado_em)]),
      }),
    },

    sugestoes: {
      titulo: "Sugestões",
      tabela: "sugestoes",
      cor: "cor-laranja",
      filtros: [["todas", "Todas as sugestões"], ["com-nome", "Com nome"], ["anonimas", "Sem nome"]],
      montar: (registros, filtro) => ({
        colunas: ["Sugestão", "Nome", "Enviado em"],
        linhas: registros
          .filter((r) => filtro === "todas" || Boolean(r.nome) === (filtro === "com-nome"))
          .map((r) => [r.mensagem, r.nome, dataHora(r.criado_em)]),
      }),
    },

    fotos: {
      titulo: "Fotos",
      tabela: "fotos",
      cor: "cor-azul",
      filtros: [["pendentes", "Aguardando aprovação"], ["aprovadas", "Aprovadas (na galeria)"], ["todas", "Todas as fotos"]],
    },
  };

  let abaAtual = "bebidas";
  let registros = [];
  let exibido = { colunas: [], linhas: [] };

  const busca = $("#busca");
  const filtro = $("#filtro");
  const resultado = $("#resultado");

  function avisar(mensagem) {
    $("#erro-admin").textContent = mensagem;
    $("#erro-admin").hidden = !mensagem;
  }

  /* ---------- Tabelas ---------- */
  function celula(valor, rotulo) {
    const texto = valor === null || valor === undefined ? "" : String(valor);
    const td = el("td", { "data-label": rotulo });
    const partes = texto.split(/\s+/).filter(Boolean);
    if (partes.length && partes.every(ehLink)) {
      partes.forEach((link) => td.append(el("a", { href: link, target: "_blank", rel: "noopener", text: link }), " "));
    } else {
      td.textContent = texto;
    }
    return td;
  }

  function desenharTabela() {
    const aba = ABAS[abaAtual];
    const montado = aba.montar(registros, filtro.value);
    const termo = normalizar(busca.value);
    const linhas = montado.linhas.filter((linha) => !termo || normalizar(linha.join(" ")).includes(termo));
    exibido = { colunas: montado.colunas, linhas };

    resultado.textContent = "";
    $("#contagem").textContent =
      linhas.length + " de " + plural(montado.linhas.length, "registro", "registros") + (montado.resumo ? ". " + montado.resumo + "." : "");
    if (!linhas.length) {
      resultado.appendChild(
        el("p", { class: "empty", text: montado.linhas.length ? "Nada encontrado com essa pesquisa." : "Ninguém enviou nada aqui ainda." })
      );
      return;
    }
    resultado.appendChild(
      el("table", { class: "data" }, [
        el("thead", {}, [el("tr", {}, montado.colunas.map((coluna) => el("th", { scope: "col", text: coluna })))]),
        el("tbody", {}, linhas.map((linha) => el("tr", {}, linha.map((valor, i) => celula(valor, montado.colunas[i]))))),
      ])
    );
  }

  /* ---------- Fotos: aprovar e remover ---------- */
  async function executar(acao) {
    avisar("");
    try {
      await acao();
      await carregar();
    } catch (erro) {
      tratarErro(erro);
    }
  }

  function desenharFotos() {
    const termo = normalizar(busca.value);
    const fotos = registros.filter(
      (foto) =>
        (filtro.value === "todas" || foto.aprovada === (filtro.value === "aprovadas")) &&
        (!termo || normalizar(foto.nome_pessoa || "").includes(termo))
    );
    resultado.textContent = "";
    $("#contagem").textContent = fotos.length + " de " + plural(registros.length, "foto", "fotos");
    if (!fotos.length) {
      resultado.appendChild(el("p", { class: "empty", text: "Nenhuma foto por aqui." }));
      return;
    }
    resultado.appendChild(
      el("ul", { class: "photo-admin" }, fotos.map((foto) => {
        const endereco = Dados.urlFoto(foto.caminho);
        const remover = el("button", { type: "button", class: "btn-remove", text: "Remover" });
        remover.addEventListener("click", () => {
          if (remover.dataset.confirmar) return executar(async () => {
            await Dados.apagarFoto(foto.caminho);
            await Dados.remover("fotos", foto.id);
          });
          remover.dataset.confirmar = "1";
          remover.textContent = "Toque de novo para apagar";
        });
        return el("li", {}, [
          el("a", { href: endereco, target: "_blank", rel: "noopener" }, [
            el("img", { src: endereco, loading: "lazy", alt: "Foto enviada por " + (foto.nome_pessoa || "alguém sem nome") }),
          ]),
          el("span", { class: "badge " + (foto.aprovada ? "badge-ok" : "badge-wait"), text: foto.aprovada ? "Na galeria" : "Aguardando" }),
          el("span", { text: (foto.nome_pessoa || "Sem nome") + ", " + dataHora(foto.criado_em) }),
          el("button", {
            type: "button",
            class: "btn-remove",
            text: foto.aprovada ? "Tirar da galeria" : "Aprovar",
            onclick: () => executar(() => Dados.atualizar("fotos", foto.id, { aprovada: !foto.aprovada })),
          }),
          remover,
        ]);
      }))
    );
  }

  const desenhar = () => (abaAtual === "fotos" ? desenharFotos() : desenharTabela());

  /* ---------- Carregar e trocar de aba ---------- */
  function tratarErro(erro) {
    if (!Dados.temSessao()) return mostrarLogin(erro.message);
    avisar(erro.message);
  }

  async function carregar() {
    avisar("");
    $("#contagem").textContent = "Carregando…";
    try {
      registros = await Dados.listar(ABAS[abaAtual].tabela, { admin: true });
      desenhar();
    } catch (erro) {
      $("#contagem").textContent = "";
      tratarErro(erro);
    }
  }

  function abrirAba(nome) {
    abaAtual = nome;
    const aba = ABAS[nome];
    $$('[role="tab"]').forEach((tab) => {
      const on = tab.dataset.aba === nome;
      tab.setAttribute("aria-selected", String(on));
      tab.tabIndex = on ? 0 : -1;
    });
    const painel = $("#conteudo-admin");
    painel.className = "panel " + aba.cor;
    painel.setAttribute("aria-labelledby", "tab-" + nome);
    $("#aba-titulo").textContent = aba.titulo;
    busca.value = "";
    filtro.textContent = "";
    aba.filtros.forEach(([valor, rotulo]) => filtro.appendChild(el("option", { value: valor, text: rotulo })));
    $("#exportar").hidden = nome === "fotos";
    resultado.textContent = "";
    registros = [];
    carregar();
  }

  $$('[role="tab"]').forEach((tab) => tab.addEventListener("click", () => abrirAba(tab.dataset.aba)));
  busca.addEventListener("input", desenhar);
  filtro.addEventListener("change", desenhar);
  $("#atualizar").addEventListener("click", carregar);

  /* ---------- Exportar o que está na tela (CSV que o Excel abre direto) ---------- */
  function campoCsv(valor) {
    let texto = valor === null || valor === undefined ? "" : String(valor);
    if (/^[=+\-@\t\r]/.test(texto)) texto = "'" + texto; // impede fórmulas vindas de texto de convidado
    return '"' + texto.replace(/"/g, '""') + '"';
  }

  $("#exportar").addEventListener("click", () => {
    const linhas = [exibido.colunas, ...exibido.linhas].map((linha) => linha.map(campoCsv).join(";"));
    const arquivo = new Blob(["﻿" + linhas.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const link = el("a", {
      href: URL.createObjectURL(arquivo),
      download: "ano-novo-" + abaAtual + "-" + new Date().toISOString().slice(0, 10) + ".csv",
    });
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  });

  /* ---------- Entrar e sair ---------- */
  function mostrarLogin(mensagem) {
    $("#painel").hidden = true;
    $("#sair").hidden = true;
    $("#login").hidden = false;
    const aviso = $("#form-login .form-error");
    aviso.textContent = mensagem || "";
    aviso.hidden = !mensagem;
  }

  function mostrarPainel() {
    $("#login").hidden = true;
    $("#painel").hidden = false;
    $("#sair").hidden = Dados.modoDemo;
    abrirAba("bebidas");
  }

  $("#form-login").addEventListener("submit", async (e) => {
    e.preventDefault();
    const botao = $("#form-login button");
    const email = $("#login-email").value.trim();
    const senha = $("#login-senha").value;
    if (botao.disabled) return;
    if (!email || !senha) return mostrarLogin("Preencha o e-mail e a senha.");
    botao.disabled = true;
    botao.textContent = "Entrando…";
    try {
      await Dados.entrar(email, senha);
      $("#form-login").reset();
      mostrarPainel();
    } catch (erro) {
      mostrarLogin(erro.message);
    } finally {
      botao.disabled = false;
      botao.textContent = "Entrar";
    }
  });

  $("#sair").addEventListener("click", async () => {
    await Dados.sair();
    mostrarLogin("");
  });

  $("#demo-banner").hidden = !Dados.modoDemo;
  if (Dados.temSessao()) mostrarPainel();
  else mostrarLogin("");
})();
