// Browser-safe helpers. Time is measured in seconds, distances in author units.
export function cinema(t) {
  const clamp = x => Math.min(1, Math.max(0, x));
  const mix = (a, b, k) => a + (b - a) * k;
  function ease(a, b, time = t) {
    if (!(b > a)) throw Error("镜头结束时刻必须晚于起点");
    const x = clamp((time - a) / (b - a));
    return x ** 3 * (10 + x * (6 * x - 15));
  }
  function sample(rows, u, col) {
    if (!rows.length) throw Error("轨迹为空");
    const p = clamp(u) * (rows.length - 1), i = Math.floor(p);
    const get = j => col === undefined ? rows[j] : rows[j][col];
    return mix(get(i), get(Math.min(i+1, rows.length-1)), p-i);
  }
  // Integral of a trapezoidal speed profile with quintic ramps.
  function ramp(a,b,rise=.2,fall=.2,time=t) {
    if (!(b>a && rise>=0 && fall>=0 && rise+fall<=1)) throw Error("无效的时间变速区间");
    const x = clamp((time-a)/(b-a)), area=1-(rise+fall)/2;
    const integral = v => v**4*(2.5 + v*(v-3));
    if(x<rise) return rise*integral(x/rise)/area;
    if(x>1-fall) return 1-fall*integral((1-x)/fall)/area;
    return (x-rise/2)/area;
  }
  function camera(ctx, x, y, scale, anchorX, anchorY) {
    ctx.translate(anchorX,anchorY);
    ctx.scale(scale,scale);
    ctx.translate(-x,-y);
  }
  // Rectangles use [left,top,width,height]. No history-dependent placement:
  // scrubbing, stills and sub-frame exposure must pick the same layout.
  function layout(width,height,pad=Math.min(width,height)*.05){
    if(!(width>2*pad && height>2*pad && pad>=0))throw Error("画幅安全边距无效");
    const safe=[pad,pad,width-2*pad,height-2*pad], boxes=[],issues=[];
    function bounds(points){
      if(!points.length)throw Error("缺少主体坐标");
      let x=Infinity,y=x,X=-x,Y=X;
      for(const [a,b] of points){
        if(!Number.isFinite(a)||!Number.isFinite(b))throw Error("主体坐标无效");
        x=Math.min(x,a);y=Math.min(y,b);X=Math.max(X,a);Y=Math.max(Y,b);
      }
      return [x,y,X-x,Y-y];
    }
    function fit(points,[l,h,w,v]=safe,focus=.5){
      const [x,y,dx,dy]=bounds(points);
      if(!(w>0 && v>0 && dx+dy>0))throw Error("无法构图");
      const scale=Math.min(w/dx,v/dy);
      return {scale,x:l+(w-dx*scale)*clamp(focus)-x*scale,y:h+(v-dy*scale)/2-y*scale};
    }
    const area=r=>r[2]*r[3];
    const overlap=([x,y,w,h],[a,b,c,d])=>Math.max(0,Math.min(x+w,a+c)-Math.max(x,a))*Math.max(0,Math.min(y+h,b+d)-Math.max(y,b));
    function reserve(id,box){boxes.push({id,box});return box}
    function label(id,w,h,centers){
      if(!(w>0 && h>0 && centers.length))throw Error("缺少标注尺寸或候选点");
      let best=Infinity,rect;
      for(const [x,y] of centers){
        const r=[x-w/2,y-h/2,w,h];
        const loss=4*Math.max(0,w*h-overlap(r,safe))+boxes.reduce((v,b)=>v+overlap(b.box,r),0);
        if(loss<best){best=loss;rect=r}
        if(loss<1e-5)break;
      }
      if(best>1e-5)issues.push({id,reason:'标注越界或遮挡',area:best});
      reserve(id,rect);
      return [rect[0]+w/2,rect[1]+h/2];
    }
    function inspect(points,minSpan=.55){
      const box=bounds(points), span=Math.max(box[2]/safe[2],box[3]/safe[3]);
      if(span<minSpan)issues.push({reason:'主体偏小，检查留白',span});
      const visible=overlap(box,safe)/area(safe);
      return {box,span,visible,issues:[...issues]};
    }
    function grid(cols,rows,gap,[l,y,w,h]=safe){
      const dx=(w+gap)/cols,dy=(h+gap)/rows;
      if(!(Number.isInteger(cols)&&Number.isInteger(rows)&&cols>0&&rows>0&&gap>=0&&dx>gap&&dy>gap))throw Error("网格尺寸无效");
      return Array.from({length:cols*rows},(_,i)=>[l+i%cols*dx,y+Math.floor(i/cols)*dy,dx-gap,dy-gap]);
    }
    return {wide:width>height,safe,bounds,fit,grid,reserve,label,inspect,issues,boxes};
  }
  function viewing({mode="classroom",width=1920,height=1080,screen=3,distance=12}={}){
    const profiles={mobile:[45,54,68,92,4,7,21],desktop:[50,57,70,96,4,7,23],
      classroom:[58,68,86,118,6,10,29],lecture:[70,82,104,140,8,13,34]};
    if(!Object.hasOwn(profiles,mode)||![width,height,screen,distance].every(v=>Number.isFinite(v)&&v>0))
      throw Error("观看模式、画幅或距离无效");
    const k=Math.min(width,height)/1080;
    const [label,value,formula,result,line,vector,radius]=profiles[mode].map(x=>Math.round(x*k));
    function angle(px){return 2*Math.atan(px*screen/(2*width*distance))*10800/Math.PI}
    function measure(ctx,content){
      const m=ctx.measureText(content);
      const ink=m.actualBoundingBoxAscent+m.actualBoundingBoxDescent;
      return {width:m.width,ink,mm:ink*screen*1000/width,arcmin:angle(ink)};
    }
    function contrast(foreground,background="#ffffff"){
      const y=hex=>{
        if(!/^#[0-9a-f]{6}$/i.test(hex))throw Error("颜色使用六位十六进制");
        const channels=hex.slice(1).match(/../g).map(x=>parseInt(x,16)/255)
          .map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
        return .2126*channels[0]+.7152*channels[1]+.0722*channels[2];
      };
      const a=y(foreground),b=y(background);
      return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
    }
    return {label,value,formula,result,line,vector,radius,measure,angle,contrast};
  }
  return {t,clamp,mix,ease,sample,ramp,camera,layout,viewing};
}
