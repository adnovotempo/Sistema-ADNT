import { Link } from 'react-router-dom';

export function LegalLinks({ className = '' }: { className?: string }) {
  return (
    <nav aria-label="Documentos legais" className={`flex flex-wrap items-center gap-x-4 gap-y-2 ${className}`}>
      <Link to="/privacidade" className="-my-2.5 py-2.5 font-semibold transition hover:text-primary-700">Política de Privacidade</Link>
      <Link to="/termos" className="-my-2.5 py-2.5 font-semibold transition hover:text-primary-700">Termos de Uso</Link>
    </nav>
  );
}
