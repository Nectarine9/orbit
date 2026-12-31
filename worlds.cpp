// Offline orthographic renderer. Each world has radius one, with +z toward the observer.
#include <webp/encode.h>
#include <cmath>
#include <algorithm>
#include <cstdio>
using namespace std;
struct V{
 double x,y,z;
 V operator+(V a)const{return {x+a.x,y+a.y,z+a.z};}
 V operator*(double a)const{return {x*a,y*a,z*a};}
 V operator*(V a)const{return {x*a.x,y*a.y,z*a.z};}
 double dot(V a)const{return x*a.x+y*a.y+z*a.z;}
 V norm()const{return *this*(1/sqrt(dot(*this)));}
};
double sat(double x){return clamp(x,0.,1.);}
double mix(double a,double b,double t){return a+t*(b-a);}
V mix(V a,V b,double t){return a*(1-t)+b*t;}
double smooth(double t){t=sat(t);return t*t*(3-2*t);}
double hash(unsigned a){a^=a>>16;a*=0x7feb352d;a^=a>>15;a*=0x846ca68b;a^=a>>16;return a/4294967296.;}
double noise(double x,double y){
 int i=floor(x),j=floor(y);unsigned a=i+8191u*j;
 double u=smooth(x-i),v=smooth(y-j);
 return mix(mix(hash(a),hash(a+1),u),mix(hash(a+8191),hash(a+8192),u),v);
}
double fb(double x,double y,int n=7,double r=.53){
 double b=1,s=0;for(int i=0;i<n;i++){s+=b*(noise(x,y)-.5);b*=r;double t=x;x=1.61*x+1.23*y+18;y=1.61*y-1.23*t;}return s;
}
const int W=2200,H=1320;
unsigned char out[W*H*4];
int main(){
 for(int k=0;k<3;k++){
 double angle=k==0?.314:k==1?-.21:.48,co=cos(angle),si=sin(angle),tilt=.36,cs=sqrt(1-tilt*tilt);
 V L=V{-.86,.52,-.115}.norm(),N={0,cs,tilt};
 V haze=k==0?V{1,.72,.42}:k==1?V{.29,.85,1}:V{1,.27,.105};
 #pragma omp parallel for schedule(dynamic)
 for(int j=0;j<H;j++)for(int i=0;i<W;i++){
 double X=(i-W*.5)/443.,Y=(H*.5-j)/443.,x=X*co+Y*si,y=Y*co-X*si;
 double d=hypot(x,y),z=sqrt(max(0.,1-d*d)),a=0;
 V c={},p={x,y,z};
 double grain=hash(j*W+i)-.5;
 if(d<1){
 double light=p.dot(L),u=x-.28*z,v=p.dot(N);
 double m=pow(sat(light),.48),edge=pow(1-z,3.);
 V base,emit={};
 if(!k){
 double warp=fb(u*4,v*12,8,.6);
 double t=v+.036*warp+.009*fb(13*u,37*v);
 double f=noise(0,t*12)*.47+noise(11,t*37)*.3+noise(20,t*125)*.14+noise(2,t*540)*.09;
 base=mix({.26,.125,.075},{1.22,1.01,.72},smooth((f-.15)*1.65));
 base=mix(base,{.48,.48,.49},smooth((noise(3,t*15)-.63)*4)*.68);
 base=base*(1+.16*warp+.09*fb(u*36,t*450,5));
 double b=-v/L.dot(N);V hit=p+L*b;double r=sqrt(hit.dot(hit));
 if(b>0 && r>1.22&&r<2.24)m*=r>1.89&&r<1.97?.94:.48;
 }else{
 double w=fb(u*3,v*3),g=fb(u*5+w,v*5-w,9,.62),h=fb(15*u+g,15*v+w,7,.58);
 if(k==1){
 base=mix({.016,.16,.29},{.08,.61,.69},smooth((g+.4)*2));
 base=mix(base,{.72,.87,.86},smooth((g+.18*h-.13)*19+pow(abs(v),6)*8));
 base=base*(.83+.48*h);
 double cloud=fb(7*u+w,9*v+2*g,8,.63);
 base=mix(base,{1.1,1.16,1.2},smooth((cloud-.04)*2.3));
 }else{
 base=V{.53,.37,.33}*(.66+.8*g+.54*h+.26*fb(80*u,80*v));
 double crack=abs(g+.22*h+.06*fb(u*60,v*60));
 emit=V{1,.17,.025}*((2.4*exp(-crack*90)+.55*exp(-crack*14))*smooth(.46+2*w+1.3*h));
 }}
 c=base*m+emit+V{.023,.038,.069}*(1-m)+haze*(edge*(.16+1.4*m)+.15*exp(-abs(light)*9));
 c=c+V{1,1,1}*(grain*(.014+.033*m));a=1;
 }else{
 double sun=sat((x*L.x+y*L.y)/d);
 a=(.58*exp((1-d)*64)+.23*exp((1-d)*8))*(.08+.92*sun);c=haze;
 }
 double r=hypot(x,y/tilt);
 if(k==0&&r>1.15&&r<2.35&&(d>=1||y<0)){
 double t=noise(r*195,1)*.5+noise(r*875,0)*.5;
 double alpha=(.42+.58*t)*smooth((r-1.15)*4)*smooth((2.35-r)*28);
 if(r>1.89&&r<1.963)alpha*=.04;
 if(abs(r-2.19)<.012||abs(r-1.57)<.006)alpha*=.12;
 if(r<1.45)alpha*=.36;
 V q={x,y,-y*cs/tilt};double l=-q.dot(L);
 double sh=l>0?smooth((r*r-l*l-.92)*6):1;
 V rings=mix({.49,.39,.32},{1.16,1.03,.82},.46*t+.54*noise(50*r,7))*(.09+.91*sh);
 c=mix(c*a,rings,alpha);a=mix(a,1.,alpha);c=c*(1/a);
 }
 auto b=out+4*(j*W+i);b[0]=255*sat(c.x);b[1]=255*sat(c.y);b[2]=255*sat(c.z);b[3]=round(63*sat(a))*4.04762;
 }
 uint8_t* data;size_t size=WebPEncodeRGBA(out,W,H,W*4,85,&data);char path[50];sprintf(path,"public/%d.webp",k);FILE*f=fopen(path,"wb");fwrite(data,1,size,f);fclose(f);WebPFree(data);
 }}
