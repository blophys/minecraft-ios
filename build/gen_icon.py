import math, struct, zlib, os
S = 512
buf = bytearray(S*S*4)
def px(x,y,c):
    if 0<=x<S and 0<=y<S:
        i=(y*S+x)*4; buf[i]=c[0]; buf[i+1]=c[1]; buf[i+2]=c[2]; buf[i+3]=255
def rect(x0,y0,x1,y1,c):
    for y in range(max(0,y0),min(S,y1)):
        for x in range(max(0,x0),min(S,x1)): px(x,y,c)
def poly(pts,c):
    ys=[p[1] for p in pts]; y0=max(0,int(min(ys))); y1=min(S,int(max(ys))+1)
    n=len(pts)
    for y in range(y0,y1):
        xs=[]
        for i in range(n):
            x1,yy1=pts[i]; x2,yy2=pts[(i+1)%n]
            if (yy1<=y<yy2) or (yy2<=y<yy1):
                xs.append(x1+(y-yy1)*(x2-x1)/(yy2-yy1))
        xs.sort()
        for j in range(0,len(xs)-1,2):
            for x in range(max(0,int(xs[j])),min(S,int(xs[j+1])+1)): px(x,y,c)
# sky background gradient
for y in range(S):
    t=y/S
    c=(int(90+90*(1-t)),int(150+70*(1-t)),int(230+20*(1-t)))
    for x in range(S): px(x,y,c)
# grass block isometric
cx,cy=256,270; w=170; h=98
top=[(cx,cy-h),(cx+w,cy),(cx,cy+h),(cx-w,cy)]
left=[(cx-w,cy),(cx,cy+h),(cx,cy+h+150),(cx-w,cy+150)]
right=[(cx+w,cy),(cx,cy+h),(cx,cy+h+150),(cx+w,cy+150)]
poly(left,(120,86,52)); poly(right,(96,68,40)); poly(top,(104,190,66))
# grass fringe
for i in range(16):
    x0=cx-w+int(i*2*w/16)
    poly([(x0,cy+int(abs(i-8)*6)),(x0+14,cy+int(abs(i-8)*6)+6),(x0+10,cy+44),(x0-2,cy+38)],(88,168,56))
# pixel speckles
import random
random.seed(7)
for i in range(900):
    x=random.randint(cx-w,cx+w); y=random.randint(cy,cy+150)
    if y>cy+abs(x-cx)*0.576+30: continue
    c=random.choice([(116,96,60),(130,102,64),(84,60,34),(96,176,58),(112,198,70)])
    rect(x,y,x+5,y+5,c)
# outline
for pts in (top,left,right):
    for i in range(len(pts)):
        x1,y1=pts[i]; x2,y2=pts[(i+1)%len(pts)]
        steps=int(max(abs(x2-x1),abs(y2-y1)))
        for s in range(steps+1):
            x=int(x1+(x2-x1)*s/max(1,steps)); y=int(y1+(y2-y1)*s/max(1,steps))
            rect(x-2,y-2,x+3,y+3,(40,32,24))
# shadow
for y in range(430,470):
    for x in range(140,372):
        if (x-256)**2/13000+(y-450)**2/500<1:
            i=(y*S+x)*4; buf[i]=int(buf[i]*0.55); buf[i+1]=int(buf[i+1]*0.55); buf[i+2]=int(buf[i+2]*0.55)
raw=b''.join(b'\x00'+bytes(buf[y*S*4:(y+1)*S*4]) for y in range(S))
def chunk(t,d):
    c=t+d; return struct.pack('>I',len(d))+c+struct.pack('>I',zlib.crc32(c)&0xffffffff)
png=b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',S,S,8,6,0,0,0))+chunk(b'IDAT',zlib.compress(raw,9))+chunk(b'IEND',b'')
base=os.path.dirname(os.path.abspath(__file__))
for d in ['mipmap-mdpi','mipmap-hdpi','mipmap-xhdpi','mipmap-xxhdpi','mipmap-xxxhdpi']:
    p=os.path.join(base,'..','res',d); os.makedirs(p,exist_ok=True)
    open(os.path.join(p,'ic_launcher.png'),'wb').write(png)
assets_dir=os.path.join(base,'..','assets')
os.makedirs(assets_dir,exist_ok=True)
open(os.path.join(assets_dir,'icon-512.png'),'wb').write(png)
appicon_dir=os.path.join(base,'..','ios','Assets.xcassets','AppIcon.appiconset')
os.makedirs(appicon_dir,exist_ok=True)
S3=1024
buf3=bytearray(S3*S3*4)
for y in range(S3):
    sy=y>>1
    for x in range(S3):
        sx=x>>1
        si=(sy*S+sx)*4; di=(y*S3+x)*4
        buf3[di:di+4]=buf[si:si+4]
raw3=b''.join(b'\x00'+bytes(buf3[y*S3*4:(y+1)*S3*4]) for y in range(S3))
png3=b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',S3,S3,8,6,0,0,0))+chunk(b'IDAT',zlib.compress(raw3,9))+chunk(b'IEND',b'')
open(os.path.join(appicon_dir,'AppIcon.png'),'wb').write(png3)
# Downsample 512 -> 192 for iOS/PWA icon
S2=192
buf2=bytearray(S2*S2*4)
for y in range(S2):
    sy=int(y*S/S2)
    for x in range(S2):
        sx=int(x*S/S2)
        si=(sy*S+sx)*4; di=(y*S2+x)*4
        buf2[di:di+4]=buf[si:si+4]
raw2=b''.join(b'\x00'+bytes(buf2[y*S2*4:(y+1)*S2*4]) for y in range(S2))
png2=b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',S2,S2,8,6,0,0,0))+chunk(b'IDAT',zlib.compress(raw2,9))+chunk(b'IEND',b'')
open(os.path.join(assets_dir,'icon-192.png'),'wb').write(png2)
print('icon ok', len(png), len(png2))
