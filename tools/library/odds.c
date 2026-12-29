/* How rare is a picture this orderly? Scores billions of random 8 by 8 pictures and counts how many reach each score.
   gcc -O3 -march=native odds.c -o odds -lpthread && ./odds 34 > odds.txt     (2^34 pictures; two cores, a few minutes) */
#include <stdio.h>
#include <stdlib.h>
#include <stdint.h>
#include <pthread.h>
#define P __builtin_popcountll
typedef uint64_t u;
static inline u mirror(u x){x=((x>>1)&0x5555555555555555ull)|((x&0x5555555555555555ull)<<1);x=((x>>2)&0x3333333333333333ull)|((x&0x3333333333333333ull)<<2);return((x>>4)&0x0f0f0f0f0f0f0f0full)|((x&0x0f0f0f0f0f0f0f0full)<<4);}
/* the same sum as score() in apps/library.html */
static inline int score(u x){int bad=P(x^mirror(x))/2;if(bad>7)return -1;int joins=112-P((x^(x>>1))&0x7f7f7f7f7f7f7f7full)-P((x^(x>>8))&0x00ffffffffffffffull);int rim=P(x&0xff818181818181ffull);int in=P(x);int flip=rim>14;if(flip){rim=28-rim;in=64-in;}if(in<14||in>38)return -1;if(joins>82)joins=82;return 3*(32-bad)+joins+(28-rim);}
static int bits;static u hist[2][256];static u top[2][256][3];
static void*go(void*a){int t=(int)(size_t)a;u s=t?0xD1B54A32D192ED03ull:0x2545F4914F6CDD1Dull;u N=1ull<<(bits-1);for(u i=0;i<N;i++){u z=(s+=0x9E3779B97F4A7C15ull);z=(z^(z>>30))*0xBF58476D1CE4E5B9ull;z=(z^(z>>27))*0x94D049BB133111EBull;z^=z>>31;int k=score(z);if(k>=0){if(hist[t][k]<3)top[t][k][hist[t][k]]=z;hist[t][k]++;}}return 0;}
int main(int c,char**v){bits=c>1?atoi(v[1]):30;pthread_t p[2];for(size_t i=0;i<2;i++)pthread_create(p+i,0,go,(void*)i);for(int i=0;i<2;i++)pthread_join(p[i],0);u sum=0;for(int k=255;k>=0;k--){u h=hist[0][k]+hist[1][k];sum+=h;if(h){printf("%d %llu",k,(unsigned long long)sum);for(int t=0;t<2;t++)for(int j=0;j<3&&j<(int)hist[t][k];j++)printf(" %016llx",(unsigned long long)top[t][k][j]);puts("");}}}
