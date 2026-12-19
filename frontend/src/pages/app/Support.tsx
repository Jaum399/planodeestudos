import { useState } from 'react';
import { Link } from 'react-router-dom';
import { LifeBuoy, Send, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { supportApi } from '../../services/api';
import type { SupportMessageInput } from '../../services/api';

const TIPOS: { value: SupportMessageInput['type']; label: string; hint: string }[] = [
  { value: 'sugestao', label: 'Sugestão', hint: 'Uma ideia para melhorar o Ordex' },
  { value: 'problema', label: 'Problema', hint: 'Algo não funcionou como esperado' },
  { value: 'duvida', label: 'Dúvida', hint: 'Preciso de ajuda para usar' },
  { value: 'elogio', label: 'Elogio', hint: 'Algo que você gostou' },
];

const AREAS = [
  'Medicina',
  'Residência Médica',
  'Revalida',
  'Direito',
  'OAB',
  'Magistratura',
  'ENEM & Vestibulares',
  'Concursos',
  'Militares',
  'Engenharia',
  'Pós-Graduação',
  'Línguas',
  'Faculdade',
  'Outro',
];

export default function SupportPage() {
  const { user } = useAuth();
  const [type, setType] = useState<SupportMessageInput['type']>('sugestao');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [courseArea, setCourseArea] = useState(user?.area || '');
  const [email, setEmail] = useState('');
  const [website, setWebsite] = useState('');
  const [sending, setSending] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    setSuccess('');

    if (title.trim().length < 3) {
      setError('Dê um título curto para a sua mensagem (mínimo 3 caracteres).');
      return;
    }
    if (description.trim().length < 10) {
      setError('Descreva com um pouco mais de detalhe (mínimo 10 caracteres).');
      return;
    }

    setSending(true);
    try {
      const { data } = await supportApi.create({
        type,
        title: title.trim(),
        description: description.trim(),
        course_area: courseArea || undefined,
        email: user ? undefined : email.trim() || undefined,
        website,
      });
      setSuccess(data?.message || 'Mensagem recebida. Obrigado por ajudar a melhorar o Ordex!');
      setTitle('');
      setDescription('');
    } catch (err: any) {
      setError(
        err?.response?.data?.error ||
          'Não foi possível enviar agora. Confira sua conexão e tente novamente.'
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-6 animate-fade-in max-w-2xl mx-auto w-full px-4 py-8">
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-2">
          <LifeBuoy size={24} aria-hidden="true" />
          Suporte e sugestões
        </h1>
        <p className="text-gray-400 text-sm mt-1">
          Conte o que você precisa, o que travou ou o que gostaria de ver no Ordex.
          Lemos todas as mensagens e usamos as sugestões para melhorar o app.
        </p>
        {!user && (
          <p className="text-gray-500 text-sm mt-2">
            Você pode enviar sem conta. Se já é aluno,{' '}
            <Link to="/login" className="text-primary-400 hover:text-primary-300 underline">
              entre na sua conta
            </Link>{' '}
            para a mensagem ir identificada.
          </p>
        )}
      </div>

      <form onSubmit={handleSubmit} className="card-glass rounded-2xl p-5 card-glow space-y-5" noValidate>
        <fieldset>
          <legend className="text-white text-sm font-semibold mb-2">Tipo de mensagem</legend>
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Tipo de mensagem">
            {TIPOS.map((item) => (
              <label
                key={item.value}
                className={`rounded-xl border p-3 cursor-pointer transition-colors ${
                  type === item.value
                    ? 'border-primary-500 bg-primary-500/10'
                    : 'border-white/10 hover:border-white/25'
                }`}
              >
                <input
                  type="radio"
                  name="support-type"
                  value={item.value}
                  checked={type === item.value}
                  onChange={() => setType(item.value)}
                  className="sr-only"
                />
                <span className="block text-white text-sm font-medium">{item.label}</span>
                <span className="block text-gray-400 text-xs mt-0.5">{item.hint}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div>
          <label htmlFor="support-title" className="block text-white text-sm font-semibold mb-1">
            Título
          </label>
          <input
            id="support-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={120}
            required
            placeholder="Ex.: Queria questões comentadas por disciplina"
            className="input-field w-full"
          />
          <p className="text-gray-500 text-xs mt-1 text-right" aria-hidden="true">
            {title.length}/120
          </p>
        </div>

        <div>
          <label htmlFor="support-description" className="block text-white text-sm font-semibold mb-1">
            Descrição
          </label>
          <textarea
            id="support-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={4000}
            required
            rows={6}
            placeholder="Explique com detalhes: o que você tentou fazer, o que esperava e o que aconteceu."
            className="input-field w-full resize-y"
          />
          <p className="text-gray-500 text-xs mt-1 text-right" aria-hidden="true">
            {description.length}/4000
          </p>
        </div>

        <div>
          <label htmlFor="support-area" className="block text-white text-sm font-semibold mb-1">
            Seu curso/área <span className="text-gray-500 font-normal">(opcional)</span>
          </label>
          <select
            id="support-area"
            value={courseArea}
            onChange={(e) => setCourseArea(e.target.value)}
            className="input-field w-full"
          >
            <option value="">Prefiro não informar</option>
            {AREAS.map((area) => (
              <option key={area} value={area}>
                {area}
              </option>
            ))}
            {courseArea && !AREAS.includes(courseArea) && (
              <option value={courseArea}>{courseArea}</option>
            )}
          </select>
        </div>

        {!user && (
          <div>
            <label htmlFor="support-email" className="block text-white text-sm font-semibold mb-1">
              Seu e-mail <span className="text-gray-500 font-normal">(opcional, para respondermos)</span>
            </label>
            <input
              id="support-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              maxLength={254}
              autoComplete="email"
              placeholder="voce@exemplo.com"
              className="input-field w-full"
            />
          </div>
        )}

        {/* Honeypot anti-spam: invisível para pessoas */}
        <div className="hidden" aria-hidden="true">
          <label htmlFor="support-website">Não preencha este campo</label>
          <input
            id="support-website"
            type="text"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
            tabIndex={-1}
            autoComplete="off"
          />
        </div>

        {error && (
          <p role="alert" className="text-sm text-red-300 bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-3">
            {error}
          </p>
        )}
        {success && (
          <p role="status" className="text-sm text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-4 py-3 flex items-start gap-2">
            <CheckCircle2 size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
            {success}
          </p>
        )}

        <button
          type="submit"
          disabled={sending}
          className="btn-primary text-sm py-3 px-6 disabled:opacity-60 inline-flex items-center gap-2"
        >
          <Send size={16} aria-hidden="true" />
          {sending ? 'Enviando…' : 'Enviar mensagem'}
        </button>
      </form>
    </div>
  );
}
