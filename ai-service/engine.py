import os,io,time,base64,unicodedata as uni,math,re
from pathlib import Path
from functools import lru_cache
import cv2, numpy as np, tesserocr as tess, pypdfium2 as pdf
from PIL import Image, ImageOps
from fields import classify,extract,reconcile,norm
import restoration as rs
cv2.setNumThreads(2)
DATA=str(Path(os.getenv("TESSDATA_DIR",".data/tessdata")).resolve())
def languages():return [s for s in ("tam","eng","osd") if (Path(DATA)/(s+".traineddata")).is_file()]
@lru_cache(maxsize=4)
def reader(lang):return tess.PyTessBaseAPI(path=DATA,lang=lang)

def ocr(gray,lang,psm=6):
    if not all(k in languages() for k in lang.split("+")):raise ValueError("language")
    api=reader(lang)
    api.ClearAdaptiveClassifier()
    api.SetPageSegMode(psm)
    api.SetImage(Image.fromarray(gray))
    api.SetSourceResolution(300)
    api.Recognize(timeout=35000)
    raw=api.GetUTF8Text()[:40000]
    h,w=gray.shape
    lines=[];words=[];it=api.GetIterator()
    if it:
        for item in tess.iterate_level(it,tess.RIL.WORD):
            try:
                text=item.GetUTF8Text(tess.RIL.WORD)
                x,y,r,b=item.BoundingBox(tess.RIL.WORD)
            except (RuntimeError,TypeError):continue
            if not text:continue
            if not lines or item.IsAtBeginningOf(tess.RIL.TEXTLINE):
                lines.append(dict(text="",box=[1,1,0,0],scores=[]))
            score=round(item.Confidence(tess.RIL.WORD),1)
            box=[round(v,5) for v in (x/w,y/h,r/w,b/h)]
            words.append(dict(text=text,box=box,score=score,line=len(lines)-1))
            line=lines[-1];line['text']=(line['text']+" "+text).strip()
            line['scores'].append(score)
            line['box']=[(min if i<2 else max)(v,box[i]) for i,v in enumerate(line['box'])]
            if len(words)>=4500:break
    for line in lines:line['score']=round(float(np.mean(line.pop("scores"))),1)
    result=dict(raw=raw,normalized=norm(raw),language=lang,engine=tess.tesseract_version().splitlines()[0],psm=psm,score=api.MeanTextConf(),words=words,lines=lines)
    api.Clear()
    return result

