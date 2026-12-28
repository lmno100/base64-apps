# synthetic doodles: shapes as polylines, bent and shaken the way a hurried hand does it
import numpy as np, cv2, math
NAMES=['circle','square','triangle','star','heart','zigzag','spiral','cross','house','face']
def arc(cx,cy,rx,ry,a,b,n=40): t=np.linspace(a,b,n); return np.c_[cx+rx*np.cos(t),cy+ry*np.sin(t)]
def seg(P,n=14):
    P=np.array(P,float); return np.concatenate([np.linspace(P[i],P[i+1],n) for i in range(len(P)-1)])
def scribble(r):  # the eleventh answer: lines, bits of shapes and aimless loops, so half a drawing is not mistaken for a whole one
    u=r.uniform; m=r.integers(4)
    if m==0: a=u(0,3.15); q=seg([[-math.cos(a),-math.sin(a)],[math.cos(a),math.sin(a)]],30); return [q+np.c_[np.zeros(30),np.sin(np.linspace(0,3.14,30))*r.normal(0,.12)]]
    if m==1: s=u(0,6.3); return [arc(0,0,1,u(.7,1.3),s,s+u(1,4.2))]
    if m==2:
        k=r.choice([1,2,3,4,8,9]); q=shape(k,r)[0]; n=len(q); return [q[:max(6,int(n*(u(.2,.5) if k!=9 else u(.2,.6))))]]
    n=r.integers(3,6); P=r.uniform(-1,1,(n,2)); t=np.linspace(0,n-1,60); return [np.c_[np.interp(t,range(n),P[:,0]),np.interp(t,range(n),P[:,1])]] if n<4 else [np.c_[np.interp(t,range(n),P[:,0]),np.interp(t,range(n),P[:,1])],seg(r.uniform(-1,1,(2,2)))]
def shape(k,r):
    T=2*math.pi; u=r.uniform
    if k==10: return scribble(r)
    if k==0:
        s=u(0,T); q=arc(0,0,1,u(.72,1.25),s,s+r.choice([-1,1])*u(.88,1.15)*T,60); return [q*(1+np.linspace(-.5,.5,60)*r.normal(0,.13))[:,None]+np.linspace(0,1,60)[:,None]*r.normal(0,.07,2)]  # ends rarely meet
    if k==1:
        w,h=1,u(.7,1.25); P=np.array([[-w,-h],[w,-h],[w,h],[-w,h]])+r.normal(0,.09,(4,2)); i=r.integers(4); P=np.roll(P,i,0)
        if r.random()<.25: return [seg([P[j],P[(j+1)%4]]) for j in range(4)]
        return [seg([*P,P[0]+r.normal(0,.12,2)])]
    if k==2:
        P=np.array([[u(-.35,.35),-1],[1,u(.7,1)],[-1,u(.7,1)]])+r.normal(0,.09,(3,2)); P=np.roll(P,r.integers(3),0); return [seg([*P,P[0]+r.normal(0,.12,2)])]
    if k==3:
        if r.random()<.72:  # one line pentagram
            a=[-math.pi/2+i*2*T/5+r.normal(0,.09) for i in range(5)]; P=np.array([[math.cos(x)*u(.85,1.1),math.sin(x)*u(.85,1.1)] for x in a]); return [seg([*P,P[0]+r.normal(0,.12,2)])]
        q=u(.38,.55); P=np.array([[math.cos(-math.pi/2+i*T/10)*(1 if i%2==0 else q),math.sin(-math.pi/2+i*T/10)*(1 if i%2==0 else q)] for i in range(10)])+r.normal(0,.05,(10,2)); return [seg([*P,P[0]],8)]
    if k==4:
        t=np.linspace(0,T,80); x=16*np.sin(t)**3/16; y=-(13*np.cos(t)-u(4,6)*np.cos(2*t)-2*np.cos(3*t)-np.cos(4*t))/15; P=np.c_[x*u(.8,1.1),y]
        return [P] if r.random()<.6 else [P[:41],P[40:][::-1]]
    if k==5:
        n=r.integers(4,8); P=np.array([[-1+2*i/(n-1),(1 if i%2 else -1)*u(.4,.9)] for i in range(n)]); P[:,1]*=r.choice([-1,1])
        if r.random()<.3: P=P[:,::-1]
        return [seg(P)]
    if k==6:
        n=u(2.1,3.6); t=np.linspace(0.05,1,110); s=u(0,T); d=r.choice([-1,1]); return [np.c_[t*np.cos(s+d*t*n*T),t*np.sin(s+d*t*n*T)*u(.85,1.1)]]
    if k==7:
        g=u(-.2,.2); a=u(-.12,.12) if r.random()<.6 else math.pi/4+u(-.15,.15); R=np.array([[math.cos(a),-math.sin(a)],[math.sin(a),math.cos(a)]]); return [seg([[-1,g],[1,g]])@R, seg([[g,-1],[g,1]])@R]
    if k==8:
        h=u(-.25,.1); w=u(.7,1); o=[seg([[-w,h],[-w,1],[w,1],[w,h]]+([[-w,h]] if r.random()<.75 else [])),seg([[-w-u(0,.25),h],[u(-.15,.15),-1],[w+u(0,.25),h]])]
        if r.random()<.55: d=u(.12,.25); x=u(-.3,.3); o.append(seg([[x-d,1],[x-d,u(.3,.55)],[x+d,.45],[x+d,1]]))
        if r.random()<.25: x=u(-.5,.5); o.append(seg([[x-.15,h+.2],[x+.15,h+.2],[x+.15,h+.45],[x-.15,h+.45],[x-.15,h+.2]],6))
        return o
    o=[arc(0,0,1,u(.85,1.15),0,T*u(.96,1.06),60)]; y=u(-.4,-.15); d=u(.28,.45); e=u(.03,.14)
    for s in (-1,1): o.append(arc(s*d,y,e,e*u(.8,1.8),0,T,10) if r.random()<.7 else seg([[s*d,y-.12],[s*d,y+.12]]))
    c=u(.35,.55); up=r.random()<.85; o.append(arc(0,u(.05,.2) if up else .7,c,u(.25,.45),(.12 if up else math.pi+.12),(math.pi-.12 if up else T-.12),20)); 
    if r.random()<.2: o.append(seg([[0,-.05],[0,.12]]))
    return o
