# Roda da Solidariedade

Sistema de doação via Pix (Mercado Pago) que recompensa o doador com um giro
em uma roda de prêmios **simbólicos** (selos de apoiador: Bronze, Prata, Ouro,
Diamante, e selos temáticos). Não há prêmio em dinheiro, saque, ou qualquer
mecânica de aposta — a doação é real e definitiva; o giro é só um
agradecimento gamificado.

**Esta versão não usa banco de dados.** Tudo é verificado em tempo real
consultando o Mercado Pago diretamente. Isso simplifica o deploy, mas tem uma
limitação: o controle de "este pagamento já girou" vive apenas na memória da
função Serverless, então em cenários de alto tráfego com múltiplas instâncias
rodando ao mesmo tempo, essa proteção é best-effort (reduz mas não elimina
100% o risco de giro duplicado). Para uma garantia definitiva, adicione um
banco de dados simples no futuro (Firebase, Supabase, Postgres, etc.) apenas
para guardar "paymentId usado = true/false".

## Como configurar

1. Instale as dependências:
   npm install

2. Configure a variável de ambiente:
   Copie .env.example para .env.local e preencha MP_ACCESS_TOKEN com o token
   de produção do Mercado Pago (painel MP -> Suas integrações -> Credenciais).
   Nunca coloque essa chave diretamente no código ou faça commit do .env.local.

3. Rode localmente:
   npm run dev

4. Deploy na Vercel:
   - Suba o projeto para um repositório Git (crie um .gitignore com
     node_modules e .env.local antes do primeiro commit).
   - Importe o repositório na Vercel.
   - Em Settings -> Environment Variables, cadastre MP_ACCESS_TOKEN marcando
     Production, Preview e Development.
   - Deploy (ou Redeploy, se já existia um deployment anterior).

## Regras de segurança e integridade já aplicadas

- O token do Mercado Pago só existe no servidor (rotas em app/api/*), nunca é
  exposto ao navegador.
- O status do pagamento é sempre confirmado consultando a API do Mercado
  Pago — o front-end nunca decide sozinho que um pagamento foi aprovado.
- O sorteio do selo acontece no servidor (/api/registrar-selo), com
  verificação de aprovação do pagamento feita diretamente na API do Mercado
  Pago antes de sortear.
- Todas as 8 fatias têm probabilidade igual (12,5% cada) — sorteio justo, sem
  manipulação de resultado.
- Os prêmios são exclusivamente simbólicos (selos/títulos), sem qualquer
  valor monetário associado, para manter o sistema como reconhecimento a
  doadores e não como aposta.

## Estrutura

app/
  api/
    criar-doacao/route.js      # cria a cobrança Pix
    status-doacao/route.js     # consulta status direto no Mercado Pago
    registrar-selo/route.js    # reconfirma aprovação e sorteia selo (server-side, justo)
  layout.js
  page.js                      # formulário de doação + roda em Canvas
