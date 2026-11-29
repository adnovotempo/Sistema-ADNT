import { absoluteAppUrl } from '@/lib/appPaths';
export const PRIVATE_MEMBER_REGISTRATION_PATH = '/cadastro/membros/adnt-7f3c9a2e';

export function getPrivateMemberRegistrationUrl(): string {
  if (typeof window === 'undefined') return PRIVATE_MEMBER_REGISTRATION_PATH;
  return absoluteAppUrl(PRIVATE_MEMBER_REGISTRATION_PATH);
}
