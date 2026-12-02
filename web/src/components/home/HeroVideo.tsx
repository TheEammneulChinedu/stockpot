"use client";

import { useEffect, useRef, useState } from "react";
import s from "./HeroVideo.module.css";

/**
 * Full-bleed background loop for the homepage hero: friends on their phones, counting savings,
 * then a live market board. Muted, with a pause button. People who prefer reduced motion get the
 * still first frame instead.
 */
export function HeroVideo() {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      v.pause();
      setPlaying(false);
      return;
    }
    v.play().catch(() => setPlaying(false));
  }, []);

  const toggle = () => {
    const v = ref.current;
    if (!v) return;
    if (v.paused) {
      v.play().then(() => setPlaying(true)).catch(() => {});
    } else {
      v.pause();
      setPlaying(false);
    }
  };

  return (
    <>
      <div className={s.media} aria-hidden="true">
        <video ref={ref} className={s.video} muted loop playsInline preload="auto" poster="/media/hero-poster.jpg">
          <source src="/media/hero.webm" type="video/webm" />
          <source src="/media/hero.mp4" type="video/mp4" />
        </video>
        <div className={s.shade} />
      </div>
      <button type="button" className={s.toggle} onClick={toggle} aria-label={playing ? "Pause background video" : "Play background video"}>
        {playing ? (
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
            <rect x="2.5" y="2" width="3" height="10" rx="1" fill="currentColor" />
            <rect x="8.5" y="2" width="3" height="10" rx="1" fill="currentColor" />
          </svg>
        ) : (
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
            <path d="M3.5 2.2v9.6a.6.6 0 0 0 .9.5l7.6-4.8a.6.6 0 0 0 0-1L4.4 1.7a.6.6 0 0 0-.9.5Z" fill="currentColor" />
          </svg>
        )}
      </button>
    </>
  );
}
