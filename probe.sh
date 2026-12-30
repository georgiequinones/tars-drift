#!/usr/bin/env bash
# Local-only probe: starts each filesystem server version on this box, records bind address,
# and checks whether a request with a foreign Host/Origin header is served. Read-only MCP calls only.
cd /workspace/tars-drift
IP=$(hostname -I | awk '{print $1}')
INIT='{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-03-26","capabilities":{},"clientInfo":{"name":"probe","version":"0"}}}'
LIST='{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"list_allowed_directories","arguments":{}}}'
call(){ curl -s -m 5 -o /tmp/tp.out -w '%{http_code}' -X POST "$1" -H 'content-type: application/json' -H 'accept: application/json, text/event-stream' "${@:3}" -d "$2"; }
for v in v29 v30; do
  port=$([ $v = v29 ] && echo 18929 || echo 18930)
  node $v/node_modules/.bin/mcp-server-filesystem --port $port --allowed-directories $PWD/allowed >/tmp/tars-$v.log 2>&1 &
  pid=$!; sleep 2
  echo "== $v (mcp-http-server $(node -p "require('./$v/node_modules/mcp-http-server/package.json').version")), started with --port only"
  echo "bind: $(ss -ltnH "sport = :$port" | awk '{print $4}' | tr '\n' ' ')"
  echo "non-loopback $IP initialize: HTTP $(call http://$IP:$port/mcp "$INIT")"
  echo "loopback, Host: rebind.attacker.test + Origin http://rebind.attacker.test, initialize: HTTP $(call http://127.0.0.1:$port/mcp "$INIT" -H 'Host: rebind.attacker.test:'$port -H 'Origin: http://rebind.attacker.test')"
  echo "  same headers, tools/call list_allowed_directories: HTTP $(call http://127.0.0.1:$port/mcp "$LIST" -H 'Host: rebind.attacker.test:'$port -H 'Origin: http://rebind.attacker.test') -> $(head -c 220 /tmp/tp.out)"
  kill $pid; wait $pid 2>/dev/null
done
