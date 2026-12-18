from unittest import TestCase,main,mock
import os
from pathlib import Path
import json
import numpy as np
import engine as e
import restoration as rs
from fields import extract,reconcile

class Local(TestCase):
    def test_prints(self):
        page=np.full((500,400),245,np.uint8)
        page[100:120,50:350]=40
        page[200:230,60:250]=30
        x=e.fingerprint(page)
        self.assertEqual(x,e.fingerprint(page.copy()))
        y=e.fingerprint(e.cv2.resize(page,(800,1000)))
        self.assertLess(sum(a!=b for a,b in zip(x["phash"],y["phash"])),10)

    def read(self,file,page=1,lang="tam+eng"):
        return e.process((Path(".data/fixtures")/file).read_bytes(),page,"application/pdf" if file.endswith(".pdf") else "image/png",lang)
    def test_digital_multi(self):
        for p in [1,2]:
            result=self.read("sale.pdf",p)
            self.assertEqual(result["original"]["engine"],"PDFium")
            self.assertEqual(result["kind"],"sale")
    def test_tamil(self):
        r=self.read("tamil.png",lang="tam")
        self.assertIn("முத்து",r["original"]["raw"])
        self.assertTrue(r["original"]["words"][0]["box"])
    def test_mixed(self):
        r=self.read("mixed.png")
        self.assertIn("முத்து",r["original"]["raw"])
        self.assertEqual(r["kind"],"Chitta")
    def test_english(self):
        r=self.read("conflict.png",lang="eng")
        self.assertIn("2.75",r["original"]["raw"])
    def test_unreadable(self):
        r=self.read("blank.png")
        self.assertEqual(r["fields"],[])
        self.assertEqual(r["quality"]["grade"],"PARTIALLY_UNREADABLE")
    def test_missing_language(self):
        with mock.patch.object(e,"languages",return_value=["eng"]),self.assertRaises(ValueError):
            self.read("mixed.png")
    def test_bad_pdf(self):
        with self.assertRaises(Exception):e.load(b"%PDF-123",1,"application/pdf")
    def test_conflicts(self):
        def f(v):return extract([dict(text="Survey number: "+v)],"original","GOOD")
        a,b=reconcile(f("125/ZA"),f("125/2A"))
        self.assertEqual(a["confidence"],"LOW")
        self.assertEqual(b["alternatives"],["125/ZA"])
    def test_missing_model(self):
        with mock.patch.object(rs,"trusted",return_value=None):
            r=self.read("faded.png")
            self.assertTrue(r["enhanced"])
            self.assertIn("CLAHE",r["methods"])
    def test_cpu(self):
        with mock.patch.dict(os.environ,AI_DEVICE="cpu"):
            self.assertFalse(rs.gpu())
            self.assertEqual(self.read("shadow.png")["device"],"cpu")
    def test_cuda_failure(self):
        with mock.patch.object(rs,"gpu",return_value=True),mock.patch.object(rs,"torch") as torch:
            torch.as_tensor.side_effect=RuntimeError("CUDA out of memory")
            out,_,device,_=rs.improve(np.full((400,400),150,dtype=np.uint8),["shadow"],0,"opencv")
            self.assertEqual(device,"cpu")
            self.assertEqual(out.shape,(400,400))
    def test_rotated(self):
        self.assertEqual(self.read("rotated.png")["kind"],"Patta")
    def test_torn(self):
        self.assertFalse(any(x["key"]=="holder" for x in self.read("partial.png")["fields"]))
if __name__=="__main__": main()
