// Moored sailboats on still water at sunrise.
const vec3 L=normalize(vec3(.26,.085,1.));
vec3 sky(vec3 d){float s=max(dot(d,L),0.);float y=max(d.y,0.);vec3 c=mix(vec3(1.3,.62,.30),vec3(.86,.44,.46),smoothstep(0.,.16,y));c=mix(c,vec3(.25,.30,.52),smoothstep(.10,.62,y));c+=vec3(1.3,.55,.18)*pow(s,14.)*.75+vec3(1.6,.9,.4)*pow(s,160.)*.9;float n=fbm(vec2(d.x*2.2,d.y*13.)+4.,6);float cl=smoothstep(.46,.78,n)*smoothstep(.03,.12,y)*smoothstep(.75,.25,y);c=mix(c,vec3(1.45,.62,.42)*(.55+pow(s,4.)*1.1),cl*.62);c+=vec3(7.,4.4,2.2)*smoothstep(.99945,.9997,s);return c;}
float ridge(float x,float f,float a,float s){return a*(.35+fbm(vec2(x*f+s,s*1.7),7));}
vec3 back(vec3 d){vec3 c=sky(d);float x=d.x/d.z,y=d.y/d.z;float g=pow(max(dot(d,L),0.),8.);
for(int i=0;i<4;i++){float f=float(i);float r=ridge(x,2.3+f*1.4,.20-f*.045,f*5.3+2.)-.035-.008*f;r+=.003*fbm(vec2(x*160.,f),3)*(f*.5);vec3 m=mix(vec3(.62,.30,.34),vec3(.085,.07,.13),f/3.);m+=vec3(.75,.30,.12)*g*(1.-f*.26);m=mix(m,vec3(1.05,.52,.34),exp(-max(y,0.)*(26.+f*18.))*(.62-f*.13));c=mix(c,m,smoothstep(.0016,-.0016,y-r));}return c;}
float tri(vec2 p,vec2 a,vec2 b,vec2 c){vec2 e0=b-a,e1=c-b,e2=a-c,v0=p-a,v1=p-b,v2=p-c;vec2 q0=v0-e0*clamp(dot(v0,e0)/dot(e0,e0),0.,1.),q1=v1-e1*clamp(dot(v1,e1)/dot(e1,e1),0.,1.),q2=v2-e2*clamp(dot(v2,e2)/dot(e2,e2),0.,1.);float s=sign(e0.x*e2.y-e0.y*e2.x);vec2 d=min(min(vec2(dot(q0,q0),s*(v0.x*e0.y-v0.y*e0.x)),vec2(dot(q1,q1),s*(v1.x*e1.y-v1.y*e1.x))),vec2(dot(q2,q2),s*(v2.x*e2.y-v2.y*e2.x)));return -sqrt(d.x)*sign(d.y);}
float seg(vec2 p,vec2 a,vec2 b,float w){vec2 q=p-a,e=b-a;return length(q-e*clamp(dot(q,e)/dot(e,e),0.,1.))-w;}
// one boat in its own plane; returns colour and coverage
vec4 boat(vec2 p,float px,float sail,float k){vec4 o=vec4(0);
 float hy=p.y-.02-.05*pow(abs(p.x+.06),2.2);float hull=max(max(hy-.13,-(p.y+.05)),max(p.x-.60-.55*(p.y),-(p.x+.55)-.06*p.y));
 float mast=seg(p,vec2(.05,.12),vec2(.05,1.75),.011),boom=seg(p,vec2(.05,.33),vec2(-.50,.31),.011);
 float st=min(seg(p,vec2(.05,1.72),vec2(.66,.17),.0028),seg(p,vec2(.05,1.72),vec2(-.55,.15),.0028));st=min(st,min(seg(p,vec2(.05,1.1),vec2(.16,.15),.0024),seg(p,vec2(.05,1.1),vec2(-.06,.15),.0024)));
 float cab=max(abs(p.x+.06-.0)-.19+.3*(p.y-.15),abs(p.y-.18)-.055);
 vec3 dk=vec3(.045,.035,.05);
 if(sail>.5){float cu=.05*sin(clamp((p.y-.36)/1.3,0.,1.)*3.1416);float ms=tri(p+vec2(cu,0),vec2(.03,1.62),vec2(.03,.36),vec2(-.48,.36));float jb=tri(p-vec2(cu,0),vec2(.09,1.5),vec2(.62,.2),vec2(.11,.30));vec3 sc=mix(vec3(1.25,.66,.42),vec3(.62,.33,.30),smoothstep(.1,-.5,p.x));sc*=.72+.28*smoothstep(.3,1.5,p.y)+.05*sin(p.y*26.);float a=smoothstep(px,-px,ms);o=mix(o,vec4(sc,1),a);a=smoothstep(px,-px,jb);o=mix(o,vec4(sc*1.22,1),a*.96);}
 else{float f=seg(p,vec2(.04,.37),vec2(-.47,.35),.036);o=mix(o,vec4(.16,.10,.12,1),smoothstep(px,-px,f));}
 o=mix(o,vec4(dk,1),.8*smoothstep(px*1.2,-px*.6,st));o=mix(o,vec4(dk,1),smoothstep(px,-px,min(mast,boom)));
 o=mix(o,vec4(vec3(.30,.20,.20)*k,1),smoothstep(px,-px,cab));float wn=seg(p,vec2(-.14,.185),vec2(.04,.185),.014);o=mix(o,vec4(1.9,1.1,.5,1),smoothstep(px,-px,wn));
 vec3 hc=mix(vec3(.05,.035,.05),vec3(.62,.34,.25),smoothstep(.10,.155,p.y)*.9+.12);hc=mix(hc,vec3(.02,.015,.025),smoothstep(.03,.0,p.y));o=mix(o,vec4(hc*k,1),smoothstep(px,-px,hull));return o;}
