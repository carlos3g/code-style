import { QuoteCard } from '@/features/quotes/components/quote-card';
import { useQuotes } from '@/features/quotes/hooks/use-quotes';

export const QuoteList = () => {
  const { data: quotes = [], isPending, isError } = useQuotes();

  if (isPending) {
    return <p>Loading…</p>;
  }
  if (isError) {
    return <p role="alert">Could not load quotes.</p>;
  }

  return (
    <ul>
      {quotes.map((quote) => (
        <li key={quote.uuid}>
          <QuoteCard quote={quote} />
        </li>
      ))}
    </ul>
  );
};
