import { defineConfig } from 'vite-plus';

export default defineConfig({
  fmt: { singleQuote: true },
  lint: { options: { typeAware: true, typeCheck: true } },

  // Runs before every commit. A secret in a staged file blocks the commit.
  staged: {
    '*': ['node scripts/check-secrets.ts', 'vp check --fix'],
  },
});
