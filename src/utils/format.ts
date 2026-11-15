export function formatRole(role: string): string {
  const labels: Record<string, string> = {
    secretaria_geral: 'Secretaria Geral',
    secretaria_congregacao: 'Secretaria da Congregação',
    tesouraria_geral: 'Tesouraria Geral',
    tesouraria_congregacao: 'Tesouraria da Congregação',
    pastor: 'Pastor',
    lider: 'Líder',
    usuario: 'Usuário',
  };
  return labels[role] ?? role;
}

export function formatScope(scope: string): string {
  const labels: Record<string, string> = {
    global: 'Global',
    congregation: 'Congregação',
    department: 'Departamento',
    group: 'Grupo',
  };
  return labels[scope] ?? scope;
}

export function formatCongregationLabel(
  nome_curto: string | null,
  nome: string,
): string {
  return nome_curto?.trim() || nome;
}

export function formatLocation(
  cidade: string | null,
  estado: string | null,
): string {
  if (cidade && estado) return `${cidade} · ${estado}`;
  if (cidade) return cidade;
  if (estado) return estado;
  return '—';
}
