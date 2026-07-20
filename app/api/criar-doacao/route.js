// app/api/criar-doacao/route.js
// Cria uma cobrança Pix de DOAÇÃO (não é aposta, não há prêmio em dinheiro).
// Ao confirmar o pagamento, o doador ganha o DIREITO a 1 giro na Roda da
// Solidariedade, que sorteia apenas selos/títulos simbólicos de apoiador.
//
// Versão SEM banco de dados: nada é persistido no servidor. O paymentId
// retornado aqui é a "chave" que o front-end usa depois para confirmar o
// status e resgatar o giro — a verificação real acontece sempre consultando
// o Mercado Pago diretamente (nunca confiando em dado vindo do navegador).

import { NextResponse } from "next/server";

export async function POST(request) {
  try {
    const { nome, telefone, valor } = await request.json();

    if (!nome || !telefone || !valor) {
      return NextResponse.json(
        { erro: "Nome, telefone e valor são obrigatórios." },
        { status: 400 }
      );
    }

    const valorNumerico = Number(valor);
    if (!valorNumerico || valorNumerico <= 0) {
      return NextResponse.json({ erro: "Valor de doação inválido." }, { status: 400 });
    }

    const telefoneLimpo = String(telefone).replace(/\D/g, "");
    if (!telefoneLimpo) {
      return NextResponse.json({ erro: "Telefone inválido." }, { status: 400 });
    }

    const accessToken = process.env.MP_ACCESS_TOKEN;
    if (!accessToken) {
      return NextResponse.json(
        { erro: "MP_ACCESS_TOKEN não configurado no servidor." },
        { status: 500 }
      );
    }

    const idempotencyKey = `doacao-${telefoneLimpo}-${Date.now()}`;

    const mpResponse = await fetch("https://api.mercadopago.com/v1/payments", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
        "X-Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify({
        transaction_amount: valorNumerico,
        description: "Doação - Campanha Solidária",
        payment_method_id: "pix",
        payer: {
          first_name: nome,
          email: `${telefoneLimpo}@doador.exemplo.com`,
        },
      }),
    });

    const mpData = await mpResponse.json();

    if (!mpResponse.ok) {
      console.error("Erro Mercado Pago:", mpData);
      return NextResponse.json(
        { erro: "Não foi possível gerar o Pix.", detalhes: mpData },
        { status: 502 }
      );
    }

    const pontoInteracao = mpData.point_of_interaction?.transaction_data;
    const qrCode = pontoInteracao?.qr_code;
    const qrCodeBase64 = pontoInteracao?.qr_code_base64;
    const paymentId = mpData.id;
    const status = mpData.status;

    if (!qrCode || !qrCodeBase64) {
      return NextResponse.json(
        { erro: "Mercado Pago não retornou o QR Code do Pix." },
        { status: 502 }
      );
    }

    return NextResponse.json({
      sucesso: true,
      paymentId,
      status,
      qrCode,
      qrCodeBase64,
      idUsuario: telefoneLimpo,
      nome,
    });
  } catch (erro) {
    console.error("Erro ao criar doação:", erro);
    return NextResponse.json({ erro: "Erro interno ao gerar o Pix." }, { status: 500 });
  }
}
