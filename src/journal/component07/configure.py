"""Assign a public endpoint to a freshly-built 07 package. No secrets go in this file."""
import argparse, hashlib, json, re, urllib.parse, zipfile
from pathlib import Path

PREFIX='HunterPie-RIFTBOUND-07/'
SITE='https://jolly-oasis-9ppt.here.now'
def origin(s, path=False):
    u=urllib.parse.urlsplit(s)
    if not (u.hostname and u.netloc == (u.hostname + (':'+str(u.port) if u.port else ''))
            and u.scheme in ('https','http') and not u.query and not u.fragment
            and s == u.scheme+'://'+u.netloc+u.path and
            (not u.path or (path and all(re.fullmatch(r'[a-zA-Z0-9_-][a-zA-Z0-9_.-]*',p) for p in u.path[1:].split('/'))))):
        raise ValueError('Expected a canonical site origin or HTTPS relay base with optional path')
    if u.scheme=='http' and u.hostname!='127.0.0.1':
        raise ValueError('Only loopback tests may use HTTP')
    return u.scheme
def write(files, dest, site, relay):
    site,relay=site.rstrip('/'),relay.rstrip('/')
    scheme=origin(site)
    if scheme=='https' and site!=SITE:
        raise ValueError('Unexpected production website')
    if relay and origin(relay,True)!=scheme: raise ValueError('Do not mix deployment and loopback addresses')
    if dest.exists(): raise FileExistsError('Use a new output filename')
    files['RIFTBOUND-07.json']=(json.dumps(dict(site=site,relay=relay),indent=2)+'\n').encode()
    files.pop('SHA256SUMS.txt',None)
    files.pop('尚未配置中转.txt',None)
    if not relay: files['尚未配置中转.txt']='此构建供开发测试，未配置中转，自动同步与首次配对均未启用。请勿作为正式下载发布。\r\n'.encode('utf-8-sig')
    files['SHA256SUMS.txt']=''.join(hashlib.sha256(v).hexdigest()+'  '+p+'\n' for p,v in sorted(files.items())).encode()
    with zipfile.ZipFile(dest,'x',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
        for name,body in files.items():
            if not name or name.startswith('/') or ':' in name or '\\' in name or '..' in name.split('/'):raise ValueError(name)
            z.writestr(PREFIX+name,body)
    with zipfile.ZipFile(dest) as z:
        assert z.testzip() is None and len(z.namelist())==len(files)
        assert all(z.read(PREFIX+p)==v for p,v in files.items())
    digest=hashlib.sha256(dest.read_bytes()).hexdigest()
    dest.with_name(dest.name+'.sha256').write_text(digest+'  '+dest.name+'\n')
    print('ZIP verified',len(files),'files,',dest.stat().st_size,'bytes, SHA256',digest)
    print('Sync',relay or 'disabled','Site',site)
if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('input',type=Path)
    p.add_argument('output',type=Path)
    p.add_argument('--site',default=SITE)
    p.add_argument('--relay',required=True)
    args=p.parse_args()
    with zipfile.ZipFile(args.input) as z:
        if not all(x.startswith(PREFIX) for x in z.namelist()):raise ValueError('Unexpected package')
        files={x[len(PREFIX):]:z.read(x) for x in z.namelist()}
    write(files,args.output,args.site,args.relay)
