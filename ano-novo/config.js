/* =========================================================
   Ano Novo das Imolas — configuração
   Tudo o que o organizador precisa preencher fica aqui.
   Campos vazios aparecem no site como "a confirmar".
   ========================================================= */

const CONFIG = {
  /* ---------- Detalhes da festa ---------- */
  festa: {
    data: "",      // ex.: "31 de dezembro"
    horario: "",   // ex.: "a partir das 20h"
    local: "",     // ex.: nome do lugar e endereço
    recado: "",    // aviso extra opcional, ex.: "Traje: branco"
  },

  /* ---------- Bebidas: dois lugares para a galera consultar ---------- */
  lojas: [
    { nome: "Slap Comercial", url: "https://www.slapcomercial.com.br/" },
    { nome: "Mamãe Bebidas", url: "https://mamaebebidas.com.br/" },
  ],

  /* ---------- Premiação das 3 Pessoas do Ano ---------- */
  premiacao: {
    comoFunciona: "",              // como a escolha será feita (texto livre)
    vencedores: ["", "", ""],      // preencha quando os campeões forem definidos
  },

  /* ---------- Fotos ---------- */
  fotos: {
    tamanhoMaximoMB: 10,           // mantenha igual ao limite do bucket (supabase/schema.sql)
    maximoPorEnvio: 10,
  },

  /* ---------- Banco de dados (Supabase) ----------
     A "chave pública" (publishable / anon key) foi feita para ficar no navegador:
     quem protege os dados são as regras de acesso do supabase/schema.sql.
     NUNCA coloque aqui a chave secreta (secret / service_role) nem senhas.
     Com os dois campos vazios o site roda em modo demonstração:
     os envios ficam só no aparelho de quem preencheu. */
  supabase: {
    url: "",            // ex.: "https://xxxxxxxx.supabase.co"
    chavePublica: "",   // ex.: "sb_publishable_..."
    bucketFotos: "fotos-ano-novo",
  },
};
