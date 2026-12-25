// ============================================================================
// Eldervale Expedition — Nordic Forged SVG Icon System (Phase 1: Gear, Rings, Tools)
// Unified 32x32 vector grammar + Locked 8-Tier Material Color Palette
// ============================================================================
window.Eldervale = window.Eldervale || {};

(function (DH) {
  // Locked 8-Tier Material Palette (primary, highlight, shadow, accent)
  const TIER_PALETTE = {
    1: { p: '#C87A4B', h: '#E8A87C', s: '#7A4322', a: '#E0B262' }, // T1 Copper / Ashwood / Linen
    2: { p: '#8E9EAD', h: '#C2CFD9', s: '#4E5B68', a: '#94A3B8' }, // T2 Iron / Frostpine
    3: { p: '#CBD5E1', h: '#F1F5F9', s: '#64748B', a: '#93C5FD' }, // T3 Steel / Redoak
    4: { p: '#4A90D9', h: '#8CC4FF', s: '#1E4678', a: '#7AD4F0' }, // T4 Cobalt / Ironbark
    5: { p: '#38BDF8', h: '#A5F3FC', s: '#0E5B7A', a: '#E0F2FE' }, // T5 Mythril / Crimsonwood
    6: { p: '#E0A948', h: '#FCE196', s: '#855814', a: '#FDE68A' }, // T6 Orichalcum / Gloomwood
    7: { p: '#A78BFA', h: '#DDD6FE', s: '#5B21B6', a: '#C4B5FD' }, // T7 Starsteel / Ancientwood
    8: { p: '#F43F5E', h: '#FDA4AF', s: '#881337', a: '#7AD4F0' }, // T8 Aetherium / Worldtree
  };

  const RING_GEMS = {
    ring_crit:    { gem: '#F43F5E', hi: '#FDA4AF' },
    ring_wealth:  { gem: '#F59E0B', hi: '#FDE68A' },
    ring_gather:  { gem: '#10B981', hi: '#6EE7B7' },
    ring_artisan: { gem: '#38BDF8', hi: '#BAE6FD' },
    ring_ward:    { gem: '#A855F7', hi: '#E9D5FF' },
  };

  const OUT = '#0D131A'; // Unified forged-iron outline
  const WOOD = '#7C5332';
  const WOOD_D = '#4A301B';
  const LEATHER = '#6E4A32';

  function palFor(tier) {
    const t = Math.max(1, Math.min(8, Number(tier) || 1));
    return TIER_PALETTE[t] || TIER_PALETTE[1];
  }

  function wrapSvg(inner, cls = '') {
    return `<svg class="ev-item-svg ${cls}" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${inner}</svg>`;
  }

  // --- Master Silhouettes (32x32 Nordic Forged Grammar) ---
  function svgSword(c) {
    return wrapSvg(`
      <path d="M25 4L28 7L14 21L11 18L25 4Z" fill="${c.p}" stroke="${OUT}" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M25 5.5L26.5 7L13.5 20L12.5 19L25 5.5Z" fill="${c.h}" opacity="0.65"/>
      <path d="M8.5 15.5L16.5 23.5L14.5 25.5L6.5 17.5L8.5 15.5Z" fill="${c.a}" stroke="${OUT}" stroke-width="1.5" stroke-linejoin="round"/>
      <path d="M10.5 21.5L6.5 25.5" stroke="${WOOD}" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M10.5 21.5L6.5 25.5" stroke="${OUT}" stroke-width="1.2" stroke-linecap="round" opacity="0.45"/>
      <circle cx="5.5" cy="26.5" r="2.2" fill="${c.a}" stroke="${OUT}" stroke-width="1.4"/>
    `);
  }

  function svgBow(c) {
    return wrapSvg(`
      <path d="M10 5C20 7 25 13 25 16C25 19 20 25 10 27" stroke="${c.p}" stroke-width="3.4" stroke-linecap="round"/>
      <path d="M10 5C19 7.2 23.6 13 23.6 16C23.6 19 19 24.8 10 27" stroke="${c.h}" stroke-width="1.1" stroke-linecap="round" opacity="0.7"/>
      <line x1="10" y1="5.5" x2="10" y2="26.5" stroke="#CBD5E1" stroke-width="1.3"/>
      <line x1="6" y1="16" x2="26" y2="16" stroke="${WOOD}" stroke-width="2" stroke-linecap="round"/>
      <polygon points="28,16 23,13.5 23,18.5" fill="${c.a}" stroke="${OUT}" stroke-width="1.2" stroke-linejoin="round"/>
    `);
  }

  function svgStaff(c) {
    return wrapSvg(`
      <line x1="7" y1="27" x2="21" y2="13" stroke="${WOOD}" stroke-width="3.4" stroke-linecap="round"/>
      <line x1="7" y1="27" x2="21" y2="13" stroke="${WOOD_D}" stroke-width="1.2" stroke-linecap="round"/>
      <path d="M18 11C18 7.5 21 5 24 5C26.5 5 28 7 28 9.5C28 12.5 25.5 15 22.5 15" stroke="${c.a}" stroke-width="2.2" stroke-linecap="round"/>
      <circle cx="23" cy="10" r="4.2" fill="${c.p}" stroke="${OUT}" stroke-width="1.5"/>
      <circle cx="21.8" cy="8.8" r="1.5" fill="${c.h}"/>
    `);
  }

  function svgCuirass(c) {
    return wrapSvg(`
      <path d="M9 6L13 5L16 8L19 5L23 6L27 11L24 15L22 14V26H10V14L8 15L5 11L9 6Z" fill="${c.p}" stroke="${OUT}" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M11 8.5L16 11L21 8.5V15L16 17.5L11 15V8.5Z" fill="${c.h}" opacity="0.45"/>
      <path d="M10 21H22" stroke="${c.s}" stroke-width="2"/>
      <rect x="14.5" y="19.5" width="3" height="3" rx="0.6" fill="${c.a}" stroke="${OUT}" stroke-width="1"/>
    `);
  }

  function svgTunic(c) {
    return wrapSvg(`
      <path d="M10 6L13.5 5.5L16 8.5L18.5 5.5L22 6L26 11.5L23.5 15L21.5 14L22.5 26H9.5L10.5 14L8.5 15L6 11.5L10 6Z" fill="${c.p}" stroke="${OUT}" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M16 9V25" stroke="${c.s}" stroke-width="1.6"/>
      <path d="M10 19.5H22" stroke="${LEATHER}" stroke-width="2.4"/>
      <rect x="14.5" y="18.2" width="3" height="2.6" fill="${c.a}" stroke="${OUT}" stroke-width="0.9"/>
    `);
  }

  function svgVestments(c) {
    return wrapSvg(`
      <path d="M10 6L14 5L16 8L18 5L22 6L27 12L24 15.5L21.5 14L23.5 27H8.5L10.5 14L8 15.5L5 12L10 6Z" fill="${c.p}" stroke="${OUT}" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M14 8L16 14L18 8L17.5 27H14.5L14 8Z" fill="${c.a}" opacity="0.78"/>
      <circle cx="16" cy="12" r="1.8" fill="${c.h}" stroke="${OUT}" stroke-width="0.9"/>
    `);
  }

  function svgHelm(c) {
    return wrapSvg(`
      <path d="M8 16C8 9.5 11.5 6 16 6C20.5 6 24 9.5 24 16V24L19.5 26H12.5L8 24V16Z" fill="${c.p}" stroke="${OUT}" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M10 14C10 10 12.5 8 16 8C19.5 8 22 10 22 14" stroke="${c.h}" stroke-width="1.5" stroke-linecap="round" opacity="0.65"/>
      <path d="M10.5 17H21.5V19.5H17.2V24H14.8V19.5H10.5V17Z" fill="${OUT}"/>
      <path d="M16 4V8" stroke="${c.a}" stroke-width="2.4" stroke-linecap="round"/>
    `);
  }

  function svgLegs(c) {
    return wrapSvg(`
      <path d="M9 6H23L24 26H18L16 15L14 26H8L9 6Z" fill="${c.p}" stroke="${OUT}" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M9.5 9H22.5" stroke="${c.a}" stroke-width="2"/>
      <path d="M10 16H14.2M17.8 16H22" stroke="${c.h}" stroke-width="1.4" opacity="0.65"/>
    `);
  }

  function svgShield(c) {
    return wrapSvg(`
      <path d="M7 7L16 4.5L25 7V15.5C25 21.2 21 25.4 16 27.5C11 25.4 7 21.2 7 15.5V7Z" fill="${c.p}" stroke="${OUT}" stroke-width="1.7" stroke-linejoin="round"/>
      <path d="M9.5 9L16 7L22.5 9V15.2C22.5 19.6 19.5 23 16 24.8C12.5 23 9.5 19.6 9.5 15.2V9Z" fill="${c.s}" opacity="0.5"/>
      <path d="M16 7.5V24.5M9.5 14H22.5" stroke="${c.a}" stroke-width="2"/>
      <circle cx="16" cy="14" r="2.6" fill="${c.h}" stroke="${OUT}" stroke-width="1.2"/>
    `);
  }

  function svgGloves(c) {
    return wrapSvg(`
      <path d="M9 14V9.5C9 8.5 10.8 8.5 10.8 9.5V13.5M11.2 13V8C11.2 7 13.2 7 13.2 8V13M13.6 13V8C13.6 7 15.6 7 15.6 8V13M16 13.5V9.5C16 8.5 18 8.5 18 9.5V14.5L21 12.5C22.2 12 23 13.2 22 14.5L19 19V25H10V19L9 14Z" fill="${c.p}" stroke="${OUT}" stroke-width="1.5" stroke-linejoin="round"/>
      <rect x="9.5" y="21.5" width="10" height="3.5" rx="1" fill="${c.a}" stroke="${OUT}" stroke-width="1.3"/>
    `);
  }

  function svgBoots(c) {
    return wrapSvg(`
      <path d="M10 6H18V17L24.5 19.5C25.6 20 26 21.2 26 22.5V25H9V6H10Z" fill="${c.p}" stroke="${OUT}" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M9.5 9.5H18" stroke="${c.a}" stroke-width="2"/>
      <path d="M9 23.5H26" stroke="${c.s}" stroke-width="2.2"/>
    `);
  }

  function svgCape(c) {
    return wrapSvg(`
      <path d="M11 6H21L25 26L16 23.5L7 26L11 6Z" fill="${c.p}" stroke="${OUT}" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M12.5 8L16 10.5L19.5 8L21.5 23L16 21.2L10.5 23L12.5 8Z" fill="${c.h}" opacity="0.32"/>
      <circle cx="11.5" cy="7.5" r="2" fill="${c.a}" stroke="${OUT}" stroke-width="1.1"/>
      <circle cx="20.5" cy="7.5" r="2" fill="${c.a}" stroke="${OUT}" stroke-width="1.1"/>
    `);
  }

  function svgNeck(c) {
    return wrapSvg(`
      <path d="M8 7C8 14 11.5 18.5 16 18.5C20.5 18.5 24 14 24 7" stroke="${c.a}" stroke-width="2.2" stroke-linecap="round"/>
      <polygon points="16,15 21,21 16,27 11,21" fill="${c.p}" stroke="${OUT}" stroke-width="1.5" stroke-linejoin="round"/>
      <polygon points="16,17.2 18.6,21 16,24.4 13.4,21" fill="${c.h}" opacity="0.72"/>
    `);
  }

  function svgRing(itemId, tier) {
    const baseKey = itemId.replace(/_t\d+$/, '');
    const g = RING_GEMS[baseKey] || { gem: '#7AD4F0', hi: '#E0F2FE' };
    const band = tier >= 3 ? '#E8C068' : tier === 2 ? '#CBD5E1' : '#C87A4B';
    return wrapSvg(`
      <circle cx="16" cy="18.5" r="8.5" stroke="${OUT}" stroke-width="5.2"/>
      <circle cx="16" cy="18.5" r="8.5" stroke="${band}" stroke-width="3.2"/>
      <polygon points="16,5 21,10.5 16,14.5 11,10.5" fill="${g.gem}" stroke="${OUT}" stroke-width="1.5" stroke-linejoin="round"/>
      <polygon points="16,7 18.5,10.2 16,12.2 13.5,10.2" fill="${g.hi}" opacity="0.8"/>
    `);
  }

  // --- 7 Toolbelt Silhouettes ---
  function svgPickaxe(c) {
    return wrapSvg(`
      <line x1="7" y1="25" x2="21" y2="11" stroke="${WOOD}" stroke-width="3.4" stroke-linecap="round"/>
      <path d="M11 7C16.5 6 22.5 9.5 25.5 15.5L22.5 17C20.5 13.2 16.5 10.8 11.5 10.8L11 7Z" fill="${c.p}" stroke="${OUT}" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M13 8.5C17.2 8.2 21 10.6 23.4 14.5" stroke="${c.h}" stroke-width="1.2" stroke-linecap="round" opacity="0.7"/>
    `);
  }

  function svgHatchet(c) {
    return wrapSvg(`
      <line x1="8" y1="26" x2="20" y2="10" stroke="${WOOD}" stroke-width="3.4" stroke-linecap="round"/>
      <path d="M17 7L26 9.5C26.5 13.5 24.5 17 20.5 18.5L15.5 13.5L17 7Z" fill="${c.p}" stroke="${OUT}" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M24.2 10.5C24.4 13.2 23 15.6 20.5 16.8" stroke="${c.h}" stroke-width="1.4" stroke-linecap="round"/>
    `);
  }

  function svgRod(c) {
    return wrapSvg(`
      <path d="M6 26L21 7C23 5 25.5 6 25.5 8.5" stroke="${c.p}" stroke-width="2.8" stroke-linecap="round"/>
      <path d="M25.5 8.5V20.5C25.5 23 22 23 22 20.5" stroke="#CBD5E1" stroke-width="1.4" stroke-linecap="round"/>
      <circle cx="11.5" cy="19.5" r="2.5" fill="${c.a}" stroke="${OUT}" stroke-width="1.2"/>
    `);
  }

  function svgSickle(c) {
    return wrapSvg(`
      <path d="M14 21C8.5 18.5 7 11.5 11.5 7.5C15.5 4 22.5 5 25 10C21.5 8.2 16.5 8.5 14 11.5C12 14 13.2 17.2 16 18.5L14 21Z" fill="${c.p}" stroke="${OUT}" stroke-width="1.6" stroke-linejoin="round"/>
      <line x1="15" y1="19.5" x2="22" y2="26.5" stroke="${WOOD}" stroke-width="3.4" stroke-linecap="round"/>
    `);
  }

  function svgHammer(c) {
    return wrapSvg(`
      <line x1="8" y1="25" x2="19" y2="14" stroke="${WOOD}" stroke-width="3.6" stroke-linecap="round"/>
      <path d="M13 8L19 5L26 12L21 17L13 8Z" fill="${c.p}" stroke="${OUT}" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M15.5 8.5L19 6.8L23.5 11.5" stroke="${c.h}" stroke-width="1.3" stroke-linecap="round" opacity="0.7"/>
    `);
  }

  function svgKnife(c) {
    return wrapSvg(`
      <path d="M14 18L24.5 6.5C26 8 25.5 12.5 22 16L16.5 20.5L14 18Z" fill="${c.p}" stroke="${OUT}" stroke-width="1.6" stroke-linejoin="round"/>
      <line x1="14.5" y1="19" x2="7.5" y2="26" stroke="${WOOD}" stroke-width="3.6" stroke-linecap="round"/>
    `);
  }

  function svgAlembic(c) {
    return wrapSvg(`
      <path d="M13 6H19V11.5L24.5 21.5C25.5 23.5 24 26 21.8 26H10.2C8 26 6.5 23.5 7.5 21.5L13 11.5V6Z" fill="${c.p}" stroke="${OUT}" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M10.2 20H21.8L23 23.5H9L10.2 20Z" fill="${c.h}" opacity="0.7"/>
      <rect x="11.5" y="4.5" width="9" height="2.4" rx="1" fill="${c.a}" stroke="${OUT}" stroke-width="1.1"/>
    `);
  }

  function renderIconHtml(itemId) {
    const it = DH.Data && DH.Data.ITEMS && DH.Data.ITEMS[itemId];
    if (!it) return '📦';

    const c = palFor(it.tier || 1);

    // Rings
    if (it.slot === 'ring' && itemId.startsWith('ring_')) {
      return svgRing(itemId, it.tier || 1);
    }

    // Toolbelt tools
    if (it.toolType) {
      if (it.toolType === 'pickaxe') return svgPickaxe(c);
      if (it.toolType === 'hatchet') return svgHatchet(c);
      if (it.toolType === 'rod') return svgRod(c);
      if (it.toolType === 'sickle') return svgSickle(c);
      if (it.toolType === 'hammer') return svgHammer(c);
      if (it.toolType === 'knife') return svgKnife(c);
      if (it.toolType === 'pan') return svgAlembic(c);
    }

    // Weapons & Armour
    if (it.slot === 'weapon') {
      if (it.style === 'ranged') return svgBow(c);
      if (it.style === 'magic') return svgStaff(c);
      return svgSword(c);
    }
    if (it.slot === 'body') {
      if (it.style === 'ranged') return svgTunic(c);
      if (it.style === 'magic') return svgVestments(c);
      return svgCuirass(c);
    }
    if (it.slot === 'head') return svgHelm(c);
    if (it.slot === 'legs') return svgLegs(c);
    if (it.slot === 'shield') return svgShield(c);
    if (it.slot === 'gloves') return svgGloves(c);
    if (it.slot === 'boots') return svgBoots(c);
    if (it.slot === 'cape') return svgCape(c);
    if (it.slot === 'neck') return svgNeck(c);

    // Fallback for Phase 2/3 items (materials, herbs, crops, potions, meals)
    return it.icon || '📦';
  }

  DH.Icons = {
    TIER_PALETTE,
    html: renderIconHtml,
  };
})(window.Eldervale);
