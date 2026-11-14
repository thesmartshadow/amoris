#!/usr/bin/env python3
"""Summarise a Chrome DevTools trace: main-thread long tasks (>50ms), CLS, JS transferred.

Usage: python3 -I scripts/perf/trace_summary.py trace.json.gz [--from-ms N]
"""
import gzip, json, sys

path = sys.argv[1]
opener = gzip.open if path.endswith('.gz') else open
with opener(path, 'rt') as f:
    data = json.load(f)
events = data['traceEvents'] if isinstance(data, dict) else data

# renderer main thread = the thread that runs the most RunTask for the page's frame
main = {}
for e in events:
    if e.get('name') == 'thread_name' and e.get('args', {}).get('name') == 'CrRendererMain':
        main[(e['pid'], e['tid'])] = 0
for e in events:
    k = (e.get('pid'), e.get('tid'))
    if k in main and e.get('name') == 'RunTask':
        main[k] += 1
pid, tid = max(main, key=main.get)

nav = min(e['ts'] for e in events if e.get('name') == 'navigationStart' or e.get('name') == 'TracingStartedInBrowser')
tasks = [e for e in events if (e.get('pid'), e.get('tid')) == (pid, tid) and e.get('name') == 'RunTask' and e.get('dur', 0) > 50_000]
cls = sum(e['args']['data'].get('weighted_score_delta', 0) for e in events if e.get('name') == 'LayoutShift' and not e['args']['data'].get('had_recent_input'))
js = {}
for e in events:
    if e.get('name') == 'ResourceSendRequest':
        d = e['args']['data']; js.setdefault(d['requestId'], {'url': d['url']})
    if e.get('name') == 'ResourceFinish':
        d = e['args']['data']
        if d['requestId'] in js: js[d['requestId']]['bytes'] = d.get('encodedDataLength', 0)
js_bytes = sum(v.get('bytes', 0) for v in js.values() if v['url'].split('?')[0].endswith(('.js', '.tsx', '.ts')))
print(f'long tasks >50ms: {len(tasks)}' + ''.join(f'\n  {round((t["ts"]-nav)/1000)}ms +{round(t["dur"]/1000)}ms' for t in tasks))
print(f'CLS (no recent input): {cls:.4f}')
print(f'JS transferred: {js_bytes/1024:.1f} KB over {sum(1 for v in js.values() if v["url"].split("?")[0].endswith((".js",".tsx",".ts")))} requests')
