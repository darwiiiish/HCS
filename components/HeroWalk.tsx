"use client";

import { useEffect, useRef } from "react";

const SRC = "/assets/hero-walk-exit-stacked.mp4";

const VERT = `attribute vec2 p; varying vec2 uv;
void main() { uv = vec2(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5); gl_Position = vec4(p, 0.0, 1.0); }`;
// The video stacks colour (top half) over the horse matte (bottom half).
const FRAG_BACK = `precision mediump float; uniform sampler2D t; varying vec2 uv;
void main() { gl_FragColor = vec4(texture2D(t, vec2(uv.x, uv.y * 0.5)).rgb, 1.0); }`;
const FRAG_FRONT = `precision mediump float; uniform sampler2D t; varying vec2 uv;
void main() {
  vec3 c = texture2D(t, vec2(uv.x, uv.y * 0.5)).rgb;
  float a = texture2D(t, vec2(uv.x, 0.5 + uv.y * 0.5)).r;
  gl_FragColor = vec4(c * a, a);
}`;

function renderer(canvas: HTMLCanvasElement, frag: string) {
  const gl = canvas.getContext("webgl", { premultipliedAlpha: true, alpha: true });
  if (!gl) return null;
  const sh = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };
  const prog = gl.createProgram()!;
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, frag));
  gl.linkProgram(prog);
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
                        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]])
    gl.texParameteri(gl.TEXTURE_2D, k, v);
  return (frame: HTMLCanvasElement) => {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, frame);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
}

/**
 * Preview: the Hailuo exit clip on the hero. The full frame (real shadow, dust, light) plays
 * behind the wordmark; the same frame, matted to the horse, plays in front of it. Each video
 * frame is copied once into a snapshot and both canvases draw that copy, so they can't disagree
 * (reading the video twice can land on two different decoded frames).
 */
export default function HeroWalk() {
  const back = useRef<HTMLCanvasElement>(null);
  const front = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!back.current || !front.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce), (max-width: 720px)").matches) return;
    const drawBack = renderer(back.current, FRAG_BACK);
    const drawFront = renderer(front.current, FRAG_FRONT);
    if (!drawBack || !drawFront) return;

    const v = document.createElement("video");
    v.src = SRC;
    v.muted = true;
    v.loop = true;
    v.playsInline = true;
    const snap = document.createElement("canvas");
    snap.width = 1916;
    snap.height = 1644;
    const ctx = snap.getContext("2d", { alpha: false })!;
    let frame = 0;
    let last = -1;
    const draw = () => {
      if (v.readyState >= 2 && v.currentTime !== last) {
        last = v.currentTime;
        ctx.drawImage(v, 0, 0);
        drawBack(snap);
        drawFront(snap);
        back.current?.classList.add("is-live");
        front.current?.classList.add("is-live");
      }
      frame = requestAnimationFrame(draw);
    };
    v.play().catch(() => {});
    frame = requestAnimationFrame(draw);
    const onVis = () => (document.hidden ? v.pause() : v.play().catch(() => {}));
    document.addEventListener("visibilitychange", onVis);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", onVis);
      v.pause();
      v.removeAttribute("src");
      v.load();
    };
  }, []);

  return (
    <>
      <canvas ref={back} width={1916} height={822} aria-hidden="true"
              className="horse-reveal__image horse-reveal__image--wide hero-walk hero-walk--back" />
      <canvas ref={front} width={1916} height={822} aria-hidden="true"
              className="horse-reveal__image horse-reveal__cutout hero-walk hero-walk--front" />
    </>
  );
}
