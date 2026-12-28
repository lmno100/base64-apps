// 28x28 -> conv5x5x8 s2 relu -> conv3x3x16 s2 relu -> 7*7*16 -> 11. Adam, hand-written gradients.
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
#define C1 8
#define C2 16
#define C3 24
enum{K1=25*C1,B1=C1,K2=9*C1*C2,B2=C2,K3=9*C2*C3,B3=C3,W=4*4*C3*11,B4=11,NP=K1+B1+K2+B2+K3+B3+W+B4};
static float P[NP],G[NP],M[NP],V[NP];static float rn(){float s=0;for(int i=0;i<12;i++)s+=rand()/(float)RAND_MAX;return s-6;}
static float a0[28*28],a1[14*14*C1],a2[7*7*C2],a3[4*4*C3],o[11],g1[14*14*C1],g2[7*7*C2],g3[4*4*C3];
static void conv(const float*x,int n,int ci,float*y,int co,int k,const float*w,const float*b){int m=(n+1)/2,p=k==5?1:(n&1?1:0);for(int i=0;i<m;i++)for(int j=0;j<m;j++)for(int c=0;c<co;c++){float s=b[c];for(int u=0;u<k;u++){int r=i*2+u-p;if(r<0||r>=n)continue;for(int v=0;v<k;v++){int q=j*2+v-p;if(q<0||q>=n)continue;const float*X=x+(r*n+q)*ci,*Wt=w+((c*k+u)*k+v)*ci;for(int d=0;d<ci;d++)s+=X[d]*Wt[d];}}y[(i*m+j)*co+c]=s>0?s:0;}}
static void back(const float*x,float*gx,int n,int ci,const float*y,const float*gy,int co,int k,const float*w,float*gw,float*gb){int m=(n+1)/2,p=k==5?1:(n&1?1:0);for(int i=0;i<m;i++)for(int j=0;j<m;j++)for(int c=0;c<co;c++){int t=(i*m+j)*co+c;if(y[t]<=0||gy[t]==0)continue;float g=gy[t];gb[c]+=g;for(int u=0;u<k;u++){int r=i*2+u-p;if(r<0||r>=n)continue;for(int v=0;v<k;v++){int q=j*2+v-p;if(q<0||q>=n)continue;const float*X=x+(r*n+q)*ci;int z=((c*k+u)*k+v)*ci;for(int d=0;d<ci;d++)gw[z+d]+=g*X[d];if(gx){float*Q=gx+(r*n+q)*ci;for(int d=0;d<ci;d++)Q[d]+=g*w[z+d];}}}}}
static float *k1,*b1,*k2,*b2,*k3,*b3,*w,*b4;
static int fwd(const unsigned char*im){for(int i=0;i<784;i++)a0[i]=im[i]/255.f;conv(a0,28,1,a1,C1,5,k1,b1);conv(a1,14,C1,a2,C2,3,k2,b2);conv(a2,7,C2,a3,C3,3,k3,b3);int B=0;for(int c=0;c<11;c++){float s=b4[c];for(int i=0;i<16*C3;i++)s+=a3[i]*w[i*11+c];o[c]=s;if(s>o[B])B=c;}return B;}
int main(){int N=90000,T=85000;unsigned char*x=malloc(N*784),*y=malloc(N);fread(x,784,N,fopen("x.bin","rb"));fread(y,1,N,fopen("y.bin","rb"));k1=P;b1=k1+K1;k2=b1+B1;b2=k2+K2;k3=b2+B2;b3=k3+K3;w=b3+B3;b4=w+W;srand(5);
for(int i=0;i<K1;i++)k1[i]=rn()*.28f;for(int i=0;i<K2;i++)k2[i]=rn()*.166f;for(int i=0;i<K3;i++)k3[i]=rn()*.118f;for(int i=0;i<W;i++)w[i]=rn()*.05f;
long st=0;int E=9,BS=64;for(int e=0;e<E;e++){double L=0;int ok=0;for(int s=0;s<T/BS;s++){memset(G,0,sizeof G);for(int q=0;q<BS;q++){int z=((long)rand()*32768+rand())%T;const unsigned char*im=x+z*784;int B=fwd(im);ok+=B==y[z];float mx=o[B],S=0,p[11];for(int c=0;c<11;c++)S+=p[c]=expf(o[c]-mx);memset(g1,0,sizeof g1);memset(g2,0,sizeof g2);memset(g3,0,sizeof g3);for(int c=0;c<11;c++){p[c]/=S;float t=(c==y[z])*.945f+.005f,g=(p[c]-t)/BS;if(c==y[z])L-=log(p[c]+1e-9);G[b4-P+c]+=g;for(int i=0;i<16*C3;i++){G[w-P+i*11+c]+=g*a3[i];g3[i]+=g*w[i*11+c];}}
back(a2,g2,7,C2,a3,g3,C3,3,k3,G+(k3-P),G+(b3-P));back(a1,g1,14,C1,a2,g2,C2,3,k2,G+(k2-P),G+(b2-P));back(a0,0,28,1,a1,g1,C1,5,k1,G+(k1-P),G+(b1-P));}
double q2=0;for(int i=0;i<NP;i++)q2+=G[i]*G[i];float cl=q2>1?1/sqrt(q2):1;for(int i=0;i<NP;i++)G[i]*=cl;st++;float pr=(e+s/(float)(T/BS))/E,lr=.0025f*fminf(1,st/300.f)*.5f*(1+cosf(3.14159f*pr))+1e-5f,c1=1-powf(.9f,st),c2=1-powf(.999f,st);for(int i=0;i<NP;i++){M[i]=.9f*M[i]+.1f*G[i];V[i]=.999f*V[i]+.001f*G[i]*G[i];P[i]-=lr*(M[i]/c1/(sqrtf(V[i]/c2)+1e-8f)+1e-3f*P[i]);}}
int v=0,cf[11][11]={0};for(int i=T;i<N;i++){int B=fwd(x+i*784);v+=B==y[i];cf[y[i]][B]++;}printf("epoch %d loss %.3f train %.3f test %.4f\n",e,L/T,ok/(double)T,v/(double)(N-T));fflush(stdout);if(e==E-1)for(int i=0;i<11;i++){for(int j=0;j<11;j++)printf("%4d",cf[i][j]);puts("");}}
fwrite(P,4,NP,fopen("w.bin","wb"));printf("params %d\n",NP);}
