"use client";
// Scroll/key/link navigation between pages with a datamosh transition.
import React, { useCallback, useEffect, useMemo, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useFx } from "@/lib/fx";
import { PageNavigationContext } from "@/lib/pagenav";
import { pageIndex, pages } from "@/lib/pages";
import {
  canFilterScreen,
  createScreenMosh,
  playOverlay,
  type Direction,
} from "@/lib/pagemosh";
import { captureScreen, playScreenMosh } from "@/lib/screenmosh";
import { createScrub, type Scrub } from "@/lib/scrub";
import MoshFilters from "./MoshFilters";

const RAMP_UP = 350; // ms for the screen to tear apart
const RAMP_DOWN = 650; // ms for the new screen to resolve
const OVERLAY_MS = 1100; // ms the block overlay runs
const COOLDOWN = 600; // ms during which input is ignored after a transition
const WHEEL_THRESHOLD = 60; // device px of wheel travel to change page; a notch is ~100
const SCRUB_THRESHOLD = 200; // device px of wheel travel with the scrubbed tear
const NEST_THRESHOLD = 240; // device px of wheel travel that nests a transition
const NEST_PAUSE = 200; // ms without wheel events before a scroll counts as a new gesture
const NEST_GAP = 450; // ms before one transition can be nested into again
const SCRUB_IDLE_MS = 260; // no wheel for this long: the tear heals

const INTERACTIVE =
  "input, textarea, select, [contenteditable='true'], [role='slider'], [role='textbox']";

// Dev-only console logging
const log = (...args: unknown[]) => {
  if (process.env.NODE_ENV !== "production")
    console.info("[page-mosh]", ...args);
};

function canScroll(direction: number) {
  const el = document.scrollingElement;
  if (!el) return false;
  return direction > 0
    ? el.scrollTop + window.innerHeight < el.scrollHeight - 2
    : el.scrollTop > 2;
}

// Is there an inner scroll area under the pointer that can still scroll?
function innerCanScroll(start: Element | null, direction: number) {
  for (let el = start; el && el !== document.body; el = el.parentElement) {
    const overflow = getComputedStyle(el).overflowY;
    if (
      (overflow === "auto" || overflow === "scroll") &&
      el.scrollHeight > el.clientHeight + 1
    ) {
      const room =
        direction > 0
          ? el.scrollTop + el.clientHeight < el.scrollHeight - 1
          : el.scrollTop > 0;
      if (room) return true;
    }
  }
  return false;
}

