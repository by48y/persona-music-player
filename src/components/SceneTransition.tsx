import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { sfxEngine } from '../audio/SfxEngine';
import { useAppStore } from '../store/useAppStore';
import './transitions.css';

gsap.registerPlugin(useGSAP);

export function SceneTransition() {
  const { transition } = useAppStore();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Canvas 60fps TV static noise loop for P4R transition (non-reduced only)
  useEffect(() => {
    if (!transition.active || transition.reduced || transition.theme !== 'p4r') return;

    sfxEngine.playStaticBurst(210);

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = 192;
    const h = 108;
    canvas.width = w;
    canvas.height = h;
    const img = ctx.createImageData(w, h);
    const buf = img.data;
    let rafId = 0;

    const drawNoise = (t: number) => {
      const scanBand = Math.floor((t * 0.18) % h);
      for (let y = 0; y < h; y += 1) {
        const inBand = Math.abs(y - scanBand) < 7;
        for (let x = 0; x < w; x += 1) {
          const idx = (y * w + x) * 4;
          const v = inBand ? 225 + Math.random() * 30 : Math.random() * 210;
          buf[idx] = v;
          buf[idx + 1] = v * (inBand ? 0.98 : 0.95);
          buf[idx + 2] = v * (inBand ? 0.65 : 0.85);
          buf[idx + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
      rafId = window.requestAnimationFrame(drawNoise);
    };

    rafId = window.requestAnimationFrame(drawNoise);
    return () => window.cancelAnimationFrame(rafId);
  }, [transition.active, transition.reduced, transition.theme]);

  // GSAP choreographed timelines per theme (or 160ms crossfade in reducedMotion)
  useGSAP(
    () => {
      if (!transition.active || !rootRef.current) return;

      if (transition.reduced) {
        const tl = gsap.timeline();
        tl.fromTo('.st-reduced-veil', { opacity: 0 }, { opacity: 0.92, duration: 0.08, ease: 'power2.out' }).to(
          '.st-reduced-veil',
          { opacity: 0, duration: 0.09, ease: 'power2.in' }
        );
        return;
      }

      if (transition.theme === 'p3r') {
        const tl = gsap.timeline();
        tl.to('.st-p3-wash', { opacity: 0.96, duration: 0.24, ease: 'power2.out' }, 0)
          .fromTo(
            '.st-p3-card',
            { opacity: 0, scale: 0.78, rotateY: 0 },
            { opacity: 1, scale: 1, rotateY: 180, duration: 0.36, ease: 'power3.inOut' },
            0.02
          )
          .fromTo(
            '.st-p3-ripple--1',
            { scale: 0.1, opacity: 0.95 },
            { scale: 2.7, opacity: 0, duration: 0.56, ease: 'power2.out' },
            0.14
          )
          .fromTo(
            '.st-p3-ripple--2',
            { scale: 0.08, opacity: 0.8 },
            { scale: 2.4, opacity: 0, duration: 0.5, ease: 'power2.out' },
            0.24
          )
          .to('.st-p3-card', { opacity: 0, scale: 1.15, duration: 0.22, ease: 'power2.in' }, 0.42)
          .to('.st-p3-wash', { opacity: 0, duration: 0.28, ease: 'power2.inOut' }, 0.42);
        return;
      }

      if (transition.theme === 'p4r') {
        const tl = gsap.timeline();
        tl.to('.st-p4-backdrop', { opacity: 1, duration: 0.1, ease: 'power2.out' }, 0)
          .fromTo('.st-p4-canvas', { opacity: 0 }, { opacity: 0.95, duration: 0.07 }, 0)
          .fromTo('.st-p4-osd', { opacity: 0 }, { opacity: 1, duration: 0.06 }, 0.04)
          .to('.st-p4-canvas', { opacity: 0.12, duration: 0.14 }, 0.24)
          .fromTo(
            '.st-p4-beam',
            { opacity: 1, scaleX: 0.04, scaleY: 0.015 },
            { scaleX: 1, duration: 0.13, ease: 'power3.out' },
            0.26
          )
          .to('.st-p4-beam', { scaleY: 1, opacity: 0, duration: 0.26, ease: 'power2.out' }, 0.39)
          .to(['.st-p4-backdrop', '.st-p4-canvas', '.st-p4-osd'], { opacity: 0, duration: 0.22 }, 0.42);
        return;
      }

      // P5R: 3-panel -20deg crimson / black / white diagonal slash
      const tl = gsap.timeline();
      tl.fromTo(
        '.st-p5-panel--red',
        { xPercent: -115, skewX: -20 },
        { xPercent: 0, skewX: -20, duration: 0.25, ease: 'power3.inOut' },
        0
      )
        .fromTo(
          '.st-p5-panel--black',
          { xPercent: -115, skewX: -20 },
          { xPercent: 0, skewX: -20, duration: 0.25, ease: 'power3.inOut' },
          0.055
        )
        .fromTo(
          '.st-p5-panel--white',
          { xPercent: -115, skewX: -20 },
          { xPercent: 0, skewX: -20, duration: 0.23, ease: 'power3.inOut' },
          0.11
        )
        .fromTo(
          '.st-p5-mark',
          { opacity: 0, scale: 1.25 },
          { opacity: 1, scale: 1, duration: 0.14, ease: 'back.out(1.6)' },
          0.18
        )
        .to('.st-p5-mark', { opacity: 0, scale: 0.9, duration: 0.12 }, 0.36)
        .to('.st-p5-panel--white', { xPercent: 120, skewX: -20, duration: 0.23, ease: 'power3.in' }, 0.34)
        .to('.st-p5-panel--black', { xPercent: 120, skewX: -20, duration: 0.25, ease: 'power3.in' }, 0.395)
        .to('.st-p5-panel--red', { xPercent: 120, skewX: -20, duration: 0.25, ease: 'power3.in' }, 0.44);
    },
    { scope: rootRef, dependencies: [transition.active, transition.theme, transition.reduced] }
  );

  if (!transition.active) return null;

  return (
    <div
      ref={rootRef}
      className="st-overlay"
      aria-hidden="true"
      data-transition-theme={transition.theme}
      data-transition-phase={transition.phase}
    >
      {transition.reduced ? (
        <div className={`st-reduced-veil st-reduced-veil--${transition.theme}`} />
      ) : transition.theme === 'p3r' ? (
        <>
          <div className="st-p3-wash" />
          <div className="st-p3-ripple st-p3-ripple--1" />
          <div className="st-p3-ripple st-p3-ripple--2" />
          <div className="st-p3-stage">
            <div className="st-p3-card">
              <div className="st-p3-card-face">
                <span className="st-p3-card-num">0 · FOOL</span>
                <svg className="st-p3-card-seal" viewBox="0 0 100 100" fill="none">
                  <circle cx="50" cy="50" r="42" stroke="#33DCFC" strokeWidth="2.5" />
                  <polygon points="50,12 84,74 16,74" stroke="#B5EFFB" strokeWidth="2" />
                  <circle cx="50" cy="50" r="16" stroke="#33DCFC" strokeWidth="2" />
                </svg>
                <span className="st-p3-card-label">RELOAD</span>
              </div>
              <div className="st-p3-card-face st-p3-card-face--back">
                <span className="st-p3-card-num">S.E.E.S.</span>
                <svg className="st-p3-card-seal" viewBox="0 0 100 100" fill="none">
                  <circle cx="50" cy="50" r="38" stroke="#0A33B7" strokeWidth="3" />
                  <path d="M50 12v76M12 50h76" stroke="#0A33B7" strokeWidth="2.5" />
                  <circle cx="50" cy="50" r="10" fill="#FD0202" />
                </svg>
                <span className="st-p3-card-label">PERSONA 3</span>
              </div>
            </div>
          </div>
        </>
      ) : transition.theme === 'p4r' ? (
        <>
          <div className="st-p4-backdrop" />
          <canvas ref={canvasRef} className="st-p4-canvas" />
          <div className="st-p4-scanlines" />
          <div className="st-p4-beam" />
          <div className="st-p4-osd">MIDNIGHT CH · TUNING</div>
        </>
      ) : (
        <>
          <div className="st-p5-panel st-p5-panel--red" />
          <div className="st-p5-panel st-p5-panel--black" />
          <div className="st-p5-panel st-p5-panel--white" />
          <div className="st-p5-mark">
            <span>TAKE YOUR HEART</span>
          </div>
        </>
      )}
    </div>
  );
}
