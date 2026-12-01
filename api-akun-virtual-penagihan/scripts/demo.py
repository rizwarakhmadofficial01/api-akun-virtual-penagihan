#!/usr/bin/env python3
"""Sesi demo: memanggil API yang sedang berjalan memakai curl sungguhan dan merekam hasilnya ke berkas log."""
import subprocess, json, hmac, hashlib, os, sys
B = 'http://localhost:3000'; AK = 'dev-admin-key'; PS = 'dev-provider-secret'
LOG = os.environ.get('LOGDIR', '../logs'); os.makedirs(LOG, exist_ok=True)
for f in os.listdir(LOG):
    if f.startswith('s') and f.endswith('.txt'): os.remove(os.path.join(LOG, f))

def curl(method, path, data=None, headers=()):
    cmd = ['curl', '-s', '-w', '\n%{http_code}', '-X', method, B + path, '-H', 'Content-Type: application/json']
    for h in headers: cmd += ['-H', h]
    if data is not None: cmd += ['-d', data]
    out = subprocess.run(cmd, capture_output=True, text=True).stdout
    body, code = out.rsplit('\n', 1)
    return int(code), json.loads(body)

def step(fname, method, path, data=None, headers=(), shown_headers=None):
    code, body = curl(method, path, data, headers)
    sh = shown_headers if shown_headers is not None else headers
    line = f"$ curl -s -X {method} {B}{path}" + ''.join(f" -H '{h}'" for h in sh) + (f" -d '{data}'" if data else '')
    with open(f'{LOG}/{fname}.txt', 'a') as fh:
        fh.write(line + '\n' + json.dumps(body, indent=2, ensure_ascii=False) + f'\nHTTP {code}\n\n')
    return code, body

_, c = curl('POST', '/admin/clients', json.dumps({'name': 'Toko Contoh'}), [f'x-admin-key: {AK}'])
cid, key = c['client_id'], c['api_key']
step('s1', 'POST', '/auth/token', json.dumps({'client_id': cid, 'api_key': key}))
step('s1', 'POST', '/auth/token', json.dumps({'client_id': cid, 'api_key': 'salah'}))
_, t = curl('POST', '/auth/token', json.dumps({'client_id': cid, 'api_key': key}))
auth = f"Authorization: Bearer {t['token']}"; auth_shown = 'Authorization: Bearer <token>'
_, cu = curl('POST', '/customers', json.dumps({'name': 'Budi Santoso', 'email': 'budi@example.com'}), [auth])
d = lambda amt: json.dumps({'customer_id': cu['customer_id'], 'amount': amt, 'due_date': '2026-12-31T23:59:59Z'})
_, inv = step('s2', 'POST', '/invoices', d(150000), [auth], [auth_shown])
step('s2', 'POST', '/invoices', d(0), [auth], [auth_shown])
step('s3', 'POST', '/virtual-accounts', json.dumps({'invoice_id': inv['invoice_id']}), [auth], [auth_shown])
step('s3', 'POST', '/virtual-accounts', json.dumps({'invoice_id': inv['invoice_id']}), [auth], [auth_shown])
_, st = step('s4', 'GET', f"/invoices/{inv['invoice_id']}", None, [auth], [auth_shown])
body = json.dumps({'va_number': st['va_number'], 'paid_amount': 150000, 'provider_ref': 'BANK-20261201-0001'}, separators=(',', ':'))
sig = hmac.new(PS.encode(), body.encode(), hashlib.sha256).hexdigest()
step('s5', 'POST', '/payments/callback', body, [f'x-signature: {sig}'], [f'x-signature: {sig[:12]}…'])
step('s5', 'POST', '/payments/callback', body, [f'x-signature: {sig}'], [f'x-signature: {sig[:12]}…'])
step('s6', 'GET', f"/invoices/{inv['invoice_id']}", None, [auth], [auth_shown])
step('s6', 'GET', '/reports/summary', None, [f'x-admin-key: {AK}'])
print('demo selesai')
