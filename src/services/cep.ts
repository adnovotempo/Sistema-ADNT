import { onlyDigits } from '@/utils/masks';

interface ViaCepResponse {
  cep?: string;
  logradouro?: string;
  complemento?: string;
  bairro?: string;
  localidade?: string;
  uf?: string;
  erro?: boolean | 'true';
}

export interface EnderecoPorCep {
  cep: string;
  endereco: string;
  complemento: string;
  bairro: string;
  cidade: string;
  estado: string;
}

export class CepNaoEncontradoError extends Error {
  constructor() {
    super('CEP não encontrado. Confira o número informado.');
    this.name = 'CepNaoEncontradoError';
  }
}

export async function buscarEnderecoPorCep(cep: string, signal?: AbortSignal): Promise<EnderecoPorCep> {
  const digits = onlyDigits(cep);
  if (digits.length !== 8) throw new CepNaoEncontradoError();

  const response = await fetch(`https://viacep.com.br/ws/${digits}/json/`, { signal });
  if (!response.ok) throw new Error('Não foi possível consultar o CEP agora.');

  const data = await response.json() as ViaCepResponse;
  if (data.erro === true || data.erro === 'true') throw new CepNaoEncontradoError();

  return {
    cep: data.cep ?? cep,
    endereco: data.logradouro ?? '',
    complemento: data.complemento ?? '',
    bairro: data.bairro ?? '',
    cidade: data.localidade ?? '',
    estado: data.uf ?? '',
  };
}
