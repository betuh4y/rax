// app/api/registrar-selo/route.js
// Consome o giro correspondente a um pagamento aprovado e sorteia, de forma
// genuinamente aleatória (uniforme entre as 8 fatias), um SELO SIMBÓLICO de
// apoiador. Não há dinheiro, saque ou prêmio financeiro envolvido.
//
// Versão SEM banco de dados:
// - A aprovação do pagamento é sempre reconfirmada aqui, consultando o
//   Mercado Pago diretamente (nunca confiamos em "status" vindo do navegador).
// - Para evitar que o mesmo pagamento seja usado para girar mais de uma vez,
//   mantemos uma lista em memória dos paymentIds já utilizados. Essa lista
//   vive apenas enquanto a função Serverless estiver "quente" — ou seja, é
//   uma proteção de curto prazo (best-effort). Para uma garantia permanente
//   e à prova de múltiplas instâncias, seria necessário reintroduzir algum
//   tipo de armazenamento persistente (banco de dados).

const paymentsJaUsados = globalThis.__paymentsJaUsados || new Set();
globalThis.__paymentsJaUsados = paymentsJaUsados;

import { NextResponse } from "next/server";

const SELOS = [
  "Apoiador Bronze",
  "Apoiador Prata",
  "Apoiador Ouro",
  "Apoiador Diamante",
  "Selo Coração Solidário",
  "Selo Mão Amiga",
  "Selo Estrela Solidária",
  "Selo Grande Doador",
];

export async function POST(request) {
  try {
    const { paymentId } = await request.json();
    if (!paymentId) {
      return NextResponse.json({ erro: "paymentId é obrigatório." }, { status: 400 });
    }

    if (paymentsJaUsados.has(String(paymentId))) {
      return NextResponse.json(
        { erro: "Este pagamento já foi usado para girar a roda." },
        { status: 403 }
      );
    }

    const accessToken = process.env.MP_ACCESS_TOKEN;
    if (!accessToken) {
      return NextResponse.json({ erro: "MP_ACCESS_TOKEN não configurado." }, { status: 500 });
    }

    const mpResponse = await fetch(`https://api.mercadopago.com/v1/payments/${paymentId}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const mpData = await mpResponse.json();

    if (!mpResponse.ok) {
      return NextResponse.json({ erro: "Não foi possível confirmar o pagamento." }, { status: 502 });
    }

    if (mpData.status !== "approved") {
      return NextResponse.json(
        { erro: "O pagamento ainda não foi aprovado." },
        { status: 403 }
      );
    }

    // Marca este pagamento como usado antes de sortear, para reduzir
    // corrida em cliques duplicados quase simultâneos.
    paymentsJaUsados.add(String(paymentId));

    const indiceSorteado = Math.floor(Math.random() * SELOS.length);
    const seloGanho = SELOS[indiceSorteado];

    return NextResponse.json({
      sucesso: true,
      indiceSorteado,
      seloGanho,
    });
  } catch (erro) {
    console.error("Erro ao registrar selo:", erro);
    return NextResponse.json({ erro: "Erro interno ao girar a roleta." }, { status: 500 });
  }
}
