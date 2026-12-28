import { useQuery } from '@tanstack/react-query';
import { quoteService } from '@/features/quotes/services/quote-service';
import { queryKeys } from '@/lib/react-query/query-keys';

export const useQuotes = () =>
  useQuery({
    queryKey: queryKeys.quotes.all,
    queryFn: () => quoteService.list(),
  });
