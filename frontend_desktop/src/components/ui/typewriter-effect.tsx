// Headline that types itself out. CSS only, so it never re-renders.
import { cn } from '@/lib/utils';

export const TypewriterEffectSmooth = ({
  words,
  className,
  cursorClassName,
}: {
  words: { text: string; className?: string }[];
  className?: string;
  cursorClassName?: string;
}) => (
  <div className={cn('my-6 flex justify-center', className)}>
    <div className="relative pb-2 pr-2">
      <div className="tw-text whitespace-nowrap text-xl font-bold sm:text-3xl xl:text-4xl">
        {words.map((word, i) => (
          <span key={i} className={word.className || 'text-gray-900'}>{word.text} </span>
        ))}
      </div>
      <div className="tw-track absolute inset-0">
        <span className={cn('tw-caret absolute left-0 top-0 block h-4 w-[4px] rounded-sm bg-blue-500 sm:h-6 xl:h-12', cursorClassName)} />
      </div>
    </div>
  </div>
);
