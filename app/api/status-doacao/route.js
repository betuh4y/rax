// app/api/status-doacao/route.js
// Consulta o status real do pagamento diretamente no Mercado Pago (o
// front-end faz polling nesta rota). Não há banco de dados: o status é
// sempre obtido na fonte, então não há como o navegador "forjar" um
// pagamento aprovado.

import { NextResponse } from "next/server";

export async function POST(request) {
  try {
    const { paymentId } = await request.json();

    if (!paymentId) {
      return NextResponse.json({ erro: "paymentId é obrigatório." }, { status: 400 });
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
      return NextResponse.json({ erro: "Não foi possível consultar o pagamento." }, { status: 502 });
    }

    return NextResponse.json({
      sucesso: true,
      status: mpData.status, // pending | approved | rejected | ...
    });
  } catch (erro) {
    console.error("Erro ao consultar status da doação:", erro);
    return NextResponse.json({ erro: "Erro interno ao consultar status." }, { status: 500 });
  }
}
