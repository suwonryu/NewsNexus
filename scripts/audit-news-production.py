"""Read-only P5 smoke test. Only public GETs on the production origin, no redirects."""
import argparse
from datetime import datetime, timezone
from html.parser import HTMLParser
import json
from math import ceil
from pathlib import Path
import re
import subprocess
import sys
import xml.etree.ElementTree as ET
from urllib.parse import urlsplit

SITE = 'https://news.kabang.app'
XML = '{http://www.sitemaps.org/schemas/sitemap/0.9}'
EVENT = re.compile(r'/events/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}')
EDITION = re.compile(r'/briefings/(daily|weekly)(/\d{4}-\d{2}-\d{2})?')


class Metadata(HTMLParser):
    def __init__(self):
        super().__init__()
        self.fields = {'canonical': [], 'og:url': [], 'robots': []}
        self.graphs = []
        self.script = False
        self.events = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'a' and EVENT.fullmatch(attrs.get('href') or ''):
            self.events.append(attrs['href'])
        if tag == 'link' and attrs.get('rel') == 'canonical':
            self.fields['canonical'].append(attrs.get('href'))
        if tag == 'meta':
            key = attrs.get('name') or attrs.get('property')
            if key in ('og:url', 'robots'):
                self.fields[key].append(attrs.get('content'))
        if tag == 'script':
            self.script = attrs.get('type') == 'application/ld+json'

    def handle_data(self, data):
        if self.script:
            self.graphs.extend(json.loads(data).get('@graph', []))

    def handle_endtag(self, tag):
        if tag == 'script':
            self.script = False


def require(ok, message):
    if not ok:
        raise ValueError(message)


def read(path, timings):
    require(path.startswith('/') and not path.startswith('//'), 'Invalid path')
    result = subprocess.run(['curl', '-q', '-sS', '--compressed', '--max-time', '20',
                             '--max-filesize', '16000000', '-w', '\\n%{http_code} %{time_total}',
                             SITE+path], capture_output=True, check=True)
    body, info = result.stdout.rsplit(b'\n', 1)
    code, elapsed = info.decode().split()
    timings.setdefault(path, []).append(round(float(elapsed)*1000))
    require(code == '200', f'{path} HTTP {code}')
    return body.decode('utf-8')


def locations(xml, root, tag):
    tree = ET.fromstring(xml)
    require(tree.tag == XML+root, 'Invalid XML root')
    result = []
    for item in tree.findall(XML+tag):
        value = item.findtext(XML+'loc', '')
        url = urlsplit(value)
        require(value == SITE+url.path and url.path.startswith('/'), 'Unexpected site URL')
        result.append(url.path)
    require(len(set(result)) == len(result), 'Duplicate locations in '+root)
    return result


def verify(html, path, index):
    data = Metadata()
    data.feed(html)
    data.close()
    for key in ('canonical', 'og:url'):
        require(data.fields[key] == [SITE+path], f'{path} {key} mismatch')
    require(data.fields['robots'] == [('index' if index else 'noindex')+', follow'], path+' robots')
    pages = [g for g in data.graphs if g.get('url') == SITE+path]
    require(len(pages) == 1, path+' JSON-LD page')
    content = pages[0].get('mainEntity', {})
    require(content.get('@type') == ('Article' if EVENT.fullmatch(path) else 'ItemList'), path+' mainEntity')
    require(any(g.get('@type') == 'BreadcrumbList' and g.get('@id') == SITE+path+'#breadcrumb'
                for g in data.graphs), path+' breadcrumb')
    return data


def p95(values):
    return sorted(values)[ceil(len(values)*.95)-1]


