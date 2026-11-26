# Physicist's Paper

Browser-based tools for producing printable linac machine QA templates.
The polar paper tool draws the live preview and exports vector PDF and SVG from the same geometry in millimetres.

## Development

Use Node.js 24 and npm.

```sh
npm ci
npm run dev
npm test
npm run build
```

The build puts `index.html`, `polar.html` and their assets in `dist/`.
Both pages explicitly load the parent site's [shared stylesheet](https://ashgillman.github.io/css/main.css) and use its layout classes.
The site has no local stylesheet.
The drawn sheet has its own print styles so its appearance is independent of the website theme.

## Publish on GitHub Pages

In the `ashgillman/physicists-paper` repository, select **GitHub Actions** under **Settings → Pages → Build and deployment → Source**.
The included workflow tests, builds and deploys `dist/` on pushes to `main`.
The Vite build uses relative asset URLs for the `/physicists-paper/` path.
The optional printed QR code points to [Physicist's Paper](https://ashgillman.github.io/physicists-paper/).

## Printing

Print the PDF at actual size (100%) on the chosen paper size.
With print-check points enabled, measure centre to centre between the marks.
The labels give the horizontal, vertical and diagonal distances in centimetres.
Check both diagonals for squareness.

## Licence

Copyright Ashley Gillman 2026.
The site is licensed under [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/).
Bundled third-party libraries retain the licence terms distributed with them.
