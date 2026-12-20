// Vector artwork from the Kart editor. All positions are in millimetres.
// Both the preview and the PDF renderer consume these same drawing commands.
import { labels, mm, photoHeight, profileTop, profileBottom, stackedHeadingHeight } from './typeset.js';

export const P={
 peach:'FFCA8D',skinShade:'EF9456',ice:'D8E9FC',metal:'D4E1EF',kartBlue:'0069ED',kartShade:'173CAC',tongue:'F94966',
 white:'FFFFFF', navy:'0D2947',dark:'071B38',red:'F33C2A',shade:'B6232E',sky:'60C8F6',sky2:'9CE5FB',pale:'D3F2FB',yellow:'FFDA25',orange:'F79218',gold:'DA740D',
 field:'E5EFF5',line:'A7C6D9',road:'364C67',grey:'7F9DB2',blue:'175C9C',pine:'006065',grass:'67BD52',lime:'AFD955',tree:'079261',green:'2AAB68',black:'151D2C'
};
export const num = v => Math.round(v*10000)/10000;
const photos=[[9.5,16.8,photoHeight*4/5,photoHeight],[76.5,16.8,photoHeight*3/4,photoHeight]];
export function sceneFor(data, DATA){
 const scene=[];
 const path=(p,c='',s='',w=0)=>scene.push({p,c,s,w});
 const poly=(a,c,s,w)=>path([['M',a[0],a[1]],...Array.from({length:a.length/2-1},(_,i)=>['L',a[2*i+2],a[2*i+3]]),['Z']],c,s,w);
 const line=(x,y,u,v,s,w)=>path([['M',x,y],['L',u,v]],'',s,w);
 const rect=(x,y,w,h,c,s,d)=>poly([x,y,x+w,y,x+w,y+h,x,y+h],c,s,d);
 function oval(x,y,r,h,c,s,d){
  const k=.55228475,a=k*r,b=k*h;
  path([['M',x+r,y],['C',x+r,y+b,x+a,y+h,x,y+h],['C',x-a,y+h,x-r,y+b,x-r,y],['C',x-r,y-b,x-a,y-h,x,y-h],['C',x+a,y-h,x+r,y-b,x+r,y],['Z']],c,s,d)
 }
 const dot=(x,y,r,...p)=>oval(x,y,r,r,...p);
 const text=(x,y,t,f,z,c='navy',sk=0)=>{if(t)scene.push({x,y,t,f,z,c,sk})};
 const img=(x,y,w,h,id)=>scene.push({id,x,y,w,h});
 function mark(i,x,y,w,h,col,stroke='',d=0,k=.18){
  path(DATA.wordmarks[i].map(([m,...q])=>[m,...q.map((v,j)=>j%2?y+v*h:x+v*w+(1-q[j+1])*k*h)]),col,stroke,d)
 }
 function checks(x,y,n,r,a,ink='navy',paper='white',s=.18){
  for(let j=0;j<r;j++)for(let i=0;i<n;i++){
   let l=x+(i-j*s)*a,t=y+j*a;
   poly([l,t,l+a+.015,t,l+a*(1-s)+.015,t+a+.015,l-s*a,t+a+.015],(i+j)%2?paper:ink)
  }
 }
 function cloud(x,y,k){
  // A continuous silhouette with curved lobes and a rounded underside.
  const outline=[
   ['M',-13,-1.35],
   ['C',-13,-3.55,-11.25,-5.05,-9.15,-4.85],
   ['C',-8.2,-6.7,-6.2,-7.55,-4.15,-7.15],
   ['C',-3.1,-8.85,-1.45,-9.7,.85,-9.7],
   ['C',3.35,-9.7,5.55,-8.15,6.05,-5.85],
   ['C',8.15,-6.1,10.1,-4.9,10.6,-3.5],
   ['C',12.15,-3.5,13.4,-2.4,13.4,-.92],
   ['C',13.4,.95,11.6,1.85,9.55,1.1],
   ['C',8.05,2.7,5.25,2.85,3.55,1.45],
   ['C',1.45,2.9,-2.85,2.95,-4.95,1.25],
   ['C',-6.25,2.2,-8.65,2.15,-9.8,.85],
   ['C',-11.65,1.1,-13,.2,-13,-1.35],['Z']
  ];
  path(outline.map(([m,...pts])=>[m,...pts.map((v,i)=>(i%2?y:x)+v*k)]),'white');
 }
 const land=(x,y,k,c)=>path([['M',x-k,y],['C',x-k*.55,y-k*.02,x-k*.47,y-k*.94,x,y-k*.94],['C',x+.49*k,y-k*.94,x+.45*k,y,x+k,y],['Z']],c);
 function tree(x,y,k){
  rect(x-k*.062,y-k*.43,k*.124,k*.5,'pine');
  for(const [w,h,b] of [[.33,.47,.12],[.278,.49,.33],[.207,.44,.55]]){
   poly([x-w*k,y-b*k,x,y-(b+h)*k,x+w*k,y-b*k],'pine');
   poly([x-w*k,y-b*k,x,y-(b+h)*k,x-.06*k,y-(b+.07)*k],'tree');
  }
 }
 function coin(x,y,k){
  oval(x+k*.25,y,k*.7,k,'gold','navy',.22);
  oval(x,y,.72*k,k,'yellow','navy',.22);
  oval(x,y,.51*k,.78*k,'orange');
  oval(x+.06*k,y+.08*k,.46*k,.7*k,'yellow');
  rect(x-.11*k,y-.45*k,.22*k,.9*k,'gold');line(x+.13*k,y-.41*k,x+.13*k,y+.42*k,'white',.24);
  line(x-.43*k,y-.66*k,x-.28*k,y-.83*k,'white',.45)
 }
 function spark(x,y,r,c='yellow'){
  poly([x,y-r,x+.22*r,y-.25*r,x+.75*r,y,x+.22*r,y+.25*r,x,y+r,x-.22*r,y+.25*r,x-.75*r,y,x-.22*r,y-.25*r],c)
 }
 rect(-4,-4,305,219,'sky');
 for(let a of [[4,15,.9],[78,13,.83],[116,19,1.55],[157,11,.62],[203,14,1.08],[265,13,.89],[-1,56,.85],[150,70,1.05],[300,104,1.38],[5,143,1.15],[145,129,.8],[289,47,.78]])cloud(...a);
 rect(-4,146,305,58,'sky2');
 for(const [x,y,k] of [[-2,185,20],[23,189,25],[141,182,14],[157,183,22],[297,189,27]])land(x,y,k,'blue');
 rect(-4,177,305,37,'blue');
 for(let a of [[0,185,13],[25,193,20],[67,198,23],[99,194,17],[118,193,16],[149,189,15],[211,198,23],[253,197,17],[284,196,23],[302,191,24]])land(...a,'green');
 rect(-4,186,305,28,'green');
 for(let a of [[-1,190,20],[5,190,11],[8,190,8],[41,194,11],[45,194,8],[71,193,9],[76,193,11],[130,194,12],[137,194,10],[143,192,15],[150,192,10],[155,192,14],[161,192,9],[185,193,8],[191,195,11],[260,192,10],[288,190,10],[295,190,17],[301,191,12]])tree(...a);
 path([['M',-4,188],['C',70,184,80,197,146,188],['C',180,186,259,195,302,183],['L',302,215],['L',-4,215],['Z']],'grass');
 function road(x){return 190.8+1.9*Math.sin((x-25)/28)+1.2*Math.sin((x-14)/60)}
 function strip(l,r,y,h,c){
  const a=[];let n=Math.max(2,Math.ceil((r-l)/3));
  for(let i=0;i<=n;i++){let x=l+(r-l)*i/n;a.push(x,road(x)+y)}
  for(let i=n;i>=0;i--){let x=l+(r-l)*i/n;a.push(x,road(x)+y+h)}
  poly(a,c)
 }
 strip(-4,301,0,2,'white');strip(-4,301,1.95,30,'road');
 strip(-4,301,2,1,'navy');
 for(let i=-1;i<=38;i++){const x=i*8;poly([x,road(x),x+4,road(x+4),x+2.7,road(x+2.7)+2,x-1.3,road(x-1.3)+2],'red')}
 // The finish marking follows the road curvature and stops at both lane edges.
 const finishTop=4.8,finishBottom=17,finishRows=6,finishCell=(finishBottom-finishTop)/finishRows;
 function finishPoint(col,row){
  const offset=finishTop+row*finishCell;
  const x=276.5+col*finishCell-row*finishCell*.28;
  return [x,road(x)+offset];
 }
 strip(-4,301,4.4,.4,'white');
 const finishLeft=finishPoint(0,finishRows)[0],finishRight=finishPoint(2,0)[0];
 for(let x=-15;x<307;x+=22){
  if(x+12<finishLeft-2 || x>finishRight+2)strip(x,x+12,12,1.2,'grey');
 }
 strip(-4,301,17,.6,'white');strip(-4,301,18.3,4,'white');
 for(let row=0;row<finishRows;row++)for(let col=0;col<2;col++){
  poly([...finishPoint(col,row),...finishPoint(col+1,row),
   ...finishPoint(col+1,row+1),...finishPoint(col,row+1)],(row+col)%2?'navy':'white');
 }
 for(let i=-1;i<=21;i++){let x=i*15;poly([x,road(x)+18.3,x+7.5,road(x+7.5)+18.3,x+4.4,road(x+4.4)+22.3,x-3.1,road(x-3.1)+22.3],'red')}
 strip(-4,301,22.3,8,'navy');
 function board(x,y,k){
  rect(x-3*k,y,1*k,8*k,'navy');rect(x+2*k,y,k,8*k,'navy');
  rect(x-5.8*k,y,11.6*k,5.6*k,'white','navy',.4*k);
  for(let n=-1;n<2;n++){let l=x+n*3.5*k;poly([l-1.65*k,y+.43*k,l+.05*k,y+.43*k,l+1.8*k,y+2.8*k,l+.05*k,y+5.17*k,l-1.65*k,y+5.17*k,l+.07*k,y+2.8*k],'red')}
 }
 board(21,182.4,.93);board(36,183.3,.82);
 for(const [x,y] of [[78,201.2],[92,200.3],[106,199.4]]){oval(x+.3,road(x)+12.6,3.1,.64,'navy');coin(x,y,3.65)}
 spark(82.4,197.6,1.25,'white');spark(111,197.5,1.6,'yellow');
 function kart(x,y){
  // The cutout is drawn in local coordinates. Its wheels meet at y=985.
  const scale=22.6/921, X=v=>x+(v-780)*scale,Y=v=>y+(v-985)*scale;
  const dark='dark',white='white',red='red',blue='kartBlue',yellow='yellow';
  const tire=dark;
  function shape(d,fill,stroke='',weight=14){
   const seg=d.match(/[MLCZ][^MLCZ]*/g).map(s=>[s[0],...s.slice(1).trim().split(/\s+/).filter(Boolean).map((v,i)=>i%2?Y(+v):X(+v))]);
   path(seg,fill,stroke,weight*scale)
  }
  function el(a,b,r,h,fill,stroke='',weight=14){oval(X(a),Y(b),r*scale,h*scale,fill,stroke,weight*scale)}
  // Ground and slipstream
  el(787,991,651,45,dark);
  shape('M-540 734L358 734L348 745Z',white);
  shape('M-388 809L363 809L351 830Z',yellow);
  shape('M-188 886L335 886L333 899Z',white);
  // Far wheels, exhaust and cockpit
  el(1192,836,115,131,dark);
  el(1168,831,121,116,'road');
  shape('M350 747L479 671L640 595L1051 659L1257 848L1185 956L1090 970L430 939Z',dark);
  shape('M330 558L438 578C472 585 472 631 480 677L362 661L317 637Z','metal',dark,16);
  shape('M331 568L432 587C447 591 450 600 451 610L333 589Z',white);
  shape('M338 614L462 630L473 674L319 650Z','grey');
  shape('M317 642C277 638 302 547 334 558C365 561 348 643 317 642Z','road',dark,15);
  shape('M334 568C317 565 302 604 310 623C310 600 324 578 334 577Z',white);
  shape('M396 663C398 622 408 612 433 612L534 612L519 670Z',red,dark,15);
  shape('M452 681L491 587C504 551 526 544 589 550L640 557L578 738Z','road',dark,16);
  shape('M481 669L514 585C519 569 533 565 565 564L523 687Z','grey');
  shape('M525 693L564 587C574 555 602 551 632 561L614 698Z',dark);
  // Driver's waistcoat and far arm
  shape('M742 522C816 475 908 513 965 556L914 618C863 591 823 584 803 607Z','peach',dark,15);
  shape('M568 666L631 517L784 504L847 593L811 690L763 757L613 744Z','peach',dark);
  shape('M747 534L784 526C813 540 850 563 873 621L833 637Z',blue,dark,13);
  shape('M755 541L776 532L824 618L803 627Z',yellow,dark,9);
  shape('M623 748L649 677C699 652 742 677 789 655L838 719L820 781Z',white,dark,14);
  shape('M543 654C595 612 564 523 636 513C698 511 755 546 749 608L696 729C688 749 628 736 555 696C534 682 530 669 543 654Z',yellow,dark,14);
  shape('M565 661C608 616 582 552 639 542C683 537 721 561 725 591L680 706C635 696 595 679 565 661Z',blue);
  shape('M582 643C623 669 657 671 695 665L680 706C635 696 595 679 565 661Z','kartShade');
  // Steering wheel
  shape('M901 733L934 615L983 589L1030 735Z',dark);
  shape('M811 639C870 550 977 533 1006 597C1023 637 1003 683 960 713L941 687C1006 614 966 552 838 666Z','road',dark,15);
  shape('M825 656L955 596L987 614L951 651L870 693Z',dark);
  shape('M847 669L952 711L905 740L825 697Z',dark);
  // Far hand wraps over the top of the wheel
  shape('M907 557C908 520 940 497 974 510C1010 523 1032 559 1017 597C1011 613 1000 616 986 609C976 615 962 614 955 605C944 610 926 603 931 590C942 556 932 558 907 563Z','peach',dark,12);
  shape('M955 606C970 591 971 571 970 556C980 572 980 596 963 611Z',dark);
  shape('M983 608C995 598 996 583 996 571C1003 584 1002 601 992 611Z',dark);
  // Near arm, thumb and three curled fingers
  shape('M626 568C653 536 703 590 768 613C798 594 843 609 856 638C864 653 857 664 847 671C848 685 837 693 827 695C822 728 757 716 744 681C691 670 637 647 622 620C612 601 613 581 626 568Z','peach',dark,14);
  shape('M625 599C645 632 704 652 746 666L744 674C687 661 629 636 625 599Z','skinShade');
  shape('M744 688C738 679 740 668 751 654C748 671 756 684 762 695Z',dark);
  shape('M844 676C841 661 831 653 819 646C839 648 849 660 852 667Z',dark);
  shape('M820 701C822 691 811 680 802 676C818 678 830 687 831 694Z',dark);
  // Mushroom cap
  shape('M603 519C462 531 371 433 410 292C444 166 601 59 735 85C843 106 934 220 916 318C910 361 892 396 854 430C777 469 685 508 603 519Z',white);
  shape('M411 297C431 447 544 495 645 460L602 518C443 527 378 409 411 297Z','ice');
  shape('M424 284C471 242 540 282 539 368C541 424 507 473 466 476C406 430 383 358 424 284Z',red);
  shape('M408 351C417 406 444 444 490 465L467 476C429 446 408 411 408 351Z','shade');
  shape('M636 94C723 54 832 116 803 219C786 280 690 329 609 286C526 243 550 132 636 94Z',red);
  shape('M879 178C844 239 869 338 901 359C939 296 915 223 879 178Z',red);
  shape('M603 519C462 531 371 433 410 292C444 166 601 59 735 85C843 106 934 220 916 318C910 361 892 396 854 430C777 469 685 508 603 519Z','',dark,18);
  // Face
  shape('M619 529C586 510 563 472 589 433C619 384 706 333 772 331C825 329 851 351 852 385C854 413 870 442 858 477C840 532 776 566 723 556C683 535 665 531 619 529Z','peach');
  shape('M588 449C619 384 706 333 772 331C798 330 818 338 836 355C773 325 658 376 588 462Z','skinShade');
  shape('M619 529C586 510 563 472 589 433C619 384 706 333 772 331C825 329 851 351 852 385C854 413 870 442 858 477C840 532 776 566 723 556C683 535 665 531 619 529Z','',dark,14);
  shape('M727 439C706 432 697 367 720 370C743 373 753 444 727 439Z',dark);
  shape('M822 419C806 415 797 354 813 356C833 356 846 423 822 419Z',dark);
  el(723,391,8,12,white);el(816,376,6.6,10.5,white);
  shape('M726 461C756 462 795 455 820 443C817 477 799 527 767 524C744 522 729 494 726 461Z',dark);
  shape('M737 485C758 474 782 475 799 490C784 523 754 531 737 485Z','tongue');
  // Monocoque, tail and number plate
  shape('M243 649L399 647C459 647 488 671 564 716L853 717C881 654 948 641 1038 647C1103 651 1148 717 1249 823L1290 826C1324 830 1342 849 1322 883L1299 918C1291 932 1276 938 1258 939L1064 950L468 945L364 721L257 721C228 721 210 652 243 649Z',red,dark,16);
  shape('M271 667L379 665C430 665 462 679 499 700C453 684 403 681 365 683L263 683Z',white);
  shape('M887 701C924 650 1040 646 1090 681C1027 666 947 672 887 701Z',white);
  shape('M504 910L947 910L932 939L518 939Z','shade');
  shape('M1082 871L1327 865C1316 901 1287 935 1266 938L1068 950Z',blue,dark,15);
  shape('M1094 820L1249 823L1256 833L1090 833Z',dark);
  shape('M512 731C544 716 560 716 578 716L864 716L855 742L573 742C552 742 534 751 520 768Z',dark);
  shape('M612 764L819 764C832 764 835 770 831 780L781 904C778 910 775 913 770 913L588 913C570 913 568 906 575 888Z',white);
  mark(2,X(614),Y(786),167*scale,105*scale,dark,'',0,.19);
  // Exposed slicks and paired hub rings
  function wheel(cx,r){
   const cy=985-r;
   el(cx+20,cy,r*1.04,r,tire);
   el(cx+22,cy,r*.925,r*.9,'road');
   el(cx-14,cy+10,r*.93,r*.93,tire);
   el(cx-20,cy+6,r*.49,r*.56,yellow);
   el(cx-20,cy+6,r*.245,r*.29,dark);
   el(cx-20,cy+6,r*.14,r*.174,'orange');
   el(cx-23,cy+3,r*.118,r*.14,yellow);
  }
  wheel(397,151);wheel(973,140);
 }
 kart(219,204.65);
 // Photo mount and single writing area
 function panel(l,t,r,b){
  const radius=4.5, k=radius*.55228475;
  const rim=[['M',l+radius,t],['L',r-radius,t],
   ['C',r-radius+k,t,r,t+radius-k,r,t+radius],['L',r,b-radius],
   ['C',r,b-radius+k,r-radius+k,b,r-radius,b],['L',l+radius,b],
   ['C',l+radius-k,b,l,b-radius+k,l,b-radius],['L',l,t+radius],
   ['C',l,t+radius-k,l+radius-k,t,l+radius,t],['Z']];
  path(rim.map(([m,...pts])=>[m,...pts.map((v,i)=>v+(i%2?1.15:.7))]),'navy');
  path(rim,'white','navy',.55)
 }
 for(const left of [7,157.5])panel(left,12,left+132.5,179.6);
 for(let i=0;i<2;i++){
  const [x,y,w,h]=photos[i];
  rect(x,y,w,h,'field');
  if(data.shots[i])img(x,y,w,h,'P'+i);
  rect(x,y,w,h,'','navy',.43);
 }
 // Matching corner flags
 checks(-9.65,-4.9,17,5,2.45,'navy','white',.25);
 checks(269.25,-4.9,17,5,2.45,'navy','white',.25);
 // Carry the badge on the photo divider
 rect(10,99,126.5,7.15,'navy');
 checks(10,99,10,3,2.38,'white','navy',0);checks(112.7,99,10,3,2.38,'navy','white',0);
 for(let i=0;i<3;i++)for(let side of [-1,1]){
  const a=side<0?50.1+i*3.1:97.95-i*3.1;
  poly([a,99,a+2.2,99,a+2.2-side*2.1,106.15,a-side*2.1,106.15],['white','red','yellow'][i])
 }
 if(data.logo)img(75.15-12.5,87.6,25,25,'logo');

 const { rows, sz, dy, heights, story, max, z, lh } = data.fit;
 let y=profileTop;
 for(let i=0;i<rows.length;i++){
  const h=heights[i];
  if(y+h>profileBottom+.001)break;
  const stacked=i>=4;
  const head=stacked?stackedHeadingHeight:0;
  const bl=y+(h-head-dy*rows[i].length)/2+dy*.76;
  text(12.1,bl,labels[i],'A',9.7*mm,'navy',.075);
  rows[i].forEach((t,j)=>text(stacked?12.1:51.5,bl+head+dy*j,t,i===0?'A':'B',sz,'k'));
  y+=h;
  if(i<rows.length-1)line(11.6,y,135,y,'line',.175)
 }
 story.slice(0,max).forEach((t,i)=>text(165.6,23.1+i*lh,t,'C',z,'k'));
 return scene;
}