export default function PageTransition({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const fx = useFx();
  const pathRef = useRef(pathname);
  const busy = useRef(false);
  const active = useRef<{
    target: string;
    startedAt: number;
    superseded: boolean;
    abort: { current: (() => void) | null };
  } | null>(null);
  const pending = useRef<{ path: string; resolve: () => void } | null>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const cached = useRef<{ path: string; shot: HTMLCanvasElement } | null>(null);
  const scrubRef = useRef<{ scrub: Scrub; shot: HTMLCanvasElement } | null>(
    null,
  );

  useEffect(() => {
    pathRef.current = pathname;
    log("route committed", pathname);
    const waiting = pending.current;
    if (waiting && waiting.path === pathname) {
      pending.current = null;
      requestAnimationFrame(() => requestAnimationFrame(waiting.resolve));
    }
  }, [pathname]);

  // Prefetch every page once (in dev, fetch them one at a time so each compiles alone)
  useEffect(() => {
    const others = pages
      .map((page) => page.href)
      .filter((href) => href !== window.location.pathname);
    for (const href of others) router.prefetch(href);

    if (process.env.NODE_ENV === "production") return;
    let cancelled = false;
    const warm = async () => {
      for (const href of others) {
        if (cancelled) return;
        try {
          await fetch(href, { priority: "low" });
        } catch {}
      }
    };
    const timer = window.setTimeout(() => void warm(), 1000);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [router]);

  // Pre-capture the screenshot once the page is idle; dropped on resize or scroll
  useEffect(() => {
    if (!fx) return;
    cached.current = null;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const shot = await captureScreen();
      if (!cancelled && shot) cached.current = { path: pathname, shot };
    }, 2200);
    const drop = () => {
      cached.current = null;
    };
    window.addEventListener("resize", drop);
    window.addEventListener("scroll", drop, { passive: true });
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      window.removeEventListener("resize", drop);
      window.removeEventListener("scroll", drop);
    };
  }, [fx, pathname]);

  const navigate = useCallback(
    (href: string) => {
      const url = new URL(href, window.location.href);
      if (url.origin !== window.location.origin) {
        window.location.assign(href);
        return;
      }
      const target = url.pathname;
      let nest: NonNullable<typeof active.current> | null = null;
      if (busy.current) {
        const current = active.current;
        if (
          !fx ||
          !current ||
          !current.abort.current ||
          target === current.target ||
          performance.now() - current.startedAt < NEST_GAP
        ) {
          log("navigate ignored (busy)", href);
          return;
        }
        nest = current;
      } else if (target === pathRef.current) {
        window.scrollTo({ top: 0 });
        return;
      }
      if (!fx) {
        router.push(href);
        return;
      }

      const from = pageIndex(nest ? nest.target : pathRef.current);
      const to = pageIndex(target);
      const dir: Direction = from === -1 || to === -1 || to > from ? 1 : -1;
      const overlay = overlayRef.current;
      busy.current = true;
      const filtered = canFilterScreen();
      log(
        "navigate",
        href,
        dir > 0 ? "forward" : "back",
        filtered ? "screen filter" : "overlay only",
      );

      let pushed = false;
      const swap = () =>
        new Promise<void>((resolve) => {
          pushed = true;
          pending.current = { path: target, resolve };
          router.push(href);
          window.setTimeout(() => {
            if (pending.current?.resolve === resolve) {
              pending.current = null;
              resolve();
            }
          }, 10000);
        });
      const wait = (ms: number) =>
        new Promise<void>((resolve) => window.setTimeout(resolve, ms));

      const run = async () => {
        let resume = false;
        let shot: HTMLCanvasElement | null = null;
        if (nest && overlay) {
          nest.superseded = true;
          nest.abort.current?.();
          cached.current = null;
          resume = true;
          shot = overlay;
        } else {
          const ready =
            cached.current?.path === pathRef.current
              ? cached.current.shot
              : null;
          cached.current = null;
          const scrubbing = scrubRef.current;
          resume = !!scrubbing && scrubbing.shot === ready;
          if (scrubbing) {
            if (resume) scrubbing.scrub.freeze();
            else scrubbing.scrub.dispose();
            scrubRef.current = null;
          }
          shot = overlay ? (ready ?? (await captureScreen())) : null;
        }
        if (shot && overlay) {
          log("screenshot", shot.width, shot.height);
          const holder: { screen: ReturnType<typeof createScreenMosh> | null } =
            { screen: null };
          const me = {
            target,
            startedAt: performance.now(),
            superseded: false,
            abort: { current: null as (() => void) | null },
          };
          active.current = me;
          try {
            await playScreenMosh(overlay, shot, dir, swap(), {
              abort: me.abort,
              measure: () => captureScreen(0.3, true),
              log,
              resume,
              onErode: (ms) => {
                if (!filtered) return;
                holder.screen = createScreenMosh(dir);
                holder.screen.set(1);
                void holder.screen.ramp(0, ms);
              },
            });
          } finally {
            holder.screen?.stop();
            if (!me.superseded) {
              active.current = null;
              overlay.removeAttribute("data-active");
              window.setTimeout(() => {
                busy.current = false;
              }, COOLDOWN);
            }
          }
          return;
        }

        // No screenshot: tear the live screen instead
        log("no screenshot, tearing the live screen");
        const screen = filtered ? createScreenMosh(dir) : null;
        overlay?.setAttribute("data-active", "");
        if (overlay) void playOverlay(overlay, dir, OVERLAY_MS);
        try {
          await (screen ? screen.ramp(1, RAMP_UP) : wait(RAMP_UP));
          await swap();
          log("page committed");
          await (screen ? screen.ramp(0, RAMP_DOWN) : wait(RAMP_DOWN));
        } finally {
          screen?.stop();
          overlay?.removeAttribute("data-active");
          window.setTimeout(() => {
            busy.current = false;
          }, COOLDOWN);
        }
      };
      run().catch((reason) => {
        log("transition failed", reason);
        if (!pushed) router.push(href);
      });
    },
    [fx, router],
  );

  useEffect(() => {
    const go = (delta: number) => {
      const index = pageIndex(active.current?.target ?? pathRef.current);
      const next = index + delta;
      if (index === -1 || next < 0 || next >= pages.length) return;
      log("scroll / key navigation", delta > 0 ? "next" : "previous");
      navigate(pages[next].href);
    };

    // Scroll-scrubbed tear: needs a ready screenshot and a page to go to
    const scrubTo = (p: number) => {
      let current = scrubRef.current;
      if (!current) {
        const overlay = overlayRef.current;
        const ready = cached.current;
        if (!overlay || !ready || ready.path !== pathRef.current) return false;
        const scrub = createScrub(overlay, ready.shot, () => {
          scrubRef.current = null;
        });
        if (!scrub) return false;
        current = scrubRef.current = { scrub, shot: ready.shot };
      }
      current.scrub.to(p);
      return true;
    };
    const scrubAvailable = (dir: number) => {
      const next = pageIndex(pathRef.current) + dir;
      if (!fx || next < 0 || next >= pages.length) return false;
      return (
        !!scrubRef.current ||
        (!!cached.current && cached.current.path === pathRef.current)
      );
    };

    let lastWheel = 0;
    let nestArmed = false;
    let idleTimer = 0;
    let gestureDir = 0;
    let acc = 0;
    let fresh = false;
    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey || event.defaultPrevented) return;
      const dir = Math.sign(event.deltaY);
      if (!dir) return;
      const now = performance.now();
      const gap = now - lastWheel;
      lastWheel = now;
      if (!busy.current) nestArmed = false;
      else if (gap > NEST_PAUSE) nestArmed = true;

      const target = event.target as Element | null;
      if (target?.closest?.(INTERACTIVE) || innerCanScroll(target, dir)) {
        acc = 0;
        fresh = false;
        return;
      }
      if (gap > 180) {
        acc = 0;
        fresh = !canScroll(dir);
      }
      if (canScroll(dir)) {
        fresh = false;
        acc = 0;
        return;
      }
      if (busy.current) {
        event.preventDefault();
        if (!active.current || !nestArmed) return;
        if (dir !== gestureDir) {
          gestureDir = dir;
          acc = 0;
        }
        acc +=
          Math.abs(event.deltaY) *
          (event.deltaMode === 1 ? 16 : 1) *
          window.devicePixelRatio;
        if (acc >= NEST_THRESHOLD) {
          acc = 0;
          go(dir);
        }
        return;
      }
      if (!fresh) return;
      event.preventDefault();
      // deltaY is in CSS px and shrinks with display scaling, so count device px
      if (dir !== gestureDir) {
        gestureDir = dir;
        acc = 0;
        scrubRef.current?.scrub.to(0);
      }
      acc +=
        Math.abs(event.deltaY) *
        (event.deltaMode === 1 ? 16 : 1) *
        window.devicePixelRatio;
      const scrubbing = scrubAvailable(dir);
      const threshold = scrubbing ? SCRUB_THRESHOLD : WHEEL_THRESHOLD;
      window.clearTimeout(idleTimer);
      if (acc >= threshold) {
        acc = 0;
        fresh = false;
        go(dir);
      } else if (scrubbing && scrubTo(acc / threshold)) {
        idleTimer = window.setTimeout(() => {
          acc = 0;
          scrubRef.current?.scrub.to(0);
        }, SCRUB_IDLE_MS);
      }
    };

    let touchY = 0;
    let touchAt = 0;
    let touchAtEnd = false;
    let touchAtStart = false;
    let touching = false;
    const onTouchStart = (event: TouchEvent) => {
      const target = event.target as Element | null;
      touching = event.touches.length === 1 && !target?.closest?.(INTERACTIVE);
      if (!touching) return;
      touchY = event.touches[0].clientY;
      touchAt = performance.now();
      touchAtEnd = !canScroll(1);
      touchAtStart = !canScroll(-1);
    };
    const onTouchEnd = (event: TouchEvent) => {
      if (!touching) return;
      touching = false;
      const dy = touchY - event.changedTouches[0].clientY;
      if (Math.abs(dy) < 70 || performance.now() - touchAt > 900) return;
      const dir = Math.sign(dy);
      if (dir > 0 && touchAtEnd && !canScroll(1)) go(1);
      if (dir < 0 && touchAtStart && !canScroll(-1)) go(-1);
    };

    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat) return;
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target as Element | null;
      if (target?.closest?.(INTERACTIVE)) return;
      let dir = 0;
      if (event.key === "ArrowDown" || event.key === "PageDown") dir = 1;
      else if (event.key === "ArrowUp" || event.key === "PageUp") dir = -1;
      else if (event.key === " ") {
        if (target?.closest?.("a, button, summary")) return;
        dir = event.shiftKey ? -1 : 1;
      }
      if (!dir || canScroll(dir)) return;
      event.preventDefault();
      go(dir);
    };

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("keydown", onKey);
      window.clearTimeout(idleTimer);
      scrubRef.current?.scrub.dispose();
      scrubRef.current = null;
    };
  }, [fx, navigate]);

  const value = useMemo(() => ({ navigate }), [navigate]);

  return (
    <PageNavigationContext.Provider value={value}>
      {children}
      <MoshFilters />
      <div
        aria-hidden="true"
        className="mosh-screen pointer-events-none fixed inset-0 z-[65]"
      />
      <canvas
        ref={overlayRef}
        aria-hidden="true"
        className="mosh-transition pointer-events-none fixed inset-0 z-[70] h-full w-full"
      />
    </PageNavigationContext.Provider>
  );
}
