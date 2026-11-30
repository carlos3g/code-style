import type { QuoteRepositoryContract } from '@app/quotes/contracts/quote-repository.contract';
import type { Quote } from '@app/quotes/entities/quote.entity';
import { FavoriteQuoteUseCase } from '@app/quotes/use-cases/favorite-quote.use-case';

/** Unit test: the use case against a mocked repository contract — no database. */

const quote: Quote = { id: 7, uuid: '6f9619ff-8b86-d011-b42d-00cf4fc964ff', text: 'Stay hungry.', author: 'Brand' };

const makeRepository = (): jest.Mocked<QuoteRepositoryContract> => ({
  findUniqueOrThrow: jest.fn().mockResolvedValue(quote),
  isFavorited: jest.fn().mockResolvedValue(false),
  favorite: jest.fn().mockResolvedValue(undefined),
});

describe('FavoriteQuoteUseCase', () => {
  it('favorites a quote the user has not favorited yet', async () => {
    const repository = makeRepository();
    const useCase = new FavoriteQuoteUseCase(repository);

    await useCase.handle({ quoteUuid: quote.uuid, user: { id: 1 } });

    expect(repository.findUniqueOrThrow).toHaveBeenCalledWith({ where: { uuid: quote.uuid } });
    expect(repository.favorite).toHaveBeenCalledWith({ data: { quoteId: quote.id, userId: 1 } });
  });

  it('does nothing when the quote is already favorited', async () => {
    const repository = makeRepository();
    repository.isFavorited.mockResolvedValue(true);

    await new FavoriteQuoteUseCase(repository).handle({ quoteUuid: quote.uuid, user: { id: 1 } });

    expect(repository.favorite).not.toHaveBeenCalled();
  });
});
