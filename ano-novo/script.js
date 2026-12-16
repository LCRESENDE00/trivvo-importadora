/* =========================================================
   Ano Novo das Imolas — página dos convidados
   Dados configuráveis ficam em config.js.
   ========================================================= */

(function () {
  "use strict";

  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));

  // Cria um elemento; conteúdo de usuário sempre entra como texto, nunca como HTML.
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

  const semAcento = (texto) => texto.normalize("NFD").replace(/[̀-ͯ]/g, "");
  const normalizar = (texto) => semAcento(texto).toLowerCase().replace(/\s+/g, " ").trim();
  const plural = (n, um, varios) => n + " " + (n === 1 ? um : varios);

  // Aceita só endereços http(s); completa "https://" quando a pessoa esquece.
  function urlSegura(texto) {
    const valor = (texto || "").trim();
    if (!valor) return null;
    try {
      const url = new URL(/^https?:\/\//i.test(valor) ? valor : "https://" + valor);
      return /^https?:$/.test(url.protocol) && url.hostname.includes(".") ? url.href : null;
    } catch (erro) {
      return null;
    }
  }

  /* ---------- Configuração na tela ---------- */
  $("#demo-banner").hidden = !Dados.modoDemo;

  const festa = CONFIG.festa;
  $("#festa-quando").textContent = [festa.data, festa.horario].filter(Boolean).join(", ") || "A confirmar";
  $("#festa-onde").textContent = festa.local || "A confirmar";
  if (festa.recado) {
    $("#festa-recado").textContent = festa.recado;
    $("#festa-recado").hidden = false;
  }

  CONFIG.lojas.forEach((loja) => {
    const endereco = urlSegura(loja.url);
    $("#lojas").appendChild(
      el("li", {}, [
        endereco
          ? el("a", { class: "store", href: endereco, target: "_blank", rel: "noopener", text: loja.nome })
          : el("span", { class: "store store-off" }, [
              el("span", { text: loja.nome }),
              el("small", { text: "Link em breve" }),
            ]),
      ])
    );
  });

  $("#premiacao-como").textContent =
    CONFIG.premiacao.comoFunciona || "O organizador ainda vai divulgar como a escolha será feita.";
  CONFIG.premiacao.vencedores.forEach((nome) => {
    $("#vencedores").appendChild(
      el("li", { class: nome ? "" : "winner-open", text: nome || "A revelar" })
    );
  });

  const TIPOS_FOTO = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
  const LIMITE_MB = CONFIG.fotos.tamanhoMaximoMB;
  const LIMITE_FOTOS = CONFIG.fotos.maximoPorEnvio;
  $("#fotos-regras").textContent =
    "JPG, PNG ou WebP, até " + LIMITE_MB + " MB cada. Máximo de " + LIMITE_FOTOS + " fotos por envio.";

  /* ---------- Contagem regressiva para a virada ---------- */
  const doisDigitos = (n) => String(n).padStart(2, "0");
  function atualizarContagem() {
    const agora = new Date();
    if (agora.getMonth() === 0 && agora.getDate() === 1) {
      $("#countdown").hidden = true;
      $("#countdown-done").hidden = false;
      return;
    }
    const segundos = Math.floor((new Date(agora.getFullYear() + 1, 0, 1) - agora) / 1000);
    $("#cd-dias").textContent = Math.floor(segundos / 86400);
    $("#cd-horas").textContent = doisDigitos(Math.floor((segundos % 86400) / 3600));
    $("#cd-min").textContent = doisDigitos(Math.floor((segundos % 3600) / 60));
    $("#cd-seg").textContent = doisDigitos(segundos % 60);
  }
  atualizarContagem();
  setInterval(atualizarContagem, 1000);

  /* ---------- Confete ---------- */
  const CORES = ["#ffd23f", "#ff5c9a", "#2ed48a", "#4cc3ff", "#ff9f45", "#b79cff", "#ffffff"];
  const poucoMovimento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Decoração do topo: posições fixas, para o desenho ser sempre o mesmo.
  for (let i = 0; i < 28; i++) {
    const pedaco = el("i", { class: i % 3 === 0 ? "dot" : "" });
    pedaco.style.left = ((i * 37 + 11) % 100) + "%";
    pedaco.style.top = ((i * 53 + 7) % 92) + "%";
    pedaco.style.background = CORES[i % CORES.length];
    pedaco.style.setProperty("--giro", ((i * 47) % 360) + "deg");
    pedaco.style.animationDelay = (i % 7) * 60 + "ms";
    $("#confetti").appendChild(pedaco);
  }

  // Esconde os pedaços que cairiam atrás do texto, para não atrapalhar a leitura.
  function liberarTexto() {
    const topo = $(".hero").getBoundingClientRect();
    const zonas = $$(".hero-lead, .party-note").map((bloco) => bloco.getBoundingClientRect());
    $$("#confetti i").forEach((pedaco) => {
      pedaco.hidden = false;
      const x = topo.left + pedaco.offsetLeft;
      const y = topo.top + pedaco.offsetTop;
      pedaco.hidden = zonas.some(
        (zona) => x + 24 > zona.left && x - 6 < zona.right && y + 24 > zona.top && y - 6 < zona.bottom
      );
    });
  }
  liberarTexto();
  window.addEventListener("resize", liberarTexto);
  if (document.fonts) document.fonts.ready.then(liberarTexto);

  // Explosão curta quando um envio dá certo.
  function soltarConfete() {
    if (poucoMovimento) return;
    const tela = el("canvas", { class: "confetti-burst" });
    tela.width = window.innerWidth;
    tela.height = window.innerHeight;
    document.body.appendChild(tela);
    const pincel = tela.getContext("2d");
    const pedacos = Array.from({ length: 90 }, (_, i) => ({
      x: tela.width / 2,
      y: tela.height * 0.35,
      vx: (Math.random() - 0.5) * 14,
      vy: -Math.random() * 12 - 4,
      giro: Math.random() * 6,
      cor: CORES[i % CORES.length],
      lado: 6 + Math.random() * 6,
    }));
    const inicio = performance.now();
    (function quadro(agora) {
      const vida = (agora - inicio) / 1600;
      pincel.clearRect(0, 0, tela.width, tela.height);
      if (vida >= 1) return tela.remove();
      pincel.globalAlpha = 1 - vida * vida;
      pedacos.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.45;
        p.giro += 0.2;
        pincel.save();
        pincel.translate(p.x, p.y);
        pincel.rotate(p.giro);
        pincel.fillStyle = p.cor;
        pincel.fillRect(-p.lado / 2, -p.lado / 4, p.lado, p.lado / 2);
        pincel.restore();
      });
      requestAnimationFrame(quadro);
    })(inicio);
  }

  /* ---------- Aviso rápido ---------- */
  const toast = $("#toast");
  let toastTimer;
  const showToast = (msg) => {
    toast.textContent = msg;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 4200);
  };

  /* ---------- Abas ---------- */
  const tabs = $$('[role="tab"]');
  const aoAbrir = {}; // id da aba -> função que carrega a lista dela

  function abrirAba(id, guardarNoEndereco = true) {
    const tab = document.getElementById("tab-" + id);
    if (!tab) return false;
    tabs.forEach((t) => {
      const on = t === tab;
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
      $("#" + t.getAttribute("aria-controls")).hidden = !on;
    });
    toast.classList.remove("show");
    if (guardarNoEndereco) history.replaceState(null, "", "#" + id);
    if (aoAbrir[id]) aoAbrir[id]();
    return true;
  }

  tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => abrirAba(tab.getAttribute("aria-controls")));
    tab.addEventListener("keydown", (e) => {
      let next = null;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") next = tabs[(i + 1) % tabs.length];
      if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = tabs[(i - 1 + tabs.length) % tabs.length];
      if (next) { e.preventDefault(); abrirAba(next.getAttribute("aria-controls")); next.focus(); }
    });
  });

  // Links como "#presenca" abrem a aba certa e rolam até ela.
  window.addEventListener("hashchange", () => {
    if (abrirAba(location.hash.slice(1))) $(".tabs").scrollIntoView({ behavior: poucoMovimento ? "auto" : "smooth" });
  });

  /* ---------- Formulários: validação e envio ---------- */
  const texto = (campo) => campo.value.trim();
  let contadorErros = 0;

  function marcarErro(campo, mensagem) {
    const field = campo.closest(".field");
    let erro = $(".field-error", field);
    if (!erro) {
      erro = el("p", { class: "field-error", id: "erro-" + ++contadorErros });
      field.appendChild(erro);
    }
    erro.textContent = mensagem;
    field.classList.add("invalid");
    campo.setAttribute("aria-invalid", "true");
    campo.setAttribute("aria-describedby", erro.id);
    return false;
  }

  function limparErro(campo) {
    const field = campo.closest(".field.invalid");
    if (!field) return;
    field.classList.remove("invalid");
    $(".field-error", field).textContent = "";
    $$("[aria-invalid]", field).forEach((c) => {
      c.removeAttribute("aria-invalid");
      c.removeAttribute("aria-describedby");
    });
  }

  const obrigatorio = (campo, mensagem) => (texto(campo) ? true : marcarErro(campo, mensagem));

  function erroDoForm(form, mensagem) {
    const aviso = $(".form-error", form);
    aviso.textContent = mensagem;
    aviso.hidden = !mensagem;
  }

  function focarPrimeiroErro(form) {
    const campo = $("[aria-invalid]", form);
    if (campo) campo.focus();
  }

  document.addEventListener("input", (e) => limparErro(e.target));
  document.addEventListener("change", (e) => limparErro(e.target));

  // Troca o formulário pela confirmação: sem formulário na tela, não há clique duplo.
  let confirmadoEm = 0;
  function concluir(form, mensagem) {
    confirmadoEm = performance.now();
    const panel = form.closest(".panel");
    const done = $(".done", panel);
    $(".done-text", done).textContent = mensagem;
    $(".flow", panel).hidden = true;
    done.hidden = false;
    done.focus();
    soltarConfete();
  }

  $$("[data-again]").forEach((botao) =>
    botao.addEventListener("click", () => {
      // Segundo toque de um clique duplo no "Enviar" cai aqui: não some com a confirmação.
      if (performance.now() - confirmadoEm < 700) return;
      const panel = botao.closest(".panel");
      $(".done", panel).hidden = true;
      $(".flow", panel).hidden = false;
      $("input:not([type=file]), textarea", panel).focus();
    })
  );

  /* Liga um formulário ao banco.
     preparar() valida e devolve { linhas, mensagem } ou null.
     As linhas (com seus ids) são reaproveitadas enquanto nada muda no formulário:
     reenviar por engano manda os mesmos ids, e o banco ignora a repetição. */
  function ligarEnvio(form, tabela, preparar, depois) {
    const botao = $('button[type="submit"]', form);
    const rotulo = botao.textContent;
    let pronto = null;
    const invalidar = () => (pronto = null);
    form.addEventListener("input", invalidar);
    form.addEventListener("change", invalidar);

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (botao.disabled) return;
      erroDoForm(form, "");
      pronto = pronto || preparar();
      if (!pronto) return focarPrimeiroErro(form);

      botao.disabled = true;
      botao.textContent = "Enviando…";
      try {
        await Dados.inserir(tabela, pronto.linhas);
        const mensagem = pronto.mensagem;
        pronto = null;
        form.reset();
        if (depois) depois();
        concluir(form, mensagem);
      } catch (erro) {
        erroDoForm(form, erro.message);
      } finally {
        botao.disabled = false;
        botao.textContent = rotulo;
      }
    });
    return invalidar;
  }

  /* ---------- 1. Bebidas ---------- */
  const itens = []; // { produto, quantidade, observacao, link }
  const formItem = $("#form-item");
  const formBebidas = $("#form-bebidas");
  let invalidarBebidas = () => {};

  function desenharItens() {
    const lista = $("#lista-bebidas");
    lista.textContent = "";
    itens.forEach((item, indice) => {
      lista.appendChild(
        el("li", {}, [
          el("div", { class: "cart-text" }, [
            el("strong", { text: item.quantidade + "× " + item.produto }),
            item.observacao && el("span", { text: item.observacao }),
            item.link && el("a", { href: item.link, target: "_blank", rel: "noopener", text: "Ver produto" }),
          ]),
          el("button", {
            type: "button",
            class: "btn-remove",
            text: "Remover",
            "aria-label": "Remover " + item.produto + " da lista",
            onclick: () => {
              itens.splice(indice, 1);
              desenharItens();
            },
          }),
        ])
      );
    });
    $("#lista-bebidas-vazia").hidden = itens.length > 0;
    if (itens.length) erroDoForm(formBebidas, "");
    invalidarBebidas();
  }

  formItem.addEventListener("submit", (e) => {
    e.preventDefault();
    const produto = $("#item-produto");
    const quantidade = $("#item-quantidade");
    const link = $("#item-link");
    const numero = Number(quantidade.value);

    let ok = obrigatorio(produto, "Escreva o nome da bebida.");
    if (!Number.isInteger(numero) || numero < 1 || numero > 999) {
      ok = marcarErro(quantidade, "Use um número inteiro de 1 a 999.");
    }
    const endereco = urlSegura(link.value);
    if (texto(link) && !endereco) {
      ok = marcarErro(link, "Esse link não parece válido. Cole o endereço completo ou deixe em branco.");
    }
    if (!ok) return focarPrimeiroErro(formItem);

    const observacao = texto($("#item-observacao"));
    const repetido = itens.find((item) => normalizar(item.produto) === normalizar(texto(produto)));
    if (repetido) {
      repetido.quantidade = Math.min(999, repetido.quantidade + numero);
      repetido.observacao = [repetido.observacao, observacao].filter(Boolean).join("; ").slice(0, 300);
      repetido.link = repetido.link || endereco;
      showToast("Esse item já estava na lista: somei as quantidades.");
    } else {
      itens.push({ produto: texto(produto), quantidade: numero, observacao, link: endereco });
    }
    formItem.reset();
    desenharItens();
    produto.focus();
  });

  invalidarBebidas = ligarEnvio(
    formBebidas,
    "bebidas",
    () => {
      const nome = $("#bebidas-nome");
      if (!itens.length) {
        erroDoForm(formBebidas, "Adicione pelo menos uma bebida antes de enviar.");
        $("#item-produto").focus();
        return null;
      }
      if (!obrigatorio(nome, "Diga seu nome para o organizador saber de quem é a lista.")) return null;
      const envio = Dados.novoId();
      return {
        linhas: itens.map((item) => ({
          id: Dados.novoId(),
          envio_id: envio,
          nome_pessoa: texto(nome),
          produto: item.produto,
          quantidade: item.quantidade,
          observacao: item.observacao || null,
          link: item.link || null,
        })),
        mensagem:
          plural(itens.length, "item foi", "itens foram") +
          " para a lista do organizador. Ele junta tudo e cuida da compra.",
      };
    },
    () => {
      itens.length = 0;
      desenharItens();
    }
  );
  desenharItens();

  /* ---------- 2. Presença e convidados ---------- */
  const formPresenca = $("#form-presenca");
  const listaConvidados = $("#lista-convidados");
  let contadorConvidados = 0;

  const vaiEscolhido = () => (formPresenca.elements.vai.value || "");
  formPresenca.addEventListener("change", () => {
    $("#bloco-convidados").hidden = vaiEscolhido() !== "sim";
  });

  $("#adicionar-convidado").addEventListener("click", () => {
    const n = ++contadorConvidados;
    const nome = el("input", { id: "convidado-nome-" + n, type: "text", maxLength: 80, autocomplete: "off" });
    const telefone = el("input", {
      id: "convidado-fone-" + n,
      type: "tel",
      inputMode: "tel",
      maxLength: 20,
      autocomplete: "off",
      placeholder: "(31) 99999-8888",
    });
    const aceite = el("input", { id: "convidado-aceite-" + n, type: "checkbox" });
    const blocoAceite = el("div", { class: "field consent", hidden: true }, [
      el("label", { class: "check" }, [
        aceite,
        el("span", {
          text: "Esta pessoa me autorizou a informar o número e a ser adicionada ao grupo de WhatsApp da festa.",
        }),
      ]),
    ]);
    telefone.addEventListener("input", () => {
      blocoAceite.hidden = !texto(telefone);
      if (blocoAceite.hidden) aceite.checked = false;
    });

    const linha = el("li", { class: "guest" }, [
      el("div", { class: "field" }, [
        el("label", { htmlFor: nome.id, text: "Nome do convidado" }),
        nome,
      ]),
      el("div", { class: "field" }, [
        el("label", { htmlFor: telefone.id }, [
          document.createTextNode("Telefone com DDD "),
          el("span", { class: "optional", text: "(opcional)" }),
        ]),
        telefone,
      ]),
      blocoAceite,
      el("button", {
        type: "button",
        class: "btn-remove",
        text: "Remover convidado",
        onclick: () => {
          linha.remove();
          formPresenca.dispatchEvent(new Event("change"));
        },
      }),
    ]);
    listaConvidados.appendChild(linha);
    formPresenca.dispatchEvent(new Event("change"));
    nome.focus();
  });

  ligarEnvio(
    formPresenca,
    "presencas",
    () => {
      const nome = $("#presenca-nome");
      let ok = obrigatorio(nome, "Diga seu nome.");
      const vai = vaiEscolhido();
      if (!vai) ok = marcarErro($('input[name="vai"]', formPresenca), "Escolha se você vai ou não.");

      const convidados = [];
      if (vai === "sim") {
        $$(".guest", listaConvidados).forEach((linha) => {
          const [campoNome, campoFone, campoAceite] = $$("input", linha);
          const digitos = campoFone.value.replace(/\D/g, "");
          if (!obrigatorio(campoNome, "Escreva o nome ou remova este convidado.")) ok = false;
          if (texto(campoFone) && (digitos.length < 10 || digitos.length > 13)) {
            ok = marcarErro(campoFone, "Informe o telefone com DDD, por exemplo (31) 99999-8888.");
          } else if (texto(campoFone) && !campoAceite.checked) {
            ok = marcarErro(campoAceite, "Marque a autorização ou apague o telefone.");
          }
          convidados.push({
            nome: texto(campoNome),
            telefone: texto(campoFone) || null,
            consentimento: campoAceite.checked,
          });
        });
      }
      if (!ok) return null;

      return {
        linhas: [{ id: Dados.novoId(), nome: texto(nome), vai: vai === "sim", convidados }],
        mensagem:
          vai === "sim"
            ? "Te esperamos na virada" +
              (convidados.length ? ", com " + plural(convidados.length, "convidado", "convidados") : "") +
              "!"
            : "Que pena! Se mudar de ideia, é só enviar de novo.",
      };
    },
    () => {
      listaConvidados.textContent = "";
      $("#bloco-convidados").hidden = true;
    }
  );

  /* ---------- 3. Comidas ---------- */
  let comidas = [];

  function desenharComidas() {
    const lista = $("#lista-comidas");
    lista.textContent = "";
    [...comidas]
      .sort((a, b) => a.comida.localeCompare(b.comida, "pt-BR"))
      .forEach((c) => {
        lista.appendChild(
          el("li", {}, [
            el("strong", { text: c.comida }),
            c.detalhe && el("span", { text: c.detalhe }),
            el("small", { text: "Quem leva: " + c.nome_pessoa }),
          ])
        );
      });
    const estado = $("#comidas-estado");
    estado.textContent = "Ninguém avisou o que vai levar ainda. Abre a lista!";
    estado.hidden = comidas.length > 0;
  }

  async function carregarComidas() {
    try {
      comidas = await Dados.listar("comidas");
      desenharComidas();
    } catch (erro) {
      $("#comidas-estado").textContent = "Não deu para carregar a lista. " + erro.message;
      $("#comidas-estado").hidden = false;
    }
  }
  aoAbrir.comidas = carregarComidas;

  // Avisa na hora se alguém já vai levar algo parecido.
  $("#comida-comida").addEventListener("input", (e) => {
    const digitado = normalizar(e.target.value);
    const parecidas =
      digitado.length < 3
        ? []
        : comidas.filter((c) => {
            const existente = normalizar(c.comida);
            return existente.includes(digitado) || digitado.includes(existente);
          });
    const aviso = $("#comida-repetida");
    aviso.textContent =
      "Já vai ter: " + parecidas.slice(0, 3).map((c) => c.comida + " (" + c.nome_pessoa + ")").join(", ") + ".";
    aviso.hidden = parecidas.length === 0;
  });

  ligarEnvio(
    $("#form-comida"),
    "comidas",
    () => {
      const nome = $("#comida-nome");
      const comida = $("#comida-comida");
      const nomeOk = obrigatorio(nome, "Diga seu nome.");
      const comidaOk = obrigatorio(comida, "Escreva o que você vai levar.");
      if (!nomeOk || !comidaOk) return null;
      return {
        linhas: [
          {
            id: Dados.novoId(),
            nome_pessoa: texto(nome),
            comida: texto(comida),
            detalhe: texto($("#comida-detalhe")) || null,
          },
        ],
        mensagem: texto(comida) + " já está na lista. Obrigado por avisar!",
      };
    },
    () => {
      $("#comida-repetida").hidden = true;
      carregarComidas();
    }
  );

  /* ---------- 4. Fotos ---------- */
  const formFotos = $("#form-fotos");
  const campoFotos = $("#fotos-arquivos");
  const escolhidas = []; // { id, arquivo, previa }

  function desenharPrevias() {
    const lista = $("#previas-fotos");
    lista.textContent = "";
    escolhidas.forEach((foto, indice) => {
      lista.appendChild(
        el("li", {}, [
          el("img", { src: foto.previa, alt: "Prévia de " + foto.arquivo.name }),
          el("button", {
            type: "button",
            class: "btn-remove",
            text: "Remover",
            "aria-label": "Remover " + foto.arquivo.name,
            onclick: () => {
              URL.revokeObjectURL(foto.previa);
              escolhidas.splice(indice, 1);
              desenharPrevias();
            },
          }),
        ])
      );
    });
    $('button[type="submit"]', formFotos).textContent =
      escolhidas.length > 1 ? "Enviar " + escolhidas.length + " fotos" : "Enviar fotos";
  }

  campoFotos.addEventListener("change", () => {
    const recusas = [];
    Array.from(campoFotos.files).forEach((arquivo) => {
      if (!TIPOS_FOTO[arquivo.type]) {
        recusas.push("“" + arquivo.name + "” não é JPG, PNG nem WebP.");
      } else if (arquivo.size > LIMITE_MB * 1024 * 1024) {
        recusas.push(
          "“" + arquivo.name + "” tem " + Math.ceil(arquivo.size / 1048576) + " MB; o limite é " + LIMITE_MB + " MB."
        );
      } else if (escolhidas.length >= LIMITE_FOTOS) {
        recusas.push("“" + arquivo.name + "” ficou de fora: o máximo é " + LIMITE_FOTOS + " fotos por envio.");
      } else {
        escolhidas.push({ id: Dados.novoId(), arquivo, previa: URL.createObjectURL(arquivo) });
      }
    });
    campoFotos.value = ""; // permite escolher o mesmo arquivo de novo
    erroDoForm(formFotos, recusas.join(" "));
    desenharPrevias();
  });

  async function carregarGaleria() {
    const estado = $("#galeria-estado");
    const galeria = $("#galeria");
    try {
      const fotos = await Dados.listar("fotos", { apenasAprovadas: true });
      galeria.textContent = "";
      fotos.forEach((foto) => {
        const endereco = Dados.urlFoto(foto.caminho);
        galeria.appendChild(
          el("li", {}, [
            el("a", { href: endereco, target: "_blank", rel: "noopener" }, [
              el("img", {
                src: endereco,
                loading: "lazy",
                alt: foto.nome_pessoa ? "Foto enviada por " + foto.nome_pessoa : "Foto da festa",
              }),
            ]),
          ])
        );
      });
      estado.textContent = "Ainda não tem foto por aqui. Manda a primeira!";
      estado.hidden = fotos.length > 0;
    } catch (erro) {
      estado.textContent = "Não deu para carregar a galeria. " + erro.message;
      estado.hidden = false;
    }
  }
  aoAbrir.fotos = carregarGaleria;

  formFotos.addEventListener("submit", async (e) => {
    e.preventDefault();
    const botao = $('button[type="submit"]', formFotos);
    if (botao.disabled) return;
    if (!escolhidas.length) {
      erroDoForm(formFotos, "Escolha pelo menos uma foto antes de enviar.");
      return campoFotos.focus();
    }
    erroDoForm(formFotos, "");

    const total = escolhidas.length;
    const nome = texto($("#fotos-nome")) || null;
    let enviadas = 0;
    botao.disabled = true;
    try {
      while (escolhidas.length) {
        botao.textContent = "Enviando " + (enviadas + 1) + " de " + total + "…";
        const foto = escolhidas[0];
        const caminho = foto.id + "." + TIPOS_FOTO[foto.arquivo.type];
        await Dados.guardarFoto(caminho, foto.arquivo);
        await Dados.inserir("fotos", [{ id: foto.id, caminho, nome_pessoa: nome, aprovada: false }]);
        URL.revokeObjectURL(foto.previa);
        escolhidas.shift();
        enviadas++;
      }
      formFotos.reset();
      concluir(
        formFotos,
        plural(total, "foto enviada", "fotos enviadas") + ". Elas entram na galeria quando o organizador aprovar."
      );
    } catch (erro) {
      erroDoForm(
        formFotos,
        erro.message +
          (enviadas ? " " + enviadas + " de " + total + " já foram; as que faltam continuam aqui embaixo." : "")
      );
    } finally {
      botao.disabled = false;
      desenharPrevias();
    }
  });

  /* ---------- 5. Sugestões ---------- */
  ligarEnvio($("#form-sugestao"), "sugestoes", () => {
    const mensagem = $("#sugestao-mensagem");
    if (!obrigatorio(mensagem, "Escreva sua sugestão antes de enviar.")) return null;
    return {
      linhas: [{ id: Dados.novoId(), nome: texto($("#sugestao-nome")) || null, mensagem: texto(mensagem) }],
      mensagem: "Valeu pela ideia! O organizador vai ler.",
    };
  });

  /* ---------- Aba inicial ---------- */
  abrirAba(location.hash.slice(1), false) || abrirAba("bebidas", false);
})();
