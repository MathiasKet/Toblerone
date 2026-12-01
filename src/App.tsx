import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Mountain,
  Hexagon,
  Triangle,
  Sparkles,
  Plus,
  X,
  Check,
  ShoppingBag,
  Layers,
  ChevronDown,
  BookOpen,
} from 'lucide-react';
import {
  INSIDE_STEPS,
  PACK_PRICE,
  PACK_SAVINGS,
  SHOP_CATEGORIES,
  TOBLERONE_FLAVOURS,
  type ShopCategory,
} from './data/flavours';
import {
  createTobleroneAssets,
  type TobleroneAssetBundle,
} from './graphics/tobleroneAssets';
import { TobleroneStage, type BarScreenState } from './three/TobleroneStage';
import { CartDrawer, type CartItem } from './components/CartDrawer';
import { ReserveModal } from './components/ReserveModal';
import { SwissHeritageOverlay } from './components/SwissHeritageOverlay';
import { EnergyBreakdownBar } from './components/EnergyBreakdownBar';

const FLAV_COUNT = TOBLERONE_FLAVOURS.length;

function modFlavour(n: number): number {
  return ((Math.round(n) % FLAV_COUNT) + FLAV_COUNT) % FLAV_COUNT;
}

function clamp(v: number, min = 0, max = 1): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function easeInOutQuad(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function easeInOutSine(t: number): number {
  return -(Math.cos(Math.PI * t) - 1) / 2;
}

/** Accurate CSS cubic-bezier solver using Newton-Raphson / bisection */
function makeCubicBezier(x1: number, y1: number, x2: number, y2: number) {
  const sampleX = (t: number) =>
    ((1 - 3 * x2 + 3 * x1) * t * t * t + (3 * x2 - 6 * x1) * t * t + 3 * x1 * t);
  const sampleY = (t: number) =>
    ((1 - 3 * y2 + 3 * y1) * t * t * t + (3 * y2 - 6 * y1) * t * t + 3 * y1 * t);
  const slopeX = (t: number) =>
    3 * (1 - 3 * x2 + 3 * x1) * t * t + 2 * (3 * x2 - 6 * x1) * t + 3 * x1;

  return (x: number): number => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 6; i++) {
      const err = sampleX(t) - x;
      const d = slopeX(t);
      if (Math.abs(err) < 1e-5 || Math.abs(d) < 1e-6) break;
      t -= err / d;
    }
    t = clamp(t, 0, 1);
    return sampleY(t);
  };
}

const EASE_GLIDE = makeCubicBezier(0.25, 0.75, 0.2, 1);
const EASE_SWEEP = makeCubicBezier(0.16, 1, 0.3, 1);

// Hero arc slot lookup table
const ARC_SLOTS = [
  { dx: 0, dy: 0, h: 432, rz: 0, ry: 0 },
  { dx: 248, dy: 24, h: 332, rz: 4, ry: 18 },
  { dx: 458, dy: 46, h: 312, rz: 8, ry: 28 },
  { dx: 668, dy: 82, h: 294, rz: 12, ry: 36 },
  { dx: 870, dy: 120, h: 278, rz: 15, ry: 42 },
];

function sampleArcSlot(k: number) {
  const absK = Math.min(4, Math.abs(k));
  const sign = k < 0 ? -1 : 1;
  const lo = Math.floor(absK);
  const hi = Math.min(4, lo + 1);
  const frac = absK - lo;
  const a = ARC_SLOTS[lo];
  const b = ARC_SLOTS[hi];
  const op = absK <= 3.3 ? 1 : clamp(1 - (absK - 3.3) / 0.6);
  return {
    dx: lerp(a.dx, b.dx, frac) * sign,
    dy: lerp(a.dy, b.dy, frac),
    h: lerp(a.h, b.h, frac),
    rz: lerp(a.rz, b.rz, frac) * sign,
    ry: lerp(a.ry, b.ry, frac) * sign,
    z: -absK * 36,
    op,
  };
}

// Floating hero real photographic macro ingredient bits (0..7)
const HERO_BITS = [
  { x: 0.11, y: 0.22, size: 128, rot: -16, bit: 0, hideMobile: false }, // Golden honey splash
  { x: 0.87, y: 0.2, size: 108, rot: 20, bit: 1, hideMobile: true },    // Roasted almonds
  { x: 0.08, y: 0.74, size: 104, rot: 12, bit: 2, hideMobile: false },  // Creamy honey-almond nougat
  { x: 0.68, y: 0.15, size: 96, rot: -10, bit: 3, hideMobile: true },   // Milk chocolate triangular peak
  { x: 0.22, y: 0.86, size: 92, rot: 24, bit: 7, hideMobile: true },    // Cocoa beans & dark peak
];

// Deterministic 20 storm pieces for Section 2
interface StormPieceSeed {
  angle: number;
  phase: number;
  spin: number;
  sizeFactor: number;
  useActiveBit: boolean;
  useAltBit: boolean;
  fallbackBit: number;
}

const STORM_SEEDS: StormPieceSeed[] = (() => {
  let s = 190801;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
  return Array.from({ length: 20 }, (_, i) => ({
    angle: (i / 20) * Math.PI * 2 + (rnd() - 0.5) * 0.34,
    phase: i / 20 + rnd() * 0.03,
    spin: (rnd() > 0.5 ? 1 : -1) * (240 + rnd() * 200),
    sizeFactor: 0.76 + rnd() * 0.68,
    useActiveBit: i % 10 < 5,
    useAltBit: i % 10 >= 5 && i % 10 < 8,
    fallbackBit: Math.floor(rnd() * 8),
  }));
})();

const NAV_ITEMS = [
  { id: 'flavors', label: 'Flavors' },
  { id: 'inside', label: 'Inside' },
  { id: 'shop', label: 'Shop' },
  { id: 'range', label: 'Range' },
] as const;

