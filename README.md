# tars-drift

Local lab for the UI-TARS `mcp-http-server` issues (CVE-2026-81735, GHSA-h392-jwjc-v348), run on 2026-12-30 right after ByteDance published new npm releases:

| package | previous latest | new (2026-12-30, UTC) |
|---|---|---|
| mcp-http-server | 1.2.4 (2025-07-21) | 1.2.5 (15:16) |
| @agent-infra/mcp-server-commands | 1.2.29 | 1.2.30 (15:26) |
| @agent-infra/mcp-server-filesystem / -browser | 1.2.29 | 1.2.30 (15:32) |

## What 1.2.5 changes
The only behavioral change in `dist/startServer.mjs` is the default bind:

```diff
-    const HOST = host || '::';
+    const HOST = host || '127.0.0.1';
```

No Host or Origin validation was added. The bundled `@modelcontextprotocol/sdk` 1.15.1 `StreamableHTTPServerTransport` already supports `enableDnsRebindingProtection` + `allowedHosts`/`allowedOrigins`, but it defaults to `false` and mcp-http-server never turns it on.

## Local results (probe-output.txt)
Filesystem server, started with `--port` only, sandbox dir, read-only MCP calls, everything on this box:

- 1.2.29 (mcp-http-server 1.2.4): binds `*:port`; non-loopback interface answers `initialize` with 200.
- 1.2.30 (mcp-http-server 1.2.5): binds `127.0.0.1`; non-loopback refused.
- **Both**: request to loopback with `Host: rebind.attacker.test` and `Origin: http://rebind.attacker.test` gets 200, and `tools/call` runs. That is the precondition for DNS rebinding, so the rebinding report still applies to the new release.

## Tools
- `probe.sh`: reproduces the above against local installs (`v29/`, `v30/`).
- `tars-check.mjs`: walks `node_modules` and fingerprints each installed `mcp-http-server` by its bytes (default bind + whether any Host/Origin check exists), since the GitHub fix kept the version at 1.2.4 for months.

```
node tars-check.mjs /path/to/project
```

## Mitigation
Run these servers over stdio (no `--port`/`--host`). If you must use HTTP, update lockfiles to the 1.2.30 servers *and* front them with something that rejects foreign Host/Origin headers. Treat any host that ever ran the old servers on a reachable interface as suspect.

No external targets were probed. No exploit payloads here: the probe only calls `initialize` and `list_allowed_directories`.
