# expo-app example

A reference Expo app that consumes the `@carlos3g` config packages from this
monorepo (`workspace:*`):

- ESLint via `@carlos3g/eslint-config/expo`
- TypeScript via `expo/tsconfig.base` + `@carlos3g/tsconfig/react-native.json`

It is **not published** and not meant to ship: CI type-checks, lints and tests it
with the real Expo Router, React Native and TanStack Query types. It is the
false-positive guard for the `expo` preset, as
[`react-app`](../react-app) is for `react`, and follows the same feature layout:

- routes in `src/app/` are thin default exports around a feature component;
- everything else is an arrow-function component with a named export;
- component tests use `jest-expo` and React Native Testing Library, next to the
  component — never inside `src/app/`, where every file becomes a route.

```bash
yarn workspace @examples/expo-app check   # tsc --noEmit
yarn workspace @examples/expo-app lint    # eslint .
yarn workspace @examples/expo-app test    # jest
```
