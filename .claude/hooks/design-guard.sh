#!/usr/bin/env bash
# AMORIS design guard — PostToolUse hook.
# Blocks the "generic AI UI" patterns banned in docs/DESIGN.md §3.
# Exit 2 => stderr is shown to Claude, which must fix the file.
# Escape hatch for a genuinely needed exception: put `design-ok: <reason>` on the same line.
set -uo pipefail

input="$(cat)"
file="$(printf '%s' "$input" | jq -r '.tool_input.file_path // empty' 2>/dev/null)"
[ -z "$file" ] && exit 0
[ -f "$file" ] || exit 0

case "$file" in
  *resources/js/*|*resources/css/*) ;;
  *) exit 0 ;;
esac
case "$file" in
  *.tsx|*.ts|*.jsx|*.css) ;;
  *) exit 0 ;;
esac
# tokens file and the design-lab token page are the only places hex colors may live
case "$file" in
  *resources/css/tokens.css) exit 0 ;;
esac

violations=""
check () { # $1 = regex, $2 = message
  local hits
  hits="$(grep -nE "$1" "$file" | grep -v 'design-ok:' | head -5)"
  if [ -n "$hits" ]; then
    violations+=$'\n'"✗ $2"$'\n'"$hits"$'\n'
  fi
}

check '#[0-9a-fA-F]{3}([0-9a-fA-F]{3})?([0-9a-fA-F]{2})?\b' 'Hard-coded hex color. Use a token from resources/css/tokens.css (CSS var / Tailwind theme).'
check '(rgb|hsl)a?\([0-9]' 'Hard-coded rgb()/hsl() color. Use a token.'
check '(^|[" '"'"'`])-?(ml|mr|pl|pr|left|right)-[0-9a-z\[]' 'Physical direction utility. Use logical ms-/me-/ps-/pe-/start-/end- (RTL first).'
check 'text-(left|right)\b' 'Physical text alignment. Use text-start / text-end.'
check 'rounded-(xl|2xl|3xl)' 'Large radius. AMORIS corners are 0 (inputs 2px) — see DESIGN.md §6.'
check 'bg-clip-text|text-transparent' 'Gradient text is banned (DESIGN.md §3).'
check 'backdrop-blur|backdrop-filter' 'Glassmorphism is banned (DESIGN.md §3).'
check 'from-(purple|violet|indigo|fuchsia|cyan|sky)-|to-(purple|violet|indigo|fuchsia|cyan|sky)-' 'Generic AI gradient palette is banned.'
check "font-\[(Inter|Roboto|Poppins|Cormorant|Playfair)|['\"](Inter|Roboto|Poppins|Cormorant Garamond|Playfair Display)['\"]" 'Banned font (generic voice / luxury cliché). Use the fonts frozen in DESIGN.md §5.'
check '(spring|bounce|elastic|backOut|anticipate)' 'Bouncy/elastic easing is banned. Use --ease-out / --ease-inout.'
check '[✨🚀🔥💎⭐🌟💫🎉]' 'Emoji/sparkle decoration is banned.'
check '(Elevate|Unleash|Indulge|signature scent|like never before|ارتقِ|ارتق ب|تجربة لا مثيل)' 'Banned marketing phrase (DESIGN.md §3 copy rules).'
check 'letter-spacing|tracking-' 'Tracking found — allowed for Latin caps only. If this element can render Arabic, remove it (tracking breaks Arabic joining). Mark the line `design-ok: latin-only` if it is Latin-only.'

if [ -n "$violations" ]; then
  {
    echo "AMORIS design guard blocked $file:"
    echo "$violations"
    echo "Fix these, or if one is a deliberate, justified exception add 'design-ok: <reason>' on that line."
  } >&2
  exit 2
fi
exit 0
