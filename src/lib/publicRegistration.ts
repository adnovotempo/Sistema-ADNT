export const PRIVATE_MEMBER_REGISTRATION_PATH = '/cadastro/membros/adnt-7f3c9a2e';

export function getPrivateMemberRegistrationUrl(): string {
  if (typeof window === 'undefined') return PRIVATE_MEMBER_REGISTRATION_PATH;
  return new URL(PRIVATE_MEMBER_REGISTRATION_PATH, window.location.origin).toString();
}
