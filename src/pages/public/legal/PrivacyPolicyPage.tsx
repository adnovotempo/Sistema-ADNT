import { Link } from 'react-router-dom';
import { DATA_PROTECTION_CONTACT, LEGAL_ENTITY } from '@/config/legal';
import { LegalDocument, type LegalSection } from './LegalDocument';

const contact = <>
  {DATA_PROTECTION_CONTACT.role}: <a href={DATA_PROTECTION_CONTACT.phoneHref}>{DATA_PROTECTION_CONTACT.phone}</a> (ligação ou <a href={DATA_PROTECTION_CONTACT.whatsappHref} target="_blank" rel="noreferrer">WhatsApp</a>)
</>;

const sections: LegalSection[] = [
  {
    id: 'controlador',
    title: 'Quem é o controlador dos dados',
    content: <>
      <p>Os dados pessoais tratados neste site, no Portal do Membro e no sistema de gestão são controlados pela <strong>{LEGAL_ENTITY.name}</strong>, inscrita no CNPJ sob o nº <strong>{LEGAL_ENTITY.cnpj}</strong>, com sede na {LEGAL_ENTITY.address}, incluindo suas congregações.</p>
      <p>Esta política segue a Lei Geral de Proteção de Dados Pessoais (Lei nº 13.709/2018 — LGPD) e o Marco Civil da Internet (Lei nº 12.965/2014).</p>
    </>,
  },
  {
    id: 'encarregado',
    title: 'Canal do titular e encarregado',
    content: <>
      <p>Para exercer seus direitos, tirar dúvidas ou relatar qualquer problema com seus dados, fale com o canal de atendimento ao titular, que atua como encarregado pelo tratamento de dados pessoais (LGPD, art. 41):</p>
      <ul><li>{contact}</li><li>Pessoalmente, na secretaria da sede ou da sua congregação.</li></ul>
    </>,
  },
  {
    id: 'dados',
    title: 'Quais dados tratamos',
    content: <>
      <ul>
        <li><strong>Identificação e cadastro:</strong> nome, nome preferencial, data de nascimento, sexo, estado civil, CPF, RG, foto e vínculos familiares.</li>
        <li><strong>Contato e endereço:</strong> telefone, WhatsApp, e-mail e endereço.</li>
        <li><strong>Vida na igreja:</strong> congregação, situação de membro, batismo, cargos, departamentos, ministérios (louvor, coral, diaconato), escalas, matrículas e frequência na EBD, cartão de membro e histórico de membresia.</li>
        <li><strong>Visitantes:</strong> nome, WhatsApp, endereço, data da visita e, opcionalmente, idade.</li>
        <li><strong>Contribuições e revistas:</strong> registros de dízimos, ofertas, pagamentos via PIX e pedidos de revistas da EBD.</li>
        <li><strong>Pedidos de oração e comunicados</strong> enviados pelo Portal do Membro.</li>
        <li><strong>Acesso e segurança:</strong> e-mail de acesso, registros de entrada e de ações no sistema (logs e auditoria), e a inscrição do aparelho quando você ativa notificações.</li>
      </ul>
      <p>Informações sobre convicção religiosa e, eventualmente, sobre saúde (por exemplo, em pedidos de oração) são <strong>dados pessoais sensíveis</strong> (LGPD, art. 5º, II) e recebem proteção reforçada: acesso restrito às pessoas autorizadas da igreja e uso apenas para as finalidades abaixo.</p>
    </>,
  },
  {
    id: 'finalidades',
    title: 'Para que usamos e com qual base legal',
    content: <>
      <ul>
        <li><strong>Manter o rol de membros e a vida da igreja</strong> (cadastro, cartões, departamentos, escalas, EBD, aniversários e comunicação) — consentimento do titular e, para dados sensíveis, consentimento específico e destacado (arts. 7º, I, e 11, I).</li>
        <li><strong>Acolher visitantes</strong> e encaminhá-los à congregação ou grupo da faixa etária — consentimento (art. 7º, I).</li>
        <li><strong>Registrar contribuições e pagamentos</strong> e prestar contas — cumprimento de obrigação legal e exercício regular de direitos (art. 7º, II e VI).</li>
        <li><strong>Emitir documentos e certificados</strong> solicitados pelo membro — execução de procedimentos a pedido do titular (art. 7º, V).</li>
        <li><strong>Segurança do sistema e prevenção de fraudes</strong>, incluindo registros de acesso — legítimo interesse e obrigação legal (art. 7º, II e IX; Marco Civil, art. 15).</li>
      </ul>
      <p>Não vendemos dados pessoais e não os usamos para publicidade.</p>
    </>,
  },
  {
    id: 'criancas',
    title: 'Crianças e adolescentes',
    content: <p>Dados de crianças e adolescentes (por exemplo, alunos da EBD ou visitantes) são tratados no seu melhor interesse (LGPD, art. 14). O cadastro de criança deve ser feito ou autorizado por pai, mãe ou responsável legal, e as fotos e informações não são publicadas sem essa autorização.</p>,
  },
  {
    id: 'compartilhamento',
    title: 'Com quem compartilhamos',
    content: <>
      <p>Os dados ficam disponíveis apenas para as pessoas da igreja com permissão no sistema, conforme a função e a congregação de cada uma. Para funcionar, o sistema usa fornecedores que tratam dados em nosso nome (operadores):</p>
      <ul>
        <li><strong>Supabase</strong> — banco de dados, autenticação e armazenamento de arquivos.</li>
        <li><strong>Netlify</strong> e <strong>GitHub</strong> — hospedagem do site.</li>
        <li><strong>Serviços de notificação</strong> do navegador (Google, Apple ou Mozilla), apenas se você ativar notificações.</li>
        <li><strong>YouTube</strong> (modo de privacidade reforçada), somente quando você toca para assistir a um vídeo.</li>
      </ul>
      <p>Alguns desses fornecedores mantêm servidores fora do Brasil. Nesses casos a transferência internacional segue o art. 33 da LGPD, com fornecedores que adotam cláusulas contratuais e padrões de segurança compatíveis. Também podemos fornecer dados quando houver ordem judicial ou obrigação legal.</p>
    </>,
  },
  {
    id: 'armazenamento',
    title: 'Cookies e armazenamento no aparelho',
    content: <>
      <p>Não usamos cookies de publicidade nem ferramentas de rastreamento. O navegador guarda apenas informações <strong>essenciais</strong> para o funcionamento:</p>
      <ul>
        <li>a sessão de login (para você continuar conectado);</li>
        <li>a congregação selecionada no painel;</li>
        <li>arquivos do aplicativo, para abrir mais rápido e funcionar com conexão instável.</li>
      </ul>
      <p>Você pode apagar esses dados a qualquer momento nas configurações do navegador; será preciso entrar novamente.</p>
    </>,
  },
  {
    id: 'retencao',
    title: 'Por quanto tempo guardamos',
    content: <>
      <p>Guardamos os dados enquanto durar o seu vínculo com a igreja ou enquanto forem necessários para a finalidade informada. Depois disso, são eliminados ou anonimizados, exceto quando a lei exigir a guarda — por exemplo, registros contábeis e financeiros pelo prazo legal, e registros de acesso pelo prazo previsto no Marco Civil da Internet.</p>
      <p>O histórico de membresia (como data de batismo, transferências e desligamentos) pode ser mantido como registro institucional da igreja, com acesso restrito.</p>
    </>,
  },
  {
    id: 'direitos',
    title: 'Seus direitos',
    content: <>
      <p>Você pode, a qualquer momento e gratuitamente (LGPD, art. 18):</p>
      <ul>
        <li>confirmar se tratamos seus dados e ter acesso a eles;</li>
        <li>corrigir dados incompletos, inexatos ou desatualizados;</li>
        <li>pedir anonimização, bloqueio ou eliminação de dados desnecessários ou tratados em desconformidade;</li>
        <li>pedir a portabilidade dos dados;</li>
        <li>saber com quem compartilhamos seus dados;</li>
        <li>revogar o consentimento e pedir a eliminação dos dados tratados com base nele;</li>
        <li>apresentar reclamação à Autoridade Nacional de Proteção de Dados (ANPD).</li>
      </ul>
      <p>Faça o pedido pelo canal do titular indicado acima. Para sua segurança, poderemos confirmar sua identidade antes de atender.</p>
    </>,
  },
  {
    id: 'seguranca',
    title: 'Segurança',
    content: <p>Adotamos medidas técnicas e administrativas para proteger os dados (LGPD, art. 46): conexão criptografada (HTTPS), senhas protegidas, controle de acesso por função e por congregação, regras de segurança no banco de dados e registro das ações feitas no sistema. Em caso de incidente de segurança que possa causar risco ou dano relevante, comunicaremos os titulares afetados e a ANPD (art. 48).</p>,
  },
  {
    id: 'alteracoes',
    title: 'Alterações desta política',
    content: <p>Esta política pode ser atualizada. A versão e a data da última atualização ficam no topo da página. Mudanças relevantes serão comunicadas pelo Portal do Membro ou pelos canais oficiais da igreja. Consulte também os <Link to="/termos">Termos de Uso</Link>.</p>,
  },
];

export function PrivacyPolicyPage() {
  return <LegalDocument kind="privacy" title="Política de Privacidade" summary="Como a AD Novo Tempo coleta, usa, guarda e protege os dados pessoais de membros, visitantes e usuários do site, do Portal do Membro e do sistema de gestão." sections={sections} />;
}
