# Publishing to npm

Both packages publish as public scoped packages under `@llm-flow`.

## One-time setup

### 1. Own the `@llm-flow` scope

You should already have this; if not:

```bash
# log in
npm login

# verify the scope is yours
npm profile get
# expect 'scope' or org membership showing @llm-flow
```

If `@llm-flow` is an org, your account must be a member with publish rights. Otherwise `@llm-flow` is automatically tied to your user account when you publish under it.

### 2. Confirm a GitHub repo exists

The `package.json` files reference `https://github.com/dandyrandy/llm-flow`. Create that repo and push before publishing; npm's web UI links to it, and users expect the link to work.

```bash
gh repo create dandyrandy/llm-flow --public --source=. --remote=origin --push
# or manually: git remote add origin, then git push
```

### 3. Commit a clean state

Make sure your working tree is clean and tagged:

```bash
git status
git tag v0.1.0
git push --tags
```

## Publishing

Publish order matters: `@llm-flow/multi-model` first (the plugin lists it as a peer dep, and the plugin's `.mcp.json` resolves it via npx).

### 1. Publish `@llm-flow/multi-model`

```bash
cd packages/multi-model
npm publish
# prepublishOnly runs `npm run build` automatically
```

Expected output:

```
+ @llm-flow/multi-model@0.1.0
```

Verify:

```bash
npm view @llm-flow/multi-model
```

### 2. Publish `@llm-flow/plugin`

```bash
cd ../plugin
npm publish
```

Expected output:

```
+ @llm-flow/plugin@0.1.0
```

Verify:

```bash
npm view @llm-flow/plugin
```

### 3. Smoke test an install

From an empty directory:

```bash
mkdir /tmp/llm-flow-smoke && cd /tmp/llm-flow-smoke
npm install -g @llm-flow/multi-model
multi-model doctor
```

All providers should report the same availability you saw in local dev.

## Team install paths

Team members don't need this repo. They install from npm:

### The CLI (required)

```bash
npm install -g @llm-flow/multi-model
multi-model doctor    # confirm their provider CLIs are authed
```

### The plugin (Claude Code mode — preferred)

Claude Code's `plugin install` reads from git URLs or marketplaces, not from npm. Team members:

```bash
claude plugin install https://github.com/dandyrandy/llm-flow
# (Claude Code clones the repo and looks for .claude-plugin/plugin.json;
# point it at the plugin subdir via its marketplace mechanism — see below.)
```

Because the plugin lives under `packages/plugin/` in the monorepo, the cleanest team distribution is a **Claude Code plugin marketplace** — a small JSON manifest that points at `packages/plugin/` inside the repo. You can host this marketplace in the same repo (or a dedicated one):

```json
{
  "name": "llm-flow-marketplace",
  "plugins": [
    {
      "name": "llm-flow",
      "source": "git+https://github.com/dandyrandy/llm-flow.git",
      "path": "packages/plugin"
    }
  ]
}
```

Team members then run:

```bash
claude marketplace add https://raw.githubusercontent.com/dandyrandy/llm-flow/main/marketplace.json
claude plugin install llm-flow
```

### The plugin (portable mode — for non-Claude-Code tools or older CC)

Via the npm package's bin:

```bash
# per-user
npx --package @llm-flow/plugin llm-flow-install-portable --user

# per-project
cd /path/to/my-repo
npx --package @llm-flow/plugin llm-flow-install-portable --project .
```

This drops the skills and agents into `~/.claude/` or `<repo>/.claude/` with the `llm-flow-` prefix. See the plugin README for the caveats (no Stop hook, no MCP auto-registration).

## Releasing new versions

Both packages use simple SemVer. When you make a change:

1. Bump `version` in the affected `package.json`(s). If a change spans both packages, bump both in lockstep so the peerDependency constraint stays satisfied.
2. Commit, tag, push:
   ```bash
   git commit -am "release: multi-model v0.2.0"
   git tag @llm-flow/multi-model@0.2.0
   git push && git push --tags
   ```
3. `npm publish` from each affected package dir (multi-model first if both).

### Version compatibility between packages

The plugin's `peerDependencies` pins `@llm-flow/multi-model@^0.1.0`. When you release a breaking change to multi-model:

- Bump multi-model to `0.2.0`.
- Update the plugin's peerDependency to `^0.2.0`.
- Publish both.

If you forget to update the plugin, users who install both will get a peer-dep warning on the mismatched install.

## Unpublishing

You have 72 hours to unpublish a published version (`npm unpublish @llm-flow/multi-model@0.1.0`). After that, deprecation is the only recourse (`npm deprecate @llm-flow/multi-model@0.1.0 "reason"`). Don't rely on being able to unpublish — prefer publishing a patch.

## Common pre-publish errors

| Error | Fix |
|---|---|
| `402 Payment Required` on scoped package | Missing `"publishConfig": { "access": "public" }` — already set in both package.json files |
| `ENEEDAUTH` | `npm login` |
| `E403 Forbidden – You cannot publish over a previously published version` | Bump the `version` field; `npm version patch` is a shortcut |
| `@llm-flow/foo: Scope not found` | Scope doesn't exist — first publish under a scope auto-creates it tied to your user |
| Publish includes files you didn't want | Check `files` in `package.json` and `.npmignore` — run `npm pack --dry-run` locally to preview |

## Verifying what ships

Before `npm publish`, preview the tarball contents:

```bash
cd packages/multi-model
npm pack --dry-run 2>&1 | grep -v npm
```

You should see `dist/`, `README.md`, `AGENTS.md`, `LICENSE`, `package.json`. No `src/`, no `tsconfig.json`, no `node_modules`.

```bash
cd ../plugin
npm pack --dry-run 2>&1 | grep -v npm
```

You should see `.claude-plugin/`, `.mcp.json`, `skills/`, `agents/`, `hooks/`, `bin/`, `docs/`, `README.md`, `AGENTS.md`, `LICENSE`, `package.json`.

## CI publishing (optional)

For fully automated releases, GitHub Actions + npm provenance is the minimal-config path. Add `.github/workflows/publish.yml` triggered on version tags:

```yaml
name: publish
on:
  push:
    tags: ['v*', '@llm-flow/*@*']
jobs:
  publish:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      id-token: write   # for npm provenance
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          registry-url: 'https://registry.npmjs.org'
      - run: npm ci
      - run: npm run build
      - run: npm publish --workspace @llm-flow/multi-model --provenance
      - run: npm publish --workspace @llm-flow/plugin --provenance
        env:
          NODE_AUTH_TOKEN: ${{ secrets.NPM_TOKEN }}
```

Skip this until the release cadence is frequent enough to warrant it.
