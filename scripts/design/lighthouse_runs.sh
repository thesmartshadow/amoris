#!/usr/bin/env bash
# P08: Lighthouse 12.8.2 mobile (default simulated slow 4G + 4× CPU) on the host's headed
# Chrome (real GPU, as in P05), RUNS per page, medians of the score and its metrics.
#   scripts/design/lighthouse_runs.sh <label> [runs] [paths...]
# JSON reports: docs/design/perf/$PHASE/lighthouse/<label>/ (PHASE default p08); summary printed.
# CATEGORIES (default performance) adds e.g. accessibility,best-practices,seo (P09).
set -euo pipefail
cd "$(dirname "$0")/../.."
label="$1"; runs="${2:-3}"; shift || true; shift || true
paths=("$@"); [[ ${#paths[@]} -eq 0 ]] && paths=(/ar /ar/collections/men /ar/collections/women)
phase="${PHASE:-p08}"; categories="${CATEGORIES:-performance}"
out="docs/design/perf/$phase/lighthouse/$label"; mkdir -p "$out"
for i in $(seq 1 "$runs"); do
  for p in "${paths[@]}"; do
    name="$(echo "$p" | tr '/' '_' | sed 's/^_//')-$i"
    CHROME_PATH=/usr/bin/google-chrome npx -y lighthouse@12.8.2 "http://localhost:8080$p" \
      --only-categories="$categories" --form-factor=mobile --output=json --output-path="$out/$name.json" \
      --chrome-flags="--ignore-gpu-blocklist --enable-gpu-rasterization --disable-backgrounding-occluded-windows --disable-renderer-backgrounding --window-size=500,1000" \
      --quiet >/dev/null 2>&1 || echo "run failed: $p $i" >&2
  done
done
python3 - "$out" <<'PY'
import json,sys,glob,os,statistics as st,collections
out=sys.argv[1]; rows=collections.defaultdict(list)
for f in sorted(glob.glob(out+'/*.json')):
    d=json.load(open(f)); p=os.path.basename(f).rsplit('-',1)[0]
    if d['categories']['performance']['score'] is None: print('skipped (no score):', f); continue
    a=d['audits']; m=lambda k:a[k]['numericValue']
    c=d['categories']; cs=' '.join(f"{k[:4]} {round((v['score'] or 0)*100)}" for k,v in c.items() if k!='performance')
    rows[p].append(dict(cats=cs,score=round(c['performance']['score']*100),fcp=m('first-contentful-paint'),lcp=m('largest-contentful-paint'),si=m('speed-index'),tbt=m('total-blocking-time'),cls=m('cumulative-layout-shift'),
        s_fcp=a['first-contentful-paint']['score'],s_lcp=a['largest-contentful-paint']['score'],s_si=a['speed-index']['score'],s_tbt=a['total-blocking-time']['score'],s_cls=a['cumulative-layout-shift']['score']))
for p,rs in rows.items():
    med=lambda k: st.median(r[k] for r in rs)
    print(f"{p:24} perf {med('score'):.0f} ({' '.join(str(r['score']) for r in rs)}) | FCP {med('fcp')/1000:.2f}s ({med('s_fcp'):.2f}) LCP {med('lcp')/1000:.2f}s ({med('s_lcp'):.2f}) SI {med('si')/1000:.2f}s ({med('s_si'):.2f}) TBT {med('tbt'):.0f}ms ({med('s_tbt'):.2f}) CLS {med('cls'):.3f} ({med('s_cls'):.2f}) | {' / '.join(sorted(set(r['cats'] for r in rs)))}")
PY
