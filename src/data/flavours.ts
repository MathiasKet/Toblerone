export interface NutritionRow {
  label: string;
  value: string;
  bold?: boolean;
}

export type ShopCategory = 'all' | 'classic' | 'dark' | 'limited';

export interface ShopCategoryOption {
  id: ShopCategory;
  label: string;
}

export const SHOP_CATEGORIES: ShopCategoryOption[] = [
  { id: 'all', label: 'All' },
  { id: 'classic', label: 'Classic' },
  { id: 'dark', label: 'Dark' },
  { id: 'limited', label: 'Limited Edition' },
];

export interface TobleroneFlavour {
  id: string;
  index: number;
  category: Exclude<ShopCategory, 'all'>;
  name: string;
  lines: [string, string];
  subtitle: string;
  /** Hero / Section 2 / Shop Card authentic Swiss background colour */
  color: string;
  /** Original Toblerone carton cardstock primary colour */
  boxColor: string;
  /** Original Toblerone carton shaded fold colour */
  boxDeep: string;
  /** Matterhorn mountain foil / ink colour on original packaging */
  mountainColor: string;
  /** Subtitle / small metadata ink on the box face */
  boxTextColor: string;
  /** Classic crimson TOBLERONE red & metallic gold outline */
  logoRed: string;
  logoGold: string;
  /** Inner sculpted 3D chocolate peak colour */
  chocColor: string;
  chocHighlight: string;
  /** Dark background flag for adaptive WCAG AA contrast across hero & nav */
  isDarkBg: boolean;
  /** Dark carton surface flag for internal packaging contrast */
  isDarkBox: boolean;
  /** Photorealistic macro ingredient sprite index (0..7) */
  bitIndex: number;
  /** Secondary macro ingredient sprite index for storm variety */
  altBitIndex: number;
  tagline: string;
  cocoaPct: string;
  caloriesPer4: string;
  weight: string;
  price100g: number;
  price360g: number;
  ingredients: string;
  allergens: string[];
  mayContain: string;
  nutrition: NutritionRow[];
  barcodeSeed: number;
  barcodeNumber: string;
}

