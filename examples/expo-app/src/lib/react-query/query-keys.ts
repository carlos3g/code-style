/** Every query key in one place, so invalidation never drifts from the queries. */
export const queryKeys = {
  quotes: {
    all: ['quotes'] as const,
  },
};
