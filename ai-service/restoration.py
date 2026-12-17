"""Single-worker restoration. Model inputs come only from administrator configuration."""
import os,sys,hashlib,contextlib,tempfile,types
from pathlib import Path
from functools import lru_cache
import cv2,numpy as np
try:
    import torch
    torch.set_grad_enabled(False)
    torch.set_num_threads(2)
except (OSError,ImportError):
    torch=None

def gpu():
    try:
        return bool(torch and os.getenv("AI_DEVICE")!="cpu" and torch.cuda.is_available() and torch.ones(1,device="cuda").item()==1)
    except Exception:return False

@lru_cache
def trusted(name):
    path=Path(os.getenv(name,""))
    expected=os.getenv(name+"_SHA256","").lower()
    return path.resolve() if path.is_file() and len(expected)==64 and hashlib.file_digest(path.open("rb"),"sha256").hexdigest()==expected else None

def health():
    cuda=gpu()
    return dict(cuda=cuda,torch=torch.__version__ if torch else None,gpu=torch.cuda.get_device_name() if cuda else None,
                freeMB=torch.cuda.mem_get_info()[0]//1048576 if cuda else None,
                checkpoint=bool(trusted("DOCRES_MODEL")),loaded=bool(load.cache_info().currsize))

@lru_cache(maxsize=1)
def load():
    # Official DocRes inference functions use FP16. Run a local FP32 adaptation until calibrated.
    root=Path(os.environ["DOCRES_ROOT"]).resolve()
    model=trusted("DOCRES_MODEL")
    if not model or not torch:raise ValueError()
    sys.path[:0]=[str(root),str(root/"data/MBD")]
    module=types.ModuleType("docres_local")
    file=root/"inference.py"
    code=file.read_text(encoding="utf8").replace(".half()",".float()")
    exec(compile(code,str(file),"exec"),module.__dict__)
    module.DEVICE=torch.device("cuda" if gpu() else "cpu")
    net=module.model_init(types.SimpleNamespace(model_path=str(model)))
    @lru_cache(maxsize=1)
    def mask_net():
        from data.MBD.infer import DeepLab
        path=trusted("DOCRES_MBD")
        if not path or not gpu():raise ValueError()
        mask=torch.nn.DataParallel(DeepLab(num_classes=1,backbone="resnet",output_stride=16,sync_bn=None,freeze_bn=False),device_ids=[0]).cuda()
        mask.load_state_dict(torch.load(path,map_location="cpu",weights_only=True)["model_state"])
        return mask.eval()
    def mask(im,_):
        from data.MBD.infer import cvimg2torch
        small=cv2.GaussianBlur(cv2.resize(im,(448,448)),(15,15),0)
        pred=mask_net()(cvimg2torch(cv2.cvtColor(small,cv2.COLOR_BGR2RGB)).cuda())
        a=torch.nn.functional.interpolate(pred[:,:1],im.shape[:2])[0,0].cpu().numpy()
        return (cv2.morphologyEx((a*255).astype(np.uint8),cv2.MORPH_CLOSE,np.ones((3,3),np.uint8),iterations=3)>100).astype(np.uint8)*255
    module.net1_net2_infer_single_im=mask
    return module,net

def docres(im,task):
    if not trusted("DOCRES_MODEL") or not torch:return None
    with contextlib.redirect_stdout(sys.stderr),torch.inference_mode(),tempfile.TemporaryDirectory() as tmp:
        module,net=load()
        for cap in [max(384,min(1280,int(os.getenv("DOCRES_MAX","896")))),448]:
            try:
                scale=min(1,cap/max(im.shape[:2]))
                src=cv2.resize(im,None,fx=scale,fy=scale)
                path=str(Path(tmp)/"page.png")
                for step in (["dewarping","deshadowing","appearance"] if task=="end2end" else [task]):
                    if not cv2.imwrite(path,src):raise ValueError()
                    src=module.inference_one_im(net,path,step)[-1]
                return src
            except torch.cuda.OutOfMemoryError:
                torch.cuda.empty_cache()
    return None

def improve(gray,issues,angle,task):
    methods=[]
    geom=False
    if angle:
        h,w=gray.shape
        gray=cv2.warpAffine(gray,cv2.getRotationMatrix2D((w/2,h/2),angle,1),(w,h),borderValue=255)
        methods.append("deskew");geom=True
    device="cpu"
    if task!="opencv" and trusted("DOCRES_MODEL"):
        selected=task if task!="auto" else ("deshadowing" if "shadow" in issues else "deblurring" if "blur" in issues else "appearance")
        try:
            out=docres(cv2.cvtColor(gray,cv2.COLOR_GRAY2BGR),selected)
            if out is not None:
                if out.ndim==3:out=cv2.cvtColor(out,cv2.COLOR_BGR2GRAY)
                return out,methods+["DocRes "+selected],"cuda" if gpu() else "cpu",geom or selected in ("dewarping","end2end")
        except Exception:
            if gpu():torch.cuda.empty_cache()
        methods.append("fallback")
    if "shadow" in issues or "dark" in issues:
        bg=cv2.resize(cv2.GaussianBlur(cv2.resize(gray,(40,40)),(5,5),0),(gray.shape[1],gray.shape[0]))
        if gpu():
            try:
                with torch.inference_mode():
                    x=torch.as_tensor(gray.copy(),device="cuda",dtype=torch.float32)
                    y=torch.as_tensor(bg,device="cuda",dtype=torch.float32)
                    gray=(x*245/y.clamp(min=15)).round().clamp(0,255).byte().cpu().numpy()
                    device="cuda"
            except Exception:torch.cuda.empty_cache()
        if device=="cpu":gray=cv2.divide(gray,np.maximum(bg,15),scale=245)
        methods.append("illumination")
    if "noise" in issues:
        gray=cv2.medianBlur(gray,3);methods.append("denoise")
    if "faded" in issues or "shadow" in issues:
        gray=cv2.createCLAHE(2.0,(8,8)).apply(gray);methods.append("CLAHE")
    if "blur" in issues:
        gray=cv2.addWeighted(gray,1.55,cv2.GaussianBlur(gray,(0,0),1.6),-0.55,0);methods.append("sharpen")
    if "faded" in issues and gray.std()<30:
        gray=cv2.adaptiveThreshold(gray,255,cv2.ADAPTIVE_THRESH_GAUSSIAN_C,cv2.THRESH_BINARY,51,6)
        methods.append("threshold")
    return gray,methods or ["grayscale"],device,geom