export const TOBLERONE_FLAVOURS: TobleroneFlavour[] = [
  {
    id: 'milk-chocolate',
    index: 0,
    category: 'classic',
    name: 'MILK CHOCOLATE',
    lines: ['MILK', 'CHOCOLATE'],
    subtitle: 'SWISS MILK CHOCOLATE WITH HONEY & ALMOND NOUGAT',
    color: '#EAC040',
    boxColor: '#F3CB48',
    boxDeep: '#D7A928',
    mountainColor: '#9C6D18',
    boxTextColor: '#3B2511',
    logoRed: '#C81E24',
    logoGold: '#F5D66B',
    chocColor: '#56311B',
    chocHighlight: '#7A492C',
    isDarkBg: false,
    isDarkBox: false,
    bitIndex: 0, // Golden honey splash
    altBitIndex: 3, // Milk chocolate peak
    tagline: 'Original Swiss milk chocolate with golden alpine honey & almond nougat.',
    cocoaPct: '28% COCOA',
    caloriesPer4: '180',
    weight: '100 G',
    price100g: 4.5,
    price360g: 11.95,
    ingredients:
      'Sugar, whole milk powder, cocoa butter, cocoa mass, honey (3%), milk fat, almonds (1.6%), soya lecithin, egg white, vanillin.',
    allergens: ['Milk', 'Almonds (Tree Nuts)', 'Soya', 'Egg'],
    mayContain: 'May contain traces of hazelnuts and other tree nuts. Suitable for vegetarians.',
    nutrition: [
      { label: 'Energy', value: '528 kcal', bold: true },
      { label: 'Honey Nougat', value: '10%', bold: true },
      { label: 'Total Fat', value: '29 g' },
      { label: 'Carbohydrate', value: '60 g' },
      { label: 'Sugars', value: '59 g' },
      { label: 'Protein', value: '5.6 g' },
      { label: 'Salt', value: '0.12 g' },
    ],
    barcodeSeed: 1908,
    barcodeNumber: '7 614500 010013',
  },
  {
    id: 'dark-chocolate',
    index: 1,
    category: 'dark',
    name: 'DARK CHOCOLATE',
    lines: ['DARK', 'CHOCOLATE'],
    subtitle: 'SWISS DARK CHOCOLATE WITH HONEY & ALMOND NOUGAT',
    color: '#212224',
    boxColor: '#1E1F22',
    boxDeep: '#101113',
    mountainColor: '#D6AA44',
    boxTextColor: '#EBD7A0',
    logoRed: '#CE2128',
    logoGold: '#E8BF52',
    chocColor: '#27150E',
    chocHighlight: '#422518',
    isDarkBg: true,
    isDarkBox: true,
    bitIndex: 7, // Roasted cocoa beans & 50% dark peak
    altBitIndex: 1, // Roasted almonds
    tagline: 'Intense 50% Swiss dark chocolate balanced by crisp honey & almond nougat.',
    cocoaPct: '50% COCOA',
    caloriesPer4: '170',
    weight: '100 G',
    price100g: 4.75,
    price360g: 12.5,
    ingredients:
      'Cocoa mass, sugar, milk fat, honey (3%), almonds (1.6%), cocoa butter, soya lecithin, egg white. Cocoa solids: 50% minimum.',
    allergens: ['Milk Fat', 'Almonds (Tree Nuts)', 'Soya', 'Egg'],
    mayContain: 'May contain milk solids and other tree nuts. 50% minimum cocoa solids.',
    nutrition: [
      { label: 'Energy', value: '514 kcal', bold: true },
      { label: 'Cocoa Solids', value: '50%', bold: true },
      { label: 'Total Fat', value: '29 g' },
      { label: 'Carbohydrate', value: '52 g' },
      { label: 'Sugars', value: '48 g' },
      { label: 'Protein', value: '6.1 g' },
      { label: 'Salt', value: '0.04 g' },
    ],
    barcodeSeed: 6190,
    barcodeNumber: '7 614500 010310',
  },
  {
    id: 'white-chocolate',
    index: 2,
    category: 'classic',
    name: 'WHITE CHOCOLATE',
    lines: ['WHITE', 'CHOCOLATE'],
    subtitle: 'SWISS WHITE CHOCOLATE WITH HONEY & ALMOND NOUGAT',
    color: '#DDDCD6',
    boxColor: '#F3F1EB',
    boxDeep: '#D6D3CA',
    mountainColor: '#B59B56',
    boxTextColor: '#4A3820',
    logoRed: '#C81E24',
    logoGold: '#DFB64C',
    chocColor: '#F0E4C8',
    chocHighlight: '#FFF8E8',
    isDarkBg: false,
    isDarkBox: false,
    bitIndex: 2, // Creamy white almond nougat
    altBitIndex: 0, // Golden honey splash
    tagline: 'Snow-white Swiss cocoa butter folded with golden honey & toasted almonds.',
    cocoaPct: '26% BUTTER',
    caloriesPer4: '185',
    weight: '100 G',
    price100g: 4.5,
    price360g: 11.95,
    ingredients:
      'Sugar, whole milk powder, cocoa butter, honey (3%), almonds (1.6%), soya lecithin, egg white, natural Madagascar vanilla flavouring.',
    allergens: ['Milk', 'Almonds (Tree Nuts)', 'Soya', 'Egg'],
    mayContain: 'May contain traces of hazelnuts and other tree nuts. Suitable for vegetarians.',
    nutrition: [
      { label: 'Energy', value: '536 kcal', bold: true },
      { label: 'Cocoa Butter', value: '26%', bold: true },
      { label: 'Total Fat', value: '30 g' },
      { label: 'Carbohydrate', value: '62 g' },
      { label: 'Sugars', value: '61 g' },
      { label: 'Protein', value: '5.4 g' },
      { label: 'Salt', value: '0.18 g' },
    ],
    barcodeSeed: 4077,
    barcodeNumber: '7 614500 010211',
  },
  {
    id: 'fruit-and-nut',
    index: 3,
    category: 'classic',
    name: 'FRUIT & NUT',
    lines: ['FRUIT', '& NUT'],
    subtitle: 'SWISS MILK CHOCOLATE WITH RAISINS, HONEY & ALMONDS',
    color: '#6D1D51',
    boxColor: '#771E57',
    boxDeep: '#4E1038',
    mountainColor: '#E1B54A',
    boxTextColor: '#F5E3B3',
    logoRed: '#D4222B',
    logoGold: '#F2CA5E',
    chocColor: '#522D1A',
    chocHighlight: '#76442A',
    isDarkBg: true,
    isDarkBox: true,
    bitIndex: 6, // Plump purple raisins
    altBitIndex: 2, // Honey nougat
    tagline: 'Sun-ripened California raisins & toasted almonds inside classic Swiss milk peaks.',
    cocoaPct: '28% COCOA',
    caloriesPer4: '170',
    weight: '100 G',
    price100g: 4.75,
    price360g: 12.5,
    ingredients:
      'Sugar, raisins (12%), whole milk powder, cocoa butter, cocoa mass, honey (3%), almonds (1.6%), milk fat, soya lecithin, egg white.',
    allergens: ['Milk', 'Almonds (Tree Nuts)', 'Soya', 'Egg'],
    mayContain: 'Contains sulphites naturally occurring in raisins. May contain other tree nuts.',
    nutrition: [
      { label: 'Energy', value: '502 kcal', bold: true },
      { label: 'Sun Raisins', value: '12%', bold: true },
      { label: 'Total Fat', value: '25 g' },
      { label: 'Carbohydrate', value: '63 g' },
      { label: 'Sugars', value: '59 g' },
      { label: 'Protein', value: '5.1 g' },
      { label: 'Salt', value: '0.12 g' },
    ],
    barcodeSeed: 5119,
    barcodeNumber: '7 614500 010532',
  },
  {
    id: 'crunchy-almond',
    index: 4,
    category: 'limited',
    name: 'CRUNCHY ALMOND',
    lines: ['CRUNCHY', 'ALMOND'],
    subtitle: 'SWISS MILK CHOCOLATE WITH SALTED CARAMELISED ALMONDS',
    color: '#1E8D96',
    boxColor: '#21A4AE',
    boxDeep: '#127179',
    mountainColor: '#F0C95A',
    boxTextColor: '#FAF0CA',
    logoRed: '#CE2128',
    logoGold: '#F3CE63',
    chocColor: '#5D351E',
    chocHighlight: '#834F30',
    isDarkBg: true,
    isDarkBox: true,
    bitIndex: 4, // Salted caramelised almonds
    altBitIndex: 1, // Whole roasted almonds
    tagline: 'Salted caramelised California almonds & crispy golden honey nougat.',
    cocoaPct: '28% COCOA',
    caloriesPer4: '185',
    weight: '100 G',
    price100g: 4.75,
    price360g: 12.5,
    ingredients:
      'Sugar, salted caramelised almonds (14%), whole milk powder, cocoa butter, cocoa mass, honey (3%), milk fat, sea salt, soya lecithin.',
    allergens: ['Almonds (Tree Nuts)', 'Milk', 'Soya', 'Egg White'],
    mayContain: 'Higher tree nut content (14% salted caramelised almonds). May contain hazelnuts.',
    nutrition: [
      { label: 'Energy', value: '535 kcal', bold: true },
      { label: 'Salted Almonds', value: '14%', bold: true },
      { label: 'Total Fat', value: '30 g' },
      { label: 'Carbohydrate', value: '58 g' },
      { label: 'Sugars', value: '56 g' },
      { label: 'Protein', value: '6.4 g' },
      { label: 'Salt', value: '0.45 g' },
    ],
    barcodeSeed: 2012,
    barcodeNumber: '7 614500 010426',
  },
  {
    id: 'orange-twist',
    index: 5,
    category: 'limited',
    name: 'ORANGE TWIST',
    lines: ['ORANGE', 'TWIST'],
    subtitle: 'SWISS CHOCOLATE WITH GINGERY CANDIED ORANGE PEEL',
    color: '#DF6E19',
    boxColor: '#F0781D',
    boxDeep: '#BC520B',
    mountainColor: '#F6D164',
    boxTextColor: '#FFF3D1',
    logoRed: '#BD1C23',
    logoGold: '#F7D269',
    chocColor: '#462514',
    chocHighlight: '#693B22',
    isDarkBg: false,
    isDarkBox: false,
    bitIndex: 5, // Candied orange peel & ginger
    altBitIndex: 3, // Chocolate peak
    tagline: 'Bright Seville candied orange peel & warm ginger in Swiss chocolate peaks.',
    cocoaPct: '34% COCOA',
    caloriesPer4: '175',
    weight: '100 G',
    price100g: 4.75,
    price360g: 12.5,
    ingredients:
      'Sugar, cocoa mass, candied orange peel (9%), whole milk powder, cocoa butter, honey (3%), almonds, crystallised ginger, orange oil.',
    allergens: ['Milk', 'Almonds (Tree Nuts)', 'Soya', 'Egg'],
    mayContain: 'Contains natural citrus oils & crystallised ginger. May contain other tree nuts.',
    nutrition: [
      { label: 'Energy', value: '518 kcal', bold: true },
      { label: 'Candied Peel', value: '9%', bold: true },
      { label: 'Total Fat', value: '27 g' },
      { label: 'Carbohydrate', value: '62 g' },
      { label: 'Sugars', value: '57 g' },
      { label: 'Protein', value: '5.2 g' },
      { label: 'Salt', value: '0.11 g' },
    ],
    barcodeSeed: 3045,
    barcodeNumber: '7 614500 010891',
  },
];

