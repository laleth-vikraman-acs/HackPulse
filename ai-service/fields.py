"""Evidence-first rules. Each occurrence remains tied to its own line."""
import re
import unicodedata as uni
from pydantic import BaseModel, Field
from typing import Literal

TYPES = {
 "heir":"legal heir certificate|வாரிசு சான்றிதழ்|வாரிசுச் சான்றிதழ்",
 "death":"death certificate|இறப்பு சான்றிதழ்|இறப்புச் சான்றிதழ்",
 "EC":"encumbrance certificate|வில்லங்கச் சான்று|வில்லங்க சான்று",
 "sale":"sale deed|விற்பனைப் பத்திரம்|கிரையப் பத்திரம்",
 "partition":"partition deed|பாகப்பிரிவினை|பாகப்பிரிவுப் பத்திரம்",
 "settlement":"settlement deed|செட்டில்மென்ட் பத்திரம்",
 "ILR":"integrated land record|ஒருங்கிணைந்த நிலப் பதிவு",
 "FMB":"field measurement book|fmb sketch|புலப்படம்",
 "tax":"property tax receipt|சொத்து வரி ரசீது",
 "response":"court order|official response|நீதிமன்ற ஆணை",
 "A-Register":"a-register|a register|அ பதிவேடு",
 "Adangal":"adangal|அடங்கல்","Chitta":"chitta|சிட்டா","Patta":"patta|பட்டா",
 "other":"affidavit|declaration|உறுதிமொழி"
}
LABELS = {
 "schedule":"property schedule|schedule reference|சொத்து அட்டவணை","state":"state|மாநிலம்",
 "survey":"survey number|survey no|survey|s.no|புல எண்|சர்வே எண்|புலஎண்",
 "sub":"subdivision|sub division|subdivision number|உட்பிரிவு|உட்பிரிவு எண்",
 "previousSurvey":"previous survey number|old survey number|பழைய புல எண்",
 "patta":"patta number|patta no|பட்டா எண்","land":"land classification|land type|நில வகை|நிலத்தின் வகை",
 "wet":"wetland|dryland|நன்செய்|புன்செய்","area":"extent|recorded extent|land area|area|transaction extent|பரப்பளவு|விஸ்தீரணம்|பரப்பு",
 "unit":"unit|units|அலகு","boundary":"boundaries|boundary|north|south|west|east|எல்லை|வடக்கு|கிழக்கு|தெற்கு|மேற்கு",
 "measurement":"measurements|measurement|அளவு","description":"description|property description|சொத்து விவரம்",
 "district":"district|மாவட்டம்","taluk":"taluk|வட்டம்","village":"village|revenue village|கிராமம்|வருவாய் கிராமம்",
 "office":"issuing authority|issuing office|authority|அலுவலகம்","sro":"sro|sub-registrar office|சார் பதிவாளர் அலுவலகம்",
 "regDistrict":"registration district|பதிவு மாவட்டம்","interest":"interest|share|பங்கு",
 "holder":"holder|recorded holder|landholder|holder name|name|உரிமையாளர்|பெயர்|பட்டாதாரர்|உரிமையாளர் பெயர்",
 "seller":"seller|விற்பவர்","buyer":"buyer|purchaser|வாங்குபவர்","executant":"executant|எழுதிக் கொடுத்தவர்","claimant":"claimant|எழுதி வாங்கியவர்",
 "parent":"parent|father|mother|தந்தை|தாய்","spouse":"spouse|கணவர்|மனைவி","relation":"relationship|உறவு",
 "deceased":"deceased|deceased name|இறந்தவர் பெயர்","family":"family members|heirs|வாரிசுகள்",
 "deathDate":"date of death|இறந்த தேதி","date":"date|document date|தேதி|ஆவண தேதி","execution":"execution date|எழுதிய தேதி",
 "registered":"registration date|பதிவு தேதி","year":"registration year|பதிவு ஆண்டு",
 "number":"document number|document no|registration number|certificate number|ஆவண எண்|சான்றிதழ் எண்|பதிவு எண்",
 "prior":"previous document|previous document number|முந்தைய ஆவணம்","transaction":"transaction type|பரிவர்த்தனை வகை"
}
lookup={v:k for k,s in LABELS.items() for v in s.split("|")}
pattern=re.compile(r"(?:^|[;|\t]|\s{2,})\s*("+ "|".join(map(re.escape,sorted(lookup,key=len,reverse=True)))+r")\.?\s*[:：\-–]\s*",re.I)
def norm(s):return uni.normalize("NFC",s.replace("\u200c","")).strip()
def classify(lines):
    for line in lines[:18]:
        text=norm(line['text']).lower()
        for k,terms in TYPES.items():
            if any(re.search(r"(?:^|\s)"+re.escape(w)+r"(?:$|\s|:)",text) for w in terms.split("|")):
                if k=="Patta" and pattern.match(text):continue
                return k,line["text"]
    return "unknown",None

class Reading(BaseModel):
    key:str
    value:str=Field(max_length=600)
    normalized:str
    quote:str
    line:int
    box:list[float]|None
    score:float|None
    method:str
    confidence:Literal["HIGH","MEDIUM","LOW","UNREADABLE","NOT_AVAILABLE"]
    alternatives:list[str]=[]
    status:str="unverified"

def extract(lines,method,quality):
    rows=[]
    for i,line in enumerate(lines):
        s=line["text"].replace("\u200c"," ")
        hits=list(pattern.finditer(s))
        for j,h in enumerate(hits):
            key=lookup[h[1].lower()]
            value=line["text"][h.end():hits[j+1].start() if j+1<len(hits) else None].strip()
            if not value or len(value)>600:continue
            score=line.get("score")
            valid=not re.search(r"[?�]",value)
            if key in ('survey','number','area','patta','year','date','registered','deathDate','execution'):valid &= bool(re.search(r"\d",value))
            if key=="area":valid &= bool(re.fullmatch(r"[\d., ]+\s*[a-zA-Z²\u0b80-\u0bff. ]+",norm(value)))
            level="HIGH" if method=="embedded" or (score is not None and score>=90 and quality=="GOOD") else "MEDIUM"
            if not valid or (score is not None and score<65) or quality=="POOR":level="LOW"
            rows.append(Reading(key=key,value=value,normalized=norm(value),quote=line["text"],line=i,box=line.get("box"),score=score,method=method,confidence=level).model_dump())
    return rows[:400]

def reconcile(a,b):
    # Align only unambiguous one-to-one labels. Keep repeated parcels independent.
    out=a[:]
    for k in dict.fromkeys(f["key"] for f in b):
        left=[f for f in a if f["key"]==k]
        right=[f for f in b if f["key"]==k]
        if len(left)==len(right)==1:
            x,y=left[0],right[0]
            if x["normalized"]!=y["normalized"]:
                x["alternatives"]=[y["value"]];y["alternatives"]=[x["value"]]
                x["confidence"]=y["confidence"]="LOW";out.append(y)
            elif min(x["score"] or 0,y["score"] or 0)>=85 and x["confidence"]!="LOW":x["confidence"]="HIGH"
        else:
            for y in right:
                if not any(x["normalized"]==y["normalized"] for x in left):
                    y["confidence"]="LOW";out.append(y)
    return out
