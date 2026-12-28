import { FlatList, Text } from 'react-native';
import { QuoteCard } from '@/features/quotes/components/quote-card';
import { useQuotes } from '@/features/quotes/hooks/use-quotes';

export const QuoteList = () => {
  const { data: quotes, isPending, isError } = useQuotes();

  if (isPending) {
    return <Text>Loading…</Text>;
  }
  if (isError) {
    return <Text role="alert">Could not load quotes.</Text>;
  }

  return (
    <FlatList
      data={quotes}
      keyExtractor={(quote) => quote.uuid}
      renderItem={({ item }) => <QuoteCard quote={item} />}
    />
  );
};
