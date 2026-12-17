import json,time,sys,unicodedata as uni
from pathlib import Path
from rapidfuzz.distance import Levenshtein
from engine import process,rs,norm
ROOT=Path(".data/fixtures")
def chars(s,lang):
    return "".join(x for x in norm(s) if ("\u0b80"<=x<="\u0bff" if lang=="ta" else x.isascii() and x.isalpha()))
def benchmark():
    tests=json.loads((ROOT/"expected.json").read_text())
    stats={};rows=[];total=0
    def metric(name,n,d):
        a,b=stats.get(name,(0,0));stats[name]=[a+n,b+d]
    if rs.gpu():rs.torch.cuda.reset_peak_memory_stats()
    for item in tests:
        file=ROOT/item["filename"];out=[];ms=0
        for i,expected in enumerate(item["pages"]):
            r=process(file.read_bytes(),i+1,"application/pdf" if file.suffix==".pdf" else "image/png")
            ms+=r["ms"];out.extend(r["fields"])
            if file.suffix!=".pdf":
                for lang in ["ta","en"]:
                    gold=chars(expected,lang)
                    if not gold:continue
                    for key in ["original","second"]:
                        if key=="second" and not r["second"]:continue
                        metric(lang+" "+key+" CER",Levenshtein.distance(gold,chars(r[key]["raw"],lang)),len(gold))
                    if r["second"]:metric(lang+" original paired CER",Levenshtein.distance(gold,chars(r["original"]["raw"],lang)),len(gold))
            if not i:kind=r["kind"]
        metric("classification",int(kind==item["kind"]),1)
        for k in ["survey","holder","area"]:
            want=item["expected"].get(k,[]);got=[f["normalized"] for f in out if f["key"]==k]
            for v in want:metric(k+" exact match",int(v in got),1)
            metric("unexpected target values",sum(x not in want for x in got),len(got))
        metric("unsupported field (no source substring)",sum(f["value"] not in f["quote"] for f in out),len(out))
        total+=ms
        rows.append([item["id"],kind,ms,r["device"],r["methods"],len(out)])
        print(rows[-1],flush=True)
    report=dict(results=stats,fixtures=rows,ms=total,hardware=rs.health(),peakBytes=rs.torch.cuda.max_memory_allocated() if rs.gpu() else None)
    Path("ai-service/docres-benchmark.json" if rs.trusted("DOCRES_MODEL") else "ai-service/benchmark.json").write_text(json.dumps(report,indent=2))
    print(stats)
if __name__=="__main__":benchmark()
