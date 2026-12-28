import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, userEvent } from '@testing-library/react-native';
import { QuoteCard } from '@/features/quotes/components/quote-card';
import { quoteService } from '@/features/quotes/services/quote-service';
import type { Quote } from '@/types/entities';

/** Component test: the real hook and React Query, with only the service stubbed. */

const quote: Quote = { uuid: 'quote-1', text: 'Stay hungry.', author: 'Brand', favorited: false };

// The default garbage-collection timer (5 min) would keep the test process alive.
const queryClient = new QueryClient({ defaultOptions: { mutations: { gcTime: Infinity } } });

const renderCard = async (props: Quote) => {
  await render(
    <QueryClientProvider client={queryClient}>
      <QuoteCard quote={props} />
    </QueryClientProvider>
  );
};

describe('QuoteCard', () => {
  it('favorites the quote', async () => {
    const favorite = jest.spyOn(quoteService, 'favorite').mockResolvedValue();
    await renderCard(quote);

    await userEvent.setup().press(screen.getByRole('button', { name: 'Favorite' }));

    expect(favorite).toHaveBeenCalledWith('quote-1');
  });

  it('disables the button once the quote is a favorite', async () => {
    await renderCard({ ...quote, favorited: true });

    expect(screen.getByRole('button', { name: 'Favorited' })).toBeDisabled();
  });
});
