"use client";

import { useEffect, useRef, useState } from "react";

// Prêmios simbólicos — precisam bater com a ordem usada em /api/registrar-selo
const SELOS = [
  "Apoiador Bronze",
  "Apoiador Prata",
  "Apoiador Ouro",
  "Apoiador Diamante",
  "Coração Solidário",
  "Mão Amiga",
  "Estrela Solidária",
  "Grande Doador",
];

const AZUL_ROYAL = "#0056cc";
const LARANJA = "#ff7b00";
const DOURADO = "#ffb700";
const VERMELHO = "#ff3b30";

const VALORES_DOACAO = [2, 5, 10, 20, 50];

export default function Home() {
  const [tela, setTela] = useState("doacao"); // "doacao" | "roleta"

  // --- estado do formulário de doação ---
  const [nome, setNome] = useState("");
  const [telefone, setTelefone] = useState("");
  const [valor, setValor] = useState(VALORES_DOACAO[1]);
  const [carregandoPix, setCarregandoPix] = useState(false);
  const [erro, setErro] = useState("");

  const [pix, setPix] = useState(null); // { qrCode, qrCodeBase64, paymentId, idUsuario }
  const [statusPagamento, setStatusPagamento] = useState("pending");
  const [girosDisponiveis, setGirosDisponiveis] = useState(0);

  // --- estado da roleta ---
  const canvasRef = useRef(null);
  const [anguloAtual, setAnguloAtual] = useState(0);
  const [girando, setGirando] = useState(false);
  const [ultimoSelo, setUltimoSelo] = useState(null);
  const [historicoSelos, setHistoricoSelos] = useState([]);
  const [erroGiro, setErroGiro] = useState("");

  // ---------------------------------------------------------------------
  // 1. Criar a cobrança Pix de doação
  // ---------------------------------------------------------------------
  async function handleGerarPix(e) {
    e.preventDefault();
    setErro("");

    if (!nome.trim() || !telefone.trim()) {
      setErro("Preencha nome e telefone.");
      return;
    }

    setCarregandoPix(true);
    try {
      const resp = await fetch("/api/criar-doacao", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nome, telefone, valor }),
      });
      const data = await resp.json();

      if (!resp.ok) {
        setErro(data.erro || "Não foi possível gerar o Pix.");
        return;
      }

      setPix(data);
      setStatusPagamento(data.status || "pending");
    } catch (err) {
      setErro("Erro de conexão ao gerar o Pix. Tente novamente.");
    } finally {
      setCarregandoPix(false);
    }
  }

  // ---------------------------------------------------------------------
  // 2. Faz polling do status do pagamento a cada 5s enquanto pendente
  // ---------------------------------------------------------------------
  useEffect(() => {
    if (!pix || statusPagamento === "approved") return;

    const intervalo = setInterval(async () => {
      try {
        const resp = await fetch("/api/status-doacao", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ paymentId: pix.paymentId }),
        });
        const data = await resp.json();
        if (resp.ok) {
          setStatusPagamento(data.status);
          if (data.status === "approved") {
            setGirosDisponiveis((prev) => prev + 1);
          }
        }
      } catch (err) {
        // silencioso — tenta de novo no próximo ciclo
      }
    }, 5000);

    return () => clearInterval(intervalo);
  }, [pix, statusPagamento]);

  // ---------------------------------------------------------------------
  // 3. Desenho da roleta no Canvas
  // ---------------------------------------------------------------------
  useEffect(() => {
    desenharRoleta(anguloAtual);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anguloAtual]);

  function desenharRoleta(anguloGraus) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const tamanho = 430;
    const centro = tamanho / 2;
    const raioRoleta = centro - 16;
    const numFatias = SELOS.length;
    const anguloFatia = (2 * Math.PI) / numFatias;
    const anguloRad = (anguloGraus * Math.PI) / 180;

    ctx.clearRect(0, 0, tamanho, tamanho);

    // Anel externo azul escuro
    ctx.beginPath();
    ctx.arc(centro, centro, raioRoleta + 12, 0, Math.PI * 2);
    ctx.fillStyle = "#02306b";
    ctx.fill();

    ctx.save();
    ctx.translate(centro, centro);
    ctx.rotate(anguloRad);

    // Fatias
    for (let i = 0; i < numFatias; i++) {
      const inicio = i * anguloFatia;
      const fim = inicio + anguloFatia;

      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, raioRoleta, inicio, fim);
      ctx.closePath();
      ctx.fillStyle = i % 2 === 0 ? AZUL_ROYAL : LARANJA;
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Texto do prêmio
      ctx.save();
      ctx.rotate(inicio + anguloFatia / 2);
      ctx.textAlign = "right";
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 15px Arial";
      ctx.translate(raioRoleta - 18, 0);
      ctx.rotate(Math.PI / 2);
      ctx.textAlign = "center";
      quebrarTextoCanvas(ctx, SELOS[i], 0, 0, 14);
      ctx.restore();
    }

    // Pinos dourados na borda (16 pinos)
    const numPinos = 16;
    for (let i = 0; i < numPinos; i++) {
      const ang = (2 * Math.PI * i) / numPinos;
      const x = Math.cos(ang) * (raioRoleta + 6);
      const y = Math.sin(ang) * (raioRoleta + 6);
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.fillStyle = DOURADO;
      ctx.fill();
      ctx.strokeStyle = "#8a5c00";
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    ctx.restore();

    // Círculo central
    ctx.beginPath();
    ctx.arc(centro, centro, 26, 0, Math.PI * 2);
    ctx.fillStyle = DOURADO;
    ctx.fill();
    ctx.strokeStyle = "#8a5c00";
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  function quebrarTextoCanvas(ctx, texto, x, y, lineHeight) {
    const palavras = texto.split(" ");
    let linha = "";
    const linhas = [];
    for (const palavra of palavras) {
      const teste = linha ? `${linha} ${palavra}` : palavra;
      if (ctx.measureText(teste).width > 90 && linha) {
        linhas.push(linha);
        linha = palavra;
      } else {
        linha = teste;
      }
    }
    linhas.push(linha);
    const offsetInicial = -((linhas.length - 1) * lineHeight) / 2;
    linhas.forEach((l, idx) => {
      ctx.fillText(l, x, y + offsetInicial + idx * lineHeight);
    });
  }

  // ---------------------------------------------------------------------
  // 4. Girar a roleta — o RESULTADO vem do servidor (sorteio justo e já
  //    validado). O front-end só anima até o ângulo correspondente.
  // ---------------------------------------------------------------------
  async function handleGirar() {
    if (girando) return;
    setErroGiro("");

    if (girosDisponiveis <= 0) {
      setErroGiro("Você não tem giros disponíveis. Faça uma doação para ganhar um giro!");
      return;
    }

    setGirando(true);
    try {
      const resp = await fetch("/api/registrar-selo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentId: pix.paymentId }),
      });
      const data = await resp.json();

      if (!resp.ok) {
        setErroGiro(data.erro || "Não foi possível girar agora.");
        setGirando(false);
        return;
      }

      animarAte(data.indiceSorteado, () => {
        setUltimoSelo(data.seloGanho);
        setHistoricoSelos((prev) => [data.seloGanho, ...prev]);
        setGirosDisponiveis((prev) => Math.max(0, prev - 1));
        setGirando(false);
      });
    } catch (err) {
      setErroGiro("Erro de conexão ao girar. Tente novamente.");
      setGirando(false);
    }
  }

  function animarAte(indiceFatia, aoTerminar) {
    const numFatias = SELOS.length;
    const anguloFatia = 360 / numFatias;
    // Fatia i ocupa de i*anguloFatia a (i+1)*anguloFatia (antes de rotação).
    // A seta fixa aponta para cima (ângulo -90° / topo). Calculamos o ângulo
    // final necessário para que o CENTRO da fatia sorteada fique no topo.
    const anguloCentroFatia = indiceFatia * anguloFatia + anguloFatia / 2;
    const voltasCompletas = 6; // suspense visual
    const anguloFinalDesejado = 360 * voltasCompletas + (360 - anguloCentroFatia);

    const duracaoMs = 4200;
    const inicio = performance.now();
    const anguloInicial = anguloAtual;

    function passo(agora) {
      const decorrido = agora - inicio;
      const t = Math.min(decorrido / duracaoMs, 1);
      const easeOut = 1 - Math.pow(1 - t, 4); // amortecimento realista
      const anguloAtualFrame = anguloInicial + anguloFinalDesejado * easeOut;
      setAnguloAtual(anguloAtualFrame % 360 === 0 ? anguloAtualFrame : anguloAtualFrame);

      if (t < 1) {
        requestAnimationFrame(passo);
      } else {
        setAnguloAtual((anguloInicial + anguloFinalDesejado) % 360);
        aoTerminar();
      }
    }
    requestAnimationFrame(passo);
  }

  // =======================================================================
  // RENDER
  // =======================================================================
  return (
    <div style={estilos.pagina}>
      {tela === "doacao" && (
        <div style={estilos.cardVidro}>
          <h1 style={estilos.titulo}>💙 Roda da Solidariedade</h1>
          <p style={estilos.subtitulo}>
            Faça uma doação via Pix e ganhe um giro para conquistar um selo de apoiador.
          </p>

          {!pix && (
            <form onSubmit={handleGerarPix} style={estilos.form}>
              <label style={estilos.label}>Nome completo</label>
              <input
                style={estilos.input}
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                placeholder="Seu nome"
              />

              <label style={estilos.label}>Celular com DDD</label>
              <input
                style={estilos.input}
                value={telefone}
                onChange={(e) => setTelefone(e.target.value)}
                placeholder="(81) 90000-0000"
              />

              <label style={estilos.label}>Valor da doação</label>
              <select
                style={estilos.input}
                value={valor}
                onChange={(e) => setValor(Number(e.target.value))}
              >
                {VALORES_DOACAO.map((v) => (
                  <option key={v} value={v}>
                    R$ {v.toFixed(2)}
                  </option>
                ))}
              </select>

              {erro && <p style={estilos.erro}>{erro}</p>}

              <button type="submit" disabled={carregandoPix} style={estilos.botaoPrincipal}>
                {carregandoPix ? "Gerando Pix..." : "Gerar Pix de Doação"}
              </button>
            </form>
          )}

          {pix && (
            <div style={estilos.blocoPix}>
              <img
                src={`data:image/png;base64,${pix.qrCodeBase64}`}
                alt="QR Code Pix"
                style={{ width: 220, height: 220, borderRadius: 12, background: "#fff", padding: 8 }}
              />
              <p style={estilos.label}>Pix Copia e Cola</p>
              <input style={estilos.input} readOnly value={pix.qrCode} onFocus={(e) => e.target.select()} />

              <p style={estilos.statusTexto}>
                Status:{" "}
                <strong style={{ color: statusPagamento === "approved" ? "#3ddc84" : DOURADO }}>
                  {statusPagamento === "approved" ? "Pagamento confirmado! 🎉" : "Aguardando pagamento..."}
                </strong>
              </p>

              <button
                style={estilos.botaoPrincipal}
                disabled={statusPagamento !== "approved"}
                onClick={() => setTela("roleta")}
              >
                {statusPagamento === "approved" ? "Ir para a Roda 🎡" : "Aguardando confirmação..."}
              </button>
            </div>
          )}
        </div>
      )}

      {tela === "roleta" && (
        <div style={estilos.telaRoleta}>
          <div style={estilos.cabecalho}>
            <span>👤 {nome}</span>
            <span>🎟️ Giros disponíveis: <strong>{girosDisponiveis}</strong></span>
          </div>

          <div style={estilos.containerRoleta}>
            <div style={estilos.seta} />
            <canvas ref={canvasRef} width={430} height={430} style={estilos.canvas} />
          </div>

          <div style={estilos.pedestal} />

          <button
            style={{ ...estilos.botaoPrincipal, marginTop: 24 }}
            onClick={handleGirar}
            disabled={girando || girosDisponiveis <= 0}
          >
            {girando ? "Girando..." : "Girar a Roda 🎡"}
          </button>

          {erroGiro && <p style={estilos.erro}>{erroGiro}</p>}

          {ultimoSelo && !girando && (
            <p style={estilos.resultado}>
              🏅 Você conquistou o selo: <strong>{ultimoSelo}</strong>!
            </p>
          )}

          {historicoSelos.length > 0 && (
            <div style={estilos.historico}>
              <p style={{ marginBottom: 6, opacity: 0.8 }}>Seus selos:</p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "center" }}>
                {historicoSelos.map((s, i) => (
                  <span key={i} style={estilos.chipSelo}>
                    {s}
                  </span>
                ))}
              </div>
            </div>
          )}

          <p style={estilos.avisoLegal}>
            Este é um sistema de reconhecimento simbólico a doadores. Não há sorteio de prêmios em
            dinheiro nem qualquer forma de aposta.
          </p>
        </div>
      )}
    </div>
  );
}

