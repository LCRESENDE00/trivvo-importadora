/* =========================================================
   Ano Novo das Imolas — camada de dados
   Fala com o Supabase (REST, Auth e Storage) usando fetch puro.
   Sem configuração, cai no modo demonstração (localStorage).
   ========================================================= */

const Dados = (function () {
  "use strict";

  const sb = CONFIG.supabase;
  const modoDemo = !sb.url || !sb.chavePublica;
  const base = sb.url.replace(/\/+$/, "");
  const bucket = sb.bucketFotos;
  const CHAVE_SESSAO = "imolas:sessao-admin";

  const SEM_CONEXAO = "Sem conexão. Confira a internet e tente de novo.";
  const FALHA_GERAL = "Não deu para concluir agora. Tente de novo em instantes.";
  const SESSAO_EXPIRADA = "Sua sessão expirou. Entre de novo.";

  // Identificador gerado no navegador: reenviar o mesmo registro não duplica nada.
  const novoId = () =>
    crypto.randomUUID
      ? crypto.randomUUID()
      : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) =>
          (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16)
        );

  /* ---------- Sessão do administrador ---------- */
  const lerSessao = () => JSON.parse(sessionStorage.getItem(CHAVE_SESSAO) || "null");
  const gravarSessao = (resposta) =>
    sessionStorage.setItem(
      CHAVE_SESSAO,
      JSON.stringify({
        token: resposta.access_token,
        renovacao: resposta.refresh_token,
        expiraEm: Date.now() + resposta.expires_in * 1000,
      })
    );
  const limparSessao = () => sessionStorage.removeItem(CHAVE_SESSAO);

  async function chamar(caminho, opcoes) {
    try {
      return await fetch(base + caminho, opcoes);
    } catch (erro) {
      throw new Error(SEM_CONEXAO);
    }
  }

  async function autenticar(tipo, corpo) {
    const resposta = await chamar("/auth/v1/token?grant_type=" + tipo, {
      method: "POST",
      headers: { apikey: sb.chavePublica, "Content-Type": "application/json" },
      body: JSON.stringify(corpo),
    });
    if (!resposta.ok) return false;
    gravarSessao(await resposta.json());
    return true;
  }

  async function tokenAdmin() {
    const sessao = lerSessao();
    if (!sessao) throw new Error(SESSAO_EXPIRADA);
    if (sessao.expiraEm - Date.now() > 60000) return sessao.token;
    if (await autenticar("refresh_token", { refresh_token: sessao.renovacao })) return lerSessao().token;
    limparSessao();
    throw new Error(SESSAO_EXPIRADA);
  }

  // Convidado: a chave pública vai nos dois cabeçalhos. Admin: o token da sessão.
  async function pedir(caminho, { metodo = "GET", corpo, tipo, admin = false, extras = {} } = {}) {
    const token = admin ? await tokenAdmin() : sb.chavePublica;
    const cabecalhos = { apikey: sb.chavePublica, Authorization: "Bearer " + token, ...extras };
    if (tipo) cabecalhos["Content-Type"] = tipo;
    const resposta = await chamar(caminho, { method: metodo, headers: cabecalhos, body: corpo });
    if (admin && resposta.status === 401) {
      limparSessao();
      throw new Error(SESSAO_EXPIRADA);
    }
    return resposta;
  }

  const exigirOk = (resposta) => {
    if (resposta.ok) return resposta;
    throw new Error(
      resposta.status === 401 || resposta.status === 403
        ? "Sem permissão para isso. Avise o organizador."
        : FALHA_GERAL
    );
  };

  /* ---------- Supabase ---------- */
  const supabase = {
    async inserir(tabela, linhas) {
      const resposta = await pedir("/rest/v1/" + tabela, {
        metodo: "POST",
        corpo: JSON.stringify(linhas),
        tipo: "application/json",
        extras: { Prefer: "return=minimal" },
      });
      if (resposta.status === 409) return; // mesmo id já recebido: reenvio acidental
      exigirOk(resposta);
    },

    async listar(tabela, { apenasAprovadas = false, admin = false } = {}) {
      const filtro = apenasAprovadas ? "&aprovada=eq.true" : "";
      const resposta = await pedir("/rest/v1/" + tabela + "?select=*&order=criado_em.desc" + filtro, { admin });
      return exigirOk(resposta).json();
    },

    async atualizar(tabela, id, campos) {
      exigirOk(
        await pedir("/rest/v1/" + tabela + "?id=eq." + id, {
          metodo: "PATCH",
          corpo: JSON.stringify(campos),
          tipo: "application/json",
          admin: true,
        })
      );
    },

    async remover(tabela, id) {
      exigirOk(await pedir("/rest/v1/" + tabela + "?id=eq." + id, { metodo: "DELETE", admin: true }));
    },

    async guardarFoto(caminho, arquivo) {
      const resposta = await pedir("/storage/v1/object/" + bucket + "/" + caminho, {
        metodo: "POST",
        corpo: arquivo,
        tipo: arquivo.type,
      });
      if (resposta.ok) return;
      const corpo = await resposta.json().catch(() => ({}));
      // Arquivo já recebido numa tentativa anterior: segue para o registro da foto.
      if (resposta.status === 409 || String(corpo.statusCode) === "409") return;
      exigirOk(resposta);
    },

    urlFoto: (caminho) => base + "/storage/v1/object/public/" + bucket + "/" + caminho,

    async apagarFoto(caminho) {
      exigirOk(await pedir("/storage/v1/object/" + bucket + "/" + caminho, { metodo: "DELETE", admin: true }));
    },

    async entrar(email, senha) {
      if (!(await autenticar("password", { email, password: senha }))) {
        throw new Error("E-mail ou senha incorretos.");
      }
      const resposta = await pedir("/rest/v1/rpc/is_admin", {
        metodo: "POST",
        corpo: "{}",
        tipo: "application/json",
        admin: true,
      });
      if (!resposta.ok || (await resposta.json()) !== true) {
        limparSessao();
        throw new Error("Esta conta não tem acesso de administrador.");
      }
    },

    async sair() {
      const sessao = lerSessao();
      limparSessao();
      if (!sessao) return;
      try {
        await fetch(base + "/auth/v1/logout", {
          method: "POST",
          headers: { apikey: sb.chavePublica, Authorization: "Bearer " + sessao.token },
        });
      } catch (erro) {
        /* sessão local já foi apagada */
      }
    },

    temSessao: () => lerSessao() !== null,
  };

  /* ---------- Modo demonstração (dados só neste aparelho) ---------- */
  const PREFIXO = "imolas-demo:";
  const ler = (nome, vazio) => JSON.parse(localStorage.getItem(PREFIXO + nome) || vazio);
  const gravar = (nome, valor) => localStorage.setItem(PREFIXO + nome, JSON.stringify(valor));

  function miniatura(arquivo) {
    return new Promise((resolver, rejeitar) => {
      const imagem = new Image();
      const endereco = URL.createObjectURL(arquivo);
      imagem.onload = () => {
        const escala = Math.min(1, 480 / Math.max(imagem.width, imagem.height));
        const tela = document.createElement("canvas");
        tela.width = Math.round(imagem.width * escala);
        tela.height = Math.round(imagem.height * escala);
        tela.getContext("2d").drawImage(imagem, 0, 0, tela.width, tela.height);
        URL.revokeObjectURL(endereco);
        resolver(tela.toDataURL("image/jpeg", 0.7));
      };
      imagem.onerror = () => rejeitar(new Error("Não deu para ler esta imagem."));
      imagem.src = endereco;
    });
  }

  const demo = {
    async inserir(tabela, linhas) {
      const atuais = ler(tabela, "[]");
      const ids = new Set(atuais.map((linha) => linha.id));
      linhas
        .filter((linha) => !ids.has(linha.id))
        .forEach((linha) => atuais.unshift({ ...linha, criado_em: new Date().toISOString() }));
      gravar(tabela, atuais);
    },
    async listar(tabela, { apenasAprovadas = false } = {}) {
      const linhas = ler(tabela, "[]");
      return apenasAprovadas ? linhas.filter((linha) => linha.aprovada === true) : linhas;
    },
    async atualizar(tabela, id, campos) {
      gravar(tabela, ler(tabela, "[]").map((linha) => (linha.id === id ? { ...linha, ...campos } : linha)));
    },
    async remover(tabela, id) {
      gravar(tabela, ler(tabela, "[]").filter((linha) => linha.id !== id));
    },
    async guardarFoto(caminho, arquivo) {
      const arquivos = ler("arquivos", "{}");
      arquivos[caminho] = await miniatura(arquivo);
      gravar("arquivos", arquivos);
    },
    urlFoto: (caminho) => ler("arquivos", "{}")[caminho] || "",
    async apagarFoto(caminho) {
      const arquivos = ler("arquivos", "{}");
      delete arquivos[caminho];
      gravar("arquivos", arquivos);
    },
    async entrar() {},
    async sair() {},
    temSessao: () => true,
  };

  return { modoDemo, novoId, ...(modoDemo ? demo : supabase) };
})();
