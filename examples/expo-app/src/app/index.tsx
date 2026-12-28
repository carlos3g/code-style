import { QuoteList } from '@/features/quotes/components/quote-list';

/** Routes stay thin: a default export, as Expo Router requires, around a feature component. */
export default function QuotesScreen() {
  return <QuoteList />;
}
