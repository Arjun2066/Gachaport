# My Gacha Portfolio

An interactive React + TypeScript portfolio with a persistent Live2D character stage, six profile panels, and a lightweight cosmic lobby environment.

## Run locally

```powershell
npm install
npm run dev
```

Use the localhost URL printed by Vite. For a static production build, run `npm run build` and deploy the generated `dist` folder.

## Chat setup

- [ ] Connect this repository to Vercel with the project settings below; deploy `main`.
- [ ] Add `GROQ_API_KEY` only as a sensitive Vercel environment variable. Do not add it to GitHub Pages variables, browser code, or committed files.
- [ ] Add Vercel variables: `GROQ_BASE_URL=https://api.groq.com/openai/v1`, `GROQ_MODEL=openai/gpt-oss-20b`, `GROQ_MAX_TOKENS=600`, `GROQ_TEMPERATURE=0.4`, and `GROQ_REASONING_EFFORT=low`. `GROQ_SMALL_MODEL` is only for live evaluation.
- [ ] Add GitHub repository variable `VITE_RICE_CHAT_API_URL` with the full Vercel URL, ending in `/api/rice-chat`.
- [ ] In GitHub repository Settings → Pages → Build and deployment, choose **GitHub Actions** as the source.
- [ ] For local chat, copy `.env.local.example` to `.env.local` and set `VITE_RICE_CHAT_API_URL`; `.env.local` is gitignored. The Vercel function allows localhost ports 5173, 5174, and 5175.
- [ ] Optional shared per-IP limiting: install Upstash Redis through Vercel Marketplace and set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` on Vercel.
- [ ] If Vercel skips the Actions bot commit, create a Deploy Hook for `main` and save its URL as the GitHub Actions secret `VERCEL_DEPLOY_HOOK_URL`. The refresh workflow will use it only after a data change.
- [ ] Run offline checks with `npm test`. For the 10 opt-in Groq checks, set `GROQ_API_KEY` in your local shell (the live script does not read `.env.local`) and run `npm run test:live`; this sends test prompts to Groq and uses quota.

## Rice chat deployment

The browser chat uses scripted replies until `VITE_RICE_CHAT_API_URL` is set to the full deployed Vercel function URL, for example `https://your-vercel-project.vercel.app/api/rice-chat`. Put that value in the GitHub Actions repository variable with the same name; the Pages workflow injects it at build time. The Groq key is server-only and must never be prefixed with `VITE_`.

### Vercel project settings

- Import this same GitHub repository and deploy the `main` branch.
- Root Directory: `.` (repository root).
- Framework Preset: Other.
- Build Command: `npm run build`.
- Output Directory: `dist`.
- Install Command: `npm ci`.
- Add `GROQ_API_KEY` as a sensitive Environment Variable for Production (and Preview if desired). Add `GROQ_BASE_URL`, `GROQ_MODEL`, `GROQ_MAX_TOKENS`, `GROQ_TEMPERATURE`, and `GROQ_REASONING_EFFORT` as ordinary variables. `GROQ_SMALL_MODEL` is used only by the opt-in live test script.
- The function allows CORS only from `https://arjun2066.github.io`, `http://localhost:5173`, `http://localhost:5174`, and `http://localhost:5175`.
- Optional shared rate limiting: install Upstash Redis from Vercel Marketplace and make sure `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` are available to the project. Vercel KV is no longer offered for new projects. Without Upstash, the function uses a 12-request-per-minute in-memory limit per IP; serverless instances do not share counters and restarts clear them.

The function reads `github.json` and `src/chat/rice-persona.json` at deployment time. `.github/workflows/update-github-data.yml` refreshes the public repository snapshot using the built-in `GITHUB_TOKEN`; edit `github-data-config.json` to control the owner, optional include allowlist, exclusions, featured repos, and README character cap. It keeps the last good file on API/rate-limit errors and commits only changed content. Since a default-token push does not start another workflow, this same updater workflow builds and deploys Pages directly when the snapshot changes. The workflow needs `contents: write`, `pages: write`, and `id-token: write`; under Settings → Actions → General, set Workflow permissions to **Read and write permissions**. No personal token is required.

Vercel Git integration normally deploys each push to the connected production branch. Vercel documents a Pro-team condition that the commit author must be a member of that team, so an Actions-bot commit may be skipped on some team projects. Check Vercel → Project → Deployments for a Production deployment whose source commit is the Actions bot's `chore: refresh GitHub portfolio data` SHA. If it is absent, create a Deploy Hook for branch `main` and add its URL as the GitHub Actions secret `VERCEL_DEPLOY_HOOK_URL`; the updater calls it only after changed data is committed. This uses a hook URL, not a personal token. Do not add that secret unless the Git integration is not deploying the bot commit, or it may create duplicate Vercel deployments.

### GitHub Pages publishing

`.github/workflows/deploy-pages.yml` runs on ordinary pushes to `main`; the data updater workflow also deploys Pages directly when it changes `github.json`. Both build with `npm ci` and `npm run build`, then upload and deploy `dist`. The ordinary Pages workflow needs `contents: read`, `pages: write`, and `id-token: write`; select **Settings → Pages → Build and deployment → Source: GitHub Actions** once. Configure repository variable `VITE_RICE_CHAT_API_URL` with the full Vercel endpoint. Vercel separately deploys the same push and keeps the Groq secret in its own environment.

### Privacy and test commands

The chat disclosure says: “Questions and recent chat context are sent to Groq, a third-party AI provider, to generate Rice’s replies. This site does not store chat messages. Vercel may retain function request metadata in platform logs under its plan; this function does not log message text.” The function itself does not write message bodies to logs or storage. Groq receives the question and limited recent chat context to generate the reply. Vercel runtime-log retention depends on the account plan.

Run `npm test` for offline parser, link-whitelist, retry-header, and scripted-fallback tests. `npm run test:live` sends 10 adversarial test prompts to Groq and requires `GROQ_API_KEY`; it can consume model quota. Set `GROQ_SMALL_MODEL` to the model you want to evaluate. The current docs list GPT-OSS 20B as the smallest broadly available production text model; the formerly listed Llama 3.1 8B is Enterprise-only and has been deprecated, so the live test defaults to GPT-OSS 20B until Groq lists an available smaller model.

## Artwork and rights

The lobby uses the portfolio owner's observatory background at `public/assets/characters/lobby_2.jpg`, with a Live2D Rice sample model.

The site uses an original portfolio layout and content with credited game item artwork. It does not reproduce a game screen or present an art collection.

## Credits and licenses

- Wuthering Waves artwork used for the Baizhi sticker avatar, resonator portraits, Astrite navigation gem, notice icon, supply cases, lantern, and item drops © Kuro Games. Fan-made, unofficial. This portfolio is not endorsed by Kuro Games.
- This content uses sample data owned and copyrighted by Live2D Inc. The sample data are utilized in accordance with terms and conditions set by Live2D Inc. This content itself is created at the author's sole discretion.
- The lobby background `public/assets/characters/lobby_2.jpg` was created by the portfolio owner.
- Website code © Arjun Verma. The original portfolio code is my own. Any repository license applies only to that code; it does not apply to the Live2D model, Live2D Cubism Core SDK, or third-party artwork.

## Source content

Profile, skill, project, and contribution details were taken from the public `Arjun2066` GitHub profile and repositories. Account metrics and open pull-request status are snapshots and can change.
