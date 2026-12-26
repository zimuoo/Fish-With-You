"""Double-eaved summit hall. Local height is measured up from the mountain terrace."""
def summit_hall():
    cx=388-1.78/S
    cy=340-(2.16+1.39)/S
    cz=(.21-7.02)/S
    def stonework(m,x,y,z,w,h,d):
        box(part('大雄宝殿',m),cx+x,cy-y,cz+z,w,h,d)
    def column(m,x,z,y,h,r,q,n=10):
        tube(part('大雄宝殿',m),(cx+x,cy-y,cz+z),(cx+x,cy-y-h,cz+z),r,q,n)

    # Projecting mouldings and open stone balustrades wrap the terrace.
    for m,y,w,h,d in [(rock,-6,226,16,132),(stepstone,-4,228,2,134),
                      (granite,0,229,4,135),(rock,2,230,1,136),(limestone,3.6,232,2.3,137)]:
        stonework(m,0,y,0,w,h,d)
    for i in range(12):
        # Preserve the outer riser's contact with the start of the cloud bridge.
        stonework(granite,0,-4.25-i*.605,68+i*2.3,46,18.5-i*1.21,2.42)
        for side in (-1,1):
            stonework(limestone,21.8*side,-3-i*.605,68+i*2.3,2.6,20-i*1.21,2.42)
    for side in (-1,1):
        for i in range(9):
            x=side*(24+11*i)
            if i<8:
                for y,h in [(6,1.3),(12.1,1.1)]:
                    stonework(limestone,x+side*5.5,y,65,11,h,1.35)
                    stonework(limestone,side*112,y,57-i*16,1.35,h,16)
                for k in (-1,1):
                    stonework(limestone,x+side*(5.5+1.8*k),9,65,.73,5.6,.88)
                    stonework(limestone,side*112,9,57-i*16+2.8*k,.88,5.6,.73)
            for a,b in [(x,65)]+([(side*112,65-i*16)] if i else []):
                stonework(limestone,a,9.3,b,1.85,9.6,1.85)
                stonework(granite,a,13.1,b,2.3,.7,2.3)
                column(limestone,a,b,13.6,1.2,.86,1.28,7)
                column(limestone,a,b,14.8,1.6,1.28,.08,7)

    # Solid core, freestanding lower gallery, then the clerestory inside the lower hip roof.
    stonework(red,0,27,0,174,44,62)
    stonework(rock,0,6.3,0,178,3.2,67)
    stonework(granite,0,7.9,0,180,1.15,69)
    stonework(red,0,76,0,168,30,70)

    def elevation(end,sign):
        # Along the facade, height, distance out from the centre. Rotate the
        # elevation to carry the same joinery around both visible side walls.
        def plan(u,v):
            return (sign*v,-sign*u) if end else (sign*u,sign*v)
        def point(u,y,v):
            x,z=plan(u,v)
            return (cx+x,cy-y,cz+z)
        def block(m,u,y,v,w,h,d):
            x,z=plan(u,v)
            stonework(m,x,y,z,d if end else w,h,w if end else d)
        def shaft(m,u,v,y,h,r,q,n=10):
            column(m,*plan(u,v),y,h,r,q,n)
        def fillet(m,u,y,v,a,b,r):
            # Fine inlay uses a single strip per stroke to keep the scene light.
            k=r*.5/sqrt(a*a+b*b)
            part('大雄宝殿',m).face([point(u+t*a+j*b*k,y+t*b-j*a*k,v)
                                    for t,j in [(0,1),(1,1),(1,-1),(0,-1)]])
        def diamond(m,u,y,v,a,b,r):
            for j in (-1,1):
                for k in (-1,1):
                    fillet(m,u,y+k*b,v,j*a,-k*b,r)

        # Iron-coloured recesses remain the lamp-controlled window meshes.
        for upper in (False,True):
            count=3 if end else 7
            pitch=(22 if upper else 19) if end else (23 if upper else 24.5)
            face=(84 if upper else 87) if end else (35 if upper else 31)
            for i in range(count):
                u=pitch*(i-(count-1)*.5)
                high=80 if upper else 39
                low=67 if upper else 8
                block(timber,u,(high+low)/2,face+.5,pitch-1,high-low,1.1)
                # The lower bays have panelled double doors, the upper bays
                # have continuous transoms set back behind the second colonnade.
                width=(pitch-2.5)/2
                sill=68 if upper else 19
                light=(high+sill)/2
                for side in (-1,1):
                    c=u+side*width/2
                    block(red,c,(high+low)/2,face+1.27,width-.28,high-low-.45,.64)
                    block(iron,c,light,face+1.66,width-1.45,high-sill-1.6,.27)
                    for y in (sill+1,high-1):
                        fillet(gold,c-width/2+.7,y,face+1.88,width-1.4,0,.31)
                    for j in (-1,1):
                        fillet(gold,c+j*(width/2-.78),sill+.8,face+1.88,0,high-sill-1.6,.28)
                    for j in (-1,0,1):
                        block(timber,c+j*(width-1.4)/4,light,face+1.98,.44,high-sill-2,.47)
                    for j in range(-1 if upper else -2,2 if upper else 3):
                        block(timber,c,light+j*3.45,face+2,width-1.3,.45,.54)
                    diamond(gold,c,light,face+2.35,width*.30,4,.44)
                    if not upper:
                        block(timber,c,13.5,face+1.61,width-1.72,7.9,.39)
                        block(red,c,13.5,face+1.85,width-2.45,7.1,.55)
                        diamond(gold,c,13.5,face+2.19,width*.26,2.48,.32)
                        fillet(gold,c-width/2+.42,18.43,face+2.21,width-.84,0,.46)
                        block(gold,c-side*(width/2-.83),17,face+2.24,.96,1.94,.86)

            # Each column receives a painted tie, crossed arms and a stepped
            # cantilever projecting out to the purlin under the edge of the tiles.
            span=(39 if upper else 46) if end else (86 if upper else 91)
            depth=(86 if upper else 91) if end else (39 if upper else 46)
            y=82 if upper else 44
            base=63 if upper else 4.75
            pitch=2*span/count
            block(indigo,0,y,depth,2*span+4,6,4.8)
            block(blue,0,y+3.65,depth,2*span+7,1.6,6.7)
            for dy,m in [(-3,gold),(-2.25,cyan),(2.25,cyan),(3,gold)]:
                block(m,0,y+dy,depth+2.62,2*span+4,.39,.65)
            block(timber,0,y+9.9,depth+10,2*span+23,2.8,3.5)
            block(cyan,0,y+8.43,depth+10,2*span+22,.55,3.65)
            for i in range(count+1):
                u=-span+i*pitch
                # Corner columns support both faces.
                if not end or i not in (0,count):
                    if not upper:
                        block(granite,u,5.39,depth,7.4,1.4,7.4)
                        shaft(rock,u,depth,6,1.25,3.5,2.9)
                        shaft(limestone,u,depth,7.22,1.2,2.9,3.26)
                        shaft(granite,u,depth,8.35,.8,3.26,2.32)
                    shaft(red,u,depth,base if upper else 9,y-(base if upper else 9),1.75 if upper else 2.33,1.79,14)
                    for H in ([y-4] if upper else [9.3,39]):
                        r=1.99 if H>15 else 2.46
                        shaft(gold,u,depth,H,.7,r,r)
                block(blue,u,y-2.7,depth,5.24,2.05,5.54)
                for k in range(3):
                    v=depth+4+k*2.93
                    block([blue,indigo,blue][k],u,y+4.5+k*1.68,v,3.1+k*2.85,1.7,3.8)
                    block([cyan,blue,cyan][k],u,y+3.82+k*1.68,v,1.93,1.54,6.8)
                    block(gold,u,y+3.82+k*1.68,v+3.46,1.12,.84,.26)
                if i==count:continue
                c=u+pitch/2
                block(blue,c,y+6.2,depth+5.4,2.9,3.5,11.4)
                block(cyan,c,y+7.7,depth+10,5,1.2,3.4)
                block(gold,c,y+6.2,depth+11,1.6,1.6,.4)
                for j in (-1,1):
                    diamond(cyan,c+j*pitch*.3,y,depth+2.55,pitch*.14,1.62,.44)
                    fillet(gold,c+j*pitch*.2,y,depth+2.63,j*pitch*.2,0,.45)
                diamond(gold,c,y,depth+2.57,pitch*.16,2,.55)
                block(ivory,c,y,depth+2.72,1.13,1.13,.6)
    for side in (-1,1):
        elevation(False,side)
        elevation(True,side)

    roof('大雄宝殿 · 下檐',cx,cy-59,cz,244,128,25)
    roof('大雄宝殿 · 上檐',cx,cy-96,cz,221,111,34)
    # Hanging plaque, rebated border and gilt corner keys.
    stonework(timber,0,40,54,66,18,3)
    stonework(indigo,0,40,55.56,63,16,.45)
    for side in (-1,1):
        stonework(red,side*24,45,50.7,2.8,8,8)
        stonework(gold,0,40+side*8.15,56,64,.87,1.18)
        stonework(gold,side*31.55,40,56,.87,16,1.18)
        stonework(gold,0,40+side*7.02,55.95,61,.31,.51)
        for t in (-1,1):
            stonework(gold,t*30.15,40+side*5.93,56,1.82,2.23,.76)
            stonework(indigo,t*30.15,40+side*5.93,56.4,.87,1.07,.32)
    lettering('宝殿金匾',cx,cy-40,cz+56.2,58,16,'殿寶雄大',gold)
summit_hall()
