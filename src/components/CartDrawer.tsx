import React, { useState } from 'react';
import { X, Plus, Minus, Trash2, CheckCircle2, ShoppingBag } from 'lucide-react';
import { PACK_PRICE, PACK_SAVINGS, TOBLERONE_FLAVOURS } from '../data/flavours';

export interface CartItem {
  id: string;
  kind: 'single' | 'pack3';
  flavourIndex?: number;
  packFlavours?: number[];
  title: string;
  subtitle: string;
  unitPrice: number;
  qty: number;
}

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  items: CartItem[];
  cardPreviews: string[];
  onUpdateQty: (id: string, delta: number) => void;
  onRemove: (id: string) => void;
  onClear: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  onClose,
  items,
  cardPreviews,
  onUpdateQty,
  onRemove,
  onClear,
}) => {
  const [orderPlaced, setOrderPlaced] = useState<string | null>(null);

  if (!open) return null;

  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.qty, 0);
  const packCount = items
    .filter((item) => item.kind === 'pack3')
    .reduce((sum, item) => sum + item.qty, 0);
  const totalSavings = packCount * PACK_SAVINGS;
  const shipping = subtotal >= 25 || subtotal === 0 ? 0 : 4.95;
  const total = subtotal + shipping;

  const handleCheckout = () => {
    const orderNum = `CH-${Math.floor(10400 + Math.random() * 89000)}`;
    setOrderPlaced(orderNum);
    onClear();
  };

  const handleClose = () => {
    setOrderPlaced(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[120] flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Toblerone shopping bag"
    >
      <div
        className="absolute inset-0 bg-black/55 transition-opacity"
        onClick={handleClose}
      />
      <aside className="relative z-10 flex h-full w-full max-w-[430px] flex-col bg-[#F5EFE6] text-[#1C1714] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-black/10 px-6 py-5">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-[#C8232C]" />
            <h2 className="disp text-xl tracking-tight text-[#1C1714]">YOUR BAG</h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close bag"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-black/15 text-[#1C1714] transition-colors hover:bg-black/5 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {orderPlaced ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <CheckCircle2 className="mb-4 h-12 w-12 text-[#2F855A]" />
              <h3 className="disp text-2xl text-[#1C1714]">ORDER CONFIRMED</h3>
              <p className="mt-2 font-mono text-xs uppercase tracking-widest text-black/60">
                REFERENCE {orderPlaced}
              </p>
              <p className="mt-4 max-w-xs text-sm leading-relaxed text-black/75">
                Your Swiss triangular bars are queued for cold-packed dispatch from Bern.
              </p>
              <img
                src="/src/assets/images/toblerone_swiss_atelier_1795524575507.jpg"
                alt="Original Toblerone Swiss chocolate collection on marble"
                referrerPolicy="no-referrer"
                className="mt-6 h-40 w-full rounded-xl object-cover shadow-md"
              />
              <button
                type="button"
                onClick={handleClose}
                className="mt-6 w-full rounded-full bg-[#1C1714] py-3.5 text-sm font-bold text-[#F5EFE6] transition-transform hover:scale-[1.01] cursor-pointer"
              >
                Continue Exploring
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-black/5">
                <ShoppingBag className="h-6 w-6 text-black/40" />
              </div>
              <p className="disp text-lg text-[#1C1714]">YOUR BAG IS EMPTY</p>
              <p className="mt-2 max-w-[260px] text-sm text-black/60">
                Add single 100g triangular bars from the shop or build a custom 3-pack to save ${PACK_SAVINGS.toFixed(2)}.
              </p>
              <button
                type="button"
                onClick={handleClose}
                className="mt-6 rounded-full bg-[#1C1714] px-6 py-3 text-xs font-bold uppercase tracking-wider text-[#F5EFE6] cursor-pointer"
              >
                Browse Flavours
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {items.map((item) => {
                const bg =
                  item.kind === 'single' && item.flavourIndex !== undefined
                    ? TOBLERONE_FLAVOURS[item.flavourIndex].color
                    : '#1C1A1F';
                return (
                  <div
                    key={item.id}
                    className="flex items-center gap-4 rounded-2xl bg-white/80 p-3.5 shadow-sm"
                  >
                    {/* Visual preview */}
                    <div
                      className="flex h-20 w-16 shrink-0 items-center justify-center rounded-xl p-1.5"
                      style={{ backgroundColor: bg }}
                    >
                      {item.kind === 'single' && item.flavourIndex !== undefined ? (
                        <img
                          src={cardPreviews[item.flavourIndex]}
                          alt={item.title}
                          className="h-full w-auto object-contain drop-shadow"
                        />
                      ) : (
                        <div className="flex items-end justify-center -space-x-2">
                          {(item.packFlavours || [0, 1, 2]).map((fi, i) => (
                            <img
                              key={i}
                              src={cardPreviews[fi]}
                              alt={TOBLERONE_FLAVOURS[fi].name}
                              className="h-14 w-auto object-contain drop-shadow"
                            />
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Details */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="truncate text-sm font-bold text-[#1C1714]">
                          {item.title}
                        </p>
                        <button
                          type="button"
                          onClick={() => onRemove(item.id)}
                          aria-label={`Remove ${item.title}`}
                          className="text-black/35 transition-colors hover:text-[#C8232C] cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <p className="mt-0.5 truncate font-mono text-[11px] text-black/55">
                        {item.subtitle}
                      </p>
                      <div className="mt-2.5 flex items-center justify-between">
                        <div className="flex items-center gap-2 rounded-full border border-black/15 bg-[#F5EFE6] px-1.5 py-0.5">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.id, -1)}
                            aria-label="Decrease quantity"
                            className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-black/10 cursor-pointer"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="min-w-[18px] text-center font-mono text-xs font-medium tabular-nums">
                            {item.qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.id, 1)}
                            aria-label="Increase quantity"
                            className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-black/10 cursor-pointer"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                        <span className="font-mono text-sm font-medium tabular-nums text-[#1C1714]">
                          ${(item.unitPrice * item.qty).toFixed(2)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer Totals */}
        {!orderPlaced && items.length > 0 && (
          <div className="border-t border-black/10 bg-white/70 px-6 py-5">
            <div className="space-y-1.5 font-mono text-xs text-black/70">
              <div className="flex justify-between">
                <span>SUBTOTAL</span>
                <span className="tabular-nums">${subtotal.toFixed(2)}</span>
              </div>
              {totalSavings > 0 && (
                <div className="flex justify-between text-[#2F855A]">
                  <span>3-PACK BUNDLE SAVINGS</span>
                  <span className="tabular-nums">−${totalSavings.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>ALPINE COLD SHIPPING</span>
                <span className="tabular-nums">
                  {shipping === 0 ? 'FREE' : `$${shipping.toFixed(2)}`}
                </span>
              </div>
              <div className="flex justify-between border-t border-black/10 pt-2.5 text-sm font-semibold text-[#1C1714]">
                <span>TOTAL</span>
                <span className="tabular-nums">${total.toFixed(2)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleCheckout}
              className="mt-4 w-full rounded-full bg-[#1C1714] py-3.5 text-sm font-bold text-[#F5EFE6] transition-transform hover:scale-[1.01] active:scale-[0.99] cursor-pointer"
            >
              Checkout · ${total.toFixed(2)}
            </button>
            <p className="mt-2.5 text-center font-mono text-[10px] uppercase tracking-wider text-black/45">
              Free insulated shipping over $25 · 3-Pack always ${PACK_PRICE.toFixed(2)}
            </p>
          </div>
        )}
      </aside>
    </div>
  );
};
