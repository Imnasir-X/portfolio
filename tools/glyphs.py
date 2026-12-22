import io,json,subprocess,sys
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
import uharfbuzz as hb, pathops
F='../node_modules/@fontsource-variable/noto-serif-bengali/files/noto-serif-bengali-bengali-wght-normal.woff2'
f=TTFont(F); f.flavor=None; f=instantiateVariableFont(f,{'wght':900}); f.save('nsb900.ttf')
f=TTFont('nsb900.ttf'); gs=f.getGlyphSet(); order=f.getGlyphOrder(); upm=f['head'].unitsPerEm
blob=hb.Blob.from_file_path('nsb900.ttf'); face=hb.Face(blob); font=hb.Font(face)
words=json.loads(subprocess.check_output(['node','words.mjs']))
clusters={}; keyof={}
def shape(t):
    b=hb.Buffer(); b.add_str(t); b.guess_segment_properties(); hb.shape(font,b,{})
    out=[];x=0
    for i,p in zip(b.glyph_infos,b.glyph_positions):
        out.append((i.cluster,order[i.codepoint],x+p.x_offset,p.y_offset,p.x_advance)); x+=p.x_advance
    return out,x
def outline(gl):
    P=pathops.Path(); pen=P.getPen(glyphSet=gs)
    from fontTools.pens.transformPen import TransformPen
    for g,x,y in gl: gs[g].draw(TransformPen(pen,(1,0,0,1,x,y)))
    P.simplify(fix_winding=True,keep_starting_points=False)
    d=''
    for c in P.contours:
        for v,pts in c.segments:
            q=[str(round(n)) for p in pts for n in p]
            if v=='moveTo': d+='M'+' '.join(q)
            elif v=='lineTo': d+='L'+' '.join(q)
            elif v=='curveTo': d+='C'+' '.join(q)
            elif v=='qCurveTo':
                # expand implied points
                P2=list(pts)
                for i in range(len(P2)-1):
                    a=P2[i]; b=P2[i+1] if i==len(P2)-2 else ((P2[i][0]+P2[i+1][0])/2,(P2[i][1]+P2[i+1][1])/2)
                    d+='Q'+' '.join(str(round(n)) for n in (*a,*b))
            else: d+='Z'
    return d,P.bounds
W={}
for w in words:
    g,adv=shape(w); cl=[]
    for c,n,x,y,a in g:
        if cl and cl[-1][0]==c: cl[-1][1].append((n,x,y,a))
        else: cl.append([c,[(n,x,y,a)]])
    r=[]
    for c,L in cl:
        x0=L[0][1] if True else 0
        ox=min(x for _,x,_,_ in L); start=round(sum(0 for _ in L))
        k=json.dumps([(n,x-L[0][1],y) for n,x,y,a in L])
        if k not in keyof:
            d,b=outline([(n,x-L[0][1],y) for n,x,y,a in L]); keyof[k]=len(clusters); clusters[keyof[k]]=[round(sum(a for *_,a in L)),d,[round(v) for v in b]]
        r+= [keyof[k],round(L[0][1])]
    W[w]=[round(adv)]+r
json.dump({'upm':upm,'g':[clusters[i] for i in range(len(clusters))],'w':W},open('../site/src/letters.json','w'),ensure_ascii=False,separators=(',',':'))
print(len(clusters),len(W),upm); g,_=shape('ন'); print(g, clusters[W['ন'][1]][2] if 'ন' in W else '')
print(clusters[W['নাসির'][1]], W['নাসির'], W['খান'])
import fontTools.pens.boundsPen
print('space',shape(' ')[1])
