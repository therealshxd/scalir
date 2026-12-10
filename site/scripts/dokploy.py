#!/usr/bin/env python3
"""Dokploy API helper for Claude Code.

Usage:
  dokploy.py get  <endpoint> [query]      e.g. get application.one applicationId=abc
  dokploy.py post <endpoint> '<json>'     e.g. post application.stop '{"applicationId":"abc"}'
  dokploy.py set-env <applicationId> KEY=VALUE ...   changes only those variables

Reads DOKPLOY_URL and the API key from ~/.config/dokploy/credentials.env.
Secret values in responses (env, passwords, tokens, keys) are replaced with
"[hidden]" so they never appear in a terminal or transcript.

{{NAME}} in a post body or a set-env value is replaced with NAME from the
~/.config/dokploy/*-secrets.env files, so secrets never appear in a command.
"""
import json
import os
import re
import sys
import urllib.error
import urllib.parse
import urllib.request

SECRET_KEYS = re.compile(r'(env|password|secret|token|key|buildArgs|buildSecrets)$', re.I)


def load_credentials():
    path = os.path.expanduser('~/.config/dokploy/credentials.env')
    cred = {}
    for line in open(path):
        line = line.strip()
        if line and not line.startswith('#') and '=' in line:
            k, v = line.split('=', 1)
            cred[k] = v
    api_key = cred.get('DOKPLOY_API_KEY') or next(v for k, v in cred.items() if 'KEY' in k)
    return cred['DOKPLOY_URL'].rstrip('/'), api_key


def fill_secrets(text):
    """Replaces {{NAME}} with NAME from the *-secrets.env files next to this script."""
    if '{{' not in text:
        return text
    folder = os.path.expanduser('~/.config/dokploy')
    secrets = {}
    for name in sorted(os.listdir(folder)):
        if name.endswith('-secrets.env'):
            for line in open(os.path.join(folder, name)):
                line = line.strip()
                if line and not line.startswith('#') and '=' in line:
                    k, v = line.split('=', 1)
                    secrets[k] = v

    def lookup(match):
        if match.group(1) not in secrets:
            sys.exit(f'Unknown secret {match.group(1)}')
        return secrets[match.group(1)]

    return re.sub(r'\{\{([A-Z0-9_]+)\}\}', lookup, text)


def redact(value, key=''):
    if isinstance(value, dict):
        return {k: redact(v, k) for k, v in value.items()}
    if isinstance(value, list):
        return [redact(v, key) for v in value]
    if key and SECRET_KEYS.search(key) and isinstance(value, str) and value:
        if key.lower() == 'env':
            # Keep variable names, hide values
            return '\n'.join(l.split('=', 1)[0] + '=[hidden]' for l in value.splitlines() if l.strip())
        return '[hidden]'
    return value


def request(base, api_key, endpoint, body=None, query=''):
    req = urllib.request.Request(
        f'{base}/api/{endpoint}{query}',
        method='POST' if body is not None else 'GET',
        data=json.dumps(body).encode() if body is not None else None,
        headers={'x-api-key': api_key, 'Content-Type': 'application/json'},
    )
    with urllib.request.urlopen(req, timeout=120) as r:
        return json.loads(r.read() or b'null')


def set_env(base, api_key, app_id, assignments):
    """Changes only the named variables of an application's environment."""
    app = request(base, api_key, 'application.one', query=f'?applicationId={app_id}')
    changes = dict(fill_secrets(a).split('=', 1) for a in assignments)
    lines = [l for l in (app.get('env') or '').splitlines() if l.strip()]
    names = [l.split('=', 1)[0] for l in lines]
    lines = [f'{n}={changes[n]}' if n in changes else l for n, l in zip(names, lines)]
    lines += [f'{n}={v}' for n, v in changes.items() if n not in names]
    request(base, api_key, 'application.saveEnvironment', {
        'applicationId': app_id,
        'env': '\n'.join(lines),
        'buildArgs': app.get('buildArgs') or '',
        'buildSecrets': app.get('buildSecrets') or '',
        'createEnvFile': bool(app.get('createEnvFile')),
    })
    print(f"{app['name']}: set {', '.join(changes)}; variables now: {', '.join(l.split('=', 1)[0] for l in lines)}")


def main():
    if len(sys.argv) >= 4 and sys.argv[1] == 'set-env':
        base, api_key = load_credentials()
        set_env(base, api_key, sys.argv[2], sys.argv[3:])
        return
    if len(sys.argv) < 3 or sys.argv[1] not in ('get', 'post'):
        sys.exit(__doc__)
    method, endpoint = sys.argv[1], sys.argv[2]
    base, api_key = load_credentials()
    url = f'{base}/api/{endpoint}'
    data = None
    if method == 'get' and len(sys.argv) > 3:
        url += '?' + urllib.parse.urlencode(dict(a.split('=', 1) for a in sys.argv[3:]))
    if method == 'post':
        data = fill_secrets(sys.argv[3] if len(sys.argv) > 3 else '{}').encode()
        json.loads(data)  # fail early on bad JSON
    req = urllib.request.Request(
        url,
        method=method.upper(),
        data=data,
        headers={'x-api-key': api_key, 'Content-Type': 'application/json'},
    )
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            body = r.read()
    except urllib.error.HTTPError as e:
        print(f'HTTP {e.code}: {e.read()[:500].decode(errors="replace")}', file=sys.stderr)
        sys.exit(1)
    try:
        print(json.dumps(redact(json.loads(body or b'null')), indent=1))
    except json.JSONDecodeError:
        print(body.decode(errors='replace')[:2000])


if __name__ == '__main__':
    main()
