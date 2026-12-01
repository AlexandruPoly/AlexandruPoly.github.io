# alexandrupoly.github.io

Personal site: portfolio with a three.js background scene and a CTF write-ups section
editable from the site itself.

Stack: Vite + TypeScript, three.js, marked + DOMPurify + highlight.js. Deployed by
GitHub Actions (`.github/workflows/deploy.yml`) on every push to `main`.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # outputs dist/
```

## Write-ups

Content lives in `public/writeups/`:

- `index.json`: metadata (slug, title, ctf, category, difficulty, date, tags, summary, draft)
- `<slug>.md`: the write-up body (GitHub-flavoured Markdown, fenced code is highlighted)
- `img/`: screenshots

You can edit these files by hand, or use the editor at `/#/admin`.

### How the admin password works

GitHub Pages is static, so there is no server to check a password. Instead:

1. You create a **fine-grained GitHub token** limited to this repo, with
   *Contents: read and write* only.
2. `npm run setup-admin` encrypts that token with your password
   (PBKDF2-SHA256, 900k iterations, then AES-256-GCM) and writes `public/admin-key.json`.
3. On `/#/admin` the browser decrypts the token with your password and commits
   through the GitHub API. A wrong password cannot decrypt anything, and GitHub
   rejects any write without a valid token.

`admin-key.json` is public, so use a long passphrase (the script requires 16+ characters).
To rotate: revoke the token on GitHub, create a new one, rerun `npm run setup-admin`.
The decrypted token is kept in `sessionStorage` until you click **Lock** or close the tab.
