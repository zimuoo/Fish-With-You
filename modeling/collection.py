"""Additional species. Shared mesh utilities are defined by build.py."""
import bpy, numpy as np, random
from pathlib import Path
from math import sin,cos,pi,exp,sqrt
from mathutils import Vector as V
exec((Path(__file__).with_name("build.py")).read_text().split("def pigment(")[0])
# id, body depth, thickness, peduncle, fork length, tail height, fork inset, dorsal, anal, flank, belly, fin pigment
specs=[
 ('Paradise',.141,.072,.047,.31,.133,.07,.195,.18,'158592','bfcac7','cb142a'),
 ('Betta',.113,.073,.048,.39,.337,-.04,.278,.336,'0874b3','72d8ec','cb0829'),
 ('Cloud',.078,.051,.023,.18,.086,.04,.141,.128,'6c9194','ffadaa','e33221'),
 ('Guppy',.085,.056,.029,.315,.208,-.018,.149,.091,'61c8ed','b0e7f5','fba22b'),
 ('Parrot',.228,.123,.082,.19,.142,-.03,.28,.232,'7caddd','bbe2f3','4579c3'),
 ('Medaka',.089,.058,.029,.16,.092,.026,.119,.129,'ed9f42','fff0c4','74b6b3'),
 ('Skirt',.153,.071,.028,.18,.132,.079,.279,.26,'ff5b82','ffb4cc','958c9f'),
 ('Tiger',.167,.082,.049,.174,.104,.068,.258,.207,'fb9b36','ffdb91','de3921'),
 ('Blacktail',.107,.061,.029,.186,.125,.101,.224,.151,'88abac','eff6f5','615566'),
 ('GoldBarb',.124,.071,.041,.178,.098,.08,.212,.142,'efac24','ffcd68','dc4821'),
 ('Comet',.161,.108,.043,.284,.185,.125,.276,.183,'f75a09','ffd46d','eb4310'),
 ('Denison',.082,.056,.025,.165,.122,.094,.156,.104,'b49f57','fff3ac','e8d54d'),
 ('Ruby',.103,.062,.024,.156,.074,.054,.164,.138,'ee092e','ff525e','e60a22'),
 ('Gourami',.136,.068,.057,.171,.137,.029,.187,.167,'fbc21e','ffdd69','206845'),
 ('Snakehead',.089,.079,.056,.115,.123,-.028,.192,.157,'36594d','a8c1bf','094288'),
 ('Ranchu',.211,.148,.061,.158,.152,.031,0,.169,'f88808','ffcd31','ff9419'),
 ('Discus',.286,.087,.087,.094,.11,-.019,.352,.346,'b54119','e48348','b54321'),
 ('Butterfly',.116,.085,.038,.347,.241,.154,.198,.235,'f2f0e9','ffffff','e9ecff'),
 ('Altum',.294,.077,.043,.186,.178,.041,.745,.694,'ffe37d','fff2c3','f5bf56')]
