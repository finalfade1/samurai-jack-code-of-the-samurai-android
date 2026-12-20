'use strict';
// Keep Ruffle's logical stage and input coordinates unchanged. Its backing
// buffer follows the player's layout size, before the CSS transform.
const graphics=(()=>{
  const names=['Original','HD','Ultra'];
  const stored=localStorage.getItem('quality');
  let quality=names.includes(stored)?stored:'HD';
  let maxWidth=3840, updateFilter=()=>{}, filtered=false, surface='', rebuilds=0;
  function size(){
    const w=stage.clientWidth,h=stage.clientHeight,dpr=window.devicePixelRatio||1;
    if(!w||!h)return;
    const native=w*dpr;
    const target=quality==='Original'?native:quality==='HD'?Math.min(2560,native*1.5):3840;
    const width=Math.max(w,Math.round(Math.min(target,maxWidth)/dpr));
    const height=width===w?h:Math.round(width*330/432);
    Object.assign(player.style,{
      width:width+'px',height:height+'px',transformOrigin:'0 0',
      transform:width===w?'none':'scale('+w/width+','+h/height+')'
    });
  }
  function choose(name){
    if(!names.includes(name))return;
    if(name===quality)return;
    quality=name;
    localStorage.setItem('quality',quality);
    updateFilter();
    size();
  }
  function resolution(){
    const c=player.shadowRoot?.querySelector('canvas');
    return c&&c.width&&c.height?c.width+' × '+c.height:'';
  }

  // Only the sizes of the game's original bitmap assets are eligible.
  // Exclude gradients, masks and framebuffer copies. Never change the SWF.
  const images=[[606,400],[1540,798],[810,873],[1128,821],[754,945],[1276,852],
    [571,464],[994,1011],[1444,570],[1422,726],[920,1508],[1026,984],
    [1018,773],[1778,821],[914,1437],[1786,811],[912,1477],[590,1453]];
  // The SWF uses a nearest-neighbor sampler. Rebuild the map once on first
  // draw, then sample the cached surface linearly at the original UVs.
  const vertex=`#version 300 es
  out vec2 uv;
  void main(){
    uv=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
    gl_Position=vec4(uv*2.0-1.0,0.0,1.0);
  }`;
  const fragment=`#version 300 es
  precision highp float;
  precision highp int;
  uniform highp sampler2D original;
  in vec2 uv;
  out vec4 result;
// Fit the colors on both sides of an edge. The outer window estimates
// the two plateaus, while the narrower kernel locates the contour.
vec4 jackSample(highp sampler2D tex, vec2 uv) {
    ivec2 dims=textureSize(tex,0);
    vec2 p=clamp(uv*vec2(dims)-0.5,vec2(0.0),vec2(dims)-1.0);
    ivec2 a=ivec2(p);
    vec2 f=fract(p);
    vec3 color=vec3(0), center=vec3(0), moments=vec3(0), crossColor=vec3(0);
    vec2 gradient=vec2(0);
    float total=0.0, inner=0.0;
    const vec3 luma=vec3(0.35,0.50,0.15);
    for(int y=-2;y<=3;y++){
        for(int x=-2;x<=3;x++){
            ivec2 ij=clamp(a+ivec2(x,y),ivec2(0),dims-ivec2(1));
            vec3 rgb=texelFetch(tex,ij,0).rgb;
            vec2 d=vec2(x,y)-f;
            vec2 q=max(vec2(0),1.0-d*d/9.0);
            float w=q.x*q.y;
            w*=w;
            float s=w*w*w*w;
            float v=dot(rgb,luma)-0.5;
            total+=w; inner+=s;
            color+=w*rgb; center+=s*rgb;
            moments+=w*vec3(v,v*v,v*v*v);
            crossColor+=(w*v)*rgb;
            gradient+=(w*v)*d;
        }
    }
    color/=total;center/=inner;moments/=total;gradient/=total;
    float m=moments.x;
    float variance=max(0.0,moments.y-m*m);
    float skew=moments.z-m*(3.0*moments.y-2.0*m*m);
    float shift=0.5*skew/(variance+0.000025);
    float span=sqrt(variance+shift*shift+0.00001);
    float pos=dot(center-color,luma)-shift;
    // Follow strong, coherent contours. Use restrained sharpening on fine
    // texture and smooth low-contrast JPEG noise within flat areas.
    float line=smoothstep(0.13,0.55,dot(gradient,gradient)/(variance+0.00003));
    float feather=mix(0.34,0.095,line)*span+0.0015;
    float level=2.0*smoothstep(-feather,feather,pos)-1.0;
    vec3 axis=(crossColor/total-m*color)/(variance+0.000025);
    vec3 edge=color+axis*(shift+span*level);
    float confidence=smoothstep(0.00011,0.00095,variance);
    vec3 base=mix(color,center,mix(0.52,1.45,confidence));
    return vec4(clamp(mix(base,edge,confidence*mix(0.18,0.98,line)),0.0,1.0),1.0);
}

  void main(){ result=jackSample(original,uv); }`;
  function compile(gl){
    const program=gl.createProgram();
    if(!program)return null;
    for(const [type,code] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const shader=gl.createShader(type);
      if(!shader){gl.deleteProgram(program);return null;}
      gl.shaderSource(shader,code);
      gl.compileShader(shader);
      gl.attachShader(program,shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if(gl.getProgramParameter(program,gl.LINK_STATUS))return program;
    gl.deleteProgram(program);
    return null;
  }
  function install(gl){
    const limits=gl.getParameter(gl.MAX_VIEWPORT_DIMS);
    const limit=Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE),
        gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),...limits);
    maxWidth=Math.min(maxWidth,limit);
    size();
    gl.canvas.addEventListener('webglcontextlost',()=>{
      localStorage.setItem('quality','Original');
    });
    const program=compile(gl);
    if(!program)return;
    const linear=gl.createSampler(), vao=gl.createVertexArray();
    if(!linear||!vao)return;
    for(const key of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])
      gl.samplerParameteri(linear,key,gl.LINEAR);
    for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])
      gl.samplerParameteri(linear,key,gl.CLAMP_TO_EDGE);
    const target=gl.TEXTURE_2D, unit0=gl.TEXTURE0;
    const activate=gl.activeTexture.bind(gl),bind=gl.bindTexture.bind(gl),
          sample=gl.bindSampler.bind(gl),remove=gl.deleteTexture.bind(gl),
          upload=gl.texSubImage2D.bind(gl),draw=gl.drawElementsInstanced.bind(gl);
    const maps=new WeakMap();
    let active=gl.getParameter(gl.ACTIVE_TEXTURE), source=null, sampler=null, cache=null;
    function discard(){
      if(cache)remove(cache.texture);
      cache=null;filtered=false;surface='';
    }
    updateFilter=discard;
    // Save and restore every part of the runtime's draw state that the
    // reconstruction pass touches. The source stays bound on texture unit 0.
    function reconstruct(w,h,scale){
      const texture=gl.createTexture(), fb=gl.createFramebuffer();
      if(!texture||!fb){remove(texture);gl.deleteFramebuffer(fb);return null;}
      const oldFB=gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING);
      const oldProgram=gl.getParameter(gl.CURRENT_PROGRAM);
      const oldVAO=gl.getParameter(gl.VERTEX_ARRAY_BINDING);
      const rect=gl.getParameter(gl.VIEWPORT), mask=gl.getParameter(gl.COLOR_WRITEMASK);
      const flags=[gl.BLEND,gl.DEPTH_TEST,gl.STENCIL_TEST,gl.CULL_FACE,gl.SCISSOR_TEST]
                    .filter(flag=>gl.isEnabled(flag));
      let complete=false;
      try{
        bind(target,texture);
        gl.texStorage2D(target,1,gl.RGBA8,w*scale,h*scale);
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,fb);
        gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,target,texture,0);
        if(gl.checkFramebufferStatus(gl.DRAW_FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)return null;
        bind(target,source);
        gl.bindVertexArray(vao);
        gl.useProgram(program);
        gl.viewport(0,0,w*scale,h*scale);
        gl.colorMask(true,true,true,true);
        for(const flag of flags)gl.disable(flag);
        gl.drawArrays(gl.TRIANGLES,0,3);
        complete=true;
        return texture;
      }finally{
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,oldFB);
        gl.deleteFramebuffer(fb);
        bind(target,source);
        gl.bindVertexArray(oldVAO);
        gl.useProgram(oldProgram);
        gl.viewport(...rect);
        gl.colorMask(...mask);
        for(const flag of flags)gl.enable(flag);
        if(!complete)remove(texture);
      }
    }
    // Track the pinned player's bitmap draw path. Don't replace the source
    // during uploads or modify the game's own texture and sampler state.
    gl.activeTexture=unit=>{active=unit;activate(unit);};
    gl.bindTexture=(kind,tex)=>{
      if(active===unit0&&kind===target)source=tex;
      bind(kind,tex);
    };
    gl.bindSampler=(unit,value)=>{
      if(!unit)sampler=value;
      sample(unit,value);
    };
    gl.texSubImage2D=(...args)=>{
      upload(...args);
      const [kind,level,x,y,w,h,format,type,data]=args;
      if(kind!==target||level!==0||x||y||format!==gl.RGBA||type!==gl.UNSIGNED_BYTE||
         !ArrayBuffer.isView(data)||data.byteLength!==w*h*4||
         !images.some(pair=>pair[0]===w&&pair[1]===h))return;
      const tex=gl.getParameter(gl.TEXTURE_BINDING_2D);
      if(!tex)return;
      if(cache?.source===tex)discard();
      maps.set(tex,[w,h]);
    };
    gl.deleteTexture=tex=>{
      if(cache?.source===tex)discard();
      if(source===tex)source=null;
      maps.delete(tex);remove(tex);
    };
    gl.drawElementsInstanced=(...args)=>{
      const map=quality!=='Original'&&source&&maps.get(source);
      if(!map||!sampler)return draw(...args);
      if(active!==unit0)activate(unit0);
      sample(0,linear);
      try{
        if(cache?.source!==source){
          discard();
          const [w,h]=map;
          let scale=Math.min(quality==='Ultra'?4:3,Math.floor(limit/Math.max(w,h)));
          // Only keep the active map. Cap its RGBA allocation at 80 MiB.
          while(scale>=2&&w*h*scale*scale>20*1024*1024)scale--;
          while(scale>=2){
            const texture=reconstruct(w,h,scale);
            if(texture){
              cache={source,texture};filtered=true;rebuilds++;
              surface=(w*scale)+' × '+(h*scale);
              break;
            }
            scale--;
          }
          if(!cache)maps.delete(source);
        }
        if(cache)bind(target,cache.texture);
        else sample(0,sampler);
        draw(...args);
      }finally{
        bind(target,source);
        sample(0,sampler);
        if(active!==unit0)activate(active);
      }
    };
  }
  function prepare(){
    // Capture only contexts constructed during the offline player's startup.
    const proto=HTMLCanvasElement.prototype, original=proto.getContext, seen=new WeakSet();
    proto.getContext=function(type,...args){
      const gl=original.call(this,type,...args);
      if(type==='webgl2'&&gl&&!seen.has(gl)){
        seen.add(gl);
        install(gl);
      }
      return gl;
    };
    return ()=>{proto.getContext=original;};
  }
  return {prepare,size,choose,resolution,get current(){return quality;},get filtered(){return filtered;},get surface(){return surface;},get rebuilds(){return rebuilds;}};
})();
