import { Fragment, type ReactNode } from 'react';

/** The small markup subset used in content/*.json: paragraphs, "- " and "1. " lists,
 *  "### " subheadings and **bold**. Anything else is shown as plain text. */
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') && part.length > 4
      ? <strong key={i} className="font-semibold text-gray-900">{part.slice(2, -2)}</strong>
      : <Fragment key={i}>{part}</Fragment>);
}

export function Markdown({ text, className = '' }: { text: string; className?: string }) {
  const blocks = text.replace(/\r/g, '').split(/\n{2,}/).map(b => b.trim()).filter(Boolean);
  return (
    <div className={`space-y-4 text-[17px] leading-[1.7] text-gray-700 ${className}`}>
      {blocks.map((block, i) => {
        const lines = block.split('\n').map(l => l.trim()).filter(Boolean);
        if (block.startsWith('### ')) {
          return (
            <Fragment key={i}>
              <h3 className="pt-2 text-xl font-bold text-gray-900">{inline(lines[0].slice(4))}</h3>
              {lines.length > 1 && <p>{inline(lines.slice(1).join(' '))}</p>}
            </Fragment>
          );
        }
        if (lines.every(l => /^[-•] /.test(l))) {
          return <ul key={i} className="list-disc pl-6 space-y-1.5 marker:text-teal-600">{lines.map((l, j) => <li key={j}>{inline(l.slice(2))}</li>)}</ul>;
        }
        if (lines.every(l => /^\d+[.)] /.test(l))) {
          return <ol key={i} className="list-decimal pl-6 space-y-1.5 marker:text-teal-700 marker:font-semibold">{lines.map((l, j) => <li key={j}>{inline(l.replace(/^\d+[.)] /, ''))}</li>)}</ol>;
        }
        return <p key={i}>{inline(lines.join(' '))}</p>;
      })}
    </div>
  );
}

/** Plain text of the same markup, for meta tags and structured data. */
export function plainText(text: string): string {
  return text.replace(/\*\*/g, '').replace(/^### /gm, '').replace(/^[-•] |^\d+[.)] /gm, '').replace(/\s+/g, ' ').trim();
}
