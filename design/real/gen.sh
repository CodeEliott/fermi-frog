# gen NAME RESOLUTION RATIO opaque|transparent REFERENCE... : reads NAME.txt, writes NAME.png (Higgsfield, Nano Banana 3). Source this file from source/.
fetch(){ u=$(python3 -c "import json,sys;d=json.load(open('$1.json'));print((d[0] if isinstance(d,list) else d)['result_url'])"); curl -s -o $1.png "$u"; echo "$1 $(file -b $1.png | cut -c1-40)"; }
gen(){
 local n=$1 r=$2 a=$3 b=$4; shift 4; local P="$(cat $n.txt)"; [ -n "$P" ] || { echo EMPTY; return; }
 local args=(); for i in "$@"; do args+=(--image-references $i); done
 higgsfield generate create nano_banana_3 --prompt "$P" --resolution $r --aspect_ratio $a --background $b --output_format png "${args[@]}" --wait --json > $n.json && fetch $n; }
