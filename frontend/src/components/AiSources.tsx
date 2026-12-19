import { BookOpen, ExternalLink } from 'lucide-react';
import type { AiSource } from '../types';

interface AiSourcesProps {
  sources?: AiSource[] | null;
  /** Mostra aviso honesto quando a IA tentou fundamentar e não achou fonte. */
  showUngroundedNote?: boolean;
  grounded?: boolean;
  className?: string;
}

function safeUrl(url?: string): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.href : null;
  } catch {
    return null;
  }
}

/**
 * Bloco discreto "Fontes" exibido embaixo das respostas da IA.
 * A numeração [n] segue a ordem recebida da API, a mesma das citações
 * no texto da resposta. Sem fontes, não renderiza bloco vazio.
 */
export default function AiSources({ sources, showUngroundedNote = false, grounded, className = '' }: AiSourcesProps) {
  const items = (sources || [])
    .map((source, index) => ({ source, number: index + 1 }))
    .filter(({ source }) => source && typeof source.title === 'string' && source.title.trim());

  if (items.length === 0) {
    if (showUngroundedNote && grounded === false) {
      return (
        <p className={`mt-3 border-t border-white/10 pt-2 text-xs text-gray-400 ${className}`}>
          Sem fontes externas para esta geração — confira o conteúdo no material do seu curso.
        </p>
      );
    }
    return null;
  }

  return (
    <section aria-label="Fontes consultadas" className={`mt-3 border-t border-white/10 pt-2.5 text-left ${className}`}>
      <h4 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
        <BookOpen size={12} aria-hidden="true" />
        Fontes
      </h4>
      <ol className="mt-1.5 space-y-1.5">
        {items.map(({ source, number }) => {
          const url = safeUrl(source.url);
          const origin = [source.sourceLabel || source.source, source.year].filter(Boolean).join(' · ');
          return (
            <li key={`${number}-${source.title}`} className="flex gap-1.5 text-xs leading-snug">
              <span className="shrink-0 font-medium text-cyan-400">[{number}]</span>
              <span className="min-w-0">
                {url ? (
                  <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="break-words text-gray-200 underline decoration-white/25 underline-offset-2 transition-colors hover:text-cyan-300 hover:decoration-cyan-300/60"
                  >
                    {source.title}
                    <ExternalLink size={11} aria-hidden="true" className="ml-1 inline-block align-[-1px] text-gray-500" />
                  </a>
                ) : (
                  <span className="break-words text-gray-200">{source.title}</span>
                )}
                {origin && <span className="block text-[11px] text-gray-500">{origin}</span>}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
