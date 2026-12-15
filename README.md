# Jeremy Pretty portfolio

Static portfolio at https://jpretty01.github.io/. HTML, CSS, images and fonts are served locally. The menu and theme switcher use plain JavaScript. The browser stores the visitor’s appearance preference locally.

## Edit and preview

Use Node 22 or newer. Page content lives in `src/pages/`, the shared shell in `src/layout.html` and the page registry and metadata in `scripts/build.mjs`. The build has no runtime dependencies.

1. Run `npm ci --ignore-scripts` and `npx playwright install --only-shell chromium` to set up browser tests.
2. Run `npm run build` after editing source files. Commit the generated HTML, sitemap and robots file along with the edits. The build replaces the ignored `dist/` directory.
3. Run `npm run check`, `npm test` and `npm run check:dist`.
4. Preview with `python3 -m http.server 8947 --bind 127.0.0.1 --directory dist` and run `npm run test:browser` in another terminal. To repeat the read-only checks after release use `SITE_URL=https://jpretty01.github.io/ npm run test:browser`.

## Public content

- Update `src/teaching.json` with the reporting month and past and current sections per school and course code. Exclude upcoming sections and keep doctoral chair assignments separate. The homepage and Academia use the same totals and markup. Keep student records and private exports out of the repository.
- Keep one current PDF per audience in `resume/`. On refresh, update the current filename in `scripts/publish-files.mjs`, move the previous filename to its aliases, and update page links and tests. The build serves current bytes at old links. Git history retains previous versions.
- The Caruso demo image is optimized from the public product site at https://caruso-platform.com/screenshots/hero.png. The Constrails example illustrates its documented approval workflow. The portrait and gameplay images are original assets. Manrope is distributed under the SIL Open Font License in `assets/fonts/OFL.txt`.
- The two home URLs share one source. Legacy blog routes lead to Writing. The sitemap includes only canonical pages.

## Publish and roll back

GitHub Pages uses GitHub Actions. The workflow validates the checked-in pages, tests the generated site and uploads only the allowlisted files in `dist/` from main. A failed validation leaves the prior deployment serving. For rollback, revert the affected content commit on main and let the workflow redeploy. If reverting the initial pipeline migration, retain the deployment workflow and allowlist and restore the relevant page sources instead of exposing the repository root.
