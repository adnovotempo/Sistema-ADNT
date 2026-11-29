import { LOGO_URL } from '@/lib/appPaths';
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Button } from "@/components/ui/Button";
import { magazinePixPayload } from "@/utils/magazinePix";
import { magazineMoney, type MagazinePix } from "@/services/ebdMagazines";
export interface MagazineBillRow {
  id: string;
  name: string;
  className: string;
  type: string;
  quantity: number;
  cents: number;
}
export function MagazineBill({
  family,
  congregation,
  period,
  rows,
  paid,
  pix,
  onError,
}: {
  family: string;
  congregation: string;
  period: string;
  rows: MagazineBillRow[];
  paid: number;
  pix: MagazinePix | null;
  onError: (message: string) => void;
}) {
  const [qr, setQr] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const total = rows.reduce((sum, r) => sum + r.quantity * r.cents, 0),
    balance = total - paid;
  useEffect(() => {
    let active = true;
    setQr("");
    setError("");
    if (!pix || balance <= 0) return;
    try {
      const payload = magazinePixPayload(pix, balance);
      void QRCode.toDataURL(payload, {
        errorCorrectionLevel: "M",
        margin: 4,
        width: 320,
      })
        .then((url) => {
          if (active) setQr(url);
        })
        .catch(() => {
          if (active) setError("Não foi possível gerar o QR Code.");
        });
    } catch (e) {
      setError((e as Error).message);
    }
    return () => {
      active = false;
    };
  }, [pix, balance]);
  const download = async (format: "pdf" | "png") => {
    setBusy(true);
    try {
      const { exportReport } = await import("@/utils/reportExport");
      await exportReport(
        "ebd-magazine-bill",
        "revistas-" +
          family
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/[^a-z0-9]/gi, "-"),
        format,
        false,
        920,
      );
    } catch (e) {
      onError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Button
          disabled={
            busy || !rows.length || !!error || (balance > 0 && (!pix || !qr))
          }
          onClick={() => void download("png")}
        >
          Baixar imagem
        </Button>
        <Button
          variant="outline"
          disabled={
            busy || !rows.length || !!error || (balance > 0 && (!pix || !qr))
          }
          onClick={() => void download("pdf")}
        >
          Baixar PDF
        </Button>
        {pix && (
          <Button
            variant="outline"
            onClick={() =>
              void navigator.clipboard
                .writeText(pix.chave)
                .catch(() => onError("Não foi possível copiar a chave."))
            }
          >
            Copiar chave Pix
          </Button>
        )}
      </div>
      {(!pix || error) && balance > 0 && (
        <p
          role="alert"
          className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900"
        >
          {error ||
            "Configure os dados Pix do superintendente para gerar a cobrança."}
        </p>
      )}
      <p className="text-sm text-surface-500">
        Baixe a imagem e anexe na conversa da família no WhatsApp. O pagamento é
        conferido e registrado manualmente.
      </p>
      <div className="overflow-x-auto rounded-2xl border bg-white">
        <article
          id="ebd-magazine-bill"
          style={{
            minWidth: 720,
            padding: 32,
            color: "#20242b",
            background: "#fff",
            fontFamily: "Arial, sans-serif",
          }}
        >
          <header
            style={{
              display: "flex",
              alignItems: "center",
              gap: 24,
              borderBottom: "3px solid #EC5727",
              paddingBottom: 24,
            }}
          >
            <img
              src={LOGO_URL}
              alt="AD Novo Tempo"
              style={{ width: 90, height: 90, objectFit: "contain" }}
            />
            <div>
              <p
                style={{
                  color: "#b43b16",
                  fontWeight: 700,
                  fontSize: 13,
                  letterSpacing: 2,
                }}
              >
                ESCOLA BÍBLICA DOMINICAL
              </p>
              <h1 style={{ fontSize: 30, fontWeight: 700, margin: "8px 0" }}>
                Revistas do trimestre
              </h1>
              <p>
                {congregation} · {period}
              </p>
            </div>
          </header>
          <div style={{ padding: "24px 0" }}>
            <h2 style={{ fontSize: 22, fontWeight: 700 }}>{family}</h2>
            <p style={{ fontSize: 14, color: "#646970", marginTop: 6 }}>
              Confira os pedidos da sua família abaixo.
            </p>
          </div>
          <table
            style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}
          >
            <thead>
              <tr style={{ background: "#fff0e9", textAlign: "left" }}>
                {[
                  "Nome",
                  "Classe",
                  "Tipo de revista",
                  "Qtd.",
                  "Preço unit.",
                  "Subtotal",
                ].map((h) => (
                  <th
                    key={h}
                    style={{
                      padding: "14px 10px",
                      borderBottom: "2px solid #ec5727",
                    }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td
                    style={{
                      padding: "14px 10px",
                      borderBottom: "1px solid #e5e7eb",
                      maxWidth: 220,
                      overflowWrap: "anywhere",
                    }}
                  >
                    {r.name}
                  </td>
                  <td
                    style={{ padding: 10, borderBottom: "1px solid #e5e7eb" }}
                  >
                    {r.className}
                  </td>
                  <td
                    style={{ padding: 10, borderBottom: "1px solid #e5e7eb" }}
                  >
                    {r.type}
                  </td>
                  <td
                    style={{ padding: 10, borderBottom: "1px solid #e5e7eb" }}
                  >
                    {r.quantity}
                  </td>
                  <td
                    style={{
                      padding: 10,
                      borderBottom: "1px solid #e5e7eb",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {magazineMoney(r.cents)}
                  </td>
                  <td
                    style={{
                      padding: 10,
                      borderBottom: "1px solid #e5e7eb",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {magazineMoney(r.cents * r.quantity)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <section
            data-report-row
            style={{
              marginTop: 28,
              display: "flex",
              alignItems: "center",
              gap: 24,
              padding: 24,
              background: "#f7f7f8",
              borderRadius: 12,
            }}
          >
            {qr && balance > 0 && (
              <img
                src={qr}
                alt="QR Code Pix"
                style={{ width: 170, height: 170, background: "#fff" }}
              />
            )}
            <div style={{ flex: 1, minWidth: 0 }}>
              <p
                style={{ fontWeight: 700, color: "#b43b16", marginBottom: 12 }}
              >
                {balance > 0 ? "PAGAMENTO VIA PIX" : "PAGAMENTO CONCLUÍDO"}
              </p>
              {pix && (
                <>
                  <p style={{ fontSize: 14, overflowWrap: "anywhere" }}>
                    Chave: {pix.chave}
                  </p>
                  <p style={{ fontSize: 14, marginTop: 6 }}>
                    Banco: {pix.banco}
                  </p>
                  <p style={{ fontSize: 14, marginTop: 6 }}>
                    Favorecido: {pix.beneficiario}
                  </p>
                </>
              )}
              <p style={{ fontSize: 12, color: "#646970", marginTop: 12 }}>
                Responsável pela compra das revistas
              </p>
            </div>
            <div style={{ textAlign: "right", flexShrink: 0 }}>
              <p>Total: {magazineMoney(total)}</p>
              <p style={{ fontSize: 14, marginTop: 8 }}>
                Já pago: {magazineMoney(paid)}
              </p>
              <p style={{ fontSize: 12, marginTop: 16, color: "#646970" }}>
                SALDO A PAGAR
              </p>
              <p style={{ fontSize: 28, fontWeight: 700, color: "#b43b16" }}>
                {magazineMoney(balance)}
              </p>
            </div>
          </section>
          <footer
            style={{
              textAlign: "center",
              fontSize: 12,
              color: "#646970",
              paddingTop: 20,
            }}
          >
            Após o pagamento, envie o comprovante ao responsável pelas revistas
            da EBD.
          </footer>
        </article>
      </div>
    </div>
  );
}
