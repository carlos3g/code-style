import { useMutation, useQueryClient } from '@tanstack/react-query';
import { quoteService } from '@/features/quotes/services/quote-service';
import { queryKeys } from '@/lib/react-query/query-keys';
import type { Quote } from '@/types/entities';

/**
 * Optimistic mutation: mark the quote as favorited immediately, roll back if
 * the request fails.
 */
export const useFavoriteQuote = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (uuid: string) => quoteService.favorite(uuid),
    onMutate: async (uuid) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.quotes.all });
      const previous = queryClient.getQueryData<Quote[]>(queryKeys.quotes.all);
      queryClient.setQueryData<Quote[]>(queryKeys.quotes.all, (quotes) =>
        quotes?.map((quote) => (quote.uuid === uuid ? { ...quote, favorited: true } : quote))
      );
      return { previous };
    },
    onError: (_error, _uuid, context) => {
      queryClient.setQueryData(queryKeys.quotes.all, context?.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.quotes.all }),
  });
};
