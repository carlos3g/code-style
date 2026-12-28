import type { QuoteServiceContract } from '@/features/quotes/contracts/quote-service.contract';
import { httpClientService, type HttpClientService } from '@/shared/services/http-client-service';
import type { Quote } from '@/types/entities';

/** The contract's implementation, instantiated once for the whole app. */
export class QuoteService implements QuoteServiceContract {
  public constructor(private readonly http: HttpClientService) {}

  public async list(): Promise<Quote[]> {
    return this.http.get<Quote[]>('/quotes');
  }

  public async favorite(uuid: string): Promise<void> {
    await this.http.post('/quotes/favorite', { quoteUuid: uuid });
  }
}

export const quoteService: QuoteServiceContract = new QuoteService(httpClientService);
