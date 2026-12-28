import { Pressable, Text, View } from 'react-native';
import { useFavoriteQuote } from '@/features/quotes/hooks/use-favorite-quote';
import type { Quote } from '@/types/entities';

interface QuoteCardProps {
  quote: Quote;
}

export const QuoteCard = ({ quote }: QuoteCardProps) => {
  const favorite = useFavoriteQuote();

  return (
    <View>
      <Text>{quote.text}</Text>
      <Text>{quote.author}</Text>
      <Pressable
        role="button"
        disabled={quote.favorited || favorite.isPending}
        onPress={async () => {
          await favorite.mutateAsync(quote.uuid);
        }}
      >
        <Text>{quote.favorited ? 'Favorited' : 'Favorite'}</Text>
      </Pressable>
    </View>
  );
};
