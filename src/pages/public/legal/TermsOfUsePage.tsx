import { Link } from 'react-router-dom';
import { DATA_PROTECTION_CONTACT, LEGAL_ENTITY } from '@/config/legal';
import { LegalDocument, type LegalSection } from './LegalDocument';

const sections: LegalSection[] = [
  {
    id: 'aceite',
    title: 'Sobre estes termos',
    content: <p>Estes Termos de Uso regem o site, o Portal do Membro e o sistema de gestão da <strong>{LEGAL_ENTITY.name}</strong> (CNPJ {LEGAL_ENTITY.cnpj}). Ao usar os serviços, você concorda com estes termos e com a <Link to="/privacidade">Política de Privacidade</Link>.</p>,
  },
  {
    id: 'servicos',
    title: 'O que oferecemos',
    content: <ul>
      <li><strong>Site público:</strong> informações sobre a igreja, congregações, agenda, missões e vídeos.</li>
      <li><strong>Formulários de cadastro:</strong> pré-cadastro de membros (por convite) e cadastro de visitantes, analisados pela secretaria.</li>
      <li><strong>Portal do Membro:</strong> área pessoal com informações, comunicados, cartão de membro e contribuições. Pode ser instalado na tela de início do celular depois de entrar com sua conta.</li>
      <li><strong>Sistema de gestão:</strong> uso restrito a pessoas autorizadas pela liderança da igreja.</li>
    </ul>,
  },
  {
    id: 'conta',
    title: 'Conta e acesso',
    content: <ul>
      <li>O acesso é pessoal e intransferível. Guarde sua senha e não a compartilhe.</li>
      <li>Avise a secretaria se perceber uso indevido da sua conta.</li>
      <li>O acesso pode ser suspenso em caso de uso indevido, desligamento ou por segurança.</li>
    </ul>,
  },
  {
    id: 'responsabilidades',
    title: 'Responsabilidades de quem usa',
    content: <>
      <p>Ao usar os serviços, você se compromete a informar dados verdadeiros e a não:</p>
      <ul>
        <li>cadastrar dados de outra pessoa sem autorização (no caso de crianças, apenas o responsável legal);</li>
        <li>tentar acessar áreas ou dados para os quais não tem permissão;</li>
        <li>copiar, divulgar ou usar dados de membros fora das atividades da igreja.</li>
      </ul>
      <p>Quem usa o sistema de gestão deve tratar os dados com sigilo, apenas para a função que exerce na igreja, seguindo a LGPD e as orientações da liderança.</p>
    </>,
  },
  {
    id: 'contribuicoes',
    title: 'Contribuições e pagamentos',
    content: <p>Dízimos e ofertas são contribuições voluntárias. Pagamentos de revistas da EBD e contribuições via PIX são feitos diretamente para a conta da igreja; confira o nome do recebedor antes de confirmar. Em caso de divergência, procure a tesouraria ou a secretaria.</p>,
  },
  {
    id: 'conteudo',
    title: 'Conteúdo e imagens',
    content: <p>Textos, logotipos, fotos e vídeos publicados pertencem à igreja ou a seus autores e não podem ser reutilizados para fins comerciais sem autorização. Se você aparece em alguma imagem e deseja removê-la, fale com a secretaria.</p>,
  },
  {
    id: 'disponibilidade',
    title: 'Disponibilidade',
    content: <p>Trabalhamos para manter os serviços disponíveis e seguros, mas podem ocorrer interrupções para manutenção ou por falhas de terceiros. Os serviços são oferecidos gratuitamente aos membros e podem ser alterados para melhor atender à igreja.</p>,
  },
  {
    id: 'contato',
    title: 'Contato e foro',
    content: <p>Dúvidas sobre estes termos: {DATA_PROTECTION_CONTACT.role}, <a href={DATA_PROTECTION_CONTACT.phoneHref}>{DATA_PROTECTION_CONTACT.phone}</a>. Estes termos seguem a legislação brasileira, e fica eleito o foro da comarca de Mococa/SP, ressalvado o direito do consumidor de escolher o foro do seu domicílio.</p>,
  },
];

export function TermsOfUsePage() {
  return <LegalDocument kind="terms" title="Termos de Uso" summary="Regras para usar o site, o Portal do Membro e o sistema de gestão da AD Novo Tempo." sections={sections} />;
}