def audit(args):
    times = {}
    flags = json.loads(read('/api/news-release', times))
    if not args.baseline_only:
        require(flags.get('stage') == '100', 'Full rollout required')
    require(all(flags.get(k) is True for k in ('events','editions','indexing','sitemap')), 'Check release flags')
    require('Sitemap: '+SITE+'/sitemap.xml' in read('/robots.txt', times), 'Missing sitemap directive')
    index = locations(read('/sitemap.xml', times), 'sitemapindex', 'sitemap')
    require('/sitemap/0' in index, 'Legacy sitemap missing')
    shards = [s for s in index if s.startswith('/sitemap/general-')]
    published = set()
    for shard in shards:
        require(re.fullmatch(r'/sitemap/general-((events|daily|weekly)-\d{4}-\d\d-\d+|archive-(daily|weekly))',shard),
                'Unknown shard '+shard)
        paths = locations(read(shard, times), 'urlset', 'url')
        require(0 < len(paths) <= 500, 'Unexpected shard size '+shard)
        for path in paths:
            require(EVENT.fullmatch(path) or EDITION.fullmatch(path), 'Unexpected page '+path)
            require(path not in published, 'Duplicate canonical '+path)
            published.add(path)
    require(len(published) <= args.limit, 'Raise --limit to audit all '+str(len(published))+' URLs')
    for path in sorted(published):
        verify(read(path,times),path,True)
    sampled = []
    if not args.baseline_only:
        current = locations(read('/sitemap-current.xml', times), 'urlset', 'url')
        require('/' in current and len(current) <= 26, 'Unexpected current sitemap')
        for path in current:
            if path == '/events' or path in published:
                continue
            require(path in ('/', '/about', '/archive'), 'Unexpected current URL '+path)
            html = read(path, times)
            head = html.split('</head>')[0]
            require('name="robots" content="index, follow"' in head, path+' robots missing from head')
            require('rel="canonical" href="'+SITE+path+'"' in head or
                    (path == '/' and 'rel="canonical" href="'+SITE+'"' in head), path+' canonical')
            require('<h1' in html.split('<div hidden id=')[0],path+' missing server heading')
        listing = read('/events',times)
        if 'application/ld+json' in listing:
            feed = verify(listing,'/events','/events' in current)
            sampled = [p for p in dict.fromkeys(feed.events) if p not in published][:3]
            for path in sampled:
                verify(read(path,times),path,False)
        else:
            require('아직 공개된 사건이 없습니다.' in listing,'Missing event collection')
    # Sampling is sequential so one audit never floods the live application.
    for path in ['/', '/archive', '/explore', '/sitemap/0','/events','/briefings/daily','/briefings/weekly']:
        for _ in range(args.samples):
            read(path,times)
    summary = {p:p95(values) for p,values in times.items() if len(values)>=args.samples}
    report = dict(timestamp=datetime.now(timezone.utc).isoformat(),release=flags['release'],
                  shards=len(shards),events=sum(p.startswith('/events/') for p in published),
                  briefings=sum(p.startswith('/briefings/') for p in published),requests=sum(map(len,times.values())),
                  noindexEventsChecked=len(sampled),samples=args.samples,baselineOnly=args.baseline_only,p95ms=summary)
    print(json.dumps(report,ensure_ascii=False,indent=2))
    if args.baseline:
        baseline = json.loads(args.baseline.read_text())
        require(args.samples >= 20 and baseline['samples'] == args.samples,'Use at least 20 matching samples')
        slower = [p for p,v in summary.items() if p in baseline['p95ms'] and v > baseline['p95ms'][p]*1.2]
        require(not slower, 'p95 exceeded baseline by 20%: '+str(slower))


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--limit',type=int,default=100)
    parser.add_argument('--samples',type=int,choices=range(1,31),default=1,metavar='1..30')
    mode=parser.add_mutually_exclusive_group()
    mode.add_argument('--baseline',type=Path)
    mode.add_argument('--baseline-only',action='store_true',help='Measure the previous release before the event listing receives metadata')
    try:
        audit(parser.parse_args())
    except (ValueError, OSError, ET.ParseError, subprocess.CalledProcessError) as exc:
        sys.exit('P5 audit failed: '+str(exc))
