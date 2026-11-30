import type { Quote } from '@/types/entities';

/** What the quotes feature needs from the network — components and hooks depend on this. */
export interface QuoteServiceContract {
  list(): Promise<Quote[]>;
  favorite(uuid: string): Promise<void>;
}
