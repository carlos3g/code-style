# react-app example

A reference React (web) app that consumes the `@carlos3g` config packages from
this monorepo (`workspace:*`):

- ESLint via `@carlos3g/eslint-config/react`
- TypeScript via `@carlos3g/tsconfig/vite-react.json`

It is **not published** and not meant to run: CI type-checks (`tsc --noEmit`),
lints and tests it on every push, with real React and TanStack Query types. That
makes it the false-positive guard for the `react` preset — idiomatic code
following the [root README](../../README.md)'s frontend conventions must pass
without a single disable comment:

- feature folders (`features/<feature>/{components,contracts,hooks,services}`);
- a service class implementing a `*ServiceContract`, instantiated once;
- HTTP centralized in `shared/services/http-client-service`;
- React Query for network state, `queryKeys` centralized, an optimistic
  mutation with rollback;
- component tests with Vitest and Testing Library, stubbing only the service;
- arrow-function components, async event handlers, the `@/*` alias.

```bash
yarn workspace @examples/react-app check   # tsc --noEmit
yarn workspace @examples/react-app lint    # eslint .
yarn workspace @examples/react-app test    # vitest run
```
