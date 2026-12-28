"""Prepare a scoped production release. No network deployment without --apply."""
import argparse
import json
import hashlib
import socket
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import time
import urllib.request
import zipfile

ROOT = Path(__file__).resolve().parents[1]
BOT = Path(os.getenv('SUWON_BOT_DIR', Path.home()/'IdeaProjects/suwon_bot')).resolve()
FRONT = """package.json package-lock.json src/components/events/EventFeed.tsx scripts/release-news.py app/api/home/route.ts app/explore/page.tsx app/page.tsx app/sitemap.xml/route.ts
app/sitemap/[id]/route.ts app/briefings/[period]/page.tsx app/briefings/[period]/[date]/page.tsx
app/robots.ts app/sitemap-current.xml/route.ts app/explore/loading.tsx app/layout.tsx app/events/page.tsx app/briefing/[date]/page.tsx
src/lib/newsRoutes.ts src/lib/newsSnapshot.ts src/services/newsPages.ts
tests/news-p5.test.cjs scripts/audit-news-production.py scripts/check-news-p5.py
app/events/[id]/page.tsx middleware.ts next.config.mjs vercel.json news-release.json
src/components/SiteHeader.tsx src/components/home/NewsHome.tsx src/components/EditionViews.tsx
src/components/events/EventSources.tsx src/components/events/EventTimeline.tsx
src/lib/siteUrl.ts src/lib/newsRelease.ts src/lib/newsSeo.ts src/services/home.ts src/services/editions.ts
src/services/events.ts src/services/newsDiscovery.ts src/services/publicUrls.ts src/types/event.ts
tests/menu-navigation.test.cjs tests/editions.test.cjs tests/event-detail.test.cjs tests/news-seo.test.cjs
tests/fixtures/news-index.cjs scripts/check-news-index.mjs scripts/check-news-release.mjs
app/api/news-release/route.ts""".split()
FLAGS = dict(NEWS_EVENTS_ENABLED='true', NEWS_EDITIONS_ENABLED='true', NEWS_READ_STAGE='100',
             NEWS_INDEX_ENABLED='true', NEWS_SITEMAP_ENABLED='true')
SQL = ['create_news_'+name+'_v1.sql' for name in ('ingest','event','evidence','edition')]

def run(cwd,*args,capture=False,env=None):
    return subprocess.run(args,cwd=cwd,check=True,env=env,text=True,
                          stdout=subprocess.PIPE if capture else None).stdout

def git(repo,*args):
    return run(repo,'git',*args,capture=True).strip()

def overlay(repo,dst,files):
    for rel in files:
        src=repo/rel
        if not src.is_file() or src.is_symlink() or not src.resolve().is_relative_to(repo):
            raise SystemExit('Invalid source: '+rel)
        (dst/rel).parent.mkdir(parents=True,exist_ok=True)
        shutil.copy2(src,dst/rel)

def snapshot(repo,dst,paths):
    dst.mkdir()
    archive=dst.with_suffix('.tar')
    run(repo,'git','archive','-o',archive,'HEAD','--',*paths)
    run(dst,'tar','-xf',archive)

