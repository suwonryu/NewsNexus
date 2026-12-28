"""Build production variants in a temporary directory, test only loopback, then clean up."""
from contextlib import ExitStack
import json
import os
from pathlib import Path
import shutil
import socket
import subprocess
import tempfile
import time
from urllib.request import build_opener, ProxyHandler

ROOT = Path(__file__).resolve().parents[1]
STAGES = {'shadow':42178, 'internal':42176, '5':42179, '25':42177, '100':42180}
ENV = dict(os.environ, KABANG_API_ROOT='http://127.0.0.1:42182/v2/kabang',
           NEWS_EVENTS_API_ROOT='http://127.0.0.1:42182/v2/news',
           NEXT_TELEMETRY_DISABLED='1', NEXT_PUBLIC_SITE_URL='https://news.kabang.app',
           NEWS_INTERNAL_PREVIEW='true')
LOCAL = build_opener(ProxyHandler({}))


def run(folder,*args):
    subprocess.run(args,cwd=folder,env=ENV,check=True)


def stop(proc):
    if proc.poll() is None:
        proc.terminate()
        try:
            proc.wait(timeout=8)
        except subprocess.TimeoutExpired:
            proc.kill()
            proc.wait()


def start(stack,folder,port,route,*args):
    proc=subprocess.Popen(args,cwd=folder,env=ENV)
    stack.callback(stop,proc)
    for _ in range(60):
        if proc.poll() is not None:
            break
        try:
            with LOCAL.open(f'http://127.0.0.1:{port}'+route,timeout=2) as res:
                if res.status==200 and proc.poll() is None:
                    return
        except OSError:
            time.sleep(.25)
    raise RuntimeError('Failed to start isolated service on '+str(port))


def check():
    with tempfile.TemporaryDirectory(prefix='news-p5-') as work, ExitStack() as stack:
        # Refuse occupied ports before any fault injection.
        for port in [42182,*STAGES.values()]:
            with socket.socket() as probe:
                probe.setsockopt(socket.SOL_SOCKET,socket.SO_REUSEADDR,1)
                probe.bind(('127.0.0.1',port))
        start(stack,ROOT,42182,'/counts','node','tests/fixtures/news-index.cjs')
        for stage,port in STAGES.items():
            folder=Path(work)/stage
            folder.mkdir()
            for name in ('app','src','public'):
                shutil.copytree(ROOT/name,folder/name)
            for name in ('package.json','package-lock.json','tsconfig.json','next.config.mjs','middleware.ts','next-env.d.ts',
                         'tailwind.config.cjs','postcss.config.cjs','.eslintrc.json'):
                if (ROOT/name).is_file():
                    shutil.copy2(ROOT/name,folder/name)
            (folder/'node_modules').symlink_to(ROOT/'node_modules',target_is_directory=True)
            flags=json.loads((ROOT/'news-release.json').read_text())
            flags['NEWS_READ_STAGE']=stage
            (folder/'news-release.json').write_text(json.dumps(flags)+'\n')
            print('Checking NEWS_READ_STAGE='+stage,flush=True)
            run(folder,'npm','run','build')
            start(stack,folder,port,'/api/news-release','node','node_modules/next/dist/bin/next',
                  'start','-H','127.0.0.1','-p',str(port))
        run(ROOT,'node','scripts/check-news-release.mjs')
        run(ROOT,'node','scripts/check-news-index.mjs','http://127.0.0.1:42180')


if __name__=='__main__':
    check()
