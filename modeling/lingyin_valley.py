"""北高峰南麓. Sample a local DEM, then cut flights of steps into the valley.

The 91 x 88 elevation samples in metres are Mapzen Terrarium 13/6828/3373,
columns 165..255, rows 56..143, at ~16.5 m/sample. See README for provenance.
x is transverse, d is depth *away* from the visitor (z = -d).
"""
from math import floor as integer
heights = np.loadtxt(root/'modeling/lingyin_relief.csv', delimiter=',')
# The six-sided plinth sits on the western summit, set back from the rear
# pane by one terrace radius. Only grade the rock immediately beneath it.
SUMMIT_X, SUMMIT_D, SUMMIT_Y = -2.78, 7.76, 3.595

def woodland_clearance(x,d,h):
    r=sqrt((x-SUMMIT_X)**2+(d-SUMMIT_D)**2)
    if r<.72: return 0.
    if r<1.45: h=min(h,1.28*(r-.72))
    if abs(x-SUMMIT_X)<.72 and 5.9<d<SUMMIT_D:
        h=min(h,3.45-slope(x,d))
    return max(0.,h)

# Distance uphill, terrace top, half span, stair run. The first and last
# landings bridge the two changes of horizontal scale in the diorama.
terraces = (
    (-.03, -1.43, 2.07, .45),
    (2.13, -1.13, 3.09, .48),
    (3.66, -.47, 3.38, .47),
    (5.34, .46, 1.79, .54),
    (6.49, 1.01, 1.42, .39),
    (7.38, 1.48, 1.18, .33),
)

def ease(a,b,t):
    k=min(1,max(0,(t-a)/(b-a)))
    return k*k*(3-2*k)

def dem(east,south):
    i=min(89.999,max(0,57.07+east))
    j=min(86.999,max(0,53.2+south))
    a,b=integer(i),integer(j)
    u,v=i-a,j-b
    return ((1-u)*heights[b,a]+u*heights[b,a+1])*(1-v)+((1-u)*heights[b+1,a]+u*heights[b+1,a+1])*v

def slope(x,d):
    # Local axes point up-valley towards the NW. Pull the distant divide
    # closer and enlarge the lower terraces to allow modelling the buildings.
    r=3.6*(d-2.83)+.85*max(0,d-2.83)**2
    lateral=x*(4.7+.37*d)
    h=dem(.908*lateral-.419*r,-.419*lateral-.908*r)
    y=-1.76+.0174*(h-57)
    y+=.42*ease(0,5,d)+.67*ease(2.5,7.8,d)
    # Preserve the low opening downstream on the eastern side.
    forest_floor=-1.92+.19*d+1.17*ease(3.6,8.5,d)+.32*sin(1.31*x+.64*d)
    y=max(y,forest_floor)
    roughness=.116*sin(3.75*x+.35*d)*cos(2.9*d-.8*x)+.064*sin(7.35*x+4.35*d)*cos(7.1*d)+.026*sin(20*d+8*x)*sin(14*x)
    native=y+roughness
    y=native
    for i,(start,top,half,run) in enumerate(terraces):
        end=terraces[i+1][0] if i+1<len(terraces) else 8.16
        # Blend into the wooded shoulders beside the masonry, keeping the
        # threshold and the full depth of the stair landings free of soil.
        gap=max(abs(x)-half,start-d,d-end)
        level=top-.09
        if i and d<start:level-=(top-terraces[i-1][1])*ease(0,.98*run,start-d)
        y=min(y,level+max(gap,0)*3.75)
        y=max(y,level-.34-1.22*max(0,gap))
    # Resume the measured hillside immediately beyond the rear sanctuary.
    y+=(native-y)*ease(8.115,8.395,d)
    if x < -1.94 and d < 1.4: y=min(y,-1.85)
    # A strip of mossy bank opposite the grotto.
    y+=ease(2.16,3.95,x)*ease(2.5,.36,d)*.39
    y+=(-2.18-y)*max(ease(4.64,4.95,abs(x)),ease(.67 if x<1.9 else -.12,-.65,d))
    radius=sqrt((x-SUMMIT_X)**2+(d-SUMMIT_D)**2)
    if radius<1.35:
        y+=(SUMMIT_Y-y)*ease(1.35,.682,radius)
    return float(max(-2.22,y))

