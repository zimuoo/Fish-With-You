"""The timber entrance, ochre stepped walls, and cut-out black calligraphy."""
import json

def entrance_tablet(y,z,width,letter,gilt):
    # The contours are in tenths of a pixel on the visitor's 604 x 680
    # photo. Rectify the small slope of the sign before extruding the ink.
    board = part('山门 · 金丝楠匾',gilt)
    wbox(board,0,y,z-.023,width,.403*width,.046)
    stencil=bpy.data.curves.new('靈隱寺 · 行书','CURVE')
    stencil.dimensions='2D'
    stencil.resolution_u=1
    stencil.fill_mode='BOTH'
    stencil.extrude=.0027
    for stroke in json.loads((root/'modeling/lingyin_tablet.json').read_text()):
        line=stencil.splines.new('POLY')
        line.points.add(len(stroke)-1)
        for point,(u,v) in zip(line.points,stroke):
            point.co=(width*(u-2880)/4150,width*(2470-v+.013*(u-2870))/4150,0,1)
        line.use_cyclic_u=True
    ob=bpy.data.objects.new('靈隱寺 · 山门墨书',stencil)
    bpy.context.collection.objects.link(ob)
    ob.location=(0,-z-.003,y)
    ob.rotation_euler.x=pi/2
    stencil.materials.append(letter)
    bpy.context.view_layer.update()

