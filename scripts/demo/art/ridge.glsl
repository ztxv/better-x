// A snowy peak above a sea of cloud, early sun from the left.
const vec3 L=normalize(vec3(-.78,.34,-.28));
float H(vec2 p,int o){float m=exp(-dot(p-vec2(1.2,10.5),p-vec2(1.2,10.5))*.045);float r=terr(p*.33+vec2(3.7,9.2),o);return r*2.1*(.35+1.25*m)+m*2.3-1.35;}
vec3 N(vec2 p,float t){float e=.0012*t;return normalize(vec3(H(p-vec2(e,0),11)-H(p+vec2(e,0),11),2.*e,H(p-vec2(0,e),11)-H(p+vec2(0,e),11)));}
float cloudH(vec2 p){return .18+.55*fbm(p*.55+7.,5)-.2*fbm(p*2.3,4);}
vec3 sky(vec3 d){float s=max(dot(d,L),0.);vec3 c=mix(vec3(1.0,.62,.42),vec3(.10,.27,.62),smoothstep(-.02,.42,d.y));c+=vec3(1.,.55,.25)*pow(s,5.)*.5;float cl=smoothstep(.52,.85,fbm(d.xz/(d.y+.22)*vec2(.9,2.6)+3.,6));return mix(c,vec3(1.,.86,.78),cl*.5*smoothstep(.03,.3,d.y));}
void main(){vec3 col=vec3(0);for(int a=0;a<4;a++){vec2 o=vec2(a&1,a>>1)*.5+.25;vec2 u=(2.*(gl_FragCoord.xy-.5+o)-R)/R.y;vec3 ro=vec3(0,1.95,0),d=normalize(vec3(u.x*.78+.02,u.y*.78+.06,1.75));float t=.6,hit=0.;
for(int i=0;i<260;i++){vec3 p=ro+d*t;float h=p.y-H(p.xz,8);if(h<.0006*t){hit=1.;break;}t+=h*.33;if(t>46.)break;}
vec3 c=sky(d);if(hit>.5){vec3 p=ro+d*t,n=N(p.xz,t);float sh=1.;float q=.03;for(int i=0;i<50;i++){vec3 s=p+L*q;float h=s.y-H(s.xz,7);sh=min(sh,11.*h/q);if(sh<.0)break;q+=clamp(h*.6,.02,.4);}sh=clamp(sh,0.,1.);
float sn=smoothstep(.42,.70,n.y+.16*fbm(p.xz*7.,5)-.06)*smoothstep(.25,1.15,p.y+.5*fbm(p.xz*2.,4));vec3 rock=mix(vec3(.10,.085,.08),vec3(.20,.165,.14),fbm(p.xz*vec2(5.,5.)+p.y*9.,6));vec3 al=mix(rock,vec3(.86,.9,.96),sn);
float df=max(dot(n,L),0.)*sh;vec3 li=vec3(3.3,2.05,1.25)*df+vec3(.22,.36,.62)*(.5+.5*n.y)+vec3(.35,.2,.14)*max(dot(n,normalize(vec3(.8,.1,-.3))),0.)*.5;c=al*li;c=mix(c,vec3(.80,.72,.74),1.-exp(-pow(t*.034,2.)));}
// cloud sea: soft volume below a height
float T=0.;vec3 C=vec3(0);float s=.5;float mt=hit>.5?t:46.;for(int i=0;i<90;i++){if(s>mt||T>.985)break;vec3 p=ro+d*s;float top=cloudH(p.xz);if(p.y<top+.1){float den=smoothstep(.12,-.38,p.y-top)*(.6+.8*fbm(p.xz*2.1+p.y*2.,4));float e=max(0.,cloudH(p.xz+L.xz*.45)-top);float lit=exp(-e*5.)*smoothstep(-.9,.12,p.y-top);vec3 cc=mix(vec3(.38,.46,.66),vec3(1.5,1.06,.82),lit);cc=mix(cc,vec3(1.05,.84,.76),1.-exp(-s*.04));float al=1.-exp(-den*.34*(.4+s*.05));C+=(1.-T)*al*cc;T+=(1.-T)*al;}s+=.07+s*.022;}
c=c*(1.-T)+C;col+=c;}col/=4.;col=aces(col*.52);col=pow(col,vec3(1./2.2));vec2 v=gl_FragCoord.xy/R-.5;col*=1.-.42*dot(v,v);col=mix(col,col*col*(3.-2.*col),.28);col+=(h1(gl_FragCoord.xy)-.5)*.012;float lu=dot(col,vec3(.3,.59,.11));col=mix(vec3(lu),col,1.22);O=vec4(clamp(col,0.,1.),1);}
