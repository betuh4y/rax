export const metadata = {
  title: "Roda da Solidariedade - Doe e Ganhe um Selo",
  description:
    "Faça uma doação via Pix e gire a Roda da Solidariedade para receber um selo de apoiador.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="pt-BR">
      <body style={{ margin: 0, padding: 0 }}>{children}</body>
    </html>
  );
}