vec3 B[7]=vec3[7](vec3(-1.9,7.2,1.),vec3(1.05,11.,1.),vec3(-4.6,17.,0.),vec3(-1.1,24.,0.),vec3(4.3,21.,0.),vec3(7.4,30.,1.),vec3(-9.5,33.,0.));
vec3 scene(vec3 ro,vec3 d){vec3 c=back(d);for(int i=6;i>=0;i--){vec3 b=B[i];float t=(b.y-ro.z)/d.z;if(t<0.)continue;vec3 p=ro+d*t;float S=i==0?1.25:1.1;vec2 q=vec2(p.x-b.x,p.y)/S;if(i%2==1)q.x=-q.x;if(abs(q.x)>1.||q.y>2.||q.y<-.06)continue;vec4 o=boat(q,t/R.y/S*.8,b.z,1.);vec3 bc=o.a>0.?o.rgb/max(o.a,.001):vec3(0);bc=mix(bc,vec3(1.,.5,.36),1.-exp(-t*.018));c=mix(c,bc,o.a);}return c;}
float wv(vec2 p){float f=0.;f+=.5*fbm(p*vec2(.55,1.7),4);f+=.20*fbm(p*vec2(2.1,6.)+9.,4);f+=.05*fbm(p*vec2(8.,22.),3);return f;}
void main(){vec3 col=vec3(0);for(int a=0;a<9;a++){vec2 o=(vec2(a%3,a/3)+.5)/3.;vec2 u=(2.*(gl_FragCoord.xy-.5+o)-R)/R.y;vec3 ro=vec3(0,1.15,0),d=normalize(vec3(u.x,u.y+.18,1.95));vec3 c;
 if(d.y>-.0004)c=scene(ro,d);else{float t=-ro.y/d.y;vec3 p=ro+d*t;float e=.006+.0011*t;float w=wv(p.xz);vec2 g=vec2(wv(p.xz+vec2(e,0))-w,wv(p.xz+vec2(0,e))-w)/e;float am=.040/(1.+t*.035);vec3 n=normalize(vec3(-g.x*am*.75,1.,-g.y*am));vec3 r=reflect(d,n);r.y=abs(r.y)+.001;c=scene(p+vec3(0,.0,0),r);float F=.04+.96*pow(1.-max(dot(n,-d),0.),4.2);c=mix(vec3(.030,.040,.085),c*vec3(.90,.86,.92),clamp(F*1.02+.16,0.,1.));
  vec3 dd=d;dd.y=abs(d.y);vec3 hz=vec3(1.1,.55,.36);c=mix(c,hz*(.6+.6*pow(max(dot(normalize(vec3(d.x,0,d.z)),L),0.),10.)),1.-exp(-t*.006));
  // in front of the water: nearer boats
  for(int i=6;i>=0;i--){vec3 b=B[i];float q=(b.y)/d.z;if(q<t){vec3 P=ro+d*q;float S=i==0?1.25:1.1;vec2 z=vec2(P.x-b.x,P.y)/S;if(i%2==1)z.x=-z.x;if(abs(z.x)<1.&&z.y<2.&&z.y>-.004){vec4 v=boat(z,q/R.y/S*.8,b.z,1.);if(v.a>0.)c=mix(c,mix(v.rgb/max(v.a,.001),vec3(1.,.5,.36),1.-exp(-q*.018)),v.a);}}}}
 col+=min(c,vec3(5.));}col/=9.;col=aces(col*.40);col=pow(col,vec3(1./2.2));vec2 v=gl_FragCoord.xy/R-.5;col*=1.-.5*dot(v,v);col=mix(col,col*col*(3.-2.*col),.3);col+=(h1(gl_FragCoord.xy)-.5)*.014;float lu=dot(col,vec3(.3,.59,.11));col=mix(vec3(lu),col,1.28);O=vec4(clamp(col,0.,1.),1);}
