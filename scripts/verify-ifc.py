"""Independent IFC reader, geometry and EXPRESS-schema checks; synthetic files only.
pip install -r scripts/requirements-ifc.txt; npm run test:ifc:files first.
No file is uploaded to any service. Fails on every schema/rule error.
"""
import json,math,sys
from pathlib import Path
import ifcopenshell,ifcopenshell.validate,ifcopenshell.geom,ifcopenshell.util.unit,ifcopenshell.util.placement
ROOT=Path('tmp/ifc');TOL=1e-5
def volume(shape):
    v=shape.geometry.verts;f=shape.geometry.faces;total=0
    for i in range(0,len(f),3):
        a,b,c=[v[j*3:j*3+3] for j in f[i:i+3]]
        total+=a[0]*(b[1]*c[2]-b[2]*c[1])+a[1]*(b[2]*c[0]-b[0]*c[2])+a[2]*(b[0]*c[1]-b[1]*c[0])
    return abs(total/6)
def area(region):
    def ring(r):return abs(sum(p['x']*r[(i+1)%len(r)]['y']-r[(i+1)%len(r)]['x']*p['y'] for i,p in enumerate(r))/2)
    return ring(region['points'])-sum(ring(r) for r in region.get('holes',[]))
def near(a,b,relative=False):assert abs(a-b)<=TOL*(max(1,abs(b)) if relative else 1),(a,b)
def verify(path):
    f=ifcopenshell.open(str(path));logger=ifcopenshell.validate.json_logger();ifcopenshell.validate.validate(f,logger,express_rules=True)
    log=path.with_suffix('.validation.json');log.write_text(json.dumps(logger.statements,default=str,indent=2),encoding='utf-8')
    assert not logger.statements, f'{path}: schema/EXPRESS validation failed; see {log}'
    assert f.schema=='IFC4';near(ifcopenshell.util.unit.calculate_unit_scale(f),1)
    assert len(f.by_type('IfcProject'))==1 and len(f.by_type('IfcBuilding'))==1
    ids=[r.GlobalId for r in f.by_type('IfcRoot')];assert len(ids)==len(set(ids))
    assert not f.by_type('IfcBuildingElementProxy')
    settings=ifcopenshell.geom.settings();settings.set(settings.USE_WORLD_COORDS,True)
    shapes={}
    for p in f.by_type('IfcProduct'):
        if p.Representation:
            shape=ifcopenshell.geom.create_shape(settings,p);assert len(shape.geometry.verts)>0 and len(shape.geometry.faces)>0
            if p.is_a('IfcElement'):shapes[p.Tag]=shape
    for opening in f.by_type('IfcOpeningElement'):
        assert len(opening.VoidsElements)==1 and len(opening.HasFillings)==1
        assert len(opening.ContainedInStructure)==0
        assert opening.ObjectPlacement.PlacementRelTo==opening.VoidsElements[0].RelatingBuildingElement.ObjectPlacement
        product=opening.HasFillings[0].RelatedBuildingElement;assert product.is_a() in ['IfcDoor','IfcWindow']
        assert product.ObjectPlacement.PlacementRelTo==opening.ObjectPlacement
    for storey in f.by_type('IfcBuildingStorey'):
        near(ifcopenshell.util.placement.get_local_placement(storey.ObjectPlacement)[2,3],storey.Elevation)
    if path.name in ['synthetic.ifc','changed.ifc']:
        p=json.loads((ROOT/(path.stem+'.trazo.json')).read_text(encoding='utf-8'))
        assert f.by_type('IfcProject')[0].Name==p['name']
        assert len(f.by_type('IfcBuildingStorey'))==2
        assert len(f.by_type('IfcArbitraryProfileDefWithVoids'))==2
        assert len(f.by_type('IfcMaterialLayerSetUsage'))==1
        layers=f.by_type('IfcMaterialLayerSet')[0].MaterialLayers
        assert [l.Material.Name for l in layers]==(['Aplanado','Mampostería','Aplanado ñ'] if path.stem=='changed' else ['Aplanado ñ','Mampostería','Aplanado'])
        near(sum(l.LayerThickness for l in layers),.18)
        assert len(f.by_type('IfcMaterialConstituentSet'))==2
        assert len(f.by_type('IfcSpace'))==2
        for e in p['entities']:
            if e['type']=='wall':
                expected=math.dist(list(e['a'].values()),list(e['b'].values()))*e['height']*e['thickness']
                for o in p['entities']:
                    if o.get('wallId')==e['id']:expected-=o['width']*o['height']*e['thickness']
                near(volume(shapes[e['id']]),expected,True)
            if e['type']=='polygonSlab':near(volume(shapes[e['id']]),area(e)*e['thickness'],True)
        for c in p['components']:
            if c['id'] not in shapes:continue
            v=c['width']*c['depth']*(c.get('thickness',.15) if c['kind'] in ['ramp','roof'] else c['height'])
            if c['kind']=='stair':v*=((c.get('steps',16)+1)/(2*c.get('steps',16)))
            near(volume(shapes[c['id']]),v,True)
            # Exact world bounds verify angle, positive rise direction, offsets and vertical thickness.
            theta=math.radians(c['angle']);corners=[(c['x']+x*math.cos(theta)-y*math.sin(theta),c['y']+x*math.sin(theta)+y*math.cos(theta)) for x in [-c['width']/2,c['width']/2] for y in [-c['depth']/2,c['depth']/2]]
            verts=shapes[c['id']].geometry.verts
            for axis in [0,1]:
                near(min(verts[axis::3]),min(q[axis] for q in corners));near(max(verts[axis::3]),max(q[axis] for q in corners))
            bottom=next(l['elevation'] for l in p['levels'] if l['id']==c['levelId'])+c['z']
            near(min(verts[2::3]),bottom);near(max(verts[2::3]),bottom+c['height']+(c.get('thickness',.15) if c['kind'] in ['ramp','roof'] else 0))
        for space in f.by_type('IfcSpace'):
            e=next(e for e in p['entities'] if e.get('name')==space.Name);height=next(l['height'] for l in p['levels'] if l['id']==e['levelId'])
            a=area(e) if e['type']=='polygonRoom' else abs((e['b']['x']-e['a']['x'])*(e['b']['y']-e['a']['y']))
            near(volume(ifcopenshell.geom.create_shape(settings,space)),a*height,True)
        # A ray through the slab courtyard must see no top/bottom triangles there.
        shape=shapes['slab-hole'];verts=shape.geometry.verts;faces=shape.geometry.faces
        def inside(pt,tri):
            crosses=[]
            for i in range(3):
                a=tri[i];b=tri[(i+1)%3];crosses.append((b[0]-a[0])*(pt[1]-a[1])-(b[1]-a[1])*(pt[0]-a[0]))
            return min(crosses)>=-1e-9 or max(crosses)<=1e-9
        for i in range(0,len(faces),3):
            tri=[verts[j*3:j*3+3] for j in faces[i:i+3]]
            if max(v[2] for v in tri)-min(v[2] for v in tri)<1e-8:assert not inside((3,3),tri),'Slab hole filled'
        # Rotated, upper-level wall keeps exact placement and legacy product remains without invented geometry.
        wall=next(w for w in f.by_type('IfcWall') if w.Tag=='wall-angle');m=ifcopenshell.util.placement.get_local_placement(wall.ObjectPlacement)
        near(m[0,3],12);near(m[1,3],1);near(m[2,3],3.2);near(m[0,0],.8);near(m[1,0],.6)
        assert next(d for d in f.by_type('IfcDoor') if d.Tag=='old-door').Representation is None
    print(json.dumps({'file':path.name,'reader':'IfcOpenShell '+ifcopenshell.version,'schema':'IFC4 ADD2 TC1','schemaErrors':0,'expressRuleErrors':0,'geometricProducts':len(shapes),'toleranceMetres':TOL}))
paths=[Path(x) for x in sys.argv[1:]] or [ROOT/n for n in ['synthetic.ifc','changed.ifc','upper.ifc','empty.ifc']]
for path in paths:verify(path)