// ===========================================================================
// ESTILOS
// ===========================================================================
const estilos = {
  pagina: {
    minHeight: "100vh",
    width: "100%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "column",
    background: "radial-gradient(circle at top, #0b1f4d 0%, #010716 70%)",
    fontFamily: "Arial, Helvetica, sans-serif",
    color: "#fff",
    padding: "24px 12px",
  },
  cardVidro: {
    width: "100%",
    maxWidth: 420,
    background: "rgba(10, 20, 50, 0.55)",
    backdropFilter: "blur(14px)",
    border: "1px solid rgba(255, 183, 0, 0.5)",
    borderRadius: 20,
    padding: 28,
    boxShadow: "0 8px 40px rgba(0,0,0,0.5)",
  },
  titulo: { textAlign: "center", margin: "0 0 6px", fontSize: 24 },
  subtitulo: { textAlign: "center", opacity: 0.8, fontSize: 14, marginBottom: 20 },
  form: { display: "flex", flexDirection: "column", gap: 8 },
  label: { fontSize: 13, opacity: 0.85, marginTop: 6 },
  input: {
    padding: "12px 14px",
    borderRadius: 10,
    border: "1px solid rgba(255,255,255,0.2)",
    background: "rgba(255,255,255,0.08)",
    color: "#fff",
    fontSize: 14,
    outline: "none",
  },
  erro: { color: "#ff6b6b", fontSize: 13, marginTop: 6 },
  botaoPrincipal: {
    marginTop: 16,
    padding: "14px 18px",
    borderRadius: 12,
    border: "none",
    background: `linear-gradient(135deg, ${DOURADO}, #ff9800)`,
    color: "#1a1a1a",
    fontWeight: "bold",
    fontSize: 15,
    cursor: "pointer",
  },
  blocoPix: { display: "flex", flexDirection: "column", alignItems: "center", gap: 4 },
  statusTexto: { fontSize: 13, marginTop: 10 },
  telaRoleta: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    width: "100%",
    maxWidth: 480,
  },
  cabecalho: {
    display: "flex",
    justifyContent: "space-between",
    width: "100%",
    padding: "10px 16px",
    background: "rgba(255,255,255,0.08)",
    borderRadius: 12,
    marginBottom: 16,
    fontSize: 14,
  },
  containerRoleta: { position: "relative", width: 430, maxWidth: "90vw" },
  seta: {
    position: "absolute",
    top: -6,
    left: "50%",
    transform: "translateX(-50%)",
    width: 0,
    height: 0,
    borderLeft: "14px solid transparent",
    borderRight: "14px solid transparent",
    borderTop: `24px solid ${VERMELHO}`,
    zIndex: 5,
  },
  canvas: { width: "100%", height: "auto", display: "block" },
  pedestal: {
    width: 140,
    height: 34,
    marginTop: -6,
    background: "linear-gradient(180deg, #1a2a5e, #050c24)",
    borderRadius: "0 0 16px 16px",
    border: `2px solid ${DOURADO}`,
    borderTop: "none",
  },
  resultado: { marginTop: 14, fontSize: 16, textAlign: "center" },
  historico: { marginTop: 18, width: "100%", textAlign: "center" },
  chipSelo: {
    background: "rgba(255,183,0,0.15)",
    border: `1px solid ${DOURADO}`,
    borderRadius: 999,
    padding: "4px 10px",
    fontSize: 12,
  },
  avisoLegal: { marginTop: 22, fontSize: 11, opacity: 0.5, textAlign: "center", maxWidth: 380 },
};
