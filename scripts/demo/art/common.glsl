#version 300 es
precision highp float; out vec4 O; uniform vec2 R;
float h1(vec2 p){p=50.*fract(p*.3183099+vec2(.71,.113));return fract(p.x*p.y*(p.x+p.y));}
vec3 nd(vec2 x){vec2 i=floor(x),f=fract(x);vec2 u=f*f*f*(f*(f*6.-15.)+10.),du=30.*f*f*(f*(f-2.)+1.);float a=h1(i),b=h1(i+vec2(1,0)),c=h1(i+vec2(0,1)),d=h1(i+1.);float k=a-b-c+d;return vec3(a+(b-a)*u.x+(c-a)*u.y+k*u.x*u.y,du*(vec2(b-a,c-a)+k*u.yx));}
float n2(vec2 p){return nd(p).x;}
const mat2 M=mat2(.8,-.6,.6,.8);
float fbm(vec2 p,int o){float a=.5,s=0.;for(int i=0;i<o;i++){s+=a*n2(p);p=M*p*2.03;a*=.5;}return s;}
float terr(vec2 p,int o){float a=0.,b=1.;vec2 d=vec2(0);for(int i=0;i<o;i++){vec3 n=nd(p);d+=n.yz;a+=b*n.x/(1.+dot(d,d));b*=.5;p=M*p*2.;}return a;}
vec3 aces(vec3 x){return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.);}
