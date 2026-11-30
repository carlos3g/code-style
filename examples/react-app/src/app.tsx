import { QueryClientProvider } from '@tanstack/react-query';
import { QuoteList } from '@/features/quotes/components/quote-list';
import { queryClient } from '@/lib/react-query/query-client';

export const App = () => (
  <QueryClientProvider client={queryClient}>
    <main>
      <h1>Quotes</h1>
      <QuoteList />
    </main>
  </QueryClientProvider>
);
