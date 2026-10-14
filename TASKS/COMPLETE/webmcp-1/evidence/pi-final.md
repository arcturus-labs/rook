Discovered the saved inactive environment `web:127.0.0.1:17676`. Both calls succeeded using only `POST /rook/webmcp/call-tool`.

**Skill read:**
```text
/Users/johnberryman/projects/github/arcturus-labs/rook/.worktrees/webmcp-1/.rook-demo/webmcp-final/home/capabilities/web%3A127%2E0%2E0%2E1%3A17676/.webmcp/SKILL.md
```
Also read `references/tool-2.input-schema.json` and `references/tool-3.input-schema.json` under that skill directory.

**Query response** (`query: "quokka"`, `limit: 2`):
```json
{"isError":false,"content":{"content":[{"type":"text","text":"Found 1 item(s) matching \"quokka\"."}],"structuredContent":{"query":"quokka","total":1,"items":[{"id":"q-001","name":"Quokka","category":"marsupial"}]}}}
```

**Set-status response:**
```json
{"isError":false,"content":{"content":[{"type":"text","text":"Status changed from \"idle\" to \"Pi visited the live page\"."}],"structuredContent":{"previous":"idle","current":"Pi visited the live page","color":"#1a7f37"}}}
```
