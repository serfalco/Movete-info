#!/usr/bin/env bash
# Sube a main el commit de una pasada aunque main haya cambiado mientras corría.
#
# El 31/12/2026 una corrección borró una ficha durante una pasada, el rebase
# chocó y no se publicó nada. Si chocan:
#  - lo que main borró queda borrado;
#  - en lo demás vale el archivo recién generado por la pasada.
set -uo pipefail
export GIT_EDITOR=true

for intento in 1 2 3; do
  git fetch origin main || exit 1
  if ! git rebase FETCH_HEAD; then
    while [ -d "$(git rev-parse --git-path rebase-merge)" ]; do
      chocan=$(git -c core.quotePath=false diff --name-only --diff-filter=U)
      [ -n "$chocan" ] || { git rebase --abort; exit 1; }
      while IFS= read -r f; do
        # En un rebase "ours" es main (etapa 2) y "theirs" la pasada (etapa 3).
        etapas=$(git ls-files -u -- "$f" | awk '{print $3}' | tr '\n' ' ')
        echo "::warning::Chocó con un cambio en main: $f"
        case "$etapas" in
          *2*3*|"3 ") git checkout --theirs -- "$f" && git add -- "$f" ;;
          *) git rm -q --cached -- "$f"; rm -f -- "$f" ;;
        esac
      done <<< "$chocan"
      if git diff --cached --quiet; then git rebase --skip; else git rebase --continue; fi || true
    done
  fi
  git push origin HEAD:main && exit 0
  echo "main cambió mientras se subía; intento $intento de 3"
done
exit 1
