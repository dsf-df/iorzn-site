#!/bin/bash
# Run nodes crawler then push to Huawei (cron entry)
cd /opt/nodes
# Guard (2026-11-28): if the crawler fails / returns empty it exits non-zero
# and the push must NOT run, so a stale-but-good file stays live.
python3 /opt/nodes/fetch_nodes.py >> /opt/nodes/fetch_nodes.log 2>&1 || exit 1
/opt/nodes/push_nodes.sh >> /opt/nodes/fetch_nodes.log 2>&1
