# MCP-to-HTTP Error Mapping

There is no canonical MCP-to-HTTP status mapping. This document recommends mappings for an MCP-to-REST adapter or API gateway.

## 1. JSON-RPC protocol errors

| MCP / JSON-RPC error | Code | HTTP equivalent |
|---|---|---|
| Parse error | `-32700` | `400 Bad Request` |
| Invalid request | `-32600` | `400 Bad Request` |
| Method not found | `-32601` | `404 Not Found` |
| Invalid params | `-32602` | `400 Bad Request` |
| Internal error | `-32603` | `500 Internal Server Error` |
| Server-defined error | `-32099` to `-32000` | Depends on semantics |

For `-32602`, consider `422 Unprocessable Content` when the arguments are syntactically valid but fail semantic validation.

## 2. Tool execution errors (`isError: true`)

MCP does not standardize application-level error codes for tool execution failures. The following is a suggested taxonomy.

| Tool error category | HTTP status | Retryable? |
|---|---|---|
| `INVALID_ARGUMENT` | `400 Bad Request` | No |
| `UNAUTHENTICATED` | `401 Unauthorized` | After authentication |
| `PERMISSION_DENIED` | `403 Forbidden` | No |
| `NOT_FOUND` | `404 Not Found` | No |
| `METHOD_NOT_ALLOWED` | `405 Method Not Allowed` | No |
| `CONFLICT` | `409 Conflict` | After resolving conflict |
| `PRECONDITION_FAILED` | `412 Precondition Failed` | After state refresh |
| `UNPROCESSABLE_ENTITY` | `422 Unprocessable Content` | After changing input |
| `RATE_LIMITED` | `429 Too Many Requests` | After delay |
| `CANCELLED` | `499 Client Closed Request` (nonstandard) | Depends |
| `INTERNAL_ERROR` | `500 Internal Server Error` | Maybe |
| `NOT_IMPLEMENTED` | `501 Not Implemented` | No |
| `BAD_GATEWAY` | `502 Bad Gateway` | Maybe |
| `UNAVAILABLE` | `503 Service Unavailable` | Yes |
| `TIMEOUT` | `504 Gateway Timeout` | Yes |

## 3. Recommended unified error format

For tool execution errors, return a consistent `structuredContent` object:

```json
{
  "isError": true,
  "content": [
    {
      "type": "text",
      "text": "Customer 123 was not found"
    }
  ],
  "structuredContent": {
    "code": "NOT_FOUND",
    "message": "Customer 123 was not found",
    "httpStatus": 404,
    "retryable": false
  }
}
```

This retains HTTP-compatible semantics without relying on the HTTP transport. The `structuredContent` schema shown here is application-defined, not an MCP standard error schema.

## 4. Mapping precedence

1. If the JSON-RPC response contains `error`, map its JSON-RPC code to an HTTP status.
2. Otherwise, inspect the JSON-RPC `result`.
3. If `result.isError` is `true`, map the application-defined error category to a 4xx or 5xx status.
4. Otherwise, treat the tool call as successful, typically `200 OK` in an HTTP adapter.

### Important distinction

These are **logical HTTP equivalents**, not necessarily the HTTP statuses emitted by the MCP server. With Streamable HTTP, a tool execution error can be delivered inside an HTTP `200 OK` response.

Do not map every `isError: true` to HTTP `500`: errors such as invalid arguments and missing resources are usually client-correctable and map more naturally to 4xx statuses.

## Recommendation

Use JSON-RPC mappings for protocol failures and application-defined error codes for tool execution failures. Include optional `httpStatus`, `retryable`, and, when applicable, `retryAfterMs` fields so adapters and agents can make deterministic decisions.

## Reference

- [MCP specification: Tools](https://modelcontextprotocol.io/specification/2025-06-18/server/tools)

## 5. Adopted mapping in this repository (WebMCP)

This section records the concrete, smaller subset implemented by Rook's
environment service. It is the only normatively binding part of this note;
sections 1–4 stay brainstorming references for future work.

Routing by error source:

1. The `gateway` returns transport outcomes as `{ ok, value }` or
   `{ ok, error }` with `WebMcpErrorCode` (`service/services/webmcp/gateway.ts`).
   Successful structured results stay HTTP 200 with `{ isError, content }`;
   the page's own `isError: true` tool results are absorbed into a page-originated
   500 result keyed by any site-supplied `structuredContent.code` when present; transport errors stay 200 only when there is no failure at all.
2. A transport error keeps Rook's `{ code, message }` and adds
   `{ httpStatus, retryable }` (`callToolResponse`, same module).
3. A page-executed result keeps the whole page payload under `pageContent`,
   with top-level fields `{ code, message, httpStatus, retryable }`.
4. Callers who only need transport outcome should use
   `PendingExecution`, including gateway `disconnects` and `timeouts`.

Only these error codes are emitted by the gateway, transport page script,
or API layer today; undocumented HTTP statuses are not silently mapped:

| Code | HTTP | Retryable | Source |
|---|---|---|---|
| `page_unavailable` | 503 | yes | Service: no live owner document connection (matches UNAVAILABLE). |
| `tool_unavailable` | 404 | no | Page: requested tool is not registered in the owner document (matches NOT_FOUND). |
| `invalid_input` | 422 | no | Page: the tool rejected its input (matches UNPROCESSABLE_ENTITY). |
| `tool_error` | 500 | no | Page: the tool threw (generic execution failure). |
| `navigation` | 409 | yes | Service/page: owner document changed or was lost mid-call (matches CONFLICT). |
| `timeout` | 504 | yes | Service/page: call deadline expired (matches TIMEOUT). |
| `disconnect` | 503 | yes | Service: SSE connection was lost mid-call (matches UNAVAILABLE). |
| `busy` | 429 | yes | Service: pending-call capacity exhausted (matches RATE_LIMITED). |
| `malformed protocol` | 400 | no | Service: JSON-RPC-style invalid request; raised before dispatch. |

Statuses deliberately not emitted: 401, 402, 408, 418, 499, 502, and other
codes absent from this table. A tool payload that carries no recognizable
code falls back to `tool_error` at HTTP 500, retryable no. Gateway counters
for `disconnects` and `timeouts` exist for diagnostics, not for API output.