def rgb(h):return np.array(list(bytes.fromhex(h)))/255
def albedo(i,base,belly):
    y,x=np.mgrid[-1:1:512j,0:1:1024j]
    noise=np.random.default_rng(i+11).normal(0,.026,x.shape)
    u=x+.013*np.sin(10*y+9*x)+.005*np.cos(19*y)+noise*.13
    col=blend(rgb(belly),rgb(base),.87+y*.93)
    col*=1-.31*np.maximum(0,y[...,None])**3
    def paint(color,f):
        nonlocal col
        col=blend(col,rgb(color),f)
    def bars(color,centers,w,angle=0):
        for c in centers:paint(color,(w-abs(u-c+y*angle))*105)
    if i==0:
        bars('dc1020',np.arange(.055,.84,.103),.035,.025)
        paint('c0d4df',(x-.82)*8)
        paint('142c35',(.052-np.hypot(x-.758,(y+.08)*.23))*100)
    if i==1:paint('082457',(-y+.24-x*.51)*2.1)
    if i==2:
        paint('bd2241',(x<.74)*np.clip(.15-y,0,.8))
        paint('431d39',(.115-abs(y-.07))*38)
        paint('fffadc',(.103-abs(y-.26))*39)
        paint('ff152b',(.234-x)*11)
    if i==3:
        waves=np.sin(24*y+4*np.sin(28*x+2*y))+np.cos(56*x-7*y)
        paint('162698',(waves+.43)*3*(x<.762))
        paint('e5faff',(waves-1.24)*6)
    if i==4:
        bars('081533',[.085,.256,.447,.614,.816],.067,-.029)
        paint('9bdeff',np.maximum(0,np.sin(57*x+14*y)*np.sin(y*7)-.71)*2)
    if i==5:paint('fffdd3',((np.sin(240*x+21*y)+np.cos(y*43)+noise*9)-1.08)*3*(y>.15))
    if i==6:
        col=blend(rgb("ff3064"),rgb("fff0e7"),np.clip((x-.704)*2.4-.47*y,0,1))
        paint("983139",np.exp(-((x-.766)/.046)**2-((y+.19)/.38)**2))
    if i==7:bars('101627',[.177,.493,.835],.059,.042)
    if i==8:paint('14232b',(.31-x)*13*np.clip(.2-abs(y+.35),0,1)*6)
    if i==9:bars('343a19',[.16,.29,.375,.53,.66],.019,.014)
    if i==11:
        paint('11101b',(.16-abs(y-.01))*36)
        paint('f73012',(.136-abs(y-.26))*32*np.clip((x-.44)*17,0,1))
    if i==12:paint('85112f',(.24-abs(y+.15))*5*(np.cos(x*58)>0)*(x<.76))
    if i in [13,14]:
        paint('834727' if i==13 else '121c28',(np.cos(54*u+y*3)-.54)*1.51*(x<.81)*(y>-.35))
    if i==15:paint('ff5709',(x-.56)*4)
    if i==16:
        paint('76dfdb',(np.cos(y*34+4*np.sin(9*x+y*2)+np.sin(32*x))-.35)*4)
    if i==18:bars('cc201c',[.23,.51,.815],.047,.05)
    # Offset scale pockets. Each has its own reflective lip and dark recess.
    yscale=y*(.55+.45*np.sin(np.pi*x)**.74)
    row=yscale*(12 if i not in (9,15,10) else 8)+.31*np.sin(x*6)
    cells=np.random.default_rng(i+27).uniform(.4,1,(36,48))
    def smoothnoise(a,b):
        ia=np.floor(a).astype(int);ib=np.floor(b).astype(int)
        u=a-ia;v=b-ib
        u=u*u*(3-2*u);v=v*v*(3-2*v)
        return (cells[ib,ia]*(1-u)+cells[ib,ia+1]*u)*(1-v)+(cells[ib+1,ia]*(1-u)+cells[ib+1,ia+1]*u)*v
    flake=smoothnoise(x*36+.21*np.sin(row*3),row+17+.21*np.sin(53*x))

    if i==3:
        paint('e5f9ff',.47*np.maximum(0,np.cos(x*141+4*np.cos(8*y))))
    if i==1:
        paint('43c8e4',np.maximum(0,flake-.56)*.94*(x<.83))
        paint('98153a',(.087-abs(x-.763))*(y<-.11)*8)
    if i==16:
        paint('62b6bd',np.maximum(0,np.cos(y*39+2*np.sin(17*x)+np.sin(13*y))-.61)*1.94)
    if i==15:paint('fff0a4',(x-.18)*np.maximum(0,y)*.41)
    if i==4:paint('141638',np.maximum(0,np.cos(x*86+2*np.sin(y*9))-.63)*(y>0.52))
    if i==9:paint('0c2212',np.maximum(0,np.sin(x*93+3*y)-.68)*2.4)

    dx=(x*(34 if i!=9 else 20)+.5*(np.floor(row)%2))%1-.5
    edge=np.exp(-abs((row%1)-.688+dx**2*1.98)*12)*(x<.75)
    col*=1-edge[...,None]*(.91 if i==9 else .44)
    rim=np.exp(-abs((row%1)-.786+dx**2*1.98)*18)
    col+=((rim*.28+(flake-.73)*.165)*np.clip((.82-x)*16,0,1)*(.66+.32*y))[...,None]
    col+=((.12*flake+.04*np.sin(36*y))*np.maximum(0,y-.32))[...,None]
    col+=((.115*edge+.07*np.cos(27*y+4*x))*np.maximum(0,y)+noise)[...,None]
    col*=1-.34*np.exp(-abs(x-.733-.093*y*y+.047*y)*180)[...,None]
    return col