def prepare(tmp):
    b=tmp/'bot'
    f=tmp/'site'
    snapshot(BOT,b,['gradle','gradlew','build.gradle','settings.gradle','src'])
    files=git(BOT,'ls-files','--cached','--others','--exclude-standard','--','src').splitlines()
    include=('cron/CronJob.java','service/agit/AgitService.java','service/krx/DateUtils.java',
             'service/openai/PhotoService.java','service/telegram/TelegramBotService.java',
             'service/weather/OBSWeatherService.java','service/news/','service/analysis/','service/nn/','service/agit/KabangNewsService',
             'service/openai/OpenAIChatService','service/openai/NewsDecisionsClient',
             'service/openai/UrlSummarizationService','service/openai/EventOpenAi',
             'jpa/analysis/','jpa/KabangNews','controller/News')
    overlay(BOT,b,[p for p in files if p.endswith('.java') and '/app/kabang/oracle/' in p
                   and p.split('/app/kabang/oracle/')[1].startswith(include)])
    overlay(BOT,b,['src/main/resources/sql/'+s for s in SQL+['upgrade_news_analysis_write_safety.sql']]+['scripts/news/regression.sh'])
    run(b,'git','init','-q')
    run(b,'git','-c','user.name=News','-c','user.email=build@localhost','commit','-q','--allow-empty','-m','isolated build')
    snapshot(ROOT,f,[])
    overlay(ROOT,f,FRONT)
    digest=hashlib.sha256()
    for path in FRONT:
        if path!='news-release.json':
            digest.update((f/path).read_bytes())
    flags=dict(FLAGS,NEWS_RELEASE_ID=digest.hexdigest()[:20])
    (f/'news-release.json').write_text(json.dumps(flags,indent=2)+'\n')
    print('1/4  백엔드 회귀 검사 및 JAR 빌드',flush=True)
    env=os.environ.copy()
    for key in ['RUN_LIVE_NEWS_DECISIONS','P1_FIXTURE_PORT','P1_FIXTURE_PASSWORD']:
        env.pop(key,None)
    run(b,'sh','scripts/news/regression.sh','bootJar',env=env)
    jar=b/'build/libs/app.jar'
    with zipfile.ZipFile(jar) as z:
        for s in SQL:
            z.getinfo('BOOT-INF/classes/sql/'+s)
    print('2/4  배포할 프런트 사본 테스트 및 빌드',flush=True)
    for key in FLAGS: env.pop(key,None)
    env.update(KABANG_API_ROOT='http://127.0.0.1:1/v2/kabang',
               NEWS_EVENTS_API_ROOT='http://127.0.0.1:1/v2/news',NEXT_TELEMETRY_DISABLED='1')
    if (ROOT/'node_modules').exists():
        (f/'node_modules').symlink_to(ROOT/'node_modules',target_is_directory=True)
    else:
        run(f,'npm','ci',env=env)
    for cmd in [('test',),('run','lint'),('run','build')]:
        run(f,'npm',*cmd,env=env)
    # Verify what Next actually compiled using only a loopback server.
    with socket.socket() as sock:
        sock.bind(('127.0.0.1',0))
        port=sock.getsockname()[1]
    proc=subprocess.Popen(['node','node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p',str(port)],cwd=f,env=env)
    try:
        for _ in range(40):
            try:
                with urllib.request.urlopen(f'http://127.0.0.1:{port}/api/news-release',timeout=2) as response:
                    if not healthy(json.load(response),flags['NEWS_RELEASE_ID']):
                        raise SystemExit('배포 설정이 빌드 결과와 일치하지 않습니다.')
                break
            except OSError:
                time.sleep(.25)
        else:
            raise SystemExit('프런트 기동 확인 실패')
    finally:
        proc.terminate()
        proc.wait(timeout=10)
    return b,f,jar

def db_checks(b, tmp):
    import re
    checks=[]
    for name in SQL:
        source=(b/'src/main/resources/sql'/name).read_text()
        for table,body in re.findall(r'CREATE TABLE IF NOT EXISTS (\w+) \((.*?)\) ENGINE=',source,re.S):
            columns=re.findall(r'(?:^|,)\s*(\w+)\s+(?:VARCHAR|CHAR|TEXT|MEDIUMTEXT|BIGINT|INT|BOOLEAN|DECIMAL|DOUBLE|FLOAT|DATE)\b',body)
            if not columns:
                raise SystemExit('Unknown table layout: '+table)
            checks.append('SELECT '+','.join(columns)+' FROM '+table+' LIMIT 0;')
    if len(checks)!=28:
        raise SystemExit('Review migration inventory')
    path=tmp/'check.sql'
    path.write_text('\n'.join(checks)+'\n')
    return path

