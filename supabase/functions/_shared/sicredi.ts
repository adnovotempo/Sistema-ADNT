interface SicrediTokenResponse {
  access_token: string;
  expires_in?: number;
}

interface SicrediChargeResponse {
  txid?: string;
  status?: string;
  location?: string;
  pixCopiaECola?: string;
  qrCode?: string;
  copiaECola?: string;
  calendario?: { criacao?: string; expiracao?: number };
  pix?: Array<{
    endToEndId?: string;
    txid?: string;
    valor?: string;
    horario?: string;
  }>;
  [key: string]: unknown;
}

export interface NormalizedSicrediCharge {
  txid: string;
  status: string;
  location: string | null;
  pixCopyPaste: string | null;
  expiresAt: string | null;
  payment: {
    endToEndId: string;
    value: number;
    paidAt: string;
  } | null;
  raw: SicrediChargeResponse;
}

let tokenCache: { value: string; expiresAt: number } | null = null;

const requiredEnv = (name: string): string => {
  const value = Deno.env.get(name)?.trim();
  if (!value) throw new Error(`A configuração segura ${name} não foi definida.`);
  return value;
};

const fromBase64 = (value: string): string => {
  const bytes = Uint8Array.from(atob(value.replace(/\s/g, '')), (character) => character.charCodeAt(0));
  return new TextDecoder().decode(bytes);
};

const isMockMode = (): boolean => Deno.env.get('SICREDI_MOCK_MODE')?.toLowerCase() === 'true';

const bankFetch = async (url: string, init: RequestInit): Promise<Response> => {
  const client = Deno.createHttpClient({
    cert: fromBase64(requiredEnv('SICREDI_CERT_BASE64')),
    key: fromBase64(requiredEnv('SICREDI_KEY_BASE64')),
  });
  try {
    return await fetch(url, { ...init, client });
  } finally {
    client.close();
  }
};

const getAccessToken = async (): Promise<string> => {
  if (tokenCache && tokenCache.expiresAt > Date.now() + 30_000) return tokenCache.value;

  const clientId = requiredEnv('SICREDI_CLIENT_ID');
  const clientSecret = requiredEnv('SICREDI_CLIENT_SECRET');
  const body = new URLSearchParams({ grant_type: 'client_credentials', scope: 'cob.write cob.read pix.read webhook.write webhook.read' });
  const response = await bankFetch(requiredEnv('SICREDI_AUTH_URL'), {
    method: 'POST',
    headers: {
      Authorization: `Basic ${btoa(`${clientId}:${clientSecret}`)}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body,
  });

  if (!response.ok) throw new Error(`Falha de autenticação com o Sicredi (${response.status}).`);
  const token = await response.json() as SicrediTokenResponse;
  if (!token.access_token) throw new Error('O Sicredi não retornou um token de acesso.');
  tokenCache = { value: token.access_token, expiresAt: Date.now() + Math.max(60, token.expires_in ?? 300) * 1000 };
  return token.access_token;
};

const normalize = (raw: SicrediChargeResponse, fallbackTxid: string): NormalizedSicrediCharge => {
  const creation = raw.calendario?.criacao ? new Date(raw.calendario.criacao).getTime() : Date.now();
  const expiration = raw.calendario?.expiracao;
  const payment = raw.pix?.[0];
  return {
    txid: raw.txid ?? fallbackTxid,
    status: raw.status ?? (payment ? 'CONCLUIDA' : 'ATIVA'),
    location: raw.location ?? null,
    pixCopyPaste: raw.pixCopiaECola ?? raw.qrCode ?? raw.copiaECola ?? null,
    expiresAt: expiration ? new Date(creation + expiration * 1000).toISOString() : null,
    payment: payment?.endToEndId && payment.valor && payment.horario ? {
      endToEndId: payment.endToEndId,
      value: Number(payment.valor),
      paidAt: payment.horario,
    } : null,
    raw,
  };
};

export async function createSicrediCharge(input: {
  txid: string;
  value: number;
  payerName: string;
  description: string;
}): Promise<NormalizedSicrediCharge> {
  if (isMockMode()) {
    const raw: SicrediChargeResponse = {
      txid: input.txid,
      status: 'ATIVA',
      location: `mock://sicredi/${input.txid}`,
      pixCopiaECola: `MODO-DE-TESTE-NAO-PAGAVEL-${input.txid}-${input.value.toFixed(2)}`,
      calendario: { criacao: new Date().toISOString(), expiracao: 3600 },
    };
    return normalize(raw, input.txid);
  }

  const token = await getAccessToken();
  const baseUrl = requiredEnv('SICREDI_API_BASE_URL').replace(/\/$/, '');
  const response = await bankFetch(`${baseUrl}/cob/${input.txid}`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      calendario: { expiracao: 3600 },
      valor: { original: input.value.toFixed(2) },
      chave: requiredEnv('SICREDI_PIX_KEY'),
      solicitacaoPagador: input.description.slice(0, 140),
      infoAdicionais: [{ nome: 'Membro', valor: input.payerName.slice(0, 50) }],
    }),
  });

  if (!response.ok) throw new Error(`O Sicredi recusou a criação da cobrança (${response.status}).`);
  const normalized = normalize(await response.json() as SicrediChargeResponse, input.txid);
  if (!normalized.pixCopyPaste) throw new Error('O Sicredi não retornou o código Pix Copia e Cola.');
  return normalized;
}

export async function getSicrediCharge(txid: string): Promise<NormalizedSicrediCharge> {
  if (isMockMode()) {
    return normalize({
      txid,
      status: 'ATIVA',
      location: `mock://sicredi/${txid}`,
      pixCopiaECola: `MODO-DE-TESTE-NAO-PAGAVEL-${txid}`,
      calendario: { criacao: new Date().toISOString(), expiracao: 3600 },
    }, txid);
  }

  const token = await getAccessToken();
  const baseUrl = requiredEnv('SICREDI_API_BASE_URL').replace(/\/$/, '');
  const response = await bankFetch(`${baseUrl}/cob/${txid}`, {
    method: 'GET',
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
  });
  if (!response.ok) throw new Error(`Não foi possível consultar a cobrança no Sicredi (${response.status}).`);
  return normalize(await response.json() as SicrediChargeResponse, txid);
}
