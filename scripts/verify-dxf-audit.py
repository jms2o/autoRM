"""Independent validation of generated exchange files. pip install ezdxf; run npm run test:dxf:files first."""
import json,math
from pathlib import Path
import ezdxf
root=Path('tmp/dxf')
for path in sorted(root.glob('*-first.dxf')):
    first=ezdxf.readfile(path);second=ezdxf.readfile(path.with_name(path.name.replace('-first','-second')))
    for doc in [first,second]:
        audit=doc.audit();assert not audit.errors,[(e.code,e.message) for e in audit.errors];assert not audit.fixes,[(e.code,e.message) for e in audit.fixes];assert doc.dxfversion=='AC1021'
    assert first.units==second.units
    for layer in first.layers:
        other=second.layers.get(layer.dxf.name)
        for prop in ['color','true_color','lineweight','linetype','flags']:assert layer.dxf.get(prop)==other.dxf.get(prop)
    for block in first.blocks:
        other=second.blocks.get(block.name);assert len(block)==len(other)
        assert (block.base_point-other.base_point).magnitude<1e-8
        for x,y in zip(block,other):
            assert x.dxftype()==y.dxftype();assert x.dxf.layer==y.dxf.layer
            for prop in ['start','end','center','insert']:
                if x.dxf.hasattr(prop):assert (x.dxf.get(prop)-y.dxf.get(prop)).magnitude<1e-8
    a=list(first.modelspace());b=list(second.modelspace());assert len(a)==len(b)
    factor={1:.0254,2:.3048,4:.001,5:.01,6:1}[first.units]
    for x,y in zip(a,b):
        assert x.dxftype()==y.dxftype()
        assert x.dxf.layer==y.dxf.layer
        for prop in ['radius','start_angle','end_angle','height','width','text','color','true_color','lineweight','linetype','rotation','xscale','yscale']:
            if x.dxf.hasattr(prop) or y.dxf.hasattr(prop):
                xv=x.dxf.get(prop);yv=y.dxf.get(prop)
                if isinstance(xv,(int,float)):assert abs(xv-yv)<1e-8
                else:assert xv==yv
        for prop in ['start','end','center','insert']:
            if x.dxf.hasattr(prop) and y.dxf.hasattr(prop):assert (x.dxf.get(prop)-y.dxf.get(prop)).magnitude*factor<1e-8
        if x.dxftype()=='INSERT':
            for prop in ['xscale','yscale','rotation']:assert abs(x.dxf.get(prop)-y.dxf.get(prop))<1e-8
        if x.dxftype()=='LWPOLYLINE':
            assert len(x)==len(y)
            for p,q in zip(x.get_points('xyb'),y.get_points('xyb')):assert max(abs(p[i]-q[i])*(factor if i<2 else 1) for i in range(3))<1e-8
    print(json.dumps({'file':path.name,'version':first.dxfversion,'units':first.units,'modelEntities':len(a),'auditErrors':0,'auditRepairs':0,'positionToleranceMetres':1e-8}))
