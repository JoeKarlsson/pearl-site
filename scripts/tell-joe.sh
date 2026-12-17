#!/usr/bin/env bash
# Opens an issue assigned to the repo's owner, or comments on the open one with the same label. GitHub emails a
# failed run only to whoever started it, so one of Pearl's saves or a scheduled run would fail unseen.
# usage: tell-joe.sh <label> <label description> <issue title> <body>; needs GH_TOKEN, GH_REPO and OWNER
set -euo pipefail
label=$1 description=$2 title=$3 body=$4
gh label create "$label" --color B60205 --description "$description" --force
open=$(gh issue list --label "$label" --state open --json number --jq ".[0].number // empty")
if [ -n "$open" ]; then
  gh issue comment "$open" --body "$body"
else
  gh issue create --title "$title" --label "$label" --assignee "$OWNER" --body "$body"
fi
