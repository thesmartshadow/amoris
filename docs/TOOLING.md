# AMORIS — Claude Code tooling, models and effort

Verified against Claude Code docs (Nov 2026). Model aliases move over time — check `/model` and `/status` at the start of each phase.

## 1. Models and effort — how to choose
| Alias | Resolves to (Anthropic API, now) | Use for |
|---|---|---|
| `fable` / `best` | Fable 5.1 (`best` falls back to `opus` if Fable isn't on your plan) | Largest model, highest cost. Long, multi-step, judgment-heavy work: the design-direction phase, the 3D/motion phase |
| `opus` | Opus 5.5 — **default effort `medium`** | Hard/ambiguous work: data model, checkout, security, design implementation |
| `opusplan` | Opus in plan mode, Sonnet when executing | Phases with a hard plan but mechanical execution (bootstrap, admin CRUD, catalog) |
| `sonnet` | Sonnet 5.5 — default `medium` | Well-specified, routine edits |
| `haiku` | Haiku 5.5 | Fast read-only searches (Explore agent) |

Effort levels: `low · medium · high · xhigh · max`. Set with `/effort <level>` (persists, except `max` which is session-only) or `claude --model opus --effort xhigh`. Add the word **`ultrathink`** inside a prompt for one turn of deeper reasoning — used in this project at the "decide" step of each critical phase. Phrases like "think hard" are not keywords.

Rule of thumb from Anthropic's guidance: raise effort when Claude skips files, skips tests or doesn't double-check; fix missing context before raising effort; drop to a smaller model for routine stretches.

### Per-phase settings (also written at the top of every prompt)
| Phase | Model | Effort | Notes |
|---|---|---|---|
| P00 Bootstrap & tooling | `opusplan` | high | Version research in plan mode, mechanical install after |
| P01a Brand foundation (logo SVG, tokens, type) | `opus` | xhigh | Precision work, pixel-overlay verification |
| P01b Design directions ★ | `fable` (or `opus`) | xhigh | `ultrathink` at the direction step. The most important creative phase |
| P02 Domain & data | `opus` | high | `ultrathink` on the schema plan — schema mistakes are the most expensive to fix later |
| P03 Admin (Filament) | `opusplan` | high | |
| P04 Store shell & home | `opus` | high | Design fidelity matters |
| P05 Catalog & product | `opusplan` | high | |
| P06 Accounts | `sonnet` | high | Starter-kit auth, well specified |
| P07 Cart & checkout ★ | `opus` (or `fable`) | xhigh | `ultrathink` on the transaction design; `/effort max` only if debugging a concurrency failure |
| P08 Motion & 3D | `fable` (or `opus`) | xhigh | |
| P09 Hardening | `opus` | xhigh | Uses the `security-auditor` subagent |
| P10 E2E & launch | `opusplan` | high | |

Subagents carry their own `model`/`effort` in frontmatter (see `.claude/agents/`).

## 2. Plugins (install once, from inside Claude Code)
Official marketplace `claude-plugins-official` (registered automatically):
```
/plugin install frontend-design@claude-plugins-official     # distinctive UI guidance (P01, P04, P08)
/plugin install code-review@claude-plugins-official         # parallel review before merging each phase
/plugin install commit-commands@claude-plugins-official     # clean conventional commits
/plugin install typescript-lsp@claude-plugins-official      # needs typescript-language-server on PATH
/plugin install php-lsp@claude-plugins-official             # needs intelephense on PATH
/plugin install playwright@claude-plugins-official          # browser control for visual checks
/plugin install claude-code-setup@claude-plugins-official   # run once after P00: it suggests hooks/skills/MCP for the repo
```
`security-guidance` is enabled by default — keep it on (IDOR/injection/XSS checks on diffs).

Optional, third-party — **read every file before installing; a skill is a prompt that runs with your permissions**:
- **Impeccable** (pbakaus) — anti-generic design skill with `/audit`, `/critique`, `/normalize`, `/polish`. Good second opinion in P01b/P04/P08. Install from its official repository after review.
- **Superpowers** — brainstorming / TDD / plan-writing skills. Useful in P07 (TDD). If installed, tell it the phase prompt and CLAUDE.md take precedence.
- **Filament Blueprint** (paid, Laravel Boost extension) — better Filament plans in P03. Not required.

## 3. MCP servers
| Server | Install | Why |
|---|---|---|
| Laravel Boost | `composer require laravel/boost --dev && php artisan boost:install` (P00) | Version-correct Laravel/Filament/Inertia/Pest docs search, DB/schema inspection, tinker, logs |
| shadcn | `npx shadcn@latest mcp init --client claude` | Browse/install shadcn components correctly instead of guessing |
| Playwright | plugin above | Screenshots AR/EN mobile/desktop, flows, reduced-motion emulation |
| Chrome DevTools MCP | `claude mcp add chrome-devtools -- npx chrome-devtools-mcp@latest` | Performance traces (LCP/INP), console, network in P04/P08/P09 |
| Context7 (optional) | per its docs | Up-to-date docs for Motion, GSAP, R3F, drei, Three.js |

Rule: when a tool exists for a question (docs, schema, screenshots, traces), use the tool, not memory.

## 4. Project-level Claude Code config shipped in this kit (`.claude/`)
| Path | What it does |
|---|---|
| `settings.json` | Permissions (deny reading `.env*`, deny `git push` without asking), hooks wiring |
| `hooks/format.sh` | After each edit: Pint for PHP, Prettier/ESLint for TS/TSX/CSS (best effort, never blocks) |
| `hooks/design-guard.sh` | After each edit in `resources/js|css`: blocks hard-coded colors, physical `ml/mr/left/right` utilities, rounded-xl+ , gradient text, backdrop-blur, banned fonts, banned marketing phrases, emoji. Exit 2 → Claude must fix it |
| `skills/amoris-ui/SKILL.md` | Loads the Foil & Fold rules whenever Claude builds storefront UI |
| `agents/design-critic.md` | Read-only critic (Opus, high): scores screenshots against DESIGN.md §14, must find ≥3 weaknesses |
| `agents/security-auditor.md` | Read-only auditor (Opus, xhigh): DOMAIN.md §6 invariants, IDOR, guards, money/stock |
| `agents/rtl-a11y-auditor.md` | Read-only (Sonnet, medium): RTL mirroring, Arabic typography, axe results, keyboard paths |

## 5. Session hygiene
- One phase per session, one branch per phase, `/clear` between phases; `/compact` with a focus note if a phase runs long.
- Start every phase in **plan mode** (Shift+Tab). Approve plans only after reading them.
- After each phase: `/code-review` (plugin) → fix → merge → tag `p0N-done`.
- Keep `docs/PROGRESS.md` truthful — it is the memory between sessions.
