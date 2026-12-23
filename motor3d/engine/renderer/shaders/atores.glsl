// Rosto e roupa dos personagens. Tudo desenhado por conta, com valores continuos.
// palette[slot].z  = roupa (1 casaco, 2 camisa, 3 vestido, 4 listrada, 5 avental) + 8 se for idoso
// palette[slot+9]  = olhar x, olhar y, abertura do olho (0 fechado, 1 normal, 1.3 susto)
// palette[slot+10] = altura da sobrancelha, inclinacao (+ bravo, - preocupado), curva da boca (+ sorriso)
// palette[slot+11] = abertura da boca, largura da boca, diferenca entre as sobrancelhas
vec3 ator(vec2 p){
    vec3 A=palette[slot+9],B=palette[slot+10],C=palette[slot+11];
    vec3 pele=palette[slot+1],tinta=palette[slot+7],labio=palette[slot+8],c=pele;
    float s=p.x<0.?-1.:1.;
    bool ela=v>17.5,idoso=palette[slot].z>7.5;
    c=mix(c,palette[slot+6],(ela?.72:.55)*exp(-sq((abs(p.x)-.285)*11.)-sq((p.y+.125)*14.)));
    if(Q.z<.04)return c;
    // rugas de sorriso
    if(idoso&&abs(length(vec2(abs(p.x)-.13,p.y+.20)*vec2(1.,.8))-.115)<.006&&abs(p.x)>.19&&p.y<-.13)c*=.80;
    float susto=smoothstep(1.,1.3,A.z);
    vec2 r=(ela?vec2(.102,.112):vec2(.094,.120))*(1.+.17*susto);
    vec2 e=vec2(abs(p.x)-.148,p.y-.035);
    float abre=clamp(A.z,0.,1.);
    float d=length(e/r);
    if(abre<.09){
        float arco=B.z>=0.?-3.6:3.0;
        if(abs(e.y+.005-arco*(e.x*e.x-.0022))<.0155&&abs(e.x)<.082)c=tinta;
    }else{
        float w=.017/min(r.x,r.y);
        float tampa=mix(-r.y,r.y*1.05,abre)+.10*e.x*B.y*s*0.;
        float corte=tampa-B.y*.55*(-e.x)*(1.-.4*susto);
        if(d<1.+w)c=tinta;
        if(d<1.){
            c=vec3(1.);
            vec2 g=e-vec2(A.x*s*.048,A.y*.058);
            float pr=mix(.050,.033,susto);
            if(length(g*vec2(1.,.86))<pr)c=tinta;
            if(length(g-vec2(-.016*s,.021))<pr*.34)c=vec3(1.);
            if(e.y>corte)c=pele*vec3(.90,.84,.88);
            if(abs(e.y-corte)<.0125&&abre<.985)c=tinta;
        }else if(e.y>corte+.004&&d<1.+w&&abre<.93)c=pele;
    }
    // sobrancelhas grossas: sao elas que contam a emocao em tela pequena
    float sobe=.196+.075*B.x+.05*C.z*s+.022*susto;
    vec2 a0=vec2(.070,sobe-B.y*.062),a1=vec2(.226,sobe+B.y*.034-.012);
    vec2 q=vec2(abs(p.x),p.y);
    if(bar(q,a0,a1)<(ela?.0165:.0235))c=ela&&idoso?vec3(.80,.79,.86):tinta;
    // boca
    float L=max(.03,C.y),x=p.x/L,cy=ela?-.245:-.300;
    float base=cy+B.z*.062*(x*x-.45);
    float meia=sqrt(max(0.,1.-x*x));
    float bico=1.-smoothstep(.055,.085,L);      // o, u: labios em roda
    if(C.x<.06){
        if(abs(p.y-base)<.0145&&abs(x)<1.)c=tinta;
    }else{
        float alto=base+(.030+.070*bico)*C.x*meia,baixo=base-(.165*C.x+.012)*meia;
        if(abs(x)<1.09&&p.y<alto+.016&&p.y>baixo-.016)c=tinta;
        if(abs(x)<.96&&p.y<alto&&p.y>baixo){
            c=vec3(.36,.07,.12);
            if(length((p-vec2(0.,baixo+.012))/vec2(L*.68,.055*(.4+C.x)))<1.)c=labio;
            if(C.x<.205||(p.y>alto-.034-.012*C.x&&C.x>.22&&bico<.5))c=vec3(1.,.985,.94);
        }
    }
    return c;
}
vec3 roupa(float w){
    vec3 base=palette[slot+2],clara=palette[slot+3],chapeu=palette[slot+5];
    vec3 c;
    float ax=abs(Q.x);
    int traje=int(mod(palette[slot].z,8.));
    if(k==5&&traje>1&&traje<5){
        // camisa, vestido e listrada: servem nos dois corpos
        c=base;
        if(traje==4)c=mix(base,clara,step(0.,sin(26.*Q.y)));
        if(traje==3){
            vec2 g=vec2(atan(Q.x,Q.z)*3.1,Q.y*5.);
            g.x+=.5*mod(floor(g.y),2.);
            if(length(fract(g)-.5)<.17)c=clara;
            if(Q.y<.10)c=clara;
            if(abs(Q.y-.62)<.028)c=base*.6;
        }
        if(traje==2){
            if(Q.z>0.&&ax<.012)c=base*.6;
            if(Q.z>0.&&length(vec2(Q.x-.05,mod(Q.y+.03,.2)-.1))<.026)c=clara;
            if(Q.y<.09)c=base*.45;
        }
        if(Q.z>0.&&Q.y>.80-.35*ax&&Q.y<.95)c=traje==4?base*.7:clara;
        return c;
    }
    if(k==5?traje==5:w<17.5){
        // dolma creme e avental de padaria, com farinha
        if(k==6)return chapeu*(.955+.045*smoothstep(-.4,.6,sin(atan(Q.x,Q.z)*13.)));
        if(k==7)return clara;
        c=clara;
        float peito=Q.y<.52?.66:mix(.66,.40,smoothstep(.52,.60,Q.y));
        bool av=Q.z>0.&&Q.y>.05&&Q.y<.80&&ax<peito;
        if(av){
            c=base;
            if(ax>peito-.035||Q.y>.775||Q.y<.075)c=base*.66;
            float bolso=max(ax/.30,abs(Q.y-.27)/.105);
            if(bolso<1.&&bolso>.90)c=base*.62;
            if(bolso<1.&&Q.y>.345)c=base*.62;
            // farinha
            float f=texture(field,Q.xy*vec2(.22,.28)+.13).g;
            if(f>.86)c=mix(c,vec3(1.,.95,.88),.55);
        }
        if(abs(Q.y-.46)<.030)c=base*.60;
        if(Q.z>0.&&Q.y>.80&&abs(ax-.33)<.055)c=base*.80;
        if(Q.z<=0.&&Q.y>.46&&abs(ax-.30*(1.-1.2*(Q.y-.46)))<.05)c=base*.80;
        return c;
    }
    // casaco de botoes, barra listrada; lenco de bolinhas
    if(k==6){
        vec2 g=vec2(atan(Q.x,Q.z)*4.2,Q.y*5.4);
        g.x+=.5*mod(floor(g.y),2.);
        vec2 f=fract(g)-.5;
        return length(f)<.21?vec3(1.,.97,.90):chapeu;
    }
    if(k==7)return clara;
    c=base;
    if(Q.y<.16)c=mix(base*.62,clara,step(.5,fract(Q.y*12.5)));
    if(Q.z>0.){
        if(ax<.014)c=base*.5;
        if(length(vec2(Q.x-.085,(mod(Q.y+.02,.19)-.095)*1.1))<.047&&Q.y>.2&&Q.y<.9)c=vec3(1.,.80,.30);
        float b=max(abs(ax-.50)/.19,abs(Q.y-.36)/.12);
        if(b<1.&&(b>.88||Q.y>.44))c=base*.58;
    }
    return c;
}