def membrane(i,hexcode,tail):
    v,u=np.mgrid[0:1:256j,0:1:256j]
    color=np.broadcast_to(rgb(hexcode),(*u.shape,3)).copy()
    def ink(code,f):
        nonlocal color
        color=blend(color,rgb(code),f)
    if i in [0,1]:
        ink('084ea3',(1-v*1.9+.23*np.sin(61*u))*(.42 if tail else 1.21))
        ink('34031c',(v-.92)*9)
    if i==2:ink('cacc50',(1-v)*1.54)
    if i==3:
        ink('42bceb',(1-v)*1.38)
        ink('181468',(np.sin(u*123+np.sin(v*23)*1.48)+np.cos(v*25+u*5)-.16)*4)
    if i==3:
        ink('ffb625',(v-.73)*2.96)
    if i==7:ink('101b25',(1-v)*1.69)
    if i==8:ink('12141a',(.189-abs(u-.51))*12)
    if i==11:
        if tail:ink('100c1a',(abs(v-.64)-.136)*22)
        else:ink('ed3526',(v-.66)*5)
    if i==13:ink('f7e994',(np.cos(u*67)+np.cos(v*38)-1.23)*2)
    if i==14:ink('e12736',(v-.93)*24)
    if i==16:ink('70d5df',(np.sin(u*137+v*4)-.14)*4)
    if i==18:ink('bd151b',(v-.56)*2.4)
    rays=np.cos(u*157+2*np.sin(13*u+v*2)+np.sin(v*6+u*15)*.57)
    splits=np.cos(u*313+2*np.sin(15*u)+v*3)
    if i==1:
        ink('182840',(.31-v+.097*rays)*2.6)
        ink('fa1741',np.maximum(0,splits)*.31)
    if i in (10,17):ink('eeefea',(v-.65)*1.9)
    if i==18:ink('d51812',np.clip(.21-abs(u-.47),0,.2)*4)
    return color*(.84+.134*rays+.067*splits*v)[...,None]