def entrance():
    beam=part('山门 · 梁枋',cedar)
    post=part('山门 · 木柱',rosewood)
    carved=part('山门 · 雕花',relief)
    nail=part('山门 · 铜钉',brass)
    slab=part('山门 · 青石门枕',ash)
    shade_wall=part('山门 · 黄泥灰墙',ochre)
    tile=part('山门 · 瓦垄',tiles)
    bead=part('山门 · 滴水',rim)
    under=part('山门 · 望板',ebony)
    base=-1.43
    z=-.625
    # The central bay remains open from the flagstones to the lintel.
    for side in (-1,1):
        for x in (.824,1.475):
            for dz in (-.331,.331):
                a=side*x
                wtube(post,(a,base+.052,z+dz),(a,.223,z+dz),.061,.054,18)
                wbox(slab,a,base+.031,z+dz,.177,.062,.173)
                for y,r,s in [(-1.37,.088,.079),(-1.334,.079,.063),(-.35,.063,.065)]:
                    wtube(slab if y<-1 else nail,(a,y,z+dz),(a,y+.024,z+dz),r,s,16)
                wbox(beam,a,-.144,z+dz,.12,.135,.174)
                for k in range(4):
                    wbox(carved,a,-.209+k*.039,z+dz,.249+k*.063,.036,.137)
            wbox(beam,a,.137,z,.115,.121,.94)
        # Recessed side doors, inset grille and divided lower panels.
        x=1.15*side
        wbox(beam,x,-.752,z+.106,.63,1.35,.058)
        for k in range(2):
            a=x+(k-.5)*.311
            wbox(post,a,-.749,z+.15,.299,1.26,.05)
            wbox(under,a,-.57,z+.183,.24,.626,.023)
            for i in range(6):wbox(carved,a+(i-2.5)*.045,-.57,z+.207,.012,.637,.017)
            for i in range(11):wbox(carved,a,-.57+(i-5)*.059,z+.209,.25,.013,.018)
            for y in (-1.302,-1.04,-.943,-.207):wbox(carved,a,y,z+.181,.29,.027,.031)
            wbox(beam,a,-1.173,z+.179,.221,.174,.018)
            wstone(nail,a+(.083 if k==0 else -.083),-.986,z+.214,.019,.019,.025,10,.01)
        # Flanking horse-head walls, with rolled caps. Each step drops
        # towards the outside. Clad the gable ends of the timber passage.
        for j in range(3):
            a=side*(1.609+j*.182)
            top=.224-j*.196
            wbox(shade_wall,a,(base+top)*.5,z,.185,top-base,.708)
            wbox(slab,a,base+.068,z,.186,.136,.733)
            for dz in (-.35,.35):
                wbox(bead,a,top,z+dz,.194,.055,.112)
                for t in range(7):
                    x1=a+(t-3)*.0275
                    wtube(tile,(x1,top+.057,z+dz*.79),(x1,top+.028,z+dz*1.24),.016,n=8)
            wbox(under,a,top+.025,z,.195,.048,.692)
        # Two openwork brackets beneath the tablet.
        for k in range(7):
            a=side*(.382+.025*k)
            wstone(nail,a,-.216+.03*sin(.88*k),-.151,.034,.022,.018,9,.11)
        for k in range(4):
            wbox(carved,side*.765,-.41+.048*k,z+.332,.115+.067*k,.045,.137)
        # Chased leaf scrolls on the two gilded brackets below the board.
        for j in range(4):
            a=side*(.419+.028*j)
            for k in range(11):
                angle=k*.439
                turn=(k+1)*.439
                wtube(nail,(a+.022*cos(angle),-.191-.017*j*.25+.021*sin(angle),-.124),
                      (a+.022*cos(turn),-.191-.017*j*.25+.021*sin(turn),-.124),.004,n=5)
        # Bronze square lanterns on the approach visible through the gate.
        x=side*.729
        for depth in (-1.204,-2.235):
            ly=-1.129 if depth<-2 else -1.43
            wtube(beam,(x,ly,depth),(x,ly+.935,depth),.014,n=9)
            wbox(beam,x-side*.055,ly+.876,depth,.218,.021,.03)
            x1=x-side*.115
            wbox(part('山门 · 灯芯',paper),x1,ly+.751,depth,.093,.139,.091)
            for t in (-1,1):
                wbox(under,x1,ly+.751+t*.077,depth,.126,.019,.124)
                for q in (-1,1):
                    wbox(beam,x1+t*.047,ly+.751,depth+q*.047,.01,.15,.01)
            wbox(beam,x1,ly+.848,depth,.042,.046,.045)
    for dz in (-.325,.325):
        wbox(beam,0,-.014,z+dz,3.058,.453,.141)
        for y in (-.206,.159,.202):wbox(carved,0,y,z+dz,3.109,.032,.167)
        for i in range(-19,20):
            x=i*.076
            wbox(beam,x,.216,z+dz,.039,.139,.288)
            wtube(post,(x,.265,z),(x,.261,z+dz*1.74),.019,n=7)
            if abs(x)>.621:
                for s in (-1,1):
                    wtube(carved,(x,-.146,z+dz*1.226),(x+s*.039,-.004,z+dz*1.226),.008,n=6)
                    wtube(carved,(x,.138,z+dz*1.226),(x+s*.039,-.004,z+dz*1.226),.008,n=6)
    entrance_tablet(.027,-.153,1.153,ink,tablet)
    # Concave tiled slopes, individual half-round rolls and raised antefixes.
    for s in (-1,1):
        def roof(u,v):
            return V((u*1.841, .289+.45*(.19*v+.81*v**1.84)+abs(u)**7*(.193-.14*v),z+s*.623*(1-v)))
        for i in range(99):
            u=i*2/99-1
            dx=2/99
            for j in range(9):
                v,t=j/9,(j+1)/9
                a,b,c,d=roof(u,v),roof(u+dx,v),roof(u+dx,t),roof(u,t)
                tile.face([a,b,c,d])
                wtube(tile,a,d,.0114,n=7)
                if i in (0,98):
                    k,l=(a,d) if not i else (b,c)
                    wtube(bead,k,l,.038,.033,9)
                    off=V((0,-.069,0))
                    beam.face([k,l,l+off,k+off])
            a,b=roof(u,0),roof(u+dx,0)
            for bch,dy,r in [(beam,.042,.035),(under,.021,.023),(bead,.001,.009)]:
                offset=V((0,-dy,0))
                wtube(bch,a+offset,b+offset,r,n=7)
            wtube(bead,a,a+V((0,0,s*.019)),.016,.017,10)
            for j in range(2):
                wstone(tile,a.x,a.y,a.z+s*.02,.011-.006*j,.011-.006*j,.002+j*.002,8,0)
            a,b=roof(u,1),roof(u+dx,1)
            if s>0:
                wtube(bead,a,b,.039,n=8)
                wtube(tile,a+V((0,.06,0)),b+V((0,.06,0)),.034,n=9)
            if i%2==0:
                for k in range(5):
                    off=V((0,.054,0))
                    wtube(beam,roof(u,k/5)-off,roof(u,(k+1)/5)-off,.017,n=6)
        for i in range(17):
            u=i/17
            v=(i+1)/17
            a,b=roof(s,u),roof(s,v)
            beam.face([a,b,(b.x,.21,b.z),(a.x,.21,a.z)])
            a,b=roof(s,1-u),roof(s,1-v)
            a.z,b.z=2*z-a.z,2*z-b.z
            beam.face([a,b,(b.x,.21,b.z),(a.x,.21,a.z)])
        fin=roof(s,1)
        for j in range(9):
            wtube(bead,fin+V((s*j*.006,j*.017,0)),fin+V((s*(j+1)*.006,(j+1)*.017,0)),
                  .049*(1-j/10),.049*(1-(j+1)/10),8)
