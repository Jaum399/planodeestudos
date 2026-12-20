import { Link } from 'react-router-dom';
import { ArrowLeft, BrainCircuit } from 'lucide-react';

const UPDATED = '20 de dezembro de 2026';

function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-app-bg px-4 py-10">
      <div className="mx-auto w-full max-w-3xl">
        <Link to="/" className="inline-flex items-center gap-2 text-gray-500 hover:text-gray-300 text-sm mb-8 transition-colors">
          <ArrowLeft size={16} /> Voltar ao início
        </Link>
        <div className="flex items-center gap-2.5 mb-8">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary-600 to-primary-800 flex items-center justify-center">
            <BrainCircuit size={18} className="text-white" />
          </div>
          <span className="text-white font-bold text-xl">Ordex Estudos</span>
        </div>
        <article className="card-glass rounded-2xl p-8 card-glow text-gray-300 leading-relaxed space-y-5">
          <h1 className="text-3xl font-bold text-white">{title}</h1>
          <p className="text-sm text-gray-500">Última atualização: {UPDATED}.</p>
          {children}
          <p>
            Dúvidas ou pedidos sobre esta página podem ser enviados em{' '}
            <Link to="/suporte" className="text-primary-400 hover:underline">Suporte e sugestões</Link>.
          </p>
        </article>
      </div>
    </div>
  );
}

export function TermsPage() {
  return (
    <Shell title="Termos de Uso">
      <h2 className="text-xl font-bold text-white">O serviço</h2>
      <p>O Ordex Estudos é uma plataforma de organização de estudos com plano por curso, flashcards e recursos de IA com fontes exibidas quando disponíveis. O serviço ajuda a organizar o estudo, mas não garante aprovação em provas, concursos ou vestibulares.</p>
      <h2 className="text-xl font-bold text-white">Conta e teste grátis</h2>
      <p>Para criar a conta, pedimos nome, e-mail, senha e, opcionalmente, a área de estudo. Novos usuários e usuários já cadastrados podem ativar um teste grátis de 7 dias, uma única vez por conta, sem cartão. Ao fim do teste, o acesso é bloqueado automaticamente e nenhuma cobrança é feita.</p>
      <h2 className="text-xl font-bold text-white">Assinatura</h2>
      <p>Após o teste, o acesso completo custa R$ 19,90/mês. Dados necessários para pagamento, como CPF/CNPJ quando exigidos pelo meio de pagamento, são pedidos apenas nessa etapa. O cancelamento e eventuais reembolsos seguem as regras do meio de pagamento e a legislação aplicável.</p>
      <h2 className="text-xl font-bold text-white">Uso responsável</h2>
      <p>Você é responsável pelas informações da sua conta e pelo uso do conteúdo gerado. Respostas de IA podem conter erros; confira fontes e materiais oficiais antes de decisões importantes.</p>
      <h2 className="text-xl font-bold text-white">Alterações</h2>
      <p>Estes termos podem ser atualizados para refletir mudanças reais do serviço. A data acima indica a versão vigente nesta página.</p>
    </Shell>
  );
}

export function PrivacyPage() {
  return (
    <Shell title="Política de Privacidade">
      <h2 className="text-xl font-bold text-white">Dados que coletamos</h2>
      <p>No cadastro, coletamos nome, e-mail, senha protegida por hash e, opcionalmente, área de estudo. CPF/CNPJ e telefone só são pedidos depois, se necessários para pagamento ou se você ativar lembretes. Também registramos dados de uso necessários para operar o plano, flashcards, progresso e suporte.</p>
      <h2 className="text-xl font-bold text-white">Como usamos</h2>
      <p>Usamos os dados para criar e proteger sua conta, montar seu plano de estudos, enviar lembretes apenas com seu opt-in, responder suporte, processar assinatura e medir o uso do site com consentimento de cookies quando aplicável.</p>
      <h2 className="text-xl font-bold text-white">Compartilhamento</h2>
      <p>Não vendemos seus dados pessoais. Provedores de hospedagem, pagamento, e-mail, analytics e IA podem processar dados apenas para prestar o serviço contratado.</p>
      <h2 className="text-xl font-bold text-white">Seus direitos</h2>
      <p>Você pode pedir acesso, correção ou exclusão dos seus dados pessoais pela página de suporte. Alguns registros podem ser mantidos quando houver obrigação legal ou necessidade de segurança.</p>
      <h2 className="text-xl font-bold text-white">Cookies</h2>
      <p>O site usa cookies essenciais e, com seu aceite no banner, medição de audiência. Você pode recusar a medição sem perder o acesso ao cadastro e ao teste grátis.</p>
    </Shell>
  );
}
