"""Validate actual PDFs from npm run test:publication. Requires PyMuPDF and pypdf."""
import json,re,sys
from pathlib import Path
import fitz
from pypdf import PdfReader
folder=Path(sys.argv[1] if len(sys.argv)>1 else 'tmp/pdfs')
pt_to_mm=25.4/72
def near(a,b,tol=.002):
    assert abs(a-b)<tol,(a,b)
for name,sizes in [('set',[(420,297),(210,297)]),('reversed',[(210,297),(420,297)]),('tables',[(420,297),(210,297)]+[(420,297)]*4)]:
    document=fitz.open(folder/(name+'.pdf'));assert len(document)==len(sizes)
    for page,(w,h) in zip(document,sizes):
        near(page.rect.width*pt_to_mm,w);near(page.rect.height*pt_to_mm,h);assert not page.get_images()
    if name=='set':
        for i,page in enumerate(document):
            red=[d for d in page.get_drawings() if d.get('color') and d['color'][0]>.95 and d['color'][1]<.05]
            assert len(red)==1;near(red[0]['rect'].width*pt_to_mm,100 if i==0 else 50);near(red[0]['width']*pt_to_mm,.5)
            text=page.get_text();assert 'L=500.0 cm' in text
            for char in ['\u00f1','\u00d8','\u00b1','\u00b0','\u00b2','\u03b1','\u03a9','\u0416']:assert char in text,char
    if name=='tables':
        ids=re.findall(r'V-\d+','\n'.join(p.get_text() for p in document));assert len(ids)==42 and len(set(ids))==42
    for i,page in enumerate(document):page.get_pixmap(matrix=fitz.Matrix(1.2,1.2),alpha=False).save(folder/f'{name}-{i+1}.png')
patterns=PdfReader(folder/'cut.pdf').pages[0]['/Resources'].get('/Pattern');assert patterns
mono=fitz.open(folder/'monochrome.pdf')[0];dashes=[d for d in mono.get_drawings() if d.get('dashes') and d['dashes']!='[] 0'];assert dashes
assert any(abs(d['width']*pt_to_mm-.5)<.002 for d in dashes if d.get('width'))
print(json.dumps({'ok':True,'checks':['MediaBox A3/A4 and orientations','physical 1:50/1:100 line lengths','0.50 mm line weight','Unicode extraction','42 unique schedule rows','vector-only pages','hatch pattern resources','physical dash width'],'renders':str(folder)}))
