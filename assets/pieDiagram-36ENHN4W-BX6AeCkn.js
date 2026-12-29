import{t as e}from"./chunk-JWPE2WC7-BnYLZeX9.js";import{$ as t,$t as x,Bn as r,Cn as i,En as a,It as o,Ln as s,Qn as c,Rn as l,Sn as u,Tn as d,en as f,gn as p,rt as m,tr as h,xn as g,yn as _,zt as v}from"./mermaid.core-GA-MddCd.js";import{t as y}from"./ordinal-BDEzSJ7C.js";import{t as b}from"./arc-BlFifAp-.js";import{n}from"./mermaid-parser.core-C0S3PfQW.js";function S(e,t){return t<e?-1:t>e?1:t>=e?0:NaN}function C(e){return e}var w=g.pie,T={sections:new Map,showData:!1,config:w},E=T.sections,D=T.showData,O=structuredClone(w),k={getConfig:h(()=>structuredClone(O),`getConfig`),clear:h(()=>{E=new Map,D=T.showData,p()},`clear`),setDiagramTitle:r,getDiagramTitle:a,setAccTitle:l,getAccTitle:i,setAccDescription:s,getAccDescription:u,addSection:h(({label:e,value:t})=>{if(t<0)throw Error(`"${e}" has invalid value: ${t}. Negative values are not allowed in pie charts. All slice values must be >= 0.`);E.has(e)||(E.set(e,t),c.debug(`added new section: ${e}, with value: ${t}`))},`addSection`),getSections:h(()=>E,`getSections`),setShowData:h(e=>{D=e},`setShowData`),getShowData:h(()=>D,`getShowData`)},A=h((t,x)=>{e(t,x),x.setShowData(t.showData),t.sections.map(x.addSection)},`populateDb`),j={parse:h(async e=>{let t=await n(`pie`,e);c.debug(t),A(t,k)},`parse`)},M=h(e=>`
  .pieCircle{
    stroke: ${e.pieStrokeColor};
    stroke-width : ${e.pieStrokeWidth};
    opacity : ${e.pieOpacity};
  }
  .pieCircle.highlighted{
    scale: 1.05;
    opacity: 1;
  }
  .pieCircle.highlightedOnHover:hover{
    transition-duration: 250ms;
    scale: 1.05;
    opacity: 1;
  }
  .pieOuterCircle{
    stroke: ${e.pieOuterStrokeColor};
    stroke-width: ${e.pieOuterStrokeWidth};
    fill: none;
  }
  .pieTitleText {
    text-anchor: middle;
    font-size: ${e.pieTitleTextSize};
    fill: ${e.pieTitleTextColor};
    font-family: ${e.fontFamily};
  }
  .slice {
    font-family: ${e.fontFamily};
    fill: ${e.pieSectionTextColor};
    font-size:${e.pieSectionTextSize};
    // fill: white;
  }
  .legend text {
    fill: ${e.pieLegendTextColor};
    font-family: ${e.fontFamily};
    font-size: ${e.pieLegendTextSize};
  }
`,`getStyles`),N=h(e=>{let t=[...e.values()].reduce((e,t)=>e+t,0),r=[...e.entries()].map(([e,t])=>({label:e,value:t})).filter(e=>e.value/t*100>=1);return function(){var e=C,t=S,r=null,i=f(0),a=f(x),o=f(0);function s(s){var c,l=(s=v(s)).length,u,d,f=0,p=Array(l),m=Array(l),h=+i.apply(this,arguments),g=Math.min(x,Math.max(-x,a.apply(this,arguments)-h)),_,y=Math.min(Math.abs(g)/l,o.apply(this,arguments)),b=y*(g<0?-1:1),n;for(c=0;c<l;++c)(n=m[p[c]=c]=+e(s[c],c,s))>0&&(f+=n);for(t==null?r!=null&&p.sort(function(e,t){return r(s[e],s[t])}):p.sort(function(e,x){return t(m[e],m[x])}),c=0,d=f?(g-l*b)/f:0;c<l;++c,h=_)u=p[c],n=m[u],_=h+(n>0?n*d:0)+b,m[u]={data:s[u],index:c,value:n,startAngle:h,endAngle:_,padAngle:y};return m}return s.value=function(t){return arguments.length?(e=typeof t==`function`?t:f(+t),s):e},s.sortValues=function(e){return arguments.length?(t=e,r=null,s):t},s.sort=function(e){return arguments.length?(r=e,t=null,s):r},s.startAngle=function(e){return arguments.length?(i=typeof e==`function`?e:f(+e),s):i},s.endAngle=function(e){return arguments.length?(a=typeof e==`function`?e:f(+e),s):a},s.padAngle=function(e){return arguments.length?(o=typeof e==`function`?e:f(+e),s):o},s}().value(e=>e.value).sort(null)(r)},`createPieArcs`),P={parser:j,db:k,renderer:{draw:h((e,x,r,i)=>{c.debug(`rendering pie chart
`+e);let a=i.db,s=d(),l=t(a.getConfig(),s.pie),u=o(x),f=u.append(`g`);f.attr(`transform`,`translate(225,225)`);let{themeVariables:p}=s,[h]=m(p.pieOuterStrokeWidth);h??=2;let g=l.legendPosition,v=l.textPosition,n=l.donutHole>0&&l.donutHole<=.9?l.donutHole:0,S=b().innerRadius(n*185).outerRadius(185),C=b().innerRadius(185*v).outerRadius(185*v),w=f.append(`g`);w.append(`circle`).attr(`cx`,0).attr(`cy`,0).attr(`r`,185+h/2).attr(`class`,`pieOuterCircle`);let T=a.getSections(),E=N(T),D=[p.pie1,p.pie2,p.pie3,p.pie4,p.pie5,p.pie6,p.pie7,p.pie8,p.pie9,p.pie10,p.pie11,p.pie12],O=0;T.forEach(e=>{O+=e});let k=E.filter(e=>(e.data.value/O*100).toFixed(0)!==`0`),A=y(D).domain([...T.keys()]);w.selectAll(`mySlices`).data(k).enter().append(`path`).attr(`d`,S).attr(`fill`,e=>A(e.data.label)).attr(`class`,e=>{let t=`pieCircle`;return l.highlightSlice===`hover`?t+=` highlightedOnHover`:l.highlightSlice===e.data.label&&(t+=` highlighted`),t}),w.selectAll(`mySlices`).data(k).enter().append(`text`).text(e=>(e.data.value/O*100).toFixed(0)+`%`).attr(`transform`,e=>`translate(`+C.centroid(e)+`)`).style(`text-anchor`,`middle`).attr(`class`,`slice`);let j=f.append(`text`).text(a.getDiagramTitle()).attr(`x`,0).attr(`y`,-200).attr(`class`,`pieTitleText`),M=[...T.entries()].map(([e,t])=>({label:e,value:t})),P=f.selectAll(`.legend`).data(M).enter().append(`g`).attr(`class`,`legend`);P.append(`rect`).attr(`width`,18).attr(`height`,18).style(`fill`,e=>A(e.label)).style(`stroke`,e=>A(e.label)),P.append(`text`).attr(`x`,22).attr(`y`,14).text(e=>a.getShowData()?`${e.label} [${e.value}]`:e.label);let F=Math.max(...P.selectAll(`text`).nodes().map(e=>e?.getBoundingClientRect().width??0)),I=450,L=490,R=M.length*22;switch(g){case`center`:P.attr(`transform`,(e,t)=>{let x=22*M.length/2,r=-F/2-22,i=t*22-x;return`translate(`+r+`,`+i+`)`});break;case`top`:I+=R,P.attr(`transform`,(e,t)=>`translate(${-F/2-22}, ${t*22-185})`),w.attr(`transform`,()=>`translate(0, ${R+22})`);break;case`bottom`:I+=R,P.attr(`transform`,(e,t)=>{let x=-F/2-22,r=t*22- -207;return`translate(`+x+`,`+r+`)`});break;case`left`:L+=22+F,P.attr(`transform`,(e,t)=>{let x=22*M.length/2;return`translate(-207,`+(t*22-x)+`)`}),w.attr(`transform`,()=>`translate(${F+18+4}, 0)`);break;default:L+=22+F,P.attr(`transform`,(e,t)=>{let x=22*M.length/2;return`translate(216,`+(t*22-x)+`)`})}let z=j.node()?.getBoundingClientRect().width??0,B=225-z/2,V=225+z/2,H=Math.min(0,B),U=Math.max(L,V)-H;u.attr(`viewBox`,`${H} 0 ${U} ${I}`),_(u,I,U,l.useMaxWidth)},`draw`)},styles:M};export{P as diagram};