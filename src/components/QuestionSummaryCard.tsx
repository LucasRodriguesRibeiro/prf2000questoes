import { MessageSquareText } from 'lucide-react';
import rawComments from '../data/comments.json';
import type { Question, FontSize } from '../types';

const comments = rawComments as Record<string, string>;

interface QuestionSummaryCardProps {
  question: Question;
  fontSize?: FontSize;
}

const FONT_CLASSES: Record<FontSize, string> = {
  sm: 'text-[13px] leading-relaxed',
  md: 'text-[14.5px] leading-[1.68]',
  lg: 'text-[16px] leading-[1.72]',
};

export function QuestionSummaryCard({
  question,
  fontSize = 'md',
}: QuestionSummaryCardProps) {
  const comment = question.comment || comments[question.id];
  if (!comment) return null;

  return (
    <section
      aria-label="Comentário da questão"
      className="overflow-hidden rounded-2xl border border-neutral-300 bg-white shadow-xs dark:border-neutral-800 dark:bg-neutral-900"
    >
      <div className="flex items-center justify-between gap-2 border-b border-neutral-200 bg-black px-4 py-2.5 text-white dark:border-neutral-800 dark:bg-white dark:text-black">
        <div className="flex items-center gap-2">
          <MessageSquareText className="h-4 w-4 shrink-0" />
          <h3 className="text-xs font-extrabold uppercase tracking-wider">
            Comentário da Questão
          </h3>
        </div>
        <span className="rounded-md bg-white/15 px-2 py-0.5 text-[10px] font-bold text-white dark:bg-black/10 dark:text-black">
          Gabarito: {question.answer}
        </span>
      </div>

      <div className={`p-4 text-neutral-800 dark:text-neutral-100 ${FONT_CLASSES[fontSize]}`}>
        <p className="whitespace-pre-line">{comment}</p>
      </div>
    </section>
  );
}
