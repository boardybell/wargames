#!/bin/zsh
# usage: gen.sh name "subject"
D=${0:A:h}; cd $D
CX=/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex
$CX exec --skip-git-repo-check -m gpt-6.2-sol -c model_reasoning_effort="ultra" -c service_tier="ultrafast" -s workspace-write -C $D -- "create a drawing of $2 in thin glowing blue lines on a pure black background, like an early 1980s vector computer display, wide landscape. Save the generated image as raw/$1.png in the current directory." < /dev/null > logs/$1.log 2>&1