pupil=material('Obsidian',(.002,.005,.009),.13)
spark=material('Catchlight',(.95,1,1),.1)
for i,(name,h,w,neck,length,span,notch,dorsal,anal,base,belly,fin) in enumerate(specs):
    group=bpy.data.objects.new(name,None)
    bpy.context.collection.objects.link(group)
    group.location=((i%5)*1.63,0,-(i//5)*1.65)
    deep=i in (4,6,7,15,16,18)
    peak=.55 if deep else .61
    def dimensions(t):
        u=t/peak if t<peak else (1-t)/(1-peak)
        bulge=sin(u*pi/2)**(.53 if i in (15,16) else .97 if deep else 1.22)
        if t>peak:bulge=sin(u*pi/2)**(.46 if i in (4,15,16) else .77)
        m=neck*(1-t)**2
        lift=(.02 if i in (3,5,8) else -.021 if deep else 0)*(2*t-1)
        if i==6:
            bulge=sin(pi*t)**(.64+.52*(1-t))*(.39+1.03*t)
            lift=.051*(.45-t)
        if i in (4,15,16):bulge=bulge**.72
        if i in (10,15):lift+=.037*sin(pi*t*1.26)
        if i==1:lift+=.039*sin(pi*t*.83)
        if i in (3,5,8):lift+=.013*t**3
        if i in (16,18):lift-=.032*t**3
        if i==14:bulge=bulge**.56
        return h*bulge+m,w*bulge+.39*m,lift
    def section(t,b):
        r,d,lift=dimensions(t)
        a=tau*b
        cap=min(1,t*52)**.39
        gill=1+.062*exp(-((t-.766)/.029)**2)-.042*exp(-((t-.725)/.012)**2)
        snout=1-.095*exp(-((t-.924)/.051)**2)
        belly_curve=1+(.21 if i in (5,10,15) else .089)*sin(pi*t)*max(0,-sin(a))
        return ((t-.5)*.65,lift+r*sin(a)*cap*snout*belly_curve,d*cos(a)*cap*gill),t,.5+.5*sin(a)
    body=Surface();body.grid(56,28,section)
    body.finish(name+'Skin',material(name+'Scales',rgb(base),.35,albedo(i,base,belly)),group)
    def web(part,fn,tail=False):
        shape=Surface()
        shape.grid(92 if i in (1,17,18) else 56,14,fn)
        shape.finish(name+part,material(name+part,rgb(fin),.48,membrane(i,fin,tail)),group)
    def tail(u,v):
        a=2*u-1
        billow=i in (1,3,17)
        wave=(.008 if billow else .003)*(sin(37*u)+.46*sin(101*u))
        if i in (10,17):
            ext=length*(.44+.62*sin(abs(a)*2.22)**1.5)+wave*.68
            fan=span*(a*.87+.14*sin(2*a))+.032*sin(8*u)
        elif i in (1,3,4,14,15):
            angle=a*(1.41 if i==1 else 1.16)
            ext=length*cos(angle)+wave
            fan=span*sin(angle)
        else:
            ext=length-notch*(1-abs(a)**1.32)-.024*a**10+wave
            fan=a*span
        if i==17:
            fan+=.026*sin(4*v+1.7*u)
        fold=(.038 if billow else .011)*sin(23*u+v*2)*v**1.6
        return (-.308-ext*v,dimensions(.02)[2]+a*neck*.71*(1-v)+fan*v-.042*v*(i in (1,3,10)),fold),u,v
    web('Tail',tail,True)
    for sign,size,label in [(1,dorsal,'Dorsal'),(-1,anal,'Anal')]:
        if not size:continue
        start=.745 if i in (0,1,4,13,14,16,18) else .62 if sign==1 else .431
        if i==6:start=.615 if sign==1 else .502
        end=.052 if deep or i in (0,1,13,14) else .228
        if i==6:end=.258 if sign==1 else .105
        def blade(u,v):
            t=start+(end-start)*u
            radius,_,lift=dimensions(t)
            crest=sin(pi*u)**(.39 if i in (0,1,4,13,14,16) else .83)
            ridge=(size-radius)*crest
            extension=.083 if i not in (0,1,17,18) else .227 if i!=18 else .326
            if i==6:
                extension=.036 if sign==1 else .067
                ridge*=.84+.17*u
            if i==18:
                ridge*=.99-.45*u
                extension=.21+.34*u
            if i==17:
                extension=.22+.12*u
                ridge*=.77+.43*u
            if i==1:
                extension=.118+.23*u
                ridge*=.79+.27*u
            if i in (2,5,8,9,11,12):extension=.039+.067*u
            if i in (0,13,14):ridge*=.68+.39*u
            ripple=.012*sin(47*u)*v*v if i in (1,3,17) else 0
            return ((t-.5)*.65-extension*v*crest,lift+sign*(radius*(.77+.23*v)+v*ridge+ripple),.012*sin(29*u)*v),u,v
        web(label,blade)
    for side in (-1,1):
        def pectoral(u,v):
            reach=(.238 if i==17 else .106)*v*sin(u*pi)**.47
            return (.168-u*.041-reach,-.129*h-u*h*.41-reach*(.56+u*.81),side*(w*.81+reach*.58)),u,v
        web('Pectoral'+str(side),pectoral)
        if i in (0,13,16,18):
            thread=Surface()
            thread.grid(24,6,lambda u,v:((.148-u*u*.284,-h*.56-u*(.56 if i==18 else .26)+.004*cos(tau*v),side*(w*.54+.055*u)+.004*sin(tau*v)),u,v))
            thread.finish(name+'Filament'+str(side),spark,group)
    if i not in (0,13,16,18):
        def pelvic(u,v):
            radius,_,lift=dimensions(.56)
            return (.083-u*.074-v*.098,lift-radius*.73-v*.089*sin(u*pi)**.6,.022+.023*v),u,v
        web('Pelvic',pelvic)
    if i==6:
        web("Adipose",lambda u,v:((-.21-.055*u,.068+.021*sin(pi*u)*v,0),u,v))
    if i==15:
        hood=Surface()
        for j in range(13):
            ang=j*2.4
            hood.grid(14,16,lambda u,v:((.236+.067*cos(ang)+.085*sin(pi*u)*cos(tau*v),.024+.066*sin(ang)+.088*cos(pi*u),.048*sin(j*1.1)+.084*sin(pi*u)*sin(tau*v)),u,v))
        hood.finish(name+'Hood',material('Wen',(.95,.124,.005),.39),group)
    iris=material(name+'Iris',(.82,.34,.07) if deep else (.58,.66,.62),.28)
    location=.892 if i==6 else .864 if deep else .894
    r,depth,lift=dimensions(location)
    for mat,scale,offset in [(iris,1,0),(pupil,.656,.007),(spark,.153,.015)]:
        eyes=Surface()
        for side in [-1,1]:
            rad=(.034 if deep else .026)*scale
            eyes.grid(12,16,lambda u,v:(((location-.5)*.65+rad*sin(pi*u)*cos(tau*v)+.006*(mat==spark),lift+.13*r+rad*cos(pi*u)+.007*(mat==spark),side*((.13 if i==15 else depth)+offset+.01*scale*sin(pi*u)*sin(tau*v))),u,v))
        eyes.finish(name+mat.name,mat,group)
    lips=Surface()
    lips.grid(10,8,lambda u,v:((.326-.019*(2*u-1)**2,dimensions(1)[2]+.002*cos(v*tau),w*.42*(2*u-1)+.002*sin(v*tau)),u,v))
    lips.finish(name+'Mouth',pupil,group)
bpy.ops.wm.save_as_mainfile(filepath=str(root/'modeling'/'Collection.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(root/'public'/'collection.glb'),export_format='GLB',export_yup=True)
