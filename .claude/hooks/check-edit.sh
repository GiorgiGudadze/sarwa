#!/usr/bin/env bash
#
# PostToolUse hook for Edit and Write.
#
# After Claude changes a TypeScript file, lint that file and typecheck the
# project. Both take well under a second here, so the agent hears about a
# broken boundary rule or type error on the very next step instead of at the
# end of the task. Exit code 2 sends stderr back to Claude as feedback.

set -u

cd "${CLAUDE_PROJECT_DIR:-$(cd "$(dirname "$0")/../.." && pwd)}" || exit 0

# The hook receives the tool call as JSON on stdin; pull out the edited path.
file=$(node -e '
  let input = ""
  process.stdin.on("data", (chunk) => (input += chunk))
  process.stdin.on("end", () => {
    try {
      console.log(JSON.parse(input).tool_input?.file_path ?? "")
    } catch {
      console.log("")
    }
  })
')

case "$file" in
  *.ts | *.tsx) ;;
  *) exit 0 ;;
esac
[ -f "$file" ] || exit 0

if ! output=$(npx --no-install oxlint "$file" 2>&1); then
  echo "Lint failed for $file:" >&2
  echo "$output" >&2
  exit 2
fi

if ! output=$(npm run --silent typecheck 2>&1); then
  echo "Typecheck failed after editing $file:" >&2
  echo "$output" >&2
  exit 2
fi

exit 0