export interface InsideStep {
  num: string;
  headline: string[];
  caption: string[];
  /** Target Y rotation in degrees for the equilateral triangular prism (faces at 0°, 120°, 240°) */
  angle: number;
  /** Whether the inner 3D chocolate peaks emerge from the sleeve on this step */
  peekPeaks: boolean;
}

export const INSIDE_STEPS: InsideStep[] = [
  {
    num: '01',
    headline: ['SWISS CRAFT,', 'SINCE 1908'],
    caption: ['BORN IN BERN BY THEODOR TOBLER.', 'THE ORIGINAL TRIANGULAR PRISM.'],
    angle: 0,
    peekPeaks: false,
  },
  {
    num: '02',
    headline: ['HONEY &', 'NOUGAT'],
    caption: ['REAL ALPINE HONEY & ALMONDS.', 'EVERY INGREDIENT ON THE BACK.'],
    angle: 120,
    peekPeaks: false,
  },
  {
    num: '03',
    headline: ['12 ICONIC', 'PEAKS'],
    caption: ['PUSH THE PEAK INWARD TO SNAP.', 'SOLID SWISS CHOCOLATE INSIDE.'],
    angle: 240,
    peekPeaks: true,
  },
  {
    num: '04',
    headline: [], // Dynamically filled with active flavour name
    caption: ['100G ORIGINAL SWISS PRISM.', 'CRAFTED IN SWITZERLAND.'],
    angle: 720,
    peekPeaks: false,
  },
];

export const PACK_PRICE = 11.25;
export const PACK_SAVINGS = 2.5;
