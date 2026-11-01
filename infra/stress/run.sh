# run.sh <members> <seconds> <label>
S="$(dirname "$0")"; mkdir -p "$S/gen"; cp "$S/load.mjs" "$S/gen/"
(for i in $(seq 1 $(( ($2 + 60) / 5 ))); do docker stats --no-stream --format "{{.Name}} cpu={{.CPUPerc}} mem={{.MemUsage}}" stress-api stress-db 2>/dev/null | tr "\n" " "; echo; sleep 4; done > "$S/stats-$3.txt" &)
MSYS_NO_PATHCONV=1 docker run --rm --network stress -v "$(cygpath -w "$S/gen"):/work" -w /work node:22-alpine sh -c "[ -d node_modules/socket.io-client ] || npm i --silent --no-audit --no-fund socket.io-client@4.8.4 >/dev/null 2>&1; node load.mjs $1 $2" > "$S/result-$3.txt" 2>&1
cat "$S/result-$3.txt"
echo "--- API/DB resources during the run (peak cpu, last mem):"
python - "$S/stats-$3.txt" <<'PY'
import re,sys
api=[];db=[];mem=''
for l in open(sys.argv[1]):
    m=re.search(r'stress-api cpu=([\d.]+)% mem=(\S+)',l); d=re.search(r'stress-db cpu=([\d.]+)%',l)
    if m: api.append(float(m.group(1))); mem=m.group(2)
    if d: db.append(float(d.group(1)))
if api: print(f"api cpu: avg {sum(api)/len(api):.0f}% peak {max(api):.0f}% (100% = its 1 CPU), mem {mem}; db cpu avg {sum(db)/len(db):.0f}% peak {max(db):.0f}%")
PY
docker logs --since 5m stress-api 2>&1 | grep -iE "error|P20|exception" | sed -E 's/\x1b\[[0-9;]*m//g' | cut -c1-160 | sort | uniq -c | sort -rn | head -8
