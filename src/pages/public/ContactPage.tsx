import { Facebook, Instagram, Mail, MapPin, Phone } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { PublicPageHero } from '@/components/public/PublicPageHero';

const phones = [
  {
    formatted: '+55 (19) 99425-6461',
    href: 'tel:+5519994256461',
    role: 'Pastor Presidente — Claudomiro Santos Silva',
    city: 'Mococa/SP',
  },
  {
    formatted: '+55 (19) 97131-9885',
    href: 'tel:+5519971319885',
    role: 'Pastor Local',
    city: 'Casa Branca/SP',
  },
  {
    formatted: '+55 (19) 99599-0029',
    href: 'tel:+5519995990029',
    role: 'Secretaria Geral ADNT',
    city: '',
  },
];

const addresses = [
  {
    name: 'Sede Mococa',
    address: 'Rua Cap. Miguel Ferreira, 520 — Vila Mariana, Mococa — SP, 13730-335',
  },
  {
    name: 'Congregação Casa Branca',
    address: 'Rua São Bento, 427 — Jardim Macaúba, Casa Branca — SP',
  },
];

export function ContactPage() {
  return (
    <div>
      <PublicPageHero
        eyebrow="Fale conosco"
        title="Contato"
        description="Entre em contato com a AD Novo Tempo pelos nossos canais oficiais ou visite uma de nossas congregações."
      />
      <div className="container-page pb-16 pt-2 sm:pb-20">

      <div className="mt-10 grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        <Card className="overflow-hidden">
          <div className="border-b border-surface-100 p-6 sm:p-7">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-50 text-primary-700">
              <Phone size={21} aria-hidden="true" />
            </div>
            <h2 className="mt-5 font-display text-xl font-bold text-surface-950">Telefones e atendimento</h2>
            <p className="mt-2 text-sm leading-6 text-surface-600">Toque no número desejado para iniciar uma ligação.</p>
          </div>

          <div className="divide-y divide-surface-100">
            {phones.map((phone) => (
              <a
                key={phone.href}
                href={phone.href}
                className="group flex items-start gap-4 p-5 transition hover:bg-primary-50/60 sm:px-7"
              >
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-surface-200 bg-white text-surface-500 transition group-hover:border-primary-200 group-hover:text-primary-700">
                  <Phone size={16} aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold text-surface-950 transition group-hover:text-primary-800">{phone.formatted}</span>
                  <span className="mt-1 block text-sm leading-5 text-surface-600">
                    {phone.role}{phone.city ? ` — ${phone.city}` : ''}
                  </span>
                </span>
              </a>
            ))}
          </div>
        </Card>

        <div className="grid gap-6">
          <Card className="p-6 sm:p-7">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-50 text-primary-700">
              <Mail size={21} aria-hidden="true" />
            </div>
            <h2 className="mt-5 font-display text-xl font-bold text-surface-950">E-mail</h2>
            <a
              href="mailto:adnovotempo019@gmail.com"
              className="mt-3 inline-flex break-all text-sm font-semibold text-primary-700 transition hover:text-primary-900 hover:underline"
            >
              adnovotempo019@gmail.com
            </a>
          </Card>

          <Card className="p-6 sm:p-7">
            <h2 className="font-display text-xl font-bold text-surface-950">Redes sociais</h2>
            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              <a
                href="https://www.instagram.com/novotempomococa/#"
                target="_blank"
                rel="noreferrer noopener"
                className="flex items-center gap-3 rounded-xl border border-surface-200 px-4 py-3 text-sm font-semibold text-surface-800 transition hover:border-primary-300 hover:bg-primary-50 hover:text-primary-800"
              >
                <Instagram size={18} className="text-primary-600" aria-hidden="true" />
                @novotempomococa
              </a>
              <a
                href="https://www.facebook.com/adnovotempomococa/"
                target="_blank"
                rel="noreferrer noopener"
                className="flex items-center gap-3 rounded-xl border border-surface-200 px-4 py-3 text-sm font-semibold text-surface-800 transition hover:border-primary-300 hover:bg-primary-50 hover:text-primary-800"
              >
                <Facebook size={18} className="text-primary-600" aria-hidden="true" />
                Facebook ADNT
              </a>
            </div>
          </Card>
        </div>
      </div>

      <section className="mt-6" aria-labelledby="enderecos-title">
        <Card className="p-6 sm:p-7">
          <div className="flex items-start gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-700">
              <MapPin size={21} aria-hidden="true" />
            </div>
            <div>
              <h2 id="enderecos-title" className="font-display text-xl font-bold text-surface-950">Nossos endereços</h2>
              <p className="mt-1 text-sm leading-6 text-surface-600">Você será muito bem-vindo em nossas congregações.</p>
            </div>
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {addresses.map((location) => (
              <address key={location.name} className="rounded-xl border border-surface-200 bg-surface-50/70 p-5 not-italic">
                <p className="font-semibold text-surface-950">{location.name}</p>
                <p className="mt-2 text-sm leading-6 text-surface-600">{location.address}</p>
              </address>
            ))}
          </div>
        </Card>
      </section>
      </div>
    </div>
  );
}
