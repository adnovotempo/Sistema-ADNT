import type { MagazinePix } from "@/services/ebdMagazines";
const field = (id: string, value: string) =>
  id + String(new TextEncoder().encode(value).length).padStart(2, "0") + value;
const ascii = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, "")
    .trim();
export function magazinePixPayload(pix: MagazinePix, cents: number) {
  let key = pix.chave.trim();
  if (pix.tipo === "cpf" || pix.tipo === "cnpj") key = key.replace(/\D/g, "");
  if (pix.tipo === "telefone") key = "+" + key.replace(/\D/g, "");
  if (!key || new TextEncoder().encode(key).length > 77)
    throw new Error("Chave Pix inválida.");
  if (
    (pix.tipo === "cpf" && !/^\d{11}$/.test(key)) ||
    (pix.tipo === "cnpj" && !/^\d{14}$/.test(key)) ||
    (pix.tipo === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(key)) ||
    (pix.tipo === "telefone" && !/^\+55\d{10,11}$/.test(key)) ||
    (pix.tipo === "aleatoria" &&
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        key,
      ))
  )
    throw new Error(
      "Confira o formato da chave Pix. Telefone: +55, DDD e número.",
    );
  const name = ascii(pix.beneficiario).slice(0, 25),
    city = ascii(pix.cidade).slice(0, 15);
  if (!name || !city || !Number.isSafeInteger(cents) || cents <= 0)
    throw new Error("Preencha beneficiário, cidade e saldo para gerar o Pix.");
  const payload =
    field("00", "01") +
    field("26", field("00", "br.gov.bcb.pix") + field("01", key)) +
    field("52", "0000") +
    field("53", "986") +
    field("54", (cents / 100).toFixed(2)) +
    field("58", "BR") +
    field("59", name) +
    field("60", city) +
    field("62", field("05", "***")) +
    "6304";
  let crc = 0xffff;
  for (const byte of new TextEncoder().encode(payload)) {
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit++)
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return payload + crc.toString(16).toUpperCase().padStart(4, "0");
}
