import { useFavoriteQuote } from '@/features/quotes/hooks/use-favorite-quote';
import type { Quote } from '@/types/entities';

interface QuoteCardProps {
  quote: Quote;
}

export const QuoteCard = ({ quote }: QuoteCardProps) => {
  const favorite = useFavoriteQuote();

  return (
    <figure>
      <blockquote>{quote.text}</blockquote>
      <figcaption>{quote.author}</figcaption>
      <button
        type="button"
        disabled={quote.favorited || favorite.isPending}
        onClick={async () => {
          await favorite.mutateAsync(quote.uuid);
        }}
      >
        {quote.favorited ? 'Favorited' : 'Favorite'}
      </button>
    </figure>
  );
};
