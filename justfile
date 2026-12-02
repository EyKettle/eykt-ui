dev:
    cd preview && pnpm dev

check:
    pnpm run css-types:check
    pnpm run check

verify-package:
    #!/usr/bin/env bash
    set -euo pipefail
    expected=$({
        echo package.json
        for f in README* LICENSE* LICENCE*; do [ -f "$f" ] && echo "$f"; done
        git ls-files --cached --others --exclude-standard src scripts/icon-tree-shaking
    } | sort -u)
    actual=$(pnpm pack --dry-run --json | node -e '
        let s = "";
        process.stdin.on("data", d => s += d).on("end", () => {
            JSON.parse(s).files.forEach(f => console.log(f.path));
        });
    ' | sort -u)
    if [ "$expected" = "$actual" ]; then
        printf 'pack manifest matches the whitelist:\n%s\n' "$expected"
    else
        printf 'pack manifest drifted\n--- expected\n%s\n--- actual\n%s\n' "$expected" "$actual" >&2
        exit 1
    fi

release level:
    #!/usr/bin/env bash
    set -euo pipefail
    just check
    just verify-package
    pnpm version {{ level }} --no-git-tag-version
    v=$(node -p 'require("./package.json").version')
    git add package.json
    git commit -m "chore(release): v$v"
    git tag "v$v"
    printf 'tagged v%s — push it with: git push --follow-tags\n' "$v"
