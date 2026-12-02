"use client";

import { useEffect, useRef, useState } from "react";
import s from "./HeroVideo.module.css";

/**
 * Full-bleed background loop for the homepage hero: friends on their phones, counting savings,
 * then a live market board. Muted, with a pause button. People who prefer reduced motion get the
 * still first frame instead.
 */
// React drops the `muted` attribute from server-rendered HTML, and iPhone Safari only autoplays
// videos that are muted in the HTML itself. So the tag is written as raw HTML.
const VIDEO_HTML =
  '<video class="__CLS__" autoplay muted loop playsinline webkit-playsinline preload="auto" poster="/media/hero-poster.jpg" disablepictureinpicture disableremoteplayback>' +
  '<source src="/media/hero.mp4" type="video/mp4"></video>';

export function HeroVideo() {
  const box = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(true);

  const video = () => box.current?.querySelector("video") ?? null;

  useEffect(() => {
    const v = video();
    if (!v) return;
    v.muted = true;
    v.defaultMuted = true;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      v.removeAttribute("autoplay");
      v.pause();
      setPlaying(false);
      return;
    }

    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    v.addEventListener("playing", onPlay);
    v.addEventListener("pause", onPause);

    // If the browser still blocks autoplay (for example iPhone Low Power Mode), start on the
    // visitor's first touch or scroll instead.
    const kick = () => {
      v.play().catch(() => {});
      window.removeEventListener("touchstart", kick);
      window.removeEventListener("scroll", kick);
    };
    v.play().catch(() => {
      setPlaying(false);
      window.addEventListener("touchstart", kick, { passive: true, once: true });
      window.addEventListener("scroll", kick, { passive: true, once: true });
    });

    return () => {
      v.removeEventListener("playing", onPlay);
      v.removeEventListener("pause", onPause);
      window.removeEventListener("touchstart", kick);
      window.removeEventListener("scroll", kick);
    };
  }, []);

  const toggle = () => {
    const v = video();
    if (!v) return;
    if (v.paused) v.play().catch(() => {});
    else v.pause();
  };

  return (
    <>
      <div
        ref={box}
        className={s.media}
        aria-hidden="true"
        dangerouslySetInnerHTML={{ __html: VIDEO_HTML.replace("__CLS__", s.video) }}
      />
      <div className={s.shade} aria-hidden="true" />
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
