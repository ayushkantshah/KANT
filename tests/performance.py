"""Summarise isolated KANT measurements. Memory units are MiB."""
import json
import math
import statistics as st
import sys
from pathlib import Path


def records(path):
    text = path.read_text()
    if '[KANT] PASS' not in text or '[KANT] FAIL' in text:
        raise ValueError(f'Incomplete probe {path}')
    return [json.loads(line.split('K10B ', 1)[1]) for line in text.splitlines() if 'K10B {' in line]


def summarise(root):
    trials = [records(root / f'sample{i}.log') for i in range(1, 6)]
    table = {}
    for name in dict.fromkeys(r['name'] for r in trials[0]):
        groups = [[r for r in run if r['name'] == name] for run in trials]
        assert all(groups)
        row = {}
        for key in ('pss','rss','priv','drm','actors','cpu','sync','first','paints'):
            if any(r.get(key) is None or r[key] == 'unavailable' for g in groups for r in g):
                continue
            values = [st.median(float(r[key]) for r in g) for g in groups]
            row[key] = st.median(values)
            if key in ('pss','rss','priv','drm'):
                row['delta_' + key] = st.median(v - float(t[0][key]) for v,t in zip(values,trials))
        if name in ('disabled','warm'):
            row['long'] = {k: groups[-1][0][k] for k in ('cpu','dt','paints')}
        table[name] = row
    table['peak'] = dict(pss=st.median(max(r['pss'] for r in t) - t[0]['pss'] for t in trials),
                         rss=st.median(max(r['rss'] for r in t) - t[0]['rss'] for t in trials),
                         hwm=max(r['peak'] for t in trials for r in t))
    for name,names in [('opening',('first','reopen')),('blur',('wallpaper','live','cached')),
                       ('slides',('page',)),('transitions',('first','close','wallpaper','live',
                         'cached','page','folder','drag','reopen'))]:
        samples = [r for t in trials for r in t if r['name'] in names]
        # Bound the analysis to the first 300 ms after the first paint.
        frames = []
        for r in samples:
            elapsed = 0
            for ms in r['frames']:
                elapsed += ms
                if elapsed <= 300:
                    frames.append(ms)
        frames.sort()
        table[name] = dict(n=len(frames), avg=st.mean(frames),
            p95=frames[math.ceil(len(frames)*.95)-1], p99=frames[math.ceil(len(frames)*.99)-1],
            missed=sum(max(0,round(ms*60/1000)-1) for ms in frames))
    return table


if __name__ == '__main__':
    print(json.dumps(summarise(Path(sys.argv[1])), indent=2))