export default function App() {
  const prefersReducedMotion = useMemo(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    [],
  );

  // Core UI state
  const [assets, setAssets] = useState<TobleroneAssetBundle | null>(null);
  const [introPhase, setIntroPhase] = useState<'photo' | 'stamp' | 'done'>(
    prefersReducedMotion ? 'done' : 'photo',
  );
  const [entered, setEntered] = useState(prefersReducedMotion);
  const [activeFlavour, setActiveFlavour] = useState(0); // Starts on Milk Chocolate (01)
  const [titleText, setTitleText] = useState(TOBLERONE_FLAVOURS[0].name);
  const [titleFontSize, setTitleFontSize] = useState(84);
  const [counterText, setCounterText] = useState('01');
  const [autoplay, setAutoplay] = useState(!prefersReducedMotion);
  const [activeNav, setActiveNav] = useState<string>('flavors');
  const [navTheme, setNavTheme] = useState<'hero' | 'light' | 'dark'>('hero');
  const [navHiStyle, setNavHiStyle] = useState<{ left: number; width: number }>({
    left: 5,
    width: 80,
  });

  // Section 2 state
  const [insideStep, setInsideStep] = useState(0);
  const [displayStep, setDisplayStep] = useState(0);
  const [manualPeek, setManualPeek] = useState(false);

  // Section 3 & 4 reveal + builder state
  const [shopRevealed, setShopRevealed] = useState(false);
  const [barSize, setBarSize] = useState<'100g' | '360g'>('100g');
  const [selectedCategory, setSelectedCategory] = useState<ShopCategory>('all');
  const [renderedCategory, setRenderedCategory] = useState<ShopCategory>('all');
  const [isFilteringShop, setIsFilteringShop] = useState(false);
  const [filterCycle, setFilterCycle] = useState(0);
  const [expandedCards, setExpandedCards] = useState<Record<string, boolean>>({});
  const [rangeRevealed, setRangeRevealed] = useState(false);
  const [packSlots, setPackSlots] = useState<(number | null)[]>([null, null, null]);
  const [glowColor, setGlowColor] = useState('rgba(229, 188, 70, 0.72)');
  const [glowPulseKey, setGlowPulseKey] = useState(0);
  const [packJustAdded, setPackJustAdded] = useState(false);
  const [pokingCard, setPokingCard] = useState<number | null>(null);
  const filterTimerRef = useRef<number | null>(null);

  // Cart & Modals
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [reserveOpen, setReserveOpen] = useState(false);
  const [heritageOpen, setHeritageOpen] = useState(false);
  const [bagBumpKey, setBagBumpKey] = useState(0);
  const [badgePopKey, setBadgePopKey] = useState(0);

  // DOM Refs
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const heroRef = useRef<HTMLElement | null>(null);
  const revealRef = useRef<HTMLDivElement | null>(null);
  const arcRef = useRef<HTMLDivElement | null>(null);
  const titleRef = useRef<HTMLHeadingElement | null>(null);
  const counterRef = useRef<HTMLDivElement | null>(null);
  const heroBitsRef = useRef<(HTMLDivElement | null)[]>([]);

  const insideRef = useRef<HTMLElement | null>(null);
  const inDarkRef = useRef<HTMLDivElement | null>(null);
  const inBackFrameRef = useRef<HTMLDivElement | null>(null);
  const inFrontRef = useRef<HTMLDivElement | null>(null);
  const inFrontFrameRef = useRef<HTMLDivElement | null>(null);
  const inBarRef = useRef<HTMLDivElement | null>(null);
  const inNumRef = useRef<HTMLDivElement | null>(null);
  const inHeadRef = useRef<HTMLHeadingElement | null>(null);
  const inCapRef = useRef<HTMLParagraphElement | null>(null);
  const stormPieceRefs = useRef<(HTMLDivElement | null)[]>([]);

  const shopRef = useRef<HTMLElement | null>(null);
  const shopGridRef = useRef<HTMLDivElement | null>(null);
  const cardPkRefs = useRef<(HTMLDivElement | null)[]>([]);

  const rangeRef = useRef<HTMLElement | null>(null);
  const slotBarRefs = useRef<(HTMLDivElement | null)[]>([]);

  const navLinkRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const basketRef = useRef<HTMLButtonElement | null>(null);

  // High-frequency animation refs (avoid React re-renders per frame)
  const stageRef = useRef<TobleroneStage | null>(null);
  const animRef = useRef({
    pos: prefersReducedMotion ? 0 : -2.6,
    target: 0,
    activeFlavour: 0,
    slideStartPos: 0,
    slideToPos: 0,
    slideStartTime: 0,
    slideDuration: 0,
    slideEase: EASE_GLIDE,
    slideActive: false,
    slideTriggered12: false,
    slideDir: 1,
    // Colour reveal state
    rvActive: false,
    rvStartTime: 0,
    rvColor: TOBLERONE_FLAVOURS[0].color,
    rvFinalHex: TOBLERONE_FLAVOURS[0].color,
    // Drag state
    pointerDown: false,
    dragging: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    pos0: 0,
    lastX: 0,
    lastTime: 0,
    velocity: 0,
    // Autoplay & interaction timestamps
    lastInteractTime: performance.now(),
    autoplay: !prefersReducedMotion,
    // Section 2 flip tween state
    step: 0,
    flipFrom: 0,
    flipTo: 0,
    flipStart: 0,
    flipDur: 720,
    flipAngle: 0,
    flipSwappedText: true,
    // Peak peek smooth factor (0..1)
    peekCurrent: 0,
    manualPeek: false,
    // Shop card live hover tilt, bar peek hover, filter fade & poke squash
    cardTiltX: 0,
    cardTiltY: 0,
    liveCardBarHover: false,
    liveCardPeek: 0,
    shopFilterFading: false,
    shopFilterOp: 1,
    lastCardAnchor: null as { x: number; y: number; h: number } | null,
    pokeStart: 0,
    pokeActive: false,
    mobileShopSnapped: false,
    // Pack builder auto-fill guard
    packTouched: false,
    packAutoFilled: false,
    // Smooth desktop wheel scroll
    smoothActive: false,
    smoothTargetY: 0,
    smoothCurrentY: 0,
    // Modal / intro lock
    overlayOpen: !prefersReducedMotion,
  });

  // Measure title font size cleanly via offscreen canvas so long names never clip
  const computeTitleFontSize = useCallback((name: string) => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const isPhone = vw < 820;
    const u = Math.min(vw / 1440, vh / 900);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return isPhone ? 46 : Math.round(88 * u);
    ctx.font = '400 100px "Archivo Black", sans-serif';

    if (isPhone) {
      const longestWord = name.split(' ').reduce((a, b) => (a.length >= b.length ? a : b), '');
      const wordW = Math.max(1, ctx.measureText(longestWord).width);
      const base = clamp(vw * 0.125, 38, 60);
      return Math.min(base, ((vw - 40) * 100) / wordW);
    }

    const totalW = Math.max(1, ctx.measureText(name).width);
    const base = 92 * u;
    return Math.min(base, (760 * u * 100) / totalW);
  }, []);

  // Update body classes for intro lock & adaptive dark flavour ink
  useEffect(() => {
    document.body.classList.toggle('locked', introPhase !== 'done');
    animRef.current.overlayOpen =
      introPhase !== 'done' || cartOpen || reserveOpen || heritageOpen;
  }, [introPhase, cartOpen, reserveOpen, heritageOpen]);

  useEffect(() => {
    const flav = TOBLERONE_FLAVOURS[activeFlavour];
    document.body.classList.toggle('dark-flav', flav.isDarkBg);
  }, [activeFlavour]);

  useEffect(() => {
    animRef.current.autoplay = autoplay;
  }, [autoplay]);

  useEffect(() => {
    animRef.current.manualPeek = manualPeek;
  }, [manualPeek]);

  useEffect(() => {
    return () => {
      if (filterTimerRef.current !== null) {
        window.clearTimeout(filterTimerRef.current);
      }
    };
  }, []);

  const handleSelectCategory = useCallback(
    (category: ShopCategory) => {
      if (category === selectedCategory) return;
      setSelectedCategory(category);

      if (filterTimerRef.current !== null) {
        window.clearTimeout(filterTimerRef.current);
        filterTimerRef.current = null;
      }

      animRef.current.liveCardBarHover = false;
      animRef.current.cardTiltX = 0;
      animRef.current.cardTiltY = 0;

      if (prefersReducedMotion) {
        setRenderedCategory(category);
        setIsFilteringShop(false);
        animRef.current.shopFilterFading = false;
        return;
      }

      setIsFilteringShop(true);
      animRef.current.shopFilterFading = true;

      filterTimerRef.current = window.setTimeout(() => {
        setRenderedCategory(category);
        setFilterCycle((c) => c + 1);
        setIsFilteringShop(false);
        animRef.current.shopFilterFading = false;
        filterTimerRef.current = null;
      }, 165);
    },
    [prefersReducedMotion, selectedCategory],
  );

  // Build procedural Toblerone assets once fonts are ready
  useEffect(() => {
    let alive = true;
    createTobleroneAssets().then((bundle) => {
      if (!alive) return;
      setAssets(bundle);
      setTitleFontSize(computeTitleFontSize(TOBLERONE_FLAVOURS[0].name));
    });
    return () => {
      alive = false;
    };
  }, [computeTitleFontSize]);

  // Trigger hero entrance animation
  const enterHero = useCallback(() => {
    setIntroPhase('done');
    setEntered(true);
    document.documentElement.style.setProperty('--flav', TOBLERONE_FLAVOURS[0].color);
    const st = animRef.current;
    st.lastInteractTime = performance.now();

    if (!prefersReducedMotion) {
      st.pos = -2.6;
      st.target = 0;
      st.slideStartPos = -2.6;
      st.slideToPos = 0;
      st.slideStartTime = performance.now();
      st.slideDuration = 1700;
      st.slideEase = EASE_SWEEP;
      st.slideActive = true;
      st.slideTriggered12 = true; // no swap needed on initial sweep
    } else {
      st.pos = 0;
      st.target = 0;
      st.slideActive = false;
    }

    // Start subtle eternal drift on hero ingredient bits
    if (!prefersReducedMotion) {
      heroBitsRef.current.forEach((el, i) => {
        if (!el) return;
        const cfg = HERO_BITS[i];
        el.animate(
          [
            { opacity: 0 },
            { opacity: 0.62 },
          ],
          {
            duration: 900,
            delay: 300 + i * 90,
            easing: 'ease-out',
            fill: 'forwards',
          },
        );
        const dx = (i % 2 === 0 ? 1 : -1) * (12 + (i % 3));
        const dy = -(22 + 3 * i);
        const dr = (i % 2 === 0 ? 1 : -1) * (10 + (i % 3));
        el.animate(
          [
            { transform: `translate(-50%, -50%) rotate(${cfg.rot}deg)` },
            { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) rotate(${cfg.rot + dr}deg)` },
            { transform: `translate(-50%, -50%) rotate(${cfg.rot}deg)` },
          ],
          {
            duration: 7000 + i * 900,
            iterations: Infinity,
            easing: 'ease-in-out',
          },
        );
      });
    }
  }, [prefersReducedMotion]);

  // Intro timeline (photo -> Matterhorn stamp -> enter hero) with failsafe
  useEffect(() => {
    if (prefersReducedMotion) {
      enterHero();
      return;
    }
    const tStamp = window.setTimeout(() => {
      setIntroPhase((prev) => (prev === 'photo' ? 'stamp' : prev));
    }, 2900);
    const tEnter = window.setTimeout(() => {
      enterHero();
    }, 3950);
    const tFailsafe = window.setTimeout(() => {
      enterHero();
    }, 8500);
    return () => {
      window.clearTimeout(tStamp);
      window.clearTimeout(tEnter);
      window.clearTimeout(tFailsafe);
    };
  }, [enterHero, prefersReducedMotion]);

  // Animate Hero Title letter-rise + Counter soft crossfade + Radial colour circle
  const triggerFlavourVisualSwap = useCallback(
    (newFlavourIdx: number, direction: number) => {
      const flav = TOBLERONE_FLAVOURS[newFlavourIdx];
      setActiveFlavour(newFlavourIdx);
      animRef.current.activeFlavour = newFlavourIdx;

      // Update adaptive ink immediately
      document.body.classList.toggle('dark-flav', flav.isDarkBg);

      if (prefersReducedMotion) {
        document.documentElement.style.setProperty('--flav', flav.color);
        setTitleText(flav.name);
        setTitleFontSize(computeTitleFontSize(flav.name));
        setCounterText(`0${newFlavourIdx + 1}`);
        return;
      }

      // 1. Feathered radial circle reveal
      const st = animRef.current;
      if (st.rvActive) {
        document.documentElement.style.setProperty('--flav', st.rvFinalHex);
      }
      st.rvActive = true;
      st.rvStartTime = performance.now();
      st.rvColor = flav.color;
      st.rvFinalHex = flav.color;
      document.documentElement.style.setProperty('--rv', flav.color);

      // 2. Title per-letter out -> swap -> in
      const titleEl = titleRef.current;
      if (titleEl) {
        const oldChars = Array.from(titleEl.querySelectorAll<HTMLElement>('.title-char'));
        const exitY = direction >= 0 ? '-110%' : '110%';
        oldChars.forEach((ch, idx) => {
          ch.animate(
            [
              { transform: 'translateY(0%)', opacity: 1 },
              { transform: `translateY(${exitY})`, opacity: 0 },
            ],
            {
              duration: 280,
              delay: idx * 11,
              easing: 'cubic-bezier(.45, 0, .75, .3)',
              fill: 'forwards',
            },
          );
        });

        window.setTimeout(() => {
          setTitleText(flav.name);
          setTitleFontSize(computeTitleFontSize(flav.name));
          requestAnimationFrame(() => {
            const newChars = Array.from(
              titleRef.current?.querySelectorAll<HTMLElement>('.title-char') || [],
            );
            const enterY = direction >= 0 ? '110%' : '-110%';
            newChars.forEach((ch, idx) => {
              ch.animate(
                [
                  { transform: `translateY(${enterY})`, opacity: 0 },
                  { transform: 'translateY(0%)', opacity: 1 },
                ],
                {
                  duration: 600,
                  delay: idx * 22,
                  easing: 'cubic-bezier(.22, 1, .36, 1)',
                  fill: 'both',
                },
              );
            });
          });
        }, 125);
      } else {
        setTitleText(flav.name);
        setTitleFontSize(computeTitleFontSize(flav.name));
      }

      // 3. Counter soft crossfade
      const cEl = counterRef.current;
      if (cEl) {
        cEl.animate(
          [
            { translate: '0 0px', opacity: 1 },
            { translate: '0 -10px', opacity: 0 },
          ],
          { duration: 220, easing: 'cubic-bezier(.5, 0, .75, 0)', fill: 'forwards' },
        );
        window.setTimeout(() => {
          setCounterText(`0${newFlavourIdx + 1}`);
          cEl.animate(
            [
              { translate: '0 14px', opacity: 0 },
              { translate: '0 0px', opacity: 1 },
            ],
            { duration: 380, easing: 'cubic-bezier(.22, 1, .36, 1)', fill: 'forwards' },
          );
        }, 65);
      } else {
        setCounterText(`0${newFlavourIdx + 1}`);
      }
    },
    [computeTitleFontSize, prefersReducedMotion],
  );

  // Slide hero arc to target index `to`
  const goTo = useCallback(
    (to: number, customDuration?: number) => {
      const st = animRef.current;
      const roundedTo = Math.round(to);
      const dist = Math.abs(roundedTo - st.pos);
      const dir = roundedTo >= st.target ? 1 : -1;
      const prevFlavour = modFlavour(st.target);
      const nextFlavour = modFlavour(roundedTo);

      st.target = roundedTo;
      st.lastInteractTime = performance.now();

      if (prefersReducedMotion) {
        st.pos = roundedTo;
        st.slideActive = false;
        if (nextFlavour !== prevFlavour) {
          triggerFlavourVisualSwap(nextFlavour, dir);
        }
        return;
      }

      const extraSlots = Math.max(0, Math.round(dist) - 1);
      st.slideStartPos = st.pos;
      st.slideToPos = roundedTo;
      st.slideStartTime = performance.now();
      st.slideDuration = customDuration ?? 650 + extraSlots * 160;
      st.slideEase = EASE_GLIDE;
      st.slideActive = true;
      st.slideDir = dir;
      st.slideTriggered12 = nextFlavour === prevFlavour;
    },
    [prefersReducedMotion, triggerFlavourVisualSwap],
  );

  // Soft crossfade helper for Section 2 text elements
  const crossfadeStepTexts = useCallback(
    (nextStep: number) => {
      if (prefersReducedMotion) {
        setDisplayStep(nextStep);
        return;
      }
      const targets = [inHeadRef.current, inNumRef.current, inCapRef.current].filter(
        Boolean,
      ) as HTMLElement[];
      targets.forEach((el) => {
        el.animate(
          [
            { translate: '0 0px', opacity: 1 },
            { translate: '0 -10px', opacity: 0 },
          ],
          { duration: 240, easing: 'ease-in', fill: 'forwards' },
        );
      });
      window.setTimeout(() => {
        setDisplayStep(nextStep);
        targets.forEach((el) => {
          el.animate(
            [
              { translate: '0 14px', opacity: 0 },
              { translate: '0 0px', opacity: 1 },
            ],
            { duration: 460, easing: 'cubic-bezier(.22, 1, .36, 1)', fill: 'forwards' },
          );
        });
      }, 45);
    },
    [prefersReducedMotion],
  );

  // Mount Three.js WebGL Stage & master animation loop
  useEffect(() => {
    if (!assets || !glCanvasRef.current) return;

    const canvas = glCanvasRef.current;
    const stage = new TobleroneStage(canvas, assets);
    stageRef.current = stage;
    document.documentElement.classList.add('gl');

    const handleResize = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      canvas.style.height = `${vh}px`;
      stage.resize(vw, vh);
      setTitleFontSize(computeTitleFontSize(TOBLERONE_FLAVOURS[animRef.current.activeFlavour].name));
    };
    handleResize();
    window.addEventListener('resize', handleResize);

    let frameId = 0;
    let lastNow = performance.now();
    let disposed = false;

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(64, now - lastNow);
      lastNow = now;

      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const isPhone = vw < 820;
      const st = animRef.current;

      // 1. Smooth desktop wheel scroll glide
      if (st.smoothActive) {
        const alpha = 1 - Math.exp(-dt / 120);
        st.smoothCurrentY += (st.smoothTargetY - st.smoothCurrentY) * alpha;
        window.scrollTo(0, st.smoothCurrentY);
        if (Math.abs(st.smoothTargetY - st.smoothCurrentY) < 0.5) {
          window.scrollTo(0, st.smoothTargetY);
          st.smoothActive = false;
        }
      }

      // 2. Hero slide tween
      if (st.slideActive) {
        const rawT = clamp((now - st.slideStartTime) / Math.max(1, st.slideDuration));
        const eased = st.slideEase(rawT);
        st.pos = lerp(st.slideStartPos, st.slideToPos, eased);

        if (!st.slideTriggered12 && rawT >= 0.12) {
          st.slideTriggered12 = true;
          triggerFlavourVisualSwap(modFlavour(st.target), st.slideDir);
        }

        if (rawT >= 1) {
          st.pos = st.slideToPos;
          st.slideActive = false;
        }
      }

      // 3. Autoplay check (every 3200 ms when hero >= 60% visible, tab visible, no drag/overlay)
      const heroRect = heroRef.current?.getBoundingClientRect();
      if (
        st.autoplay &&
        !st.dragging &&
        !st.overlayOpen &&
        !document.hidden &&
        heroRect &&
        heroRect.bottom > vh * 0.6 &&
        now - st.lastInteractTime > 3200
      ) {
        goTo(st.target + 1);
      }

      // 4. Feathered radial colour reveal update
      const heroH = heroRect ? heroRect.height : vh;
      const heroU = isPhone
        ? Math.min(vw / 560, heroH / 980)
        : Math.min(vw / 1440, heroH / 900);
      const cx = vw / 2;
      const cy = isPhone ? heroH * 0.4 : heroH / 2 - 78 * heroU;

      if (st.rvActive && revealRef.current) {
        const rvT = clamp((now - st.rvStartTime) / 420);
        const easedRv = EASE_GLIDE(rvT);
        const farR =
          1.45 *
          Math.max(
            Math.hypot(cx, cy),
            Math.hypot(vw - cx, cy),
            Math.hypot(cx, heroH - cy),
            Math.hypot(vw - cx, heroH - cy),
          );
        const r = farR * easedRv;
        const feather = Math.max(60, 0.35 * r);
        const inner = Math.max(0, r - feather);
        const maskVal = `radial-gradient(circle at ${cx.toFixed(1)}px ${cy.toFixed(1)}px, #000 ${inner.toFixed(1)}px, transparent ${r.toFixed(1)}px)`;
        revealRef.current.style.maskImage = maskVal;
        revealRef.current.style.webkitMaskImage = maskVal;

        if (rvT >= 1) {
          st.rvActive = false;
          document.documentElement.style.setProperty('--flav', st.rvFinalHex);
          document.documentElement.style.setProperty('--rv', 'transparent');
          revealRef.current.style.maskImage = 'none';
          revealRef.current.style.webkitMaskImage = 'none';
        }
      }

      // 5. Section 2 pinned math + front layer sync + flip & storm
      const insideRect = insideRef.current?.getBoundingClientRect();
      const shopRect = shopRef.current?.getBoundingClientRect();
      let p1 = 0;
      let p3 = 0;
      let stormQ = 0;

      if (insideRect) {
        p1 = clamp(1 - insideRect.top / Math.max(1, vh));
        const maxScrollIn = Math.max(1, insideRect.height - vh);
        const p = clamp(-insideRect.top / maxScrollIn);

        // Scale 1440x900 (or 390x780 mobile) frames inside Section 2
        const frameK = isPhone
          ? Math.min(vw / 390, vh / 780)
          : Math.min(vw / 1440, vh / 900);
        const frameTransform = `translate(-50%, -50%) scale(${frameK.toFixed(4)})`;
        if (inBackFrameRef.current) inBackFrameRef.current.style.transform = frameTransform;
        if (inFrontFrameRef.current) inFrontFrameRef.current.style.transform = frameTransform;

        // Replicate sticky positioning for fixed #inFront above WebGL
        const inFrontEl = inFrontRef.current;
        if (inFrontEl) {
          const inView = insideRect.bottom > 0 && insideRect.top < vh;
          inFrontEl.style.visibility = inView ? 'visible' : 'hidden';
          if (inView) {
            const pinY =
              insideRect.top > 0
                ? insideRect.top
                : insideRect.bottom < vh
                  ? insideRect.bottom - vh
                  : 0;
            inFrontEl.style.transform = `translate3d(0, ${pinY.toFixed(1)}px, 0)`;
          }
        }

        // 4 steps mapping
        const step = Math.floor(Math.min(p, 0.759) / 0.19);
        if (step !== st.step) {
          st.step = step;
          setInsideStep(step);
          const targetAngle = INSIDE_STEPS[step].angle;
          if (prefersReducedMotion) {
            st.flipAngle = targetAngle;
            st.flipFrom = targetAngle;
            st.flipTo = targetAngle;
            st.flipSwappedText = true;
            setDisplayStep(step);
          } else {
            const deltaDeg = Math.abs(targetAngle - st.flipAngle);
            const halfTurns = clamp(deltaDeg / 180, 0.4, 2);
            st.flipFrom = st.flipAngle;
            st.flipTo = targetAngle;
            st.flipStart = now;
            st.flipDur = halfTurns * 720;
            st.flipSwappedText = false;
          }
        }

        // Advance flip tween
        if (!prefersReducedMotion) {
          const ft = clamp((now - st.flipStart) / Math.max(1, st.flipDur));
          st.flipAngle = lerp(st.flipFrom, st.flipTo, easeInOutSine(ft));
          const textTriggerT = (0.38 * Math.min(st.flipDur, 720)) / Math.max(1, st.flipDur);
          if (!st.flipSwappedText && ft >= textTriggerT) {
            st.flipSwappedText = true;
            crossfadeStepTexts(st.step);
          }
        }

        // Smooth 3D Peak-Peek emergence on Step 03 ("12 ICONIC PEAKS") or manual toggle
        const wantsPeek =
          p1 > 0.7 &&
          stormQ < 0.15 &&
          (INSIDE_STEPS[st.step].peekPeaks || st.manualPeek);
        const peekTarget = wantsPeek ? 1 : 0;
        const peekAlpha = 1 - Math.exp(-dt / 190);
        st.peekCurrent += (peekTarget - st.peekCurrent) * peekAlpha;

        // Storm progress q in [0, 1]
        stormQ = clamp((p - 0.76) / 0.24);
        const fadeOutFront = 1 - clamp(4 * stormQ);
        if (inFrontFrameRef.current) {
          inFrontFrameRef.current.style.opacity = fadeOutFront.toFixed(3);
        }
        if (inNumRef.current) {
          inNumRef.current.style.opacity = fadeOutFront.toFixed(3);
        }
        if (inDarkRef.current) {
          inDarkRef.current.style.opacity = (clamp(3.5 * stormQ) * 0.42).toFixed(3);
        }

        // 20-piece outward ingredient storm
        const stormR = 0.55 * Math.hypot(vw, vh);
        const baseSz = 0.088 * Math.min(vw, vh);
        stormPieceRefs.current.forEach((el, i) => {
          if (!el) return;
          if (prefersReducedMotion || stormQ <= 0.002 || stormQ >= 0.998) {
            el.style.opacity = '0';
            return;
          }
          const seed = STORM_SEEDS[i];
          const s = clamp((stormQ - 0.45 * seed.phase) / 0.55);
          if (s <= 0 || s >= 1) {
            el.style.opacity = '0';
            return;
          }
          const rad = (0.06 + Math.pow(s, 1.5) * 0.95) * stormR;
          const px = Math.cos(seed.angle) * rad;
          const py = Math.sin(seed.angle) * rad * 0.8;
          const sc = (0.2 + 1.7 * s) * seed.sizeFactor;
          const rot = seed.spin * s;
          const op = Math.sin(Math.PI * s) * clamp(5 * stormQ) * clamp(6 * (1 - stormQ));
          el.style.width = `${baseSz}px`;
          el.style.height = `${baseSz}px`;
          el.style.opacity = op.toFixed(3);
          el.style.transform = `translate3d(calc(-50% + ${px.toFixed(1)}px), calc(-50% + ${py.toFixed(1)}px), 0) scale(${sc.toFixed(3)}) rotate(${rot.toFixed(1)}deg)`;
        });
      }

      if (shopRect) {
        p3 = clamp((vh - shopRect.top) / Math.max(1, 0.7 * vh));
        if (isPhone && p3 > 0.05 && !st.mobileShopSnapped && shopGridRef.current) {
          st.mobileShopSnapped = true;
          const liveCard = shopGridRef.current.querySelector('.card.live') as HTMLElement | null;
          liveCard?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
        }
        if (p3 <= 0) {
          st.mobileShopSnapped = false;
        }
      }

      // 6. Compute Hero Arc 3D states for pool bars & Traveller anchor A
      const heroYOffset = heroRect ? heroRect.top : 0;
      const xSpread = isPhone ? 1.02 : 1;
      const baseIndex = Math.floor(st.pos);
      const jT = Math.round(st.target);
      const othersFade = 1 - clamp(1.6 * p1);

      const computeHeroState = (j: number): BarScreenState => {
        const k = j - st.pos;
        const slot = sampleArcSlot(k);
        const bobWave = prefersReducedMotion ? 0 : Math.sin((now / 4600) * Math.PI * 2 + 1.37 * j);
        const yFloat = (0.5 * bobWave + 0.5) * 9 * heroU;
        const rzFloat = 0.4 * bobWave;
        return {
          x: cx + slot.dx * heroU * xSpread,
          y: heroYOffset + cy + slot.dy * heroU - yFloat,
          h: slot.h * heroU,
          rz: slot.rz + rzFloat,
          ry: slot.ry,
          rx: 0,
          z: slot.z * heroU,
          op: slot.op,
          sx: 1,
          sy: 1,
          shadow: 1,
          peek: 0,
        };
      };

      // Update pool (11 slots covering baseIndex - 5 .. baseIndex + 5, skipping jT)
      for (let i = 0; i < 11; i++) {
        const j = baseIndex - 5 + i;
        if (j === jT) {
          stage.updatePoolBar(i, null, modFlavour(j), j - jT);
          continue;
        }
        const s = computeHeroState(j);
        s.op *= othersFade;
        stage.updatePoolBar(i, s, modFlavour(j), j - jT);
      }

      // 7. Compute Traveller state: A (Hero) -> B (Section 2) -> C (Live Shop Card)
      const stateA = computeHeroState(jT);

      // Anchor B: Section 2 #inBar bounding rect
      const inBarRect = inBarRef.current?.getBoundingClientRect();
      const s2Bob = prefersReducedMotion ? 0 : Math.sin((now / 2600) * Math.PI * 2) * 6;
      const stormSpin = prefersReducedMotion ? 0 : 720 * stormQ;
      const stateB: BarScreenState = inBarRect
        ? {
            x: inBarRect.left + inBarRect.width / 2,
            y: inBarRect.top + inBarRect.height / 2 + s2Bob,
            h: inBarRect.height,
            rz: 14,
            ry: st.flipAngle + stormSpin,
            rx: 0,
            z: 20,
            op: 1,
            sx: 1,
            sy: 1,
            shadow: 1,
            peek: st.peekCurrent,
          }
        : stateA;

      // Anchor C: Live Shop Card .pk-zone rect + smooth 3D hover peek & category filter sync
      const livePkEl = cardPkRefs.current[modFlavour(jT)];
      const pkRect = livePkEl?.getBoundingClientRect();
      const hasLiveCard = Boolean(pkRect && pkRect.width > 0 && pkRect.height > 0);
      if (hasLiveCard && pkRect) {
        st.lastCardAnchor = {
          x: pkRect.left + pkRect.width / 2,
          y: pkRect.top + pkRect.height / 2,
          h: pkRect.height,
        };
      }
      const filterOpTarget = !st.shopFilterFading && hasLiveCard ? 1 : 0;
      const filterOpAlpha = prefersReducedMotion ? 1 : 1 - Math.exp(-dt / 85);
      st.shopFilterOp += (filterOpTarget - st.shopFilterOp) * filterOpAlpha;

      const nearestWholeTurn = Math.round(stateB.ry / 360) * 360;
      const hoverPeekTarget = !prefersReducedMotion && st.liveCardBarHover && hasLiveCard ? 1 : 0;
      const hoverPeekAlpha = 1 - Math.exp(-dt / 120);
      st.liveCardPeek += (hoverPeekTarget - st.liveCardPeek) * hoverPeekAlpha;
      const hp = st.liveCardPeek;
      const anchorC = hasLiveCard && pkRect
        ? {
            x: pkRect.left + pkRect.width / 2,
            y: pkRect.top + pkRect.height / 2,
            h: pkRect.height,
            inViewport: pkRect.bottom > -80 && pkRect.top < vh + 80,
          }
        : st.lastCardAnchor
          ? {
              x: st.lastCardAnchor.x,
              y: st.lastCardAnchor.y,
              h: st.lastCardAnchor.h,
              inViewport: true,
            }
          : null;

      const stateC: BarScreenState = anchorC
        ? {
            x: anchorC.x,
            y: anchorC.y - hp * 6,
            h: anchorC.h * (1 + hp * 0.08),
            rz: -hp * 1.6,
            ry: nearestWholeTurn + st.cardTiltX * 14 + hp * 10,
            rx: -st.cardTiltY * 14,
            z: 30 + hp * 16,
            op: (anchorC.inViewport ? 1 : 0) * st.shopFilterOp,
            sx: 1,
            sy: 1,
            shadow: (0.7 + hp * 0.25) * st.shopFilterOp,
            peek: hp * 0.36,
          }
        : {
            ...stateB,
            op: 0,
            shadow: 0,
          };

      // Blend A -> B -> C
      const blendStates = (a: BarScreenState, b: BarScreenState, t: number): BarScreenState => ({
        x: lerp(a.x, b.x, t),
        y: lerp(a.y, b.y, t),
        h: lerp(a.h, b.h, t),
        rz: lerp(a.rz, b.rz, t),
        ry: lerp(a.ry, b.ry, t),
        rx: lerp(a.rx, b.rx, t),
        z: lerp(a.z, b.z, t),
        op: lerp(a.op, b.op, t),
        sx: 1,
        sy: 1,
        shadow: lerp(a.shadow ?? 1, b.shadow ?? 1, t),
        peek: lerp(a.peek ?? 0, b.peek ?? 0, t),
      });

      let trav = stateA;
      if (p1 > 0) {
        trav = blendStates(trav, stateB, easeInOutQuad(p1));
      }
      if (p3 > 0) {
        trav = blendStates(trav, stateC, easeInOutQuad(p3));
      }

      // Apply click squash poke to the 3D bar if active
      if (st.pokeActive) {
        const pt = clamp((now - st.pokeStart) / 500);
        if (pt < 0.3) {
          const k = pt / 0.3;
          trav.sx = lerp(1, 1.08, k);
          trav.sy = lerp(1, 0.92, k);
        } else if (pt < 0.6) {
          const k = (pt - 0.3) / 0.3;
          trav.sx = lerp(1.08, 0.96, k);
          trav.sy = lerp(0.92, 1.05, k);
        } else if (pt < 1) {
          const k = (pt - 0.6) / 0.4;
          trav.sx = lerp(0.96, 1, k);
          trav.sy = lerp(1.05, 1, k);
        } else {
          st.pokeActive = false;
        }
      }

      stage.updateTraveller(trav, modFlavour(jT), 0);
      stage.render();

      if (stage.isSoftwareGl) {
        frameId = stage.afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    if (stage.isSoftwareGl) {
      frameId = window.setTimeout(tick, 16);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      stage.dispose();
      stageRef.current = null;
    };
  }, [assets, computeTitleFontSize, crossfadeStepTexts, goTo, prefersReducedMotion, triggerFlavourVisualSwap]);

  // Smooth desktop wheel scroll + keyboard navigation + active nav spy
  useEffect(() => {
    const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;

    const handleWheel = (e: WheelEvent) => {
      if (
        isTouch ||
        prefersReducedMotion ||
        animRef.current.overlayOpen ||
        e.ctrlKey ||
        Math.abs(e.deltaX) > Math.abs(e.deltaY)
      ) {
        return;
      }
      e.preventDefault();
      const st = animRef.current;
      const maxScroll = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight,
      );
      if (!st.smoothActive) {
        st.smoothCurrentY = window.scrollY;
        st.smoothTargetY = window.scrollY;
        st.smoothActive = true;
      }
      st.smoothTargetY = clamp(st.smoothTargetY + e.deltaY, 0, maxScroll);
    };

    const stopSmooth = () => {
      animRef.current.smoothActive = false;
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      stopSmooth();
      if (animRef.current.overlayOpen) return;
      const heroRect = heroRef.current?.getBoundingClientRect();
      if (!heroRect || heroRect.bottom < window.innerHeight * 0.5) return;
      if (e.key === 'ArrowRight') {
        goTo(animRef.current.target + 1);
      } else if (e.key === 'ArrowLeft') {
        goTo(animRef.current.target - 1);
      }
    };

    const handleScrollSpy = () => {
      const vh = window.innerHeight;
      const threshold = vh * 0.35;
      const sections: { id: string; el: HTMLElement | null }[] = [
        { id: 'flavors', el: heroRef.current },
        { id: 'inside', el: insideRef.current },
        { id: 'shop', el: shopRef.current },
        { id: 'range', el: rangeRef.current },
      ];

      let current = 'flavors';
      for (const s of sections) {
        if (s.el && s.el.getBoundingClientRect().top <= threshold) {
          current = s.id;
        }
      }
      setActiveNav(current);

      const shopTop = shopRef.current?.getBoundingClientRect().top ?? 9999;
      const rangeTop = rangeRef.current?.getBoundingClientRect().top ?? 9999;
      if (rangeTop <= 72) {
        setNavTheme('dark');
      } else if (shopTop <= 72) {
        setNavTheme('light');
      } else {
        setNavTheme('hero');
      }
    };

    window.addEventListener('wheel', handleWheel, { passive: false });
    window.addEventListener('pointerdown', stopSmooth, { passive: true });
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleScrollSpy, { passive: true });
    handleScrollSpy();

    return () => {
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('pointerdown', stopSmooth);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleScrollSpy);
    };
  }, [goTo, prefersReducedMotion]);

  // Update sliding white pill highlight behind active nav link
  useEffect(() => {
    const updateHighlight = () => {
      const btn = navLinkRefs.current[activeNav];
      if (!btn) return;
      setNavHiStyle({
        left: btn.offsetLeft,
        width: btn.offsetWidth,
      });
    };
    updateHighlight();
    window.addEventListener('resize', updateHighlight);
    return () => window.removeEventListener('resize', updateHighlight);
  }, [activeNav, entered]);

  // IntersectionObservers for Section 3 & Section 4 reveals + builder auto-fill
  useEffect(() => {
    const obsShop = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setShopRevealed(true);
          obsShop.disconnect();
        }
      },
      { threshold: 0.16 },
    );
    if (shopRef.current) obsShop.observe(shopRef.current);

    const obsRange = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setRangeRevealed(true);
          const st = animRef.current;
          if (!st.packTouched && !st.packAutoFilled) {
            st.packAutoFilled = true;
            const f0 = st.activeFlavour;
            const f1 = (f0 + 1) % FLAV_COUNT;
            const f2 = (f0 + 2) % FLAV_COUNT;
            const pickSeq = [f0, f1, f2];
            pickSeq.forEach((fi, idx) => {
              window.setTimeout(() => {
                if (animRef.current.packTouched) return;
                setPackSlots((prev) => {
                  const next = [...prev];
                  next[idx] = fi;
                  return next;
                });
                const hex = TOBLERONE_FLAVOURS[fi].color;
                setGlowColor(hexToRgba(hex, 0.72));
                setGlowPulseKey((k) => k + 1);
              }, 250 + idx * 160);
            });
          }
        }
      },
      { threshold: 0.28 },
    );
    if (rangeRef.current) obsRange.observe(rangeRef.current);

    return () => {
      obsShop.disconnect();
      obsRange.disconnect();
    };
  }, []);

  // Hero arc pointer drag & raycast click
  const handleArcPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const st = animRef.current;
    st.pointerDown = true;
    st.dragging = false;
    st.pointerId = e.pointerId;
    st.startX = e.clientX;
    st.startY = e.clientY;
    st.lastX = e.clientX;
    st.lastTime = performance.now();
    st.pos0 = st.pos;
    st.velocity = 0;
    st.lastInteractTime = performance.now();
  };

  const handleArcPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = animRef.current;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const isPhone = vw < 820;
    const heroH = heroRef.current?.clientHeight || vh;
    const heroU = isPhone
      ? Math.min(vw / 560, heroH / 980)
      : Math.min(vw / 1440, heroH / 900);
    const slotPx = 248 * heroU * (isPhone ? 1.02 : 1);

    if (!st.pointerDown) {
      // Hover raycast cursor for mouse
      if (e.pointerType === 'mouse' && stageRef.current && arcRef.current) {
        const hit = stageRef.current.raycastBar(e.clientX, e.clientY);
        arcRef.current.classList.toggle('pointer-bar', Boolean(hit));
      }
      return;
    }

    const dx = e.clientX - st.startX;
    if (!st.dragging && Math.abs(dx) > 6) {
      st.dragging = true;
      st.slideActive = false;
      e.currentTarget.setPointerCapture(e.pointerId);
      document.body.classList.add('dragging');
    }

    if (st.dragging) {
      const now = performance.now();
      const dt = Math.max(4, now - st.lastTime);
      const stepDx = e.clientX - st.lastX;
      const instVel = -stepDx / slotPx / dt;
      st.velocity = lerp(st.velocity, instVel, 0.4);
      st.pos = st.pos0 - dx / slotPx;
      st.lastX = e.clientX;
      st.lastTime = now;
      st.lastInteractTime = now;
    }
  };

  const finishArcDrag = (e: React.PointerEvent<HTMLDivElement>, cancelled = false) => {
    const st = animRef.current;
    if (!st.pointerDown) return;
    const wasDragging = st.dragging;
    st.pointerDown = false;
    st.dragging = false;
    document.body.classList.remove('dragging');
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }

    if (wasDragging) {
      if (cancelled && Math.abs(st.pos - Math.round(st.pos)) < 0.02) {
        st.pos = Math.round(st.pos);
        return;
      }
      const flickOffset = clamp(st.velocity * 220, -2, 2);
      const snapTo = Math.round(st.pos + flickOffset);
      const snapDur = Math.max(380, 650 * Math.min(1, Math.abs(snapTo - st.pos) + 0.35));
      goTo(snapTo, snapDur);
    } else if (!cancelled && stageRef.current) {
      // Tap/click: raycast against visible 3D Toblerone bars
      const hit = stageRef.current.raycastBar(e.clientX, e.clientY);
      if (hit) {
        if (hit.kind === 'pool' && hit.slotOffset !== 0) {
          goTo(st.target + hit.slotOffset);
        } else if (hit.kind === 'traveller') {
          st.pokeStart = performance.now();
          st.pokeActive = true;
        }
      }
    }
  };

  // Fly-to-cart animated sprite trajectory
  const flySpritesToCart = useCallback(
    (
      sources: { rect: DOMRect; dataUrl: string }[],
      onComplete: () => void,
    ) => {
      if (prefersReducedMotion || !basketRef.current || sources.length === 0) {
        onComplete();
        setBadgePopKey((k) => k + 1);
        return;
      }

      const bRect = basketRef.current.getBoundingClientRect();
      const bx = bRect.left + bRect.width / 2;
      const by = bRect.top + bRect.height / 2;

      let finished = 0;
      sources.forEach((src, i) => {
        const clone = document.createElement('div');
        clone.style.position = 'fixed';
        clone.style.left = `${src.rect.left}px`;
        clone.style.top = `${src.rect.top}px`;
        clone.style.width = `${src.rect.width}px`;
        clone.style.height = `${src.rect.height}px`;
        clone.style.backgroundImage = `url("${src.dataUrl}")`;
        clone.style.backgroundSize = 'contain';
        clone.style.backgroundPosition = 'center';
        clone.style.backgroundRepeat = 'no-repeat';
        clone.style.zIndex = '70';
        clone.style.pointerEvents = 'none';
        clone.style.filter = 'drop-shadow(0 10px 14px rgba(0,0,0,0.28))';
        document.body.appendChild(clone);

        const sx = src.rect.left + src.rect.width / 2;
        const sy = src.rect.top + src.rect.height / 2;
        const dx = bx - sx;
        const dy = by - sy;
        const lift = Math.min(160, 0.35 * Math.abs(dy) + 60);
        const endScale = Math.min(0.22, 30 / Math.max(1, src.rect.height));

        const anim = clone.animate(
          [
            { transform: 'translate3d(0,0,0) scale(1) rotate(0deg)', opacity: 1 },
            {
              transform: `translate3d(${(dx * 0.4).toFixed(1)}px, ${(dy * 0.4 - lift).toFixed(1)}px, 0) scale(${(0.45 + endScale).toFixed(3)}) rotate(-10deg)`,
              opacity: 1,
              offset: 0.45,
            },
            {
              transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${endScale.toFixed(3)}) rotate(-18deg)`,
              opacity: 0.15,
            },
          ],
          {
            duration: 900,
            delay: i * 120,
            easing: 'cubic-bezier(.5, 0, .2, 1)',
            fill: 'forwards',
          },
        );

        anim.onfinish = () => {
          clone.remove();
          setBagBumpKey((k) => k + 1);
          finished += 1;
          if (finished === sources.length) {
            onComplete();
            setBadgePopKey((k) => k + 1);
          }
        };
      });
    },
    [prefersReducedMotion],
  );

  // Add single bar from Shop Card (respects 100g Classic vs 360g Jumbo selector)
  const handleAddSingleBar = (flavourIndex: number, e: React.MouseEvent) => {
    e.stopPropagation();
    const flav = TOBLERONE_FLAVOURS[flavourIndex];
    const pkEl = cardPkRefs.current[flavourIndex];
    const previewUrl = assets?.flavours[flavourIndex]?.cardDataUrl;
    const isJumbo = barSize === '360g';
    const unitPrice = isJumbo ? flav.price360g : flav.price100g;
    const sizeLabel = isJumbo ? '360 G JUMBO' : '100 G CLASSIC';

    const addItem = () => {
      setCartItems((prev) => {
        const key = `single-${flav.id}-${barSize}`;
        const existing = prev.find((item) => item.id === key);
        if (existing) {
          return prev.map((item) =>
            item.id === key ? { ...item, qty: item.qty + 1 } : item,
          );
        }
        return [
          ...prev,
          {
            id: key,
            kind: 'single',
            flavourIndex,
            title: `Toblerone ${flav.name}`,
            subtitle: `${flav.cocoaPct} · ${sizeLabel}`,
            unitPrice,
            qty: 1,
          },
        ];
      });
    };

    if (pkEl && previewUrl) {
      flySpritesToCart([{ rect: pkEl.getBoundingClientRect(), dataUrl: previewUrl }], addItem);
    } else {
      addItem();
    }
  };

  // Builder: pick flavour thumbnail into first empty slot
  const handlePickThumbnail = (flavourIndex: number) => {
    animRef.current.packTouched = true;
    setPackSlots((prev) => {
      const emptyIdx = prev.findIndex((s) => s === null);
      if (emptyIdx === -1) return prev;
      const next = [...prev];
      next[emptyIdx] = flavourIndex;
      return next;
    });
    setGlowColor(hexToRgba(TOBLERONE_FLAVOURS[flavourIndex].color, 0.72));
    setGlowPulseKey((k) => k + 1);
  };

  const handleRemoveSlot = (slotIndex: number) => {
    animRef.current.packTouched = true;
    setPackSlots((prev) => {
      const next = [...prev];
      next[slotIndex] = null;
      return next;
    });
    setGlowPulseKey((k) => k + 1);
  };

  const handleBuyPack = () => {
    if (packSlots.some((s) => s === null) || packJustAdded) return;
    const chosen = packSlots as number[];
    const sources: { rect: DOMRect; dataUrl: string }[] = [];

    chosen.forEach((fi, slotIdx) => {
      const el = slotBarRefs.current[slotIdx];
      const url = assets?.flavours[fi]?.cardDataUrl;
      if (el && url) {
        sources.push({ rect: el.getBoundingClientRect(), dataUrl: url });
      }
    });

    const addPack = () => {
      const sortedKey = `pack3-${[...chosen].sort().join('-')}`;
      const names = chosen
        .map((fi) => TOBLERONE_FLAVOURS[fi].lines[0])
        .join(' + ');
      setCartItems((prev) => {
        const existing = prev.find((item) => item.id === sortedKey);
        if (existing) {
          return prev.map((item) =>
            item.id === sortedKey ? { ...item, qty: item.qty + 1 } : item,
          );
        }
        return [
          ...prev,
          {
            id: sortedKey,
            kind: 'pack3',
            packFlavours: [...chosen],
            title: 'Custom Alpine 3-Pack',
            subtitle: names,
            unitPrice: PACK_PRICE,
            qty: 1,
          },
        ];
      });
    };

    flySpritesToCart(sources, addPack);

    window.setTimeout(() => {
      animRef.current.packTouched = true;
      setPackSlots([null, null, null]);
      setPackJustAdded(true);
      window.setTimeout(() => {
        setPackJustAdded(false);
      }, 1600);
    }, 60);
  };

  // Smooth scroll helpers for nav & Section 2 step icons
  const scrollToSection = (id: string) => {
    animRef.current.smoothActive = false;
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth' });
  };

  const scrollToInsideStep = (stepIdx: number) => {
    animRef.current.smoothActive = false;
    const sec = insideRef.current;
    if (!sec) return;
    const secTop = sec.getBoundingClientRect().top + window.scrollY;
    const maxIn = Math.max(1, sec.offsetHeight - window.innerHeight);
    const targetP = stepIdx * 0.19 + 0.095;
    window.scrollTo({
      top: secTop + targetP * maxIn,
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  };

  // Cart updates
  const totalCartItems = cartItems.reduce((sum, item) => sum + item.qty, 0);

  const handleCartQty = (id: string, delta: number) => {
    setCartItems((prev) =>
      prev
        .map((item) => (item.id === id ? { ...item, qty: item.qty + delta } : item))
        .filter((item) => item.qty > 0),
    );
  };

  const handleCartRemove = (id: string) => {
    setCartItems((prev) => prev.filter((item) => item.id !== id));
  };

  // Derived Section 2 display strings
  const currentStepData = INSIDE_STEPS[displayStep] || INSIDE_STEPS[0];
  const activeFlavObj = TOBLERONE_FLAVOURS[activeFlavour];
  const stepHeadlineLines =
    displayStep === 3 ? activeFlavObj.name.split(' ') : currentStepData.headline;
  const hasLongStepWord = stepHeadlineLines.some((w) => w.length > 9);

  const remainingToPick = packSlots.filter((s) => s === null).length;
  const cardPreviews = useMemo(
    () => (assets ? assets.flavours.map((f) => f.cardDataUrl) : TOBLERONE_FLAVOURS.map(() => '')),
    [assets],
  );
  const filteredShopFlavours = useMemo(
    () =>
      renderedCategory === 'all'
        ? TOBLERONE_FLAVOURS
        : TOBLERONE_FLAVOURS.filter((f) => f.category === renderedCategory),
    [renderedCategory],
  );
  const categoryCounts = useMemo(() => {
    const counts: Record<ShopCategory, number> = {
      all: TOBLERONE_FLAVOURS.length,
      classic: 0,
      dark: 0,
      limited: 0,
    };
    TOBLERONE_FLAVOURS.forEach((f) => {
      counts[f.category] += 1;
    });
    return counts;
  }, []);

  return (
    <>
      {/* FIXED 3D WEBGL CANVAS (First element, z-index: 2) */}
      <canvas id="gl" ref={glCanvasRef} aria-hidden="true" />

      {/* ========================================================
          INTRO OVERLAY (z-index: 100)
         ======================================================== */}
      <div
        id="intro"
        className={
          introPhase === 'done'
            ? 'done'
            : introPhase === 'stamp'
              ? 'stamp'
              : ''
        }
        aria-hidden={introPhase === 'done'}
      >
        <div className="intro-stage">
          <img
            src="/src/assets/images/toblerone_swiss_atelier_1795524575507.jpg"
            alt="Original Toblerone Swiss Milk, Dark, White, and Fruit & Nut Chocolate Bars"
            referrerPolicy="no-referrer"
            className="intro-photo"
          />
          <div className="intro-scrim" />
          <div className="intro-caption">
            <div className="intro-caption-kicker">BERN, SWITZERLAND · EST. 1908</div>
            <div className="intro-caption-title">THE ORIGINAL SWISS<br />TRIANGULAR BAR.</div>
          </div>
        </div>

        <div className="intro-stamp-wrap">
          <div className="intro-stamp">
            <div className="intro-stamp-mark" aria-hidden="true">
              <svg viewBox="0 0 64 64" width="60%" height="60%" fill="#F4EDE2">
                <path d="M8 50 L25 22 L31 30 L39 14 L56 50 Z M34 36 L39 26 L44 38 L39 35 Z" />
              </svg>
            </div>
            <span className="intro-stamp-word">TOBLERONE</span>
          </div>
        </div>

        <button type="button" className="skip-pill" onClick={enterHero}>
          Skip intro
        </button>
      </div>

      {/* ========================================================
          TOP NAVIGATION BAR (z-index: 50)
         ======================================================== */}
      <header
        className={`nav ${entered ? 'entered' : ''} ${navTheme === 'light' ? 'light' : navTheme === 'dark' ? 'dark' : ''}`}
      >
        <a
          href="#flavors"
          className="nav-brand"
          onClick={(e) => {
            e.preventDefault();
            scrollToSection('flavors');
          }}
        >
          <span className="nav-mark" aria-hidden="true">
            <svg viewBox="0 0 64 64">
              <path d="M8 50 L25 22 L31 30 L39 14 L56 50 Z" />
            </svg>
          </span>
          <span className="nav-word">TOBLERONE</span>
        </a>

        <nav className="nav-pill" aria-label="Primary sections">
          <span
            className="nav-hi"
            style={{ left: navHiStyle.left, width: navHiStyle.width }}
            aria-hidden="true"
          />
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              ref={(el) => {
                navLinkRefs.current[item.id] = el;
              }}
              className={`nav-link ${activeNav === item.id ? 'active' : ''}`}
              onClick={() => scrollToSection(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="nav-right">
          <button
            type="button"
            className="nav-chip nav-off-chip"
            onClick={() => scrollToSection('range')}
          >
            % OFF
          </button>
          <button
            key={bagBumpKey}
            ref={basketRef}
            type="button"
            className={`nav-chip nav-bag ${bagBumpKey > 0 ? 'bump' : ''}`}
            aria-label={`Open shopping bag (${totalCartItems} items)`}
            onClick={() => setCartOpen(true)}
          >
            <ShoppingBag className="h-4 w-4" />
            <span
              key={badgePopKey}
              className={`nav-badge ${totalCartItems > 0 ? 'show' : ''} ${badgePopKey > 0 ? 'pop' : ''}`}
            >
              {totalCartItems}
            </span>
          </button>
          <button
            type="button"
            className="nav-cta"
            onClick={() => setReserveOpen(true)}
          >
            First dibs
          </button>
        </div>
      </header>

      {/* ========================================================
          SECTION 1 — HERO 3D ARC CAROUSEL (#flavors)
         ======================================================== */}
      <section id="flavors" ref={heroRef} aria-label="Toblerone 3D flavour carousel">
        <div className="reveal" ref={revealRef} aria-hidden="true" />
        <div className={`rings ${entered ? 'entered' : ''}`} aria-hidden="true" />

        {/* Floating blurred Toblerone ingredient sprites */}
        <div className="bits" aria-hidden="true">
          {HERO_BITS.map((b, i) => (
            <div
              key={i}
              ref={(el) => {
                heroBitsRef.current[i] = el;
              }}
              className={`hero-bit ${b.hideMobile ? 'hide-mobile' : ''}`}
              style={{
                left: `${b.x * 100}%`,
                top: `${b.y * 100}%`,
                width: `calc(${b.size} * var(--u))`,
                height: `calc(${b.size} * var(--u))`,
                transform: `translate(-50%, -50%) rotate(${b.rot}deg)`,
                backgroundImage: assets ? `url("${assets.bitDataUrls[b.bit]}")` : undefined,
              }}
            />
          ))}
        </div>

        {/* Transparent drag / flick / raycast hit surface */}
        <div
          ref={arcRef}
          className="arc"
          onPointerDown={handleArcPointerDown}
          onPointerMove={handleArcPointerMove}
          onPointerUp={(e) => finishArcDrag(e, false)}
          onPointerCancel={(e) => finishArcDrag(e, true)}
          aria-label="Drag left or right to rotate Toblerone flavours"
        />

        {/* Quick flavour jump dots */}
        <div className={`hero-dots ${entered ? 'entered' : ''}`} role="tablist" aria-label="Choose flavour">
          {TOBLERONE_FLAVOURS.map((flav, idx) => (
            <button
              key={flav.id}
              type="button"
              role="tab"
              aria-selected={activeFlavour === idx}
              aria-label={`Select ${flav.name}`}
              className={`hero-dot ${activeFlavour === idx ? 'active' : ''}`}
              onClick={() => {
                const cur = animRef.current.target;
                const curMod = modFlavour(cur);
                let delta = idx - curMod;
                if (delta > FLAV_COUNT / 2) delta -= FLAV_COUNT;
                if (delta < -FLAV_COUNT / 2) delta += FLAV_COUNT;
                if (delta !== 0) goTo(cur + delta);
              }}
            />
          ))}
        </div>

        {/* Next Flavour button */}
        <button
          id="play"
          type="button"
          className={entered ? 'entered' : ''}
          aria-label="Next flavour"
          onClick={() => goTo(animRef.current.target + 1)}
        >
          <ArrowRight strokeWidth={2.1} />
        </button>

        {/* Hero Flavour Title (per-word / per-letter spans) */}
        <h1
          id="title"
          ref={titleRef}
          className="disp"
          style={{ fontSize: `${titleFontSize}px` }}
          aria-live="polite"
        >
          {titleText.split(' ').map((word, wi) => (
            <span className="title-word" key={`${word}-${wi}`}>
              {word.split('').map((ch, ci) => (
                <span className="title-char-mask" key={`${ci}-${ch}`}>
                  <span className="title-char">{ch}</span>
                </span>
              ))}
            </span>
          ))}
        </h1>

        <p className={`hero-sub ${entered ? 'entered' : ''}`}>
          {activeFlavObj.tagline}
        </p>

        {/* Outline Counter 01–06 (z:1, under 3D bars) */}
        <div
          id="count"
          ref={counterRef}
          className={`disp ${entered ? 'entered' : ''}`}
          aria-hidden="true"
        >
          {counterText}
        </div>

        {/* Autoplay Toggle */}
        <button
          id="auto"
          type="button"
          className={entered ? 'entered' : ''}
          aria-pressed={autoplay}
          onClick={() => {
            animRef.current.lastInteractTime = performance.now();
            setAutoplay((a) => !a);
          }}
        >
          <span className="auto-ring" aria-hidden="true">
            {autoplay ? (
              <svg width="10" height="10" viewBox="0 0 10 10" fill="currentColor">
                <rect x="1.5" y="1" width="2.4" height="8" rx="1" />
                <rect x="6.1" y="1" width="2.4" height="8" rx="1" />
              </svg>
            ) : (
              <svg width="10" height="10" viewBox="0 0 10 10" fill="currentColor">
                <path d="M2.2 1.2 L8.8 5 L2.2 8.8 Z" />
              </svg>
            )}
          </span>
          <span className="auto-lbl">AUTOPLAY</span>
        </button>
      </section>

      {/* ========================================================
          SECTION 2 — PINNED "WHAT'S INSIDE" (#inside)
         ======================================================== */}
      <section id="inside" ref={insideRef} aria-label="Inside the Toblerone triangular prism">
        <div className="pin">
          <img
            src="/src/assets/images/toblerone_matterhorn_dusk_1795524573740.jpg"
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="in-alpine-bg"
          />
          <div className="in-dark" ref={inDarkRef} aria-hidden="true" />
          <div className="in-frame" ref={inBackFrameRef}>
            <div className="in-num disp" ref={inNumRef} aria-hidden="true">
              {currentStepData.num}
            </div>
            <div id="inBar" ref={inBarRef} aria-hidden="true" />
          </div>
        </div>
      </section>

      {/* SEPARATE FIXED FRONT LAYER FOR SECTION 2 (z-index: 3, ABOVE WebGL canvas!) */}
      <div id="inFront" ref={inFrontRef}>
        <div className="in-frame" ref={inFrontFrameRef}>
          <h2
            className={`in-head disp ${hasLongStepWord ? 'long-word' : ''}`}
            ref={inHeadRef}
          >
            {stepHeadlineLines.map((line, i) => (
              <React.Fragment key={`${line}-${i}`}>
                {line}
                {i < stepHeadlineLines.length - 1 && <br />}
              </React.Fragment>
            ))}
          </h2>

          {/* Interactive 3D Chocolate Peak Peek Toggle & Swiss Heritage Trigger */}
          <div className="in-actions">
            <button
              type="button"
              className={`in-peek-btn ${manualPeek || INSIDE_STEPS[insideStep].peekPeaks ? 'on' : ''}`}
              onClick={() => setManualPeek((v) => !v)}
            >
              <Layers className="h-4 w-4" />
              <span>
                {manualPeek || INSIDE_STEPS[insideStep].peekPeaks
                  ? 'Peaks Revealed'
                  : 'Peek Inside Sleeve'}
              </span>
            </button>

            <button
              type="button"
              className={`in-heritage-btn ${heritageOpen ? 'on' : ''}`}
              aria-haspopup="dialog"
              aria-expanded={heritageOpen}
              onClick={() => setHeritageOpen(true)}
            >
              <BookOpen className="h-4 w-4" />
              <span>Swiss Heritage</span>
            </button>
          </div>

          {/* 4 Step Icons (clickable to jump to each step) */}
          <div className="in-icons" role="tablist" aria-label="Toblerone story steps">
            {[
              { icon: Mountain, label: 'Step 1: Swiss Craft Since 1908' },
              { icon: Hexagon, label: 'Step 2: Honey & Almond Nougat Nutrition' },
              { icon: Triangle, label: 'Step 3: 12 Iconic Chocolate Peaks' },
              { icon: Sparkles, label: 'Step 4: Selected Flavour Reveal' },
            ].map((item, idx) => {
              const Icon = item.icon;
              return (
                <button
                  key={idx}
                  type="button"
                  role="tab"
                  aria-selected={insideStep === idx}
                  aria-label={item.label}
                  className={`in-icon-btn ${insideStep === idx ? 'active' : ''}`}
                  onClick={() => scrollToInsideStep(idx)}
                >
                  <Icon className="h-6 w-6" strokeWidth={1.7} />
                </button>
              );
            })}
          </div>

          <p className="in-cap" ref={inCapRef}>
            {currentStepData.caption.map((line, i) => (
              <React.Fragment key={`${line}-${i}`}>
                {line}
                {i < currentStepData.caption.length - 1 && <br />}
              </React.Fragment>
            ))}
          </p>
        </div>

        {/* 20-Piece Outward Ingredient Storm (Real Macro Photography) */}
        <div className="storm-layer" aria-hidden="true">
          {STORM_SEEDS.map((seed, i) => {
            const bitIdx = seed.useActiveBit
              ? activeFlavObj.bitIndex
              : seed.useAltBit
                ? activeFlavObj.altBitIndex
                : seed.fallbackBit;
            const bgUrl = assets ? `url("${assets.bitDataUrls[bitIdx]}")` : undefined;
            return (
              <div
                key={i}
                ref={(el) => {
                  stormPieceRefs.current[i] = el;
                }}
                className="storm-piece"
                style={{ backgroundImage: bgUrl }}
              />
            );
          })}
        </div>
      </div>

      {/* ========================================================
          SECTION 3 — GRAB A PEAK / ALL 6 TOBLERONE PRODUCTS (#shop)
         ======================================================== */}
      <section
        id="shop"
        ref={shopRef}
        className={shopRevealed ? 'revealed' : ''}
        aria-label="Shop all six Toblerone flavours"
      >
        <div className="shop-head-row">
          <h2 className="shop-head disp">
            <span className="rev-line">
              <span>GRAB</span>
            </span>
            <span className="rev-line">
              <span>A PEAK</span>
            </span>
          </h2>
          <div className="shop-right-ctrl">
            <div className="size-switch" role="group" aria-label="Select Toblerone bar weight">
              <button
                type="button"
                className={`size-opt ${barSize === '100g' ? 'active' : ''}`}
                onClick={() => setBarSize('100g')}
              >
                100g Classic
              </button>
              <button
                type="button"
                className={`size-opt ${barSize === '360g' ? 'active' : ''}`}
                onClick={() => setBarSize('360g')}
              >
                360g Jumbo
              </button>
            </div>
            <p className="shop-cap">
              Six original Swiss recipes. Same iconic honey &amp; almond nougat prism crafted in Bern since 1908.
            </p>
          </div>
        </div>

        <div className="shop-filter-bar">
          <div
            className="shop-filter-tabs"
            role="tablist"
            aria-label="Filter Toblerone bars by category"
          >
            {SHOP_CATEGORIES.map((cat) => {
              const isSelected = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-controls="shop-product-grid"
                  className={`shop-filter-btn ${isSelected ? 'active' : ''}`}
                  onClick={() => handleSelectCategory(cat.id)}
                >
                  <span>{cat.label}</span>
                  <span className="shop-filter-count">{categoryCounts[cat.id]}</span>
                </button>
              );
            })}
          </div>
          <span className="shop-filter-meta" aria-live="polite">
            Showing {categoryCounts[selectedCategory]} of {TOBLERONE_FLAVOURS.length}{' '}
            {categoryCounts[selectedCategory] === 1 ? 'bar' : 'bars'}
          </span>
        </div>

        <div
          id="shop-product-grid"
          className={`shop-grid ${isFilteringShop ? 'is-filtering' : ''}`}
          ref={shopGridRef}
        >
          {filteredShopFlavours.map((flav, visibleIdx) => {
            const flavIdx = flav.index;
            const isLive = activeFlavour === flavIdx;
            const isExpanded = Boolean(expandedCards[flav.id]);
            const lightSurface = flav.id === 'white-chocolate' || flav.id === 'milk-chocolate';
            const displayPrice = barSize === '360g' ? flav.price360g : flav.price100g;
            const energyVal = flav.nutrition[0]?.value ?? '';
            const toggleExpanded = (e: React.MouseEvent) => {
              e.stopPropagation();
              setExpandedCards((prev) => ({
                ...prev,
                [flav.id]: !prev[flav.id],
              }));
              if (isLive) {
                animRef.current.cardTiltX = 0;
                animRef.current.cardTiltY = 0;
              }
            };

            return (
              <article
                key={`${flav.id}-${filterCycle}`}
                className={`card ${filterCycle > 0 ? 'card-filter-enter' : ''} ${isLive ? 'live' : ''} ${isExpanded ? 'expanded' : ''} ${lightSurface ? 'card-light-text-dark' : ''} ${flav.isDarkBg ? 'card-dark-tooltip' : ''}`}
                style={{
                  backgroundColor: flav.color,
                  transitionDelay: filterCycle === 0 && shopRevealed ? `${visibleIdx * 70}ms` : '0ms',
                  animationDelay: filterCycle > 0 ? `${visibleIdx * 45}ms` : undefined,
                }}
                onMouseMove={(e) => {
                  if (isExpanded || !window.matchMedia('(pointer: fine)').matches) return;
                  const rect = e.currentTarget.getBoundingClientRect();
                  const nx = (e.clientX - rect.left) / rect.width - 0.5;
                  const ny = (e.clientY - rect.top) / rect.height - 0.5;
                  e.currentTarget.classList.add('tilting');
                  e.currentTarget.style.transform = `translateY(-8px) rotateX(${(-ny * 12).toFixed(2)}deg) rotateY(${(nx * 12).toFixed(2)}deg)`;
                  e.currentTarget.style.boxShadow =
                    '0 24px 40px -18px rgba(40, 28, 18, 0.36)';
                  if (isLive) {
                    animRef.current.cardTiltX = nx * 2;
                    animRef.current.cardTiltY = ny * 2;
                  }
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.classList.remove('tilting');
                  e.currentTarget.style.transform = '';
                  e.currentTarget.style.boxShadow = '';
                  if (isLive) {
                    animRef.current.cardTiltX = 0;
                    animRef.current.cardTiltY = 0;
                    animRef.current.liveCardBarHover = false;
                  }
                }}
                onPointerDown={(e) => {
                  if (isExpanded) return;
                  e.currentTarget.style.transform = 'scale(0.97)';
                }}
                onPointerUp={(e) => {
                  if (isExpanded) return;
                  e.currentTarget.style.transform = '';
                }}
                onClick={() => {
                  if (isExpanded) return;
                  if (isLive) {
                    animRef.current.pokeStart = performance.now();
                    animRef.current.pokeActive = true;
                  } else {
                    setPokingCard(flavIdx);
                    window.setTimeout(() => setPokingCard(null), 520);
                  }
                }}
              >
                <div className="card-stage">
                  <h3 className="card-name disp">
                    {flav.lines[0]}
                    <br />
                    {flav.lines[1]}
                  </h3>

                  <div
                    ref={(el) => {
                      cardPkRefs.current[flavIdx] = el;
                    }}
                    className="pk-zone"
                    tabIndex={0}
                    aria-label={`${flav.name} ${barSize} bar — ${flav.cocoaPct}`}
                    onMouseEnter={() => {
                      if (isLive) animRef.current.liveCardBarHover = true;
                    }}
                    onMouseLeave={() => {
                      if (isLive) animRef.current.liveCardBarHover = false;
                    }}
                    onFocus={() => {
                      if (isLive) animRef.current.liveCardBarHover = true;
                    }}
                    onBlur={() => {
                      if (isLive) animRef.current.liveCardBarHover = false;
                    }}
                  >
                    <div
                      className={`pk ${pokingCard === flavIdx ? 'poking' : ''}`}
                      style={{
                        backgroundImage: cardPreviews[flavIdx]
                          ? `url("${cardPreviews[flavIdx]}")`
                          : undefined,
                      }}
                    />
                    <span className="pk-tooltip" role="tooltip">
                      <span className="pk-tooltip-tri" aria-hidden="true">▲</span>
                      <span>{flav.cocoaPct}</span>
                    </span>
                  </div>

                  <div className="card-foot-left">
                    <span className="card-meta">
                      {barSize.toUpperCase()} · ${displayPrice.toFixed(2)}
                    </span>
                    <button
                      type="button"
                      className="card-details-btn"
                      aria-expanded={isExpanded}
                      aria-controls={`card-details-${flav.id}`}
                      onClick={toggleExpanded}
                    >
                      <span>{isExpanded ? 'Hide Details' : 'View Details'}</span>
                      <ChevronDown strokeWidth={2.3} />
                    </button>
                  </div>

                  <button
                    type="button"
                    className="card-add"
                    aria-label={`Add a ${barSize} bar of ${flav.name} to the bag`}
                    onClick={(e) => handleAddSingleBar(flavIdx, e)}
                  >
                    <Plus className="h-5 w-5" strokeWidth={2.4} />
                  </button>
                </div>

                {/* Expandable Ingredients & Allergen Specification Panel */}
                <div
                  id={`card-details-${flav.id}`}
                  className="card-details-wrap"
                  aria-hidden={!isExpanded}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="card-details-inner">
                    <div className="card-details-panel">
                      <div className="card-details-specs">
                        {flav.cocoaPct} · {energyVal} / 100g
                      </div>

                      <EnergyBreakdownBar
                        flavourId={flav.id}
                        nutrition={flav.nutrition}
                        expanded={isExpanded}
                        prefersReducedMotion={prefersReducedMotion}
                      />

                      <div className="card-details-block">
                        <span className="card-details-label">Ingredients</span>
                        <p className="card-details-copy">{flav.ingredients}</p>
                      </div>

                      <div className="card-details-block">
                        <span className="card-details-label">Allergens</span>
                        <p className="card-details-allergens">
                          Contains: {flav.allergens.join(' · ')}
                        </p>
                        <p className="card-details-trace">{flav.mayContain}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* ========================================================
          SECTION 4 — BUILD YOUR 3 PACK (#range)
         ======================================================== */}
      <section
        id="range"
        ref={rangeRef}
        className={rangeRevealed ? 'revealed' : ''}
        aria-label="Build your custom 3-pack Toblerone bundle"
      >
        <div className="range-grid">
          {/* Left: Headline, All 6 Flavour Thumbnails, Buy CTA */}
          <div>
            <h2 className="range-head disp">
              <span className="rev-line">
                <span>BUILD YOUR</span>
              </span>
              <span className="rev-line">
                <span>
                  <span className="range-box3">3</span> PACK &amp;
                </span>
              </span>
              <span className="rev-line">
                <span>SAVE ${PACK_SAVINGS.toFixed(2)}</span>
              </span>
            </h2>

            <p className="range-sub">
              Mix any three 100g Swiss triangular bars · Cold-packed direct from Bern
            </p>

            <div className="thumbs">
              {TOBLERONE_FLAVOURS.map((flav, idx) => {
                const countInPack = packSlots.filter((s) => s === idx).length;
                return (
                  <button
                    key={flav.id}
                    type="button"
                    className="thumb-btn"
                    onClick={() => handlePickThumbnail(idx)}
                    aria-label={`Add ${flav.name} to your 3-pack`}
                  >
                    <div
                      className="thumb-sq"
                      style={{ backgroundColor: flav.color }}
                    >
                      <div
                        className="thumb-bar"
                        style={{
                          backgroundImage: cardPreviews[idx]
                            ? `url("${cardPreviews[idx]}")`
                            : undefined,
                        }}
                      />
                    </div>
                    <span className="thumb-name">
                      {flav.lines[0]}
                      <br />
                      {flav.lines[1]}
                    </span>
                    <span className={`thumb-ring ${countInPack > 0 ? 'has' : ''}`}>
                      {countInPack === 1 ? (
                        <Check className="h-3.5 w-3.5" strokeWidth={2.6} />
                      ) : countInPack > 1 ? (
                        countInPack
                      ) : (
                        ''
                      )}
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              id="buy"
              type="button"
              className={packJustAdded ? 'added' : ''}
              disabled={remainingToPick > 0 && !packJustAdded}
              onClick={handleBuyPack}
            >
              {packJustAdded ? (
                <>
                  <Check className="h-4 w-4" strokeWidth={2.6} />
                  <span>Added to bag</span>
                </>
              ) : remainingToPick > 0 ? (
                <span>
                  Pick {remainingToPick} more
                </span>
              ) : (
                <>
                  <span>Add 3-Pack to bag</span>
                  <span className="buy-price">${PACK_PRICE.toFixed(2)}</span>
                </>
              )}
            </button>
          </div>

          {/* Right: Glowing Triangular 3-Slot Stage */}
          <div className="glow-stage">
            <div
              key={glowPulseKey}
              className="glow-circle pulse"
              style={{ ['--g' as string]: glowColor }}
              aria-hidden="true"
            />
            {[0, 1, 2].map((slotIdx) => {
              const fi = packSlots[slotIdx];
              const isFilled = fi !== null;
              return (
                <div
                  key={slotIdx}
                  className={`slot slot-${slotIdx} ${isFilled ? 'filled' : ''}`}
                >
                  {isFilled && (
                    <div
                      ref={(el) => {
                        slotBarRefs.current[slotIdx] = el;
                      }}
                      className="slot-bar"
                      style={{
                        backgroundImage: cardPreviews[fi]
                          ? `url("${cardPreviews[fi]}")`
                          : undefined,
                      }}
                      aria-label={TOBLERONE_FLAVOURS[fi].name}
                    />
                  )}
                  <button
                    type="button"
                    className="slot-x"
                    aria-label={
                      isFilled
                        ? `Remove ${TOBLERONE_FLAVOURS[fi].name} from slot ${slotIdx + 1}`
                        : `Empty slot ${slotIdx + 1}`
                    }
                    onClick={() => {
                      if (isFilled) handleRemoveSlot(slotIdx);
                    }}
                  >
                    <X className="h-4 w-4" strokeWidth={2.3} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <footer className="range-footer">
          <span>TOBLERONE OF SWITZERLAND · MONDELĒZ BERN · EST. 1908</span>
          <div className="range-footer-links">
            <button type="button" className="range-footer-link" onClick={() => scrollToSection('flavors')}>
              Flavors
            </button>
            <button type="button" className="range-footer-link" onClick={() => scrollToSection('inside')}>
              Swiss Craft
            </button>
            <button type="button" className="range-footer-link" onClick={() => scrollToSection('shop')}>
              Shop Bars
            </button>
            <button type="button" className="range-footer-link" onClick={() => setCartOpen(true)}>
              Shopping Bag ({totalCartItems})
            </button>
            <button type="button" className="range-footer-link" onClick={() => setReserveOpen(true)}>
              Bern Reserve
            </button>
          </div>
          <span>COCOA LIFE · 100% SUSTAINABLY SOURCED</span>
        </footer>
      </section>

      {/* INTERACTIVE CART DRAWER & FIRST DIBS RESERVE MODAL */}
      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cartItems}
        cardPreviews={cardPreviews}
        onUpdateQty={handleCartQty}
        onRemove={handleCartRemove}
        onClear={() => setCartItems([])}
      />

      <ReserveModal
        open={reserveOpen}
        onClose={() => setReserveOpen(false)}
      />

      <SwissHeritageOverlay
        open={heritageOpen}
        onClose={() => setHeritageOpen(false)}
        activeFlavourName={activeFlavObj.name}
        activeFlavourColor={activeFlavObj.color}
      />
    </>
  );
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