def quality(g):
    h,w=g.shape
    tiny=cv2.resize(g,(32,32),interpolation=cv2.INTER_AREA)
    light=float(g.mean());contrast=float(g.std());blur=float(cv2.Laplacian(g,cv2.CV_32F).var())
    shade=float(np.percentile(tiny,96)-np.percentile(tiny,4))
    noise=float(np.mean(cv2.absdiff(g,cv2.medianBlur(g,3))))
    edges=cv2.Canny(g,45,145)
    ls=cv2.HoughLinesP(edges,1,np.pi/360,50,minLineLength=max(50,w//8),maxLineGap=15)
    angles=[math.degrees(math.atan2(d-b,c-a)) for a,b,c,d in ls.reshape(-1,4)] if ls is not None else []
    horizontal=[x for x in angles if abs(x)<15]
    angle=float(np.median(horizontal)) if len(horizontal)>=3 else 0.
    issues=[]
    if contrast<19 or np.percentile(g,0.5)>145:issues.append("faded")
    if light<105:issues.append("dark")
    if shade>70:issues.append("shadow")
    if noise>9:issues.append("noise")
    if blur<70:issues.append("blur")
    if min(h,w)<500:issues.append("small")
    if abs(angle)>0.6:issues.append("skew")
    if len(horizontal)>4 and np.std(horizontal)>4:issues.append("perspective")
    return dict(brightness=round(light,1),contrast=round(contrast,1),sharpness=round(blur,1),noise=round(noise,1),illumination=round(shade,1),angle=round(angle,2),issues=issues,grade="POOR" if len(issues)>=3 or contrast<10 else "FAIR" if issues else "GOOD")

def load(data,page,mime):
    embedded=""
    if mime=="application/pdf":
        with pdf.PdfDocument(data) as doc:
            if len(doc)>int(os.getenv("PDF_PAGES",100)):raise ValueError()
            p=doc[page-1];txt=p.get_textpage()
            embedded=txt.get_text_bounded()[:40000];txt.close()
            scale=min(3,2300/max(p.get_size()))
            bitmap=p.render(scale=scale)
            im=bitmap.to_pil().convert("RGB")
            bitmap.close();p.close()
    else:
        im=Image.open(io.BytesIO(data))
        if im.width*im.height>int(os.getenv("IMAGE_PIXELS",36000000)):raise ValueError()
        im=ImageOps.exif_transpose(im)
        im.thumbnail((2300,2300))
        if im.mode=="RGBA":
            bg=Image.new("RGB",im.size,"white");bg.paste(im,mask=im.getchannel("A"));im=bg
    return np.array(im.convert("L")),embedded

def encode(g):
    return base64.b64encode(cv2.imencode(".png",g)[1]).decode()

def fingerprint(gray):
    import hashlib
    normalized=cv2.resize(gray,(512,512),interpolation=cv2.INTER_AREA)
    pixel=hashlib.sha256(normalized.tobytes()).hexdigest()
    ink=cv2.threshold(normalized,0,255,cv2.THRESH_BINARY_INV+cv2.THRESH_OTSU)[1]
    x,y,w,h=cv2.boundingRect(ink)
    if w>24 and h>24:
        normalized=normalized[y:y+h,x:x+w]
    tile=cv2.resize(normalized,(32,32),interpolation=cv2.INTER_AREA)
    coeff=cv2.dct(tile.astype(np.float32))[:8,:8].flatten()[1:]
    threshold=np.median(coeff)
    bits="".join("1" if v>threshold else "0" for v in coeff)
    return dict(pixels=pixel,phash=bits if np.std(tile)>1 else "",regions=cv2.resize(tile,(4,4),interpolation=cv2.INTER_AREA).flatten().tolist())

def process(data,page,mime,lang="tam+eng",task="auto",event=lambda _:None):
    start=time.monotonic()
    event("INSPECTING")
    g,text=load(data,page,mime)
    q=quality(g)
    digital=len(re.findall(r"[a-zA-Z0-9\u0b80-\u0bff]",text))>=20 and "\ufffd" not in text and sum(c.isprintable() or c.isspace() for c in text)>=.97*len(text)
    enhanced=None;methods=[];device="cpu";geom=False;second=None
    if digital:
        event("EXTRACTING_TEXT")
        original=dict(engine="PDFium",raw=text,normalized=norm(text),lines=[dict(text=x) for x in text.splitlines() if x.strip()],words=[],score=None,language=None)
    else:
        event("PREPROCESSING")
        angle=q["angle"] if "skew" in q["issues"] else 0
        if q["contrast"]>1:
            event("EXTRACTING_TEXT")
            original=ocr(g,lang)
            rotation=0
            if "osd" in languages():
                try:
                    api=reader("osd");api.SetPageSegMode(0);api.SetImage(Image.fromarray(g))
                    osd=api.DetectOrientationScript()
                    if osd and "shadow" not in q["issues"] and osd["orient_conf"]>=3:rotation=osd["orient_deg"]
                    api.Clear()
                except Exception:pass
            if not rotation and "shadow" not in q["issues"] and original["score"]<55 and np.mean(np.var(g,axis=0))<np.mean(np.var(g,axis=1)):
                rotation=90
            if rotation or q["issues"] or original["score"]<75 or task not in ("auto","opencv"):
                event("RESTORING")
                src=np.ascontiguousarray(np.rot90(g,rotation//90)) if rotation else g
                enhanced,methods,device,geom=rs.improve(src,q["issues"],angle,task)
                if rotation:methods.insert(0,"rotate "+str(rotation));geom=True
                event("EXTRACTING_TEXT")
                second=ocr(enhanced,lang,6 if rotation or q["issues"] else 4)
                if rotation and second["score"]<55:
                    alt=np.ascontiguousarray(np.rot90(enhanced,2));check=ocr(alt,lang)
                    if check["score"]>second["score"]:
                        enhanced=alt;second=check;methods.append("rotate 180")
        else:
            original=dict(engine="none",raw="",normalized="",lines=[],words=[],score=None,language=None)
    event("CLASSIFYING")
    kind,heading=classify(original["lines"])
    other,heading2=classify(second["lines"]) if second else ("unknown",None)
    heading_method="original"
    if kind=="unknown":kind,heading,heading_method=other,heading2,"enhanced"
    if other not in ("unknown",kind):q["issues"].append("categoryConflict")
    event("EXTRACTING_FIELDS")
    a=extract(original["lines"],"embedded" if digital else "original",q["grade"])
    b=extract(second["lines"],"enhanced",q["grade"]) if second else []
    event("VALIDATING")
    fields=reconcile(a,b)
    if not original["raw"].strip() and not (second and second["raw"].strip()):
        q["grade"]="PARTIALLY_UNREADABLE";q["issues"].append("unreadable")
    if any(x["alternatives"] for x in fields):q["issues"].append("conflict")
    if any(x["score"]<45 for x in original["words"]):q["issues"].append("uncertain")
    event("GENERATING_SUMMARY")
    return dict(fingerprint=fingerprint(g),page=page,kind=kind,heading=heading,headingMethod=heading_method,original=original,second=second,fields=fields,quality=q,
        methods=methods,device=device,geometry=geom,dimensions=list(g.shape[::-1]),output=list(enhanced.shape[::-1]) if enhanced is not None else None,
        enhanced=encode(enhanced) if enhanced is not None else None,ms=round(1000*(time.monotonic()-start)),
        summary=dict(review=sum(f["confidence"]!="HIGH" for f in fields),missing=[k for k in ["holder","area","survey","date"] if not any(f["key"]==k for f in fields)]))
