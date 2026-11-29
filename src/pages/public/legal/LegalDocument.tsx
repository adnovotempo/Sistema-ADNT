import { useEffect, type ReactNode } from 'react';
import { CalendarClock, FileText, ShieldCheck } from 'lucide-react';
import { LEGAL_ENTITY, LEGAL_VERSION } from '@/config/legal';

export interface LegalSection { id: string; title: string; content: ReactNode; }

interface LegalDocumentProps {
  kind: 'privacy' | 'terms';
  title: string;
  summary: string;
  sections: LegalSection[];
}

export function LegalDocument({ kind, title, summary, sections }: LegalDocumentProps) {
  useEffect(() => {
    const previous = document.title;
    document.title = `${title} | ${LEGAL_ENTITY.shortName}`;
    return () => { document.title = previous; };
  }, [title]);

  const Icon = kind === 'privacy' ? ShieldCheck : FileText;
  const version = kind === 'privacy' ? LEGAL_VERSION.privacy : LEGAL_VERSION.terms;

  return (
    <div className="bg-white">
      <section className="relative overflow-hidden border-b border-surface-200 bg-gradient-to-b from-primary-50/70 via-white to-white">
        <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-primary-200/40 blur-3xl" />
        <div className="container-page relative py-14 sm:py-20">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-600 text-white shadow-glow"><Icon size={22} /></span>
          <h1 className="mt-6 font-display text-3xl font-extrabold tracking-tight text-surface-950 sm:text-4xl">{title}</h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-surface-600">{summary}</p>
          <p className="mt-5 inline-flex items-center gap-2 rounded-full border border-surface-200 bg-white px-3 py-1.5 text-xs font-semibold text-surface-600">
            <CalendarClock size={14} className="text-primary-600" />Versão {version} · atualizada em {LEGAL_VERSION.updatedAt}
          </p>
        </div>
      </section>
      <div className="container-page grid gap-10 py-12 lg:grid-cols-[240px_1fr] lg:py-16">
        <aside className="hidden lg:block">
          <nav aria-label="Seções" className="sticky top-28 space-y-1 border-l border-surface-200 text-sm">
            {sections.map((section, index) => (
              <a key={section.id} href={`#${section.id}`} className="-ml-px block border-l-2 border-transparent py-1.5 pl-4 text-surface-500 transition hover:border-primary-500 hover:text-surface-950">
                {index + 1}. {section.title}
              </a>
            ))}
          </nav>
        </aside>
        <article className="legal-prose max-w-3xl">
          {sections.map((section, index) => (
            <section key={section.id} aria-labelledby={section.id}>
              <h2 id={section.id}>{index + 1}. {section.title}</h2>
              {section.content}
            </section>
          ))}
          <p className="!mt-12 rounded-2xl border border-surface-200 bg-surface-50 p-4 !text-xs !leading-6">
            {LEGAL_ENTITY.name} · CNPJ {LEGAL_ENTITY.cnpj} · {LEGAL_ENTITY.address}
          </p>
        </article>
      </div>
    </div>
  );
}
