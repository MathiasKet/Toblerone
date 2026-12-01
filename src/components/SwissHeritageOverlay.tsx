import React, { useEffect } from 'react';
import { X, Mountain } from 'lucide-react';

interface SwissHeritageOverlayProps {
  open: boolean;
  onClose: () => void;
  activeFlavourName: string;
  activeFlavourColor: string;
}

const HERITAGE_CHAPTERS = [
  {
    num: '01',
    year: '1908 · BERN',
    title: 'TOBLER + TORRONE',
    body: 'Crafted in Bern by chocolatier Theodor Tobler and his cousin Emil Baumann. The name blends the family surname with torrone—Italian honey and almond nougat—cast into an unmistakable triangular prism patented in 1909.',
  },
  {
    num: '02',
    year: '4,478 M · ALPS',
    title: 'THE PEAK & THE HIDDEN BEAR',
    body: 'Its silhouette honours the iconic alpine profile of the Matterhorn. Look closely within the mountain illustration on every carton and a rearing bear appears in the negative space—a tribute to Bern, Switzerland’s City of Bears.',
  },
  {
    num: '03',
    year: '12 PEAKS · 100G',
    title: 'DESIGNED TO SNAP INWARD',
    body: 'Each classic prism is moulded into twelve triangular peaks engineered to break cleanly when pushed inward toward the bar, releasing the rich aroma of Swiss chocolate, golden alpine honey, and toasted almond nougat.',
  },
];

export const SwissHeritageOverlay: React.FC<SwissHeritageOverlayProps> = ({
  open,
  onClose,
  activeFlavourName,
  activeFlavourColor,
}) => {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  return (
    <div
      className={`heritage-backdrop ${open ? 'open' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="heritage-title"
      aria-hidden={!open}
      onClick={onClose}
    >
      <div
        className="heritage-sheet"
        style={{ ['--heritage-accent' as string]: activeFlavourColor }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Subtle Matterhorn silhouette wash matching #inside */}
        <img
          src="/src/assets/images/toblerone_matterhorn_dusk_1795524573740.jpg"
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="heritage-bg-photo"
        />
        <div className="heritage-accent-glow" aria-hidden="true" />
        <div className="heritage-watermark disp" aria-hidden="true">
          1908
        </div>

        <div className="heritage-content">
          <div className="heritage-top">
            <div className="heritage-kicker">
              <Mountain className="h-3.5 w-3.5" strokeWidth={1.9} />
              <span>SWISS HERITAGE · BERN SINCE 1908</span>
            </div>
            <button
              type="button"
              className="heritage-close"
              onClick={onClose}
              aria-label="Close Swiss Heritage overlay"
            >
              <X className="h-4 w-4" strokeWidth={2.2} />
            </button>
          </div>

          <h2 id="heritage-title" className="heritage-title disp">
            THE STORY OF
            <br />
            THE PEAKS
          </h2>

          <p className="heritage-lead">
            Why one triangular bar has stood apart on Swiss and global shelves for over a century—from Bern’s cobbled workshops to every golden peak of {activeFlavourName.toLowerCase()}.
          </p>

          <div className="heritage-chapters">
            {HERITAGE_CHAPTERS.map((ch) => (
              <article key={ch.num} className="heritage-chapter">
                <div className="heritage-chapter-head">
                  <span className="heritage-chapter-num disp">{ch.num}</span>
                  <span className="heritage-chapter-year">{ch.year}</span>
                </div>
                <h3 className="heritage-chapter-title disp">{ch.title}</h3>
                <p className="heritage-chapter-body">{ch.body}</p>
              </article>
            ))}
          </div>

          <div className="heritage-foot">
            <span className="heritage-coords">46°56′53″N · 7°26′51″E · SWITZERLAND</span>
            <button type="button" className="heritage-return" onClick={onClose}>
              Return to Inside
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