def draw(k,r,N=28):
    S=shape(k,r); a=r.normal(0,.14); 
    if k in(0,6,10): a=r.uniform(0,6.28)
    M=np.array([[math.cos(a),-math.sin(a)],[math.sin(a),math.cos(a)]])@np.array([[r.uniform(.75,1.1),r.normal(0,.12)],[r.normal(0,.08),r.uniform(.75,1.1)]])
    f=r.uniform(1,4,4); p=r.uniform(0,6.28,4); w=r.uniform(0,.07); out=[]
    for s in S:
        q=s@M; q=q+w*np.c_[np.sin(f[0]*q[:,1]+p[0])+np.sin(f[1]*3*q[:,0]+p[1]),np.sin(f[2]*q[:,0]+p[2])+np.sin(f[3]*3*q[:,1]+p[3])]; j=r.normal(0,r.uniform(0,.085),(len(q)//6+2,2)); q=q+np.c_[np.interp(np.arange(len(q)),np.arange(len(j))*6,j[:,0]),np.interp(np.arange(len(q)),np.arange(len(j))*6,j[:,1])]; out.append(q+r.normal(0,.04,2)*(k!=0))
    return raster(out,r.uniform(1.6,2.6),N)
def raster(strokes,th=2.0,N=28):  # the page does the same: fit the drawing into a 22 px box centred in 28
    A=np.concatenate(strokes); lo,hi=A.min(0),A.max(0); s=(N-6)/max((hi-lo).max(),1e-3); im=np.zeros((N*4,N*4),np.uint8); c=(lo+hi)/2
    for q in strokes: cv2.polylines(im,[np.int32(((q-c)*s+N/2)*4*16)],False,255,int(round(th*4)),cv2.LINE_AA,4)
    return cv2.resize(im,(N,N),interpolation=cv2.INTER_AREA)
def batch(n,seed):
    r=np.random.default_rng(seed); y=r.integers(0,12,n); y[y==11]=10; return np.stack([draw(k,r) for k in y]),y
if __name__=='__main__':
    import time;t=time.time();r=np.random.default_rng(1);im=np.vstack([np.hstack([draw(k,r) for _ in range(16)]) for k in range(11)]);cv2.imwrite('sheet.png',cv2.resize(255-im,None,fx=2,fy=2,interpolation=0));print(time.time()-t)