def hillside():
    # One continuous mesh, with UVs measured in metres of *surface* so
    # outcrops at the glass do not stretch the weathered rock grain.
    mat=material("山体岩层",(1,1,1),.96)
    im=bpy.data.images.load(str(root/"modeling/cliff.png"),check_existing=True)
    im.pack()
    tex=mat.node_tree.nodes.new('ShaderNodeTexImage')
    tex.image=im
    mat.node_tree.links.new(tex.outputs['Color'],mat.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
    obj=Surface()
    colors=[]
    # Closing the rear separately allows the skyline to continue right to the back pane.
    def point(i,j):
        x=9.90*(i-.5)
        d=-.65+9.07*min(1,j*154/153)
        y=slope(x,d)
        if j==1:d,y=8.448,-2.19
        grade=abs(slope(x+.034,d)-slope(x-.034,d))+abs(slope(x,d+.034)-slope(x,d-.034))
        moss=ease(.24,.02,grade+.04*sin(9*x+6*d)+.045*cos(6*x-11*d))
        k=.83+.13*cos(4*x-3*d)+.11*sin(17*d+x)
        colors.append(((.56-.39*moss)*k,(.54-.12*moss)*k,(.41-.32*moss)*k,1))
        return (x,y,-d),.57*x+.16*y,.46*d+.33*y
    obj.grid(178,154,point)
    mesh=obj.finish('北高峰 · 山麓与西侧支脉',mat).data
    mesh.color_attributes.new(name='苔色',type='FLOAT_COLOR',domain='POINT').data.foreach_set('color',np.asarray(colors,'f').ravel())

def stonework():
    paving=part('寺院 · 石坪',pave)
    blocks=part('寺院 · 青石垒岸',slate)
    edge=part('寺院 · 望柱',ash)
    trim=part('寺院 · 勾栏',pale)
    wall=part('寺院 · 券基',shade)
    for i,(d,y,w,run) in enumerate(terraces):
        end=terraces[i+1][0] if i+1<len(terraces) else 8.19
        low=terraces[i-1][1] if i else -1.86
        base=-2.23 if i<3 else -.91
        if i>3:base=low-1.12
        wbox(wall,0,(base+y)/2-.022,-(d+end)*.5,w*2-.032,y-base-.01,end-d-.003)
        rows=max(3,round((y-low+.13)/.096))
        ht=(y-low+.13)/rows
        for j in range(rows):
            n=round(w*5.3)+j%2
            for l in range(n):
                wbox(blocks,(l-(n-1)*.5)*w*2/n,y-.032-(j+.5)*ht,-d+.002,2*w/n-.003,ht-.002,.036)
        nz=round((end-d)/.28)
        for k in range(nz):
            n=round(4.2*w)+k%2
            for l in range(n):
                wbox(paving,(l-(n-1)*.5)*2*w/n,y-.019,-d-(k+.5)*(end-d)/nz,w*2/n-.003,.038,(end-d)/nz-.003)
        wbox(edge,0,y-.024,-d+.006,w*2+.016,.043,.067)
        half=(.84,.81,.77,.63,.53,.49)[i]
        n=max(6,round((y-low)/.056))
        def stair(f): return (low+(y-low)*f,-d+run*(1-f))
        for k in range(n):
            top,z=stair((k+1)/n)
            wbox(paving,0,(top+low)/2-.042,z+run/(2*n),half*2,top-low+.084,run/n)
            wbox(edge,0,top-.009,z+run/n,half*2,.017,.009)
        for side in (-1,1):
            a=side*(half+.027)
            for height,r in [(.027,.044),(.12,.011),(.198,.014)]:
                wtube(trim,(a,low+height,-d+run),(a,y+height,-d),r,n=8)
            for j in range(4):
                sy,sz=stair(j/3)
                wbox(edge,a,sy+.086,sz,.042,.284,.042)
                wbox(trim,a,sy+.224,sz,.055,.025,.055)
                wstone(trim,a,sy+.255,sz,.023,.032,.023,8,.015)
            length=w-half-.075
            for h in [.07,.175]:
                wbox(trim,side*(half+.065+length*.5),y+h,-d-.027,length,.022,.021)
            for k in range(1,round(length/.30)+1):
                x=side*(w-.025-(k-1)*length/round(length/.30))
                wbox(edge,x,y+.104,-d-.027,.041,.24,.041)
                wbox(trim,x,y+.217,-d-.027,.052,.023,.052)
