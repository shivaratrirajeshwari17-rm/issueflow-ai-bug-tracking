# Category Mapping

Map source components and labels manually into these IssueFlow categories:

| IssueFlow category | Candidate source examples | Review rule |
|---|---|---|
| UI | Layout, UI, Eclipse UI, SWT, front-end, view, rendering | Pick UI only when visible presentation or interaction is the primary defect |
| Backend | Core service, API, server, parser, compiler, XUL | Pick Backend for non-visual application logic |
| Database | SQL, storage, persistence, ORM, migration | Pick Database when data storage/query behavior is primary |
| Authentication | Login, authorization, security, credential, session | Pick Authentication only for identity/access-control behavior |
| Performance | Slowness, latency, memory, throughput, freeze | Require a performance characteristic in the report |
| Other | No reviewed mapping or mixed/unclear defect | Use when none of the categories clearly applies |

The source component is evidence, not an automatic label. Ambiguous reports go to Other or require a label review.
