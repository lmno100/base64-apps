// A whole guest app for somebody with no internet and no app: it travels inside one QR code as a data: link. lib/pocket.js is this file, minified by hand with esbuild. Change both.
let d=document,b=d.body,H='@',W=9,E=new TextEncoder,A=location.hash,
P=(t,s)=>{let e=d.createElement(t||'p');e.textContent=s;b.append(e);return e},
c=new RTCPeerConnection,h=c.createDataChannel('s',{negotiated:!0,id:0}),
u=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),x=>x.charCodeAt()),
X=a=>a.map(x=>(256+x).toString(16).slice(1)).join(''),
z=P('p','Wait'),g=P('button','Join'),
S=o=>h.send(JSON.stringify(o));
g.disabled=1;d.title='Squawk';b.style='font:22px system-ui;background:#c9e265;margin:20px';
h.onopen=()=>{z.textContent='Joined';g.remove();S({k:'hi',i:'g'+Math.random(),n:'Guest',p:1});let i=P('input',''),f=t=>{P('p','Me: '+t);S({k:'t',t})};i.style='font:22px system-ui;width:90%';i.onchange=()=>{f(i.value);i.value=''};
for(let t of['OK','On my way','Where are you?','Help'])P('button',t).onclick=()=>f(t)};
h.onmessage=e=>{let m=JSON.parse(e.data);m.t&&P('p',m.t)};
c.setLocalDescription().then(()=>setTimeout(()=>{
let s=c.localDescription.sdp,G=r=>r.exec(s)[1],q=G(/ufrag:(\S+)/),p=G(/pwd:(\S+)/),o=[9,q.length,...E.encode(q),p.length,...E.encode(p),...G(/256 (\S+)/).split(':').map(x=>+('0x'+x))],n=0;
for(let[,i,t]of s.matchAll(/ 1 udp \d+ (\S+) (\d+) typ h/gi))if(n<2){let k=/l$/.test(i)?[5,...i.slice(0,36).replace(/-/g,'').match(/../g).map(x=>+('0x'+x))]:/:/.test(i)?0:[4,...i.split('.').map(Number)];if(k){n++;o.push(...k,t>>8,t&255)}}
let T=btoa(String.fromCharCode(...o)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=/g,'');
z.textContent='Hold this phone by the other one, sound up, and tap';g.disabled=0;
g.onclick=()=>{
if(c.signalingState!='stable'){let y=u(H),i=1,r=()=>{let l=y[i++],v=String.fromCharCode(...y.slice(i,i+l));i+=l;return v},w=r(),v=r(),F=X([...y.slice(i,i+=32)]).match(/../g).join(':'),C='';
while(i<y.length){let k=y[i++],l=k==4?4:16,a=[...y.slice(i,i+=l)];C+=`a=candidate:${i} 1 udp ${9e8-i} ${k==4?a.join('.'):X(a).replace(/(.{8})(.{4})(.{4})(.{4})/,'$1-$2-$3-$4-')+'.local'} ${y[i]<<8|y[i+1]} typ host\r\n`;i+=2}
c.setRemoteDescription({type:'answer',sdp:`v=0\r\no=- 1 2 IN IP4 127.0.0.1\r\ns=-\r\nt=0 0\r\na=group:BUNDLE 0\r\nm=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\nc=IN IP4 0.0.0.0\r\na=ice-ufrag:${w}\r\na=ice-pwd:${v}\r\na=fingerprint:sha-256 ${F}\r\na=setup:${H<T?'active':'passive'}\r\na=mid:0\r\na=sctp-port:5000\r\n${C}`})}
let e=[],l=[],j=1;for(let i=0;i<255;i++)e[i]=e[i+255]=j,l[j]=i,j=j*2^(j>127?285:0);
let M=(a,b)=>a&&b?e[l[a]+l[b]]:0,D=[T.length,...E.encode(T)],N=Math.max(6,2*Math.ceil(D.length*.14)),v=[1];
for(let i=0;i<N;i++){let r=[...v,0];v.map((x,k)=>r[k+1]^=M(x,e[i]));v=r}
let O=[...D,...Array(N).fill(0)];D.map((_,i)=>{let x=O[i];x&&v.map((y,k)=>k&&(O[i+k]^=M(y,x)))});
let K=new AudioContext,R=K.sampleRate,L=[15,240,90,165,60,195,D[0],D[0]^255,...D,...O.slice(D.length)],Q=R*.08|0,B=K.createBuffer(1,Q*L.length,R),Y=B.getChannelData(0),f=0,m=0;
L.map((x,k)=>{for(let i=0;i<Q;i++)f+=(1125+(x&15)*93.75)/R,m+=(2718.75+(x>>4)*93.75)/R,Y[k*Q+i]=(Math.sin(f*6.28318531)+Math.sin(m*6.28318531))*.45*Math.min(1,i/400,(Q-i)/400)});
j=K.createBufferSource();j.buffer=B;j.connect(K.destination);j.start(K.currentTime+.2);z.textContent='Singing. If nothing happens, tap again'}},900));
