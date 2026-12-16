# Trivvo Importadora — site institucional

Site estático (HTML, CSS e JavaScript puro), tema claro, publicado com GitHub Pages.

## Seções

- **Hero** com cartão ilustrativo de embarque
- **Serviços** — fornecedores, importação sob demanda, desembaraço, frete, câmbio, entrega
- **Modalidades** — por conta e ordem, por encomenda e assessoria (abas)
- **Como funciona** — linha do tempo em 5 etapas
- **Simulador de custos** — II, IPI, PIS/COFINS-Importação, AFRMM e ICMS "por dentro", com alíquotas editáveis
- **Segmentos e diferenciais**, **FAQ** e **formulário de cotação** (abre WhatsApp ou e-mail com a mensagem pronta)

## Personalizar

1. **Contatos** — no topo de `script.js`, edite o objeto `CONFIG`:
   ```js
   const CONFIG = {
     whatsapp: "5531999998888",          // DDI + DDD + número; vazio = usa e-mail
     email: "contato@seudominio.com.br",
     phoneLabel: "(31) 99999-8888",
   };
   ```
2. **Endereço e CNPJ** — procure por `Endereço da empresa` e `CNPJ 00.000.000/0001-00` em `index.html`.
3. **Cores** — variáveis no início de `styles.css` (`--primary`, `--accent` etc.).

## Rodar localmente

Abra `index.html` no navegador, ou:

```bash
python3 -m http.server 8000
```

> O simulador gera uma estimativa simplificada para planejamento; não substitui a cotação oficial.

## Outros sites neste repositório

- [`ano-novo/`](ano-novo/) — site da festa "Ano Novo das Imolas" (presença, bebidas, comidas, fotos e sugestões). Tem README próprio e não altera o site da Trivvo.