def deploy(b,jar,check):
    import re
    settings=(BOT/'build.gradle').read_text().split('oracleServer {',1)[1].split('}',1)[0]
    def setting(key):
        return re.search(r'(?m)^\s*'+key+r"\s*=\s*'?([\w.-]+)",settings).group(1)
    target=setting('user')+'@'+setting('host')
    options=['-o','BatchMode=yes','-o','StrictHostKeyChecking=yes','-o','ConnectTimeout=10',
             '-o','IdentitiesOnly=yes','-i',str(BOT/'priv.key')]
    ssh=['ssh',*options,'-p',setting('port'),target]
    remote=run(BOT,*ssh,'umask 077; mkdir -p .news-releases && mktemp -d .news-releases/run.XXXXXXXX',capture=True).strip()
    if not re.fullmatch(r'\.news-releases/run\.[a-zA-Z0-9]{8}',remote):
        raise SystemExit('Unexpected release directory')
    files=[jar,check,BOT/'scripts/news/install-release.sh',BOT/'scripts/news/preflight.sql',
           *[b/'src/main/resources/sql'/name for name in SQL+['upgrade_news_analysis_write_safety.sql']]]
    run(BOT,'scp',*options,'-P',setting('port'),*files,target+':'+remote+'/')
    mode='NEWS_DB_MODE=stock-local ' if os.getenv('NEWS_DB_MODE')=='stock-local' else ''
    run(BOT,*ssh,'cd '+remote+' && '+mode+'bash install-release.sh')

def healthy(state,release):
    return state.get('release')==release and all(state.get(k) is True for k in ('events','editions','indexing','sitemap'))

def verify(release):
    import xml.etree.ElementTree as ET
    for _ in range(60):
        try:
            with urllib.request.urlopen('https://news.kabang.app/api/news-release',timeout=10) as res:
                state=json.load(res)
            if healthy(state,release):
                with urllib.request.urlopen('https://news.kabang.app/sitemap.xml',timeout=10) as res:
                    root=ET.parse(res).getroot()
                if root.tag.endswith('}sitemapindex') and len(root):
                    print('프런트 공개 설정과 XML 응답 확인 완료')
                    return
        except (OSError,ValueError,ET.ParseError):
            pass
        time.sleep(10)
    raise SystemExit('GitHub push 완료. 자동 배포 또는 공개 설정 확인 실패. 배포 로그를 확인하세요.')

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--apply',action='store_true',help='Deploy backend, push master and verify production')
    args=parser.parse_args()
    if args.apply:
        if not (BOT/'priv.key').is_file():
            raise SystemExit('기존 SSH 키를 찾지 못했습니다.')
        if git(ROOT,'branch','--show-current')!='master' or git(ROOT,'diff','--cached','--name-only'):
            raise SystemExit('master 브랜치와 빈 스테이징 영역이 필요합니다.')
        head=git(ROOT,'rev-parse','HEAD')
        if git(ROOT,'ls-remote','origin','refs/heads/master').split()[0]!=head:
            raise SystemExit('origin/master와 로컬 HEAD가 다릅니다. 동기화 후 다시 실행하세요.')
        run(ROOT,'git','push','--dry-run','origin','HEAD:refs/heads/master')
    with tempfile.TemporaryDirectory(prefix='news-release-') as directory:
        tmp=Path(directory)
        b,f,jar=prepare(tmp)
        check=db_checks(b,tmp)
        run(BOT,'bash','-n','scripts/news/install-release.sh')
        if not args.apply:
            print('점검 성공. 운영 변경 없음. 실제 적용은 npm run news:deploy')
            return
        print('3/4  서버 백업, 신규 테이블 설치 및 백엔드 전환',flush=True)
        deploy(b,jar,check)
        print('4/4  GitHub master 푸시 및 공개 상태 확인',flush=True)
        if git(ROOT,'rev-parse','HEAD')!=head or git(ROOT,'diff','--cached','--name-only'):
            raise SystemExit('작업 중 Git 상태가 바뀌어 푸시를 중단했습니다. 백엔드는 적용됐습니다.')
        for path in FRONT:
            if path!='news-release.json' and (ROOT/path).read_bytes()!=(f/path).read_bytes():
                raise SystemExit('검증 이후 변경된 파일이 있습니다. 백엔드는 적용됐습니다. '+path)
        shutil.copyfile(f/'news-release.json',ROOT/'news-release.json')
        run(ROOT,'git','--literal-pathspecs','add','--',*FRONT)
        if git(ROOT,'diff','--cached','--name-only'):
            run(ROOT,'git','--literal-pathspecs','commit','--only','-m','Release verified news events, briefings and sitemap','--',*FRONT)
        run(ROOT,'git','push','origin','HEAD:refs/heads/master')
        verify(json.loads((f/'news-release.json').read_text())['NEWS_RELEASE_ID'])

if __name__=='__main__':
    main()
