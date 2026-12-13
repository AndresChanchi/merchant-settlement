"""Run on the operator's Preprod host after building the repository."""
import fcntl
import getpass
import os
from pathlib import Path
import subprocess
import sys

def require(ok,message):
    if not ok:
        raise SystemExit(message)

def main():
    require(sys.argv[1:] in (['address'],['serve']), 'Choose address or serve')
    mode=sys.argv[1]
    require(sys.stdin.isatty(),'Use a private interactive terminal')
    state=Path(os.environ.get('SPONSOR_STATE_DIR',Path.home()/'.merchant-preprod-relay')).resolve()
    state.mkdir(mode=0o700,exist_ok=True)
    require(state.stat().st_uid==os.getuid() and state.stat().st_mode & 0o077==0,'Use a private directory with mode 700')
    with (state/'relay.lock').open('a') as lock:
        fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
        create=not (state/'operator.aes').exists()
        require(not create or (mode=='address' and not list(state.glob('journal*'))),'Run address first or restore the operator backup')
        if mode=='serve':
            require(os.environ.get('SPONSOR_ORIGIN','').startswith('https://') and os.environ.get('SPONSOR_POOL'),'Set SPONSOR_ORIGIN and SPONSOR_POOL')
        password=getpass.getpass('New relay password (16+ characters): ' if create else 'Relay password: ')
        require(len(password)>=16 and len(password.encode())<=256,'Use 16–256 bytes with at least 16 characters')
        if create:
            require(password==getpass.getpass('Confirm password: '),'Passwords differ')
        env=dict(os.environ,MS_REMOTE='yes',MS_INIT='yes' if create else 'no',SPONSOR_PREFLIGHT='1',SPONSOR_STATE_DIR=str(state))
        command=['mise','exec','--','node','--import','./scripts/role-demo/resolver.mjs','scripts/sponsor/server.mjs','init' if mode=='address' else 'serve']
        subprocess.run(command,cwd=Path(__file__).resolve().parents[2],env=env,input=password+'\n',text=True,pass_fds=(lock.fileno(),),check=True)

if __name__=='__main__':
    main()
