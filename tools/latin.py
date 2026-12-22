import json,uharfbuzz as hb,pathops
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
f=TTFont('../node_modules/@fontsource-variable/eczar/files/eczar-latin-wght-normal.woff2'); f.flavor=None; f=instantiateVariableFont(f,{'wght':800}); f.save('ecz800.ttf')
gs=f.getGlyphSet(); o=f.getGlyphOrder(); upm=f['head'].unitsPerEm
font=hb.Font(hb.Face(hb.Blob.from_file_path('ecz800.ttf')))
from fontTools.pens.transformPen import TransformPen
out={}
for t in ['Nasir Khan','bangla-kit','More work','Research & essays','Write to me','agent-base','Sikkha Arena','Kormoo','About me','The Age of GenZ']:
    b=hb.Buffer(); b.add_str(t); b.guess_segment_properties(); hb.shape(font,b,{})
    P=pathops.Path(); pen=P.getPen(glyphSet=gs); x=0
    for i,p in zip(b.glyph_infos,b.glyph_positions):
        gs[o[i.codepoint]].draw(TransformPen(pen,(1,0,0,1,x+p.x_offset,p.y_offset))); x+=p.x_advance
    P.simplify(fix_winding=True)
    d=''
    for c in P.contours:
        for v,pts in c.segments:
            q=' '.join(str(round(n)) for p in pts for n in p)
            if v=='moveTo': d+='M'+q
            elif v=='lineTo': d+='L'+q
            elif v=='curveTo': d+='C'+q
            elif v=='qCurveTo':
                L=list(pts)
                for i in range(len(L)-1):
                    a=L[i]; e=L[i+1] if i==len(L)-2 else ((L[i][0]+L[i+1][0])/2,(L[i][1]+L[i+1][1])/2)
                    d+='Q'+' '.join(str(round(n)) for n in (*a,*e))
            else: d+='Z'
    out[t]=[x,d]
json.dump({'upm':upm,'cap':f['OS/2'].sCapHeight,'t':out},open('../site/src/latin.json','w'),separators=(',',':'))
print(upm,f['OS/2'].sCapHeight,{k:v[0] for k,v in out.items()})
