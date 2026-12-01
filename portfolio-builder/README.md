# Portfolio Builder

## Local Codex generation

From a local preview, paste a public Instagram link and choose **Generate with portfolio skill**. The worker gathers public profile evidence, passes it and the repo's Instagram portfolio skill to the authenticated local Codex CLI, and builds the React files Codex returns. When the build passes, the preview opens in the editor. Jobs are isolated under the ignored `.portfolio-jobs` directory. This local workflow does not publish or run on a static Netlify deployment.

## Template drafts

Paste a public Instagram or Bluesky profile URL and select **Create draft**. The builder imports available profile details and up to six recent posts. It picks a design, groups work by topics found in captions, and builds contact actions from publicly advertised details. Users can review the result and open **Edit portfolio** to make changes.

Choose **Download website ZIP** for a hosting package with an `index.html` and media the builder can copy. The export reports assets it had to leave on the original host. Sign in to Netlify Drop and upload the ZIP to publish, or host it on another static web server. **Download HTML** is also available for a single-page export.

Public media availability varies. Instagram reels without a public MP4 show a poster and source link. Other profile URLs start a draft from the link and handle.

Run `pnpm install` and `pnpm run dev` for local development. Run `pnpm run build` for the production bundle. The profile and media endpoint runs through Vite in development and as a Netlify Function in production.
