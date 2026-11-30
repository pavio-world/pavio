---
inclusion: always
---
When a tool result, log, test output or file is longer than about 200 lines,
pass it through headroom_compress before reasoning over it. Use
headroom_retrieve if you later need the original detail.