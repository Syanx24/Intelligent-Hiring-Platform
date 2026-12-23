import { useEffect, useRef, useState } from "react";
import { Pause, Play, Shuffle } from "lucide-react";

// A decorative, synthetic height field.
const colors = [
  ["#303350","#1c1e36","#16182f"],
  ["#484c85","#2c3060","#1a1d46"],
  ["#6364da","#413caf","#282580"],
  ["#837eff","#574cf4","#382ec5"],
  ["#a7a6ff","#7063ff","#4a3dce"],
  ["#dddfff","#9b9eff","#6466ee"],
  ["#edffaf","#b0e660","#78a43f"],
];
// Extend the isometric grid beyond the viewport, painting from the back row forward.
function project(surface, layout) {
  const { clientWidth: width, clientHeight: height } = surface;
  const narrow = width <= 900;
  const scale = narrow ? Math.min(width / 465, 1.35) : Math.min(width / 810, height / 388);
  const originX = narrow ? width * .52 : width / 2 + Math.min(width * .245, 385);
  const originY = narrow ? height - scale * 114 : height * .75;
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2, 2800 / width);
  surface.width = Math.round(width * pixelRatio);
  surface.height = Math.round(height * pixelRatio);
  const angle = layout * 1.84;
  const ax = 4.7 * Math.cos(angle);
  const ay = 4.7 * Math.sin(angle);
  const cells = [];
  const first = Math.floor(-originX / scale / 36) - 1;
  const last = Math.ceil((width - originX) / scale / 36) + 1;
  for (let row = -27; row * 9 < (height - originY) / scale + 140; row++) {
    for (let col = first; col <= last; col++) {
      const i = col + Math.ceil(row / 2);
      const j = row - i;
      const x = (i - j) * 18;
      const y = row * 9;
      const peak = (u,v,r) => Math.exp(-((i-u)**2+(j-v)**2)/r);
      const hill = 188*peak(ax-2,ay-3,25) + 119*peak(-ax+1,-ay,14) + 85*peak(6,4,8);
      // Low ridges carry the landscape under the copy and out to the edges.
      const ridge = 66*peak(-9,15,58) + 57*peak(13,1,32) + 52*peak(-5,-12,38);
      const grain = (Math.sin(i*234.67 + j*821.14)*43758.5453) % 1;
      if (y > (height - originY) / scale + 44 + hill + ridge) continue;
      cells.push({ x, y, i, j, grain, hill:hill+ridge });
    }
  }
  return { scale, originX, originY, pixelRatio, cells };
}

function face(ctx, fill, x, y, dx, dy, height) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(x,y);
  ctx.lineTo(x+dx,y+dy);
  ctx.lineTo(x+dx,y+dy+height);
  ctx.lineTo(x,y+height);
  ctx.closePath();
  ctx.fill();
}

function draw(ctx, time, pointer, cells) {
  const wave = time * .72;
  for (const { i,j,x,y,grain,hill } of cells) {
    const swell = Math.sin(i*.61+j*.32+wave) * Math.cos(j*.36-wave);
    const intensity = Math.max(0,hill * (.86+.29*grain+.18*swell) + 14*swell + 11*grain);
    const distance = Math.sqrt((x-pointer.x)**2 + (y-intensity-pointer.y)**2);
    const lift = Math.max(0, 1-distance/104);
    const h = 4 + intensity + 76*lift*lift;
    const hot = distance < 29 || (grain > .92 && intensity > 42);
    const tone = hot ? 6 : Math.min(5, Math.floor((intensity+36*lift)/33));
    const [top,left,right] = colors[tone];
    const z = y-h;
    face(ctx,left,x-16,z,16,8,h);
    face(ctx,right,x+16,z,-16,8,h);
    ctx.fillStyle=top;
    ctx.beginPath();
    ctx.moveTo(x-16,z);
    ctx.lineTo(x,z-8);
    ctx.lineTo(x+16,z);
    ctx.lineTo(x,z+8);
    ctx.closePath();
    ctx.fill();
    if (tone > 1) {
      ctx.strokeStyle="rgba(255,255,255,.28)";
      ctx.stroke();
    }
    if (hot) {
      ctx.fillStyle="#efffc1";
      ctx.fillRect(x-1.5,z-24,3,3);
      ctx.fillRect(x-1,z-39,2,2);
    }
  }
}

export default function ContributionField({ hiring }) {
  const canvas = useRef(null);
  const target = useRef({ x: -500, y: -500 });
  const clock = useRef(0);
  const [paused,setPaused] = useState(false);
  const [variation,setVariation] = useState(0);

  useEffect(() => {
    const surface = canvas.current;
    const ctx = surface.getContext("2d");
    if (!ctx) return;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let visible = true;
    let frame;
    let last = 0;
    const layout = (hiring ? 1 : 0) + variation * 2;
    let projection;
    function resize() {
      if (!surface.clientWidth || !surface.clientHeight) return;
      projection = project(surface,layout);
      render();
    }
    function render() {
      if (!projection) return;
      const { originX, originY, scale, pixelRatio, cells } = projection;
      ctx.resetTransform();
      ctx.clearRect(0,0,surface.width,surface.height);
      ctx.scale(pixelRatio,pixelRatio);
      ctx.translate(originX,originY);
      ctx.scale(scale,scale);
      const {x,y} = target.current;
      draw(ctx,clock.current,{ x:(x-originX)/scale, y:(y-originY)/scale },cells);
    }
    function tick(now) {
      if (now-last >= 33) {
        clock.current += Math.min(60,now-last)/1000;
        last = now;
        render();
      }
      frame = requestAnimationFrame(tick);
    }
    function sync() {
      cancelAnimationFrame(frame);
      render();
      if (!paused && visible && !motion.matches) frame = requestAnimationFrame(tick);
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    const bounds = new ResizeObserver(resize);
    bounds.observe(surface);
    observer.observe(surface);
    resize();
    motion.addEventListener("change",sync);
    sync();
    return () => {
      bounds.disconnect();
      observer.disconnect();
      motion.removeEventListener("change",sync);
      cancelAnimationFrame(frame);
    };
  },[paused,variation,hiring]);

  function point(event) {
    if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const rect = event.currentTarget.getBoundingClientRect();
    target.current = {x:event.clientX-rect.left, y:event.clientY-rect.top};
  }

  return (
    <div className="terrain">
      <canvas aria-hidden="true" ref={canvas}
        onPointerMove={point} onPointerDown={point}
        onPointerLeave={() => { target.current = {x:-500,y:-500}; }} />
      <div className="art-tools">
        <button type="button" title="Change landscape" aria-label="Change landscape" onClick={() => setVariation(v=>v+1)}><Shuffle size={17}/></button>
        <button type="button" title={paused ? "Play animation" : "Pause animation"} aria-label={paused ? "Play animation" : "Pause animation"}
          onClick={() => setPaused(!paused)}>{paused ? <Play size={16}/> : <Pause size={16}/>}</button>
      </div>
    </div>
  );
}
