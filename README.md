# Examcraft Paper Studio

A React + TypeScript question-paper generator. Examiners sign in, upload a PDF of questions, edit marks and difficulty, upload a reference exam paper, and generate a printable paper with random question picking.

## Development

```sh
bun install
bun run dev
```

The default Vite configuration uses Lovable's TanStack Start runtime. It provides the private `/api/exam-ai` server route for PDF question extraction and reference-paper layout reading. The browser only sends the examiner's session token; the AI key stays on the server.

## GitHub Pages

The GitHub Actions workflow at `.github/workflows/deploy.yml` builds the static React app and deploys `dist` to GitHub Pages on pushes to `main` or on a manual workflow run.

The Pages build uses `/examcraft-paper-studio/` as its base path and creates `404.html` so client-side routes work on refresh. To run that build locally:

```sh
GITHUB_PAGES=true VITE_API_BASE_URL=https://examcraft-paper-studio.lovable.app bun run build
```

`VITE_API_BASE_URL` must point at the **published** Lovable app, which hosts the private AI route. GitHub Pages cannot host that route itself. The workflow uses `https://examcraft-paper-studio.lovable.app` by default; set the repository variable `EXAMCRAFT_API_URL` to override it.

Before the Pages site's AI features can work:

1. Publish the Lovable app so `https://examcraft-paper-studio.lovable.app/api/exam-ai` is available.
2. In the repository's **Settings → Pages**, choose **GitHub Actions** as the source.
3. Add the GitHub Pages URL, including `/examcraft-paper-studio/`, to the backend authentication's allowed redirect URLs for email and social sign-in.

No private key is needed in GitHub Actions. The existing public Lovable Cloud environment values in `.env` are used by the browser.

## Tests

```sh
bun run test
```