function rgb(s){return '#'+(P[s]||'131313')}
function escapeText(t){return t.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')}
export function previewSvg(data, DATA){
 const scene=sceneFor(data, DATA);
 let out='<svg xmlns="http://www.w3.org/2000/svg" width="297mm" height="210mm" viewBox="0 0 297 210" stroke-linejoin="round" style="overflow:hidden"><defs>';
 for(let k of Object.keys(DATA.fonts))out+='<style>@font-face{font-family:Type'+k+';src:url(data:font/ttf;base64,'+DATA.fonts[k].data+') format("truetype")}</style>';
 out+='</defs>';
 for(let a of scene){
  if(a.p)out+='<path d="'+a.p.map(([m,...rest])=>m+rest.map(num).join(' ')).join('')+'" fill="'+(a.c?rgb(a.c):'none')+'" '+(a.s?'stroke="'+rgb(a.s)+'" stroke-width="'+a.w+'"':'')+'/>';
  if(a.t)out+='<text x="0" y="0" fill="'+rgb(a.c)+'" font-family="Type'+a.f+'" font-size="'+a.z+'" transform="matrix(1 0 '+(-a.sk)+' 1 '+a.x+' '+a.y+')" style="font-kerning:none;font-variant-ligatures:none">'+escapeText(a.t)+'</text>';
  if(a.id)out+='<image x="'+a.x+'" y="'+a.y+'" width="'+a.w+'" height="'+a.h+'" href="'+(a.id==='logo'?data.logoUrl:data.shots[+a.id[1]].url)+'"/>';
 }
 return out+'</svg>'
}
