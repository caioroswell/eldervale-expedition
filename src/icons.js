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
    8: { p: '#F43F5E', h: '#FDA4AF', s: '#881337', a: '#7AD4F0' }, // T8 Grimsteel / Hollowwood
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
  const LEATHER = '#7A5230';
  const LEATHER_H = '#9C6D44';
  const LEATHER_D = '#5C3D24';
  const PLATE = '#6B7785';
  const PLATE_H = '#8A96A3';
  const PLATE_D = '#414B57';
  const CLOTH = '#2E3A4A';
  const CLOTH_H = '#4A5B72';
  const CLOTH_PLUM = '#4A3548';
  const TWO_H_PIP = `<g><rect x="21.5" y="22.5" width="8.5" height="7" rx="1.5" fill="#161E27" stroke="#C89B54" stroke-width="1.1"/><path d="M24.2 24.3V27.7M27.2 24.3V27.7" stroke="#E0B262" stroke-width="1.4" stroke-linecap="round"/></g>`;

  function palFor(tier) {
    const t = Math.max(1, Math.min(8, Number(tier) || 1));
    return TIER_PALETTE[t] || TIER_PALETTE[1];
  }

  function wrapSvg(inner, cls = '') {
    return `<svg class="ev-item-svg ${cls}" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${inner}</svg>`;
  }

  // --- Master Silhouettes (32x32 Nordic Forged Grammar) ---
  function svgSword(c, is2h) {
    if (!is2h) {
      return wrapSvg(`
        <path d="M22.5 6.5L24.5 8.5L14 19L12 17L22.5 6.5Z" fill="${c.p}" stroke="${OUT}" stroke-width="1.5" stroke-linejoin="round"/>
        <path d="M22.5 7.6L23.5 8.6L13.8 18.2L13 17.4L22.5 7.6Z" fill="${c.h}" opacity="0.65"/>
        <line x1="9.5" y1="15.5" x2="15.5" y2="21.5" stroke="${c.a}" stroke-width="2.6" stroke-linecap="round"/>
        <line x1="11.5" y1="19.5" x2="8.5" y2="22.5" stroke="${WOOD}" stroke-width="2.8" stroke-linecap="round"/>
        <circle cx="7.5" cy="23.5" r="1.8" fill="${c.a}" stroke="${OUT}" stroke-width="1.3"/>
      `);
    }
    return wrapSvg(`
      <path d="M26 3L29 6L14 21L11 18L26 3Z" fill="${c.p}" stroke="${OUT}" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M26.2 4.8L27.2 5.8L13.5 19.5L12.5 18.5L26.2 4.8Z" fill="${c.h}" opacity="0.72"/>
      <line x1="25" y1="7" x2="14" y2="18" stroke="${OUT}" stroke-width="0.9" opacity="0.55"/>
      <path d="M7.5 14.5L17.5 24.5L15.5 26.2L5.8 16.5L7.5 14.5Z" fill="${c.a}" stroke="${OUT}" stroke-width="1.5" stroke-linejoin="round"/>
      <path d="M11 21L5.5 26.5" stroke="${WOOD}" stroke-width="3.6" stroke-linecap="round"/>
      <circle cx="4.5" cy="27.5" r="2.1" fill="${c.a}" stroke="${OUT}" stroke-width="1.3"/>
      ${TWO_H_PIP}
    `);
  }

  function svgBow(c, is2h) {
    if (!is2h) {
      // 1H Crossbow
      return wrapSvg(`
        <line x1="7" y1="23" x2="21" y2="9" stroke="${WOOD}" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M11 8C16 9.5 20.5 14 22 19" stroke="${c.p}" stroke-width="3" stroke-linecap="round"/>
        <line x1="11.5" y1="8.5" x2="21.5" y2="18.5" stroke="#CBD5E1" stroke-width="1.2"/>
        <polygon points="25,6 19.5,8.5 22.5,11.5" fill="${c.a}" stroke="${OUT}" stroke-width="1.2" stroke-linejoin="round"/>
      `);
    }
    return wrapSvg(`
      <path d="M9.5 4.5C20.5 6.5 25.5 13 25.5 16C25.5 19 20.5 25.5 9.5 27.5" stroke="${c.p}" stroke-width="3.6" stroke-linecap="round"/>
      <path d="M9.5 4.5C19.2 6.8 24 13 24 16C24 19 19.2 25.2 9.5 27.5" stroke="${c.h}" stroke-width="1.1" stroke-linecap="round" opacity="0.72"/>
      <line x1="9.5" y1="5" x2="9.5" y2="27" stroke="#CBD5E1" stroke-width="1.3"/>
      <line x1="5.5" y1="16" x2="26.5" y2="16" stroke="${WOOD}" stroke-width="2.1" stroke-linecap="round"/>
      <polygon points="28.5,16 23.5,13.5 23.5,18.5" fill="${c.a}" stroke="${OUT}" stroke-width="1.2" stroke-linejoin="round"/>
      ${TWO_H_PIP}
    `);
  }

  function svgStaff(c, is2h) {
    if (!is2h) {
      // 1H Wand
      return wrapSvg(`
        <line x1="8.5" y1="23.5" x2="19.5" y2="12.5" stroke="${WOOD}" stroke-width="2.6" stroke-linecap="round"/>
        <line x1="11.5" y1="20.5" x2="14" y2="18" stroke="${c.a}" stroke-width="2.8" stroke-linecap="round"/>
        <polygon points="23.5,6.5 24.5,10.5 21,13 19,11 21.5,7.5" fill="${c.p}" stroke="${OUT}" stroke-width="1.4" stroke-linejoin="round"/>
        <circle cx="22.2" cy="9.5" r="1.4" fill="${c.h}"/>
      `);
    }
    return wrapSvg(`
      <line x1="5" y1="27" x2="20.5" y2="11.5" stroke="${WOOD}" stroke-width="3.6" stroke-linecap="round"/>
      <line x1="10.5" y1="21.5" x2="14.5" y2="17.5" stroke="${c.a}" stroke-width="3.8" stroke-linecap="round"/>
      <path d="M17.5 11.5C17.5 7 21 4.5 24.5 4.5C27 4.5 28.5 7 28.5 9.5C28.5 13 25.5 15.5 22 15.5" stroke="${c.a}" stroke-width="2.4" stroke-linecap="round"/>
      <circle cx="23.2" cy="9.8" r="4.4" fill="${c.p}" stroke="${OUT}" stroke-width="1.5"/>
      <circle cx="22" cy="8.5" r="1.6" fill="${c.h}"/>
      ${TWO_H_PIP}
    `);
  }

  function svgCuirass(c) {
    return wrapSvg(`
      <path d="M7.5 6L12.5 5L16 8L19.5 5L24.5 6L28.5 11L25 15.5L22.5 14V26.5H9.5V14L7 15.5L3.5 11L7.5 6Z" fill="${PLATE}" stroke="${OUT}" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M11 8.5L16 11L21 8.5V15L16 17.5L11 15V8.5Z" fill="${PLATE_H}" opacity="0.65"/>
      <path d="M6 10.5L9.5 7.5M26 10.5L22.5 7.5" stroke="${c.p}" stroke-width="2" stroke-linecap="round"/>
      <path d="M9.5 21H22.5" stroke="${c.p}" stroke-width="2.2"/>
      <rect x="14.2" y="19.3" width="3.6" height="3.4" rx="0.6" fill="${c.a}" stroke="${OUT}" stroke-width="1"/>
    `);
  }

  function svgTunic(c) {
    return wrapSvg(`
      <path d="M10 6L13.5 5.5L16 8.5L18.5 5.5L22 6L26 11.5L23.5 15L21.5 14L22.5 26H9.5L10.5 14L8.5 15L6 11.5L10 6Z" fill="${LEATHER}" stroke="${OUT}" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M11.5 7.5L20.5 20.5" stroke="${LEATHER_D}" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M10 19.5H22" stroke="${c.p}" stroke-width="2.2"/>
      <rect x="14.5" y="18.2" width="3" height="2.6" fill="${c.a}" stroke="${OUT}" stroke-width="0.9"/>
    `);
  }

  function svgVestments(c) {
    return wrapSvg(`
      <path d="M10 6L14 5L16 8L18 5L22 6L27 12L24 15.5L21.5 14L23.5 27H8.5L10.5 14L8 15.5L5 12L10 6Z" fill="${CLOTH}" stroke="${OUT}" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M13.5 7.5L16 14L18.5 7.5L17.8 27H14.2L13.5 7.5Z" fill="${c.p}" opacity="0.88"/>
      <circle cx="16" cy="12" r="2" fill="${c.h}" stroke="${OUT}" stroke-width="0.9"/>
    `);
  }

  function svgHelm(c, style = 'melee') {
    if (style === 'ranged') {
      return wrapSvg(`
        <path d="M8 17C8 10 11.5 6 16 5C20.5 6 24 10 24 17L25 25H7L8 17Z" fill="${LEATHER}" stroke="${OUT}" stroke-width="1.6" stroke-linejoin="round"/>
        <path d="M11 15C11 11.5 13 9.5 16 9.5C19 9.5 21 11.5 21 15V21H11V15Z" fill="${OUT}"/>
        <path d="M8.5 18.5H23.5" stroke="${c.p}" stroke-width="2.2"/>
      `);
    }
    if (style === 'magic') {
      return wrapSvg(`
        <path d="M16 3.5L23.5 15L25 25.5H7L8.5 15L16 3.5Z" fill="${CLOTH}" stroke="${OUT}" stroke-width="1.6" stroke-linejoin="round"/>
        <path d="M11 16C11 12.5 13 10.5 16 10.5C19 10.5 21 12.5 21 16V22H11V16Z" fill="${OUT}"/>
        <polygon points="16,7.5 18,10.5 16,13.5 14,10.5" fill="${c.p}" stroke="${OUT}" stroke-width="0.9"/>
      `);
    }
    return wrapSvg(`
      <path d="M8 16C8 9.5 11.5 6 16 6C20.5 6 24 9.5 24 16V24L19.5 26H12.5L8 24V16Z" fill="${PLATE}" stroke="${OUT}" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M10 14C10 10 12.5 8 16 8C19.5 8 22 10 22 14" stroke="${PLATE_H}" stroke-width="1.6" stroke-linecap="round"/>
      <path d="M10.5 17H21.5V19.5H17.2V24H14.8V19.5H10.5V17Z" fill="${OUT}"/>
      <path d="M16 4V8.5" stroke="${c.p}" stroke-width="2.8" stroke-linecap="round"/>
    `);
  }

  function svgLegs(c, style = 'melee') {
    if (style === 'ranged') {
      return wrapSvg(`
        <path d="M9.5 6H22.5L23.5 26H17.5L16 15L14.5 26H8.5L9.5 6Z" fill="${LEATHER}" stroke="${OUT}" stroke-width="1.6" stroke-linejoin="round"/>
        <path d="M9.5 9H22.5" stroke="${c.p}" stroke-width="2"/>
        <path d="M10 15L14 18M18 18L22 15" stroke="${LEATHER_D}" stroke-width="1.8" stroke-linecap="round"/>
      `);
    }
    if (style === 'magic') {
      return wrapSvg(`
        <path d="M10 6H22L25 26.5H7L10 6Z" fill="${CLOTH}" stroke="${OUT}" stroke-width="1.6" stroke-linejoin="round"/>
        <path d="M14 6H18L19 26.5H13L14 6Z" fill="${c.p}" opacity="0.88"/>
        <path d="M9.5 9.5H22.5" stroke="${c.a}" stroke-width="1.8"/>
      `);
    }
    return wrapSvg(`
      <path d="M8.5 6H23.5L24.5 26H18L16 15L14 26H7.5L8.5 6Z" fill="${PLATE}" stroke="${OUT}" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M9 9H23" stroke="${c.p}" stroke-width="2.2"/>
      <path d="M9.5 16H14.2M17.8 16H22.5" stroke="${PLATE_H}" stroke-width="1.6"/>
    `);
  }

  function svgShield(c, style = 'melee') {
    if (style === 'ranged') {
      // Small round buckler
      return wrapSvg(`
        <circle cx="16" cy="16" r="9.5" fill="${LEATHER}" stroke="${OUT}" stroke-width="1.7"/>
        <circle cx="16" cy="16" r="7.5" fill="none" stroke="${c.p}" stroke-width="2.2"/>
        <circle cx="16" cy="16" r="2.8" fill="${PLATE}" stroke="${OUT}" stroke-width="1.2"/>
        <circle cx="16" cy="16" r="1.2" fill="${c.h}"/>
      `);
    }
    if (style === 'magic') {
      // Floating Arcane Focus Orb
      return wrapSvg(`
        <circle cx="16" cy="16" r="9.5" fill="none" stroke="${c.a}" stroke-width="1.8" stroke-dasharray="4 3"/>
        <circle cx="16" cy="16" r="6.2" fill="${CLOTH}" stroke="${OUT}" stroke-width="1.6"/>
        <circle cx="16" cy="16" r="4" fill="${c.p}" opacity="0.9"/>
        <circle cx="14.6" cy="14.6" r="1.6" fill="${c.h}"/>
      `);
    }
    return wrapSvg(`
      <path d="M7 7L16 4.5L25 7V15.5C25 21.2 21 25.4 16 27.5C11 25.4 7 21.2 7 15.5V7Z" fill="${PLATE}" stroke="${OUT}" stroke-width="1.7" stroke-linejoin="round"/>
      <path d="M9.5 9L16 7L22.5 9V15.2C22.5 19.6 19.5 23 16 24.8C12.5 23 9.5 19.6 9.5 15.2V9Z" fill="${PLATE_D}" opacity="0.55"/>
      <path d="M16 7.5V24.5M9.5 14H22.5" stroke="${c.p}" stroke-width="2.2"/>
      <circle cx="16" cy="14" r="2.6" fill="${c.a}" stroke="${OUT}" stroke-width="1.2"/>
    `);
  }

  function svgGloves(c, style = 'melee') {
    const base = style === 'ranged' ? LEATHER : style === 'magic' ? CLOTH : PLATE;
    return wrapSvg(`
      <path d="M9 14V9.5C9 8.5 10.8 8.5 10.8 9.5V13.5M11.2 13V8C11.2 7 13.2 7 13.2 8V13M13.6 13V8C13.6 7 15.6 7 15.6 8V13M16 13.5V9.5C16 8.5 18 8.5 18 9.5V14.5L21 12.5C22.2 12 23 13.2 22 14.5L19 19V25H10V19L9 14Z" fill="${base}" stroke="${OUT}" stroke-width="1.5" stroke-linejoin="round"/>
      <rect x="9.5" y="21.5" width="10" height="3.5" rx="1" fill="${c.p}" stroke="${OUT}" stroke-width="1.3"/>
    `);
  }

  function svgBoots(c, style = 'melee') {
    const base = style === 'ranged' ? LEATHER : style === 'magic' ? CLOTH : PLATE;
    const sole = style === 'ranged' ? LEATHER_D : style === 'magic' ? WOOD_D : PLATE_D;
    return wrapSvg(`
      <path d="M10 6H18V17L24.5 19.5C25.6 20 26 21.2 26 22.5V25H9V6H10Z" fill="${base}" stroke="${OUT}" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M9.5 9.5H18" stroke="${c.p}" stroke-width="2.2"/>
      <path d="M9 23.5H26" stroke="${sole}" stroke-width="2.2"/>
    `);
  }

  function svgCape(c, style = 'magic') {
    if (style === 'melee') {
      // Heavy Cloak & Fur War Mantle
      return wrapSvg(`
        <path d="M8 9H24L27 27H5L8 9Z" fill="${PLATE_D}" stroke="${OUT}" stroke-width="1.6" stroke-linejoin="round"/>
        <path d="M10 11L16 12.5L22 11L23.5 25H8.5L10 11Z" fill="${PLATE}" opacity="0.55"/>
        <path d="M7 9.5C7 6.5 11 5.5 16 5.5C21 5.5 25 6.5 25 9.5L23.5 13H8.5L7 9.5Z" fill="#5A4A3C" stroke="${OUT}" stroke-width="1.5" stroke-linejoin="round"/>
        <path d="M8.5 24.5H23.5" stroke="${c.p}" stroke-width="2"/>
        <circle cx="11" cy="10.5" r="2.1" fill="${c.p}" stroke="${OUT}" stroke-width="1.1"/>
        <circle cx="21" cy="10.5" r="2.1" fill="${c.p}" stroke="${OUT}" stroke-width="1.1"/>
      `);
    }
    if (style === 'ranged') {
      // Asymmetrical Scout Shroud & Hunter Cape
      return wrapSvg(`
        <path d="M12 6C15 4.5 19.5 5 21 8.5L25 24L19 21.5L13 26.5L8 23.5L10 10L12 6Z" fill="#4E5B45" stroke="${OUT}" stroke-width="1.6" stroke-linejoin="round"/>
        <path d="M8 9.5L17.5 14L15 17.5L7 12.5L8 9.5Z" fill="${LEATHER}" stroke="${OUT}" stroke-width="1.4" stroke-linejoin="round"/>
        <path d="M13 6.5C15.5 6 17.5 7 18.5 9.5L14 11.5L13 6.5Z" fill="#3B4634" stroke="${OUT}" stroke-width="1.1"/>
        <path d="M20.5 14L24.5 22.5" stroke="${c.p}" stroke-width="1.8" stroke-linecap="round"/>
        <circle cx="10.5" cy="11.5" r="1.6" fill="${c.a}" stroke="${OUT}" stroke-width="1"/>
      `);
    }
    // Magic: Runic Mantle & Occult Veil
    return wrapSvg(`
      <path d="M11 8H21L26 26.5L21 24.5L16 27L11 24.5L6 26.5L11 8Z" fill="${CLOTH}" stroke="${OUT}" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M8.5 6.5L12 4.5L16 8.5L20 4.5L23.5 6.5L21.5 11.5H10.5L8.5 6.5Z" fill="${CLOTH_PLUM}" stroke="${OUT}" stroke-width="1.4" stroke-linejoin="round"/>
      <path d="M10.5 12.5L8 24.5M21.5 12.5L24 24.5" stroke="${c.p}" stroke-width="1.8" stroke-linecap="round"/>
      <polygon points="16,9.5 18.4,12.5 16,15.5 13.6,12.5" fill="${c.h}" stroke="${OUT}" stroke-width="1.1"/>
    `);
  }

  const STYLE_GEMS = {
    melee:  { gem: '#F43F5E', hi: '#FDA4AF' },
    ranged: { gem: '#10B981', hi: '#6EE7B7' },
    magic:  { gem: '#38BDF8', hi: '#BAE6FD' },
    all:    { gem: '#A855F7', hi: '#E9D5FF' },
  };

  function svgNeck(c, style = 'all') {
    const g = STYLE_GEMS[style] || STYLE_GEMS.all;
    return wrapSvg(`
      <path d="M8 7C8 14 11.5 18.5 16 18.5C20.5 18.5 24 14 24 7" stroke="${c.p}" stroke-width="2.4" stroke-linecap="round"/>
      <polygon points="16,14.5 21.5,21 16,27.5 10.5,21" fill="${c.a}" stroke="${OUT}" stroke-width="1.5" stroke-linejoin="round"/>
      <polygon points="16,16.8 19.2,21 16,25.2 12.8,21" fill="${g.gem}" stroke="${OUT}" stroke-width="0.9"/>
      <polygon points="16,18 17.6,20.6 16,22.5 14.4,20.6" fill="${g.hi}" opacity="0.82"/>
    `);
  }

  function svgRing(itemId, tier, style = 'all') {
    const baseKey = itemId.replace(/_t\d+$/, '');
    const g = RING_GEMS[baseKey] || STYLE_GEMS[style] || STYLE_GEMS.all;
    const c = palFor(tier);
    return wrapSvg(`
      <circle cx="16" cy="18.5" r="8.5" stroke="${OUT}" stroke-width="5.2"/>
      <circle cx="16" cy="18.5" r="8.5" stroke="${c.p}" stroke-width="3.2"/>
      <circle cx="16" cy="18.5" r="8.5" stroke="${c.h}" stroke-width="1.0" stroke-dasharray="10 44" opacity="0.7"/>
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

  function svgPotion(c, effect) {
    const liqMap = {
      heal:          { f: '#E11D48', hi: '#FDA4AF' },
      mana:          { f: '#2563EB', hi: '#93C5FD' },
      combat:        { f: '#EA580C', hi: '#FDBA74' },
      skill_boost:   { f: '#059669', hi: '#6EE7B7' },
      artisan_boost: { f: '#7C3AED', hi: '#C4B5FD' },
      rejuv:         { f: '#DB2777', hi: '#FDE68A' },
    };
    const lq = liqMap[effect] || liqMap.heal;
    return wrapSvg(`
      <rect x="12.5" y="4.5" width="7" height="3.2" rx="1" fill="${WOOD}" stroke="${OUT}" stroke-width="1.3"/>
      <path d="M13 8H19V11.5L24.2 19.5C25.4 22.2 23.6 26.5 20.5 26.5H11.5C8.4 26.5 6.6 22.2 7.8 19.5L13 11.5V8Z" fill="${c.p}" fill-opacity="0.28" stroke="${OUT}" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M9.4 18.8H22.6L23.2 21.8C23.5 23.8 22 25.2 20.2 25.2H11.8C10 25.2 8.5 23.8 8.8 21.8L9.4 18.8Z" fill="${lq.f}"/>
      <path d="M11 20.2H18.5" stroke="${lq.hi}" stroke-width="1.4" stroke-linecap="round" opacity="0.85"/>
      <rect x="11.5" y="7.5" width="9" height="2" rx="0.8" fill="${c.a}" stroke="${OUT}" stroke-width="1"/>
    `);
  }

  function svgArrow(c) {
    return wrapSvg(`
      <line x1="6" y1="26" x2="22" y2="10" stroke="${WOOD}" stroke-width="2.6" stroke-linecap="round"/>
      <polygon points="27,5 18.5,8 24,13.5" fill="${c.p}" stroke="${OUT}" stroke-width="1.5" stroke-linejoin="round"/>
      <polygon points="26,6 20.5,8.2 23.8,11.5" fill="${c.h}" opacity="0.7"/>
      <path d="M6 26L4.5 21.5L8.5 23.5L6 26Z" fill="${c.a}" stroke="${OUT}" stroke-width="1.1" stroke-linejoin="round"/>
      <path d="M6 26L10.5 27.5L8.5 23.5L6 26Z" fill="${c.a}" stroke="${OUT}" stroke-width="1.1" stroke-linejoin="round"/>
    `);
  }

  function svgRune(c) {
    return wrapSvg(`
      <polygon points="16,4 25.5,11.5 23,25.5 9,25.5 6.5,11.5" fill="${c.s}" stroke="${OUT}" stroke-width="1.6" stroke-linejoin="round"/>
      <polygon points="16,6.5 23,12.2 21,23.5 11,23.5 9,12.2" fill="${c.p}" opacity="0.75"/>
      <path d="M16 10L16 21M12.5 14L19.5 14M13.2 18.5L16 16L18.8 18.5" stroke="${c.h}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
    `);
  }

  function svgSoulHeart() {
    return wrapSvg(`
      <path d="M16 27C16 27 5.5 20.2 5.5 12.2C5.5 8.5 8.4 5.8 11.8 5.8C13.9 5.8 15.3 7 16 8.3C16.7 7 18.1 5.8 20.2 5.8C23.6 5.8 26.5 8.5 26.5 12.2C26.5 20.2 16 27 16 27Z" fill="#9333EA" stroke="${OUT}" stroke-width="1.7" stroke-linejoin="round"/>
      <path d="M16 24.5C16 24.5 7.8 19 7.8 12.6C7.8 10 9.6 8 11.8 8C13.5 8 14.8 9.2 16 10.8C17.2 9.2 18.5 8 20.2 8C22.4 8 24.2 10 24.2 12.6C24.2 19 16 24.5 16 24.5Z" fill="#C084FC" opacity="0.45"/>
      <circle cx="11.5" cy="11.2" r="1.8" fill="#F3E8FF" opacity="0.85"/>
    `);
  }

  // --- Phase 3: Resources, Food, Meals, Seeds, Base & Dungeon Materials ---
  function svgOre(c) {
    return wrapSvg(`
      <polygon points="7,20 10,9 19,6 26,12 24,23 14,26" fill="#25303C" stroke="${OUT}" stroke-width="1.6" stroke-linejoin="round"/>
      <polygon points="10,10 18.5,7.2 21,12 13,15" fill="#6B7785" opacity="0.45"/>
      <path d="M12 12L17 10L15 16M18 15L22.5 13.5L20 20M11 19L15.5 22" stroke="${c.p}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M12.5 12L16.5 10.5M18.5 15L21.8 14" stroke="${c.h}" stroke-width="1" stroke-linecap="round"/>
    `);
  }

  function svgLogs(c) {
    return wrapSvg(`
      <rect x="6" y="16" width="14" height="6" rx="2.5" fill="${WOOD_D}" stroke="${OUT}" stroke-width="1.5"/>
      <rect x="12" y="16" width="14" height="6" rx="2.5" fill="${WOOD}" stroke="${OUT}" stroke-width="1.5"/>
      <rect x="9" y="10" width="14" height="6" rx="2.5" fill="${c.p}" stroke="${OUT}" stroke-width="1.5"/>
      <circle cx="23.5" cy="19" r="2.2" fill="${c.h}" stroke="${OUT}" stroke-width="1"/>
      <circle cx="20.5" cy="13" r="2.2" fill="${c.h}" stroke="${OUT}" stroke-width="1"/>
      <path d="M13 9.5V22.5M16 9.5V22.5" stroke="#C89B54" stroke-width="1.8" stroke-linecap="round"/>
    `);
  }

  function svgRawFish(c) {
    return wrapSvg(`
      <path d="M7 16C10.5 10.5 18 9.5 23 14.5L27 11V21L23 17.5C18 22.5 10.5 21.5 7 16Z" fill="${c.p}" stroke="${OUT}" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M10 15.5C13 12 18 11.8 21.5 15" stroke="${c.h}" stroke-width="1.3" stroke-linecap="round" opacity="0.8"/>
      <path d="M14 13.2C14.8 15 14.8 17 14 18.8" stroke="${OUT}" stroke-width="1.3" stroke-linecap="round"/>
      <circle cx="11" cy="15.2" r="1.1" fill="${OUT}"/>
    `);
  }

  function svgCookedFish() {
    return wrapSvg(`
      <rect x="5" y="21" width="22" height="4" rx="1.5" fill="${WOOD}" stroke="${OUT}" stroke-width="1.4"/>
      <path d="M8 16C11 11.5 18 11 22.5 15L25.5 12.5V19.5L22.5 17C18 21 11 20.5 8 16Z" fill="#D9822B" stroke="${OUT}" stroke-width="1.5" stroke-linejoin="round"/>
      <path d="M13.5 13.5L15 18.2M17 13.8L18.2 18" stroke="#7A4322" stroke-width="1.2" stroke-linecap="round"/>
      <path d="M13 8.5C12.2 7 13.5 5.8 13 4.5M18 8.5C17.2 7 18.5 5.8 18 4.5" stroke="#C89B54" stroke-width="1.4" stroke-linecap="round" opacity="0.85"/>
    `);
  }

  function svgMeal(c, isRimeberry) {
    const fillCol = isRimeberry ? '#9333EA' : c.p;
    const hiCol = isRimeberry ? '#E9D5FF' : '#D9822B';
    return wrapSvg(`
      <path d="M6 16H26C25.2 22.5 21.2 26 16 26C10.8 26 6.8 22.5 6 16Z" fill="#33251B" stroke="${OUT}" stroke-width="1.6" stroke-linejoin="round"/>
      <ellipse cx="16" cy="16" rx="9.5" ry="3.2" fill="${fillCol}" stroke="${OUT}" stroke-width="1.4"/>
      <path d="M11 15.8C13.5 14.8 18.5 14.8 21 15.8" stroke="${hiCol}" stroke-width="1.4" stroke-linecap="round"/>
      <path d="M13 10.5C12.2 8.8 13.8 7.5 13 5.8M18.5 10.5C17.7 8.8 19.3 7.5 18.5 5.8" stroke="#C89B54" stroke-width="1.4" stroke-linecap="round" opacity="0.85"/>
    `);
  }

  function svgHerb(c) {
    return wrapSvg(`
      <path d="M8 25C12 20 17 14 23 8" stroke="${WOOD}" stroke-width="2" stroke-linecap="round"/>
      <path d="M13 19C10 17 9 13.5 12 12C14.5 13 15 16.5 13 19Z" fill="${c.p}" stroke="${OUT}" stroke-width="1.3" stroke-linejoin="round"/>
      <path d="M17 15C15 12 16 8.5 19.5 8C21 10.5 20 13.8 17 15Z" fill="${c.p}" stroke="${OUT}" stroke-width="1.3" stroke-linejoin="round"/>
      <path d="M16 19.5C19 20.5 22 19 22.5 16C19.5 15.2 17 16.8 16 19.5Z" fill="${c.h}" stroke="${OUT}" stroke-width="1.3" stroke-linejoin="round"/>
      <circle cx="24" cy="7.5" r="2.5" fill="${c.h}" stroke="${OUT}" stroke-width="1.3"/>
    `);
  }

  function svgCrop(c) {
    return wrapSvg(`
      <path d="M16 10C21.5 10 25 14 24.5 19.5C24 24 20 26.5 16 26.5C12 26.5 8 24 7.5 19.5C7 14 10.5 10 16 10Z" fill="${c.p}" stroke="${OUT}" stroke-width="1.6"/>
      <path d="M12 13.5C10.5 15.5 10.2 18.5 11.2 21" stroke="${c.h}" stroke-width="1.5" stroke-linecap="round" opacity="0.75"/>
      <path d="M16 10V6.5" stroke="${WOOD}" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M16 8C19 6 22 6.5 23 9C20.5 10 18 9.8 16 8Z" fill="#D9822B" stroke="${OUT}" stroke-width="1.2" stroke-linejoin="round"/>
    `);
  }

  function svgSeed(c, isAcorn) {
    if (isAcorn) {
      return wrapSvg(`
        <path d="M10 13C10 19.5 12.5 25 16 26.5C19.5 25 22 19.5 22 13H10Z" fill="${c.p}" stroke="${OUT}" stroke-width="1.6" stroke-linejoin="round"/>
        <path d="M8.5 13C8.5 9 11.8 7 16 7C20.2 7 23.5 9 23.5 13H8.5Z" fill="${WOOD_D}" stroke="${OUT}" stroke-width="1.6" stroke-linejoin="round"/>
        <line x1="16" y1="7" x2="17" y2="4.5" stroke="${WOOD}" stroke-width="2.2" stroke-linecap="round"/>
      `);
    }
    return wrapSvg(`
      <path d="M10 11L12.5 7H19.5L22 11L24.5 21.5C25 24 23 26.5 20 26.5H12C9 26.5 7 24 7.5 21.5L10 11Z" fill="#876C4A" stroke="${OUT}" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M10.5 11.5H21.5" stroke="#C89B54" stroke-width="2" stroke-linecap="round"/>
      <circle cx="16" cy="19" r="3.4" fill="${c.p}" stroke="${OUT}" stroke-width="1.2"/>
    `);
  }

  function svgVial() {
    return wrapSvg(`
      <rect x="13" y="4.5" width="6" height="3" rx="1" fill="${WOOD}" stroke="${OUT}" stroke-width="1.3"/>
      <path d="M13 8H19V12L23.5 20.5C24.4 22.8 22.8 26 20 26H12C9.2 26 7.6 22.8 8.5 20.5L13 12V8Z" fill="#4A90C2" fill-opacity="0.32" stroke="${OUT}" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M11 19L13.5 13.5" stroke="#BAE6FD" stroke-width="1.3" stroke-linecap="round" opacity="0.8"/>
      <rect x="11.5" y="7.5" width="9" height="2" rx="0.8" fill="#C89B54" stroke="${OUT}" stroke-width="1"/>
    `);
  }

  function svgArcaneDust() {
    return wrapSvg(`
      <path d="M6 24L12.5 13.5L19.5 15.5L26 24H6Z" fill="#4A90C2" stroke="${OUT}" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M10 24L14.5 16.5L21 24H10Z" fill="#7AD4F0" opacity="0.65"/>
      <circle cx="14" cy="9.5" r="1.4" fill="#C89B54"/>
      <circle cx="20.5" cy="11" r="1.2" fill="#BAE6FD"/>
      <circle cx="9.5" cy="12" r="1" fill="#BAE6FD"/>
    `);
  }

  function svgLawRune() {
    return wrapSvg(`
      <polygon points="16,4.5 25,11 23,25.5 9,25.5 7,11" fill="#25303C" stroke="${OUT}" stroke-width="1.6" stroke-linejoin="round"/>
      <polygon points="16,6.8 22.5,11.8 21,23.5 11,23.5 9.5,11.8" fill="#6B7785" opacity="0.45"/>
      <path d="M16 9.5V21M12.5 13.5L16 10L19.5 13.5M12.5 18H19.5" stroke="#C89B54" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>
    `);
  }

  function svgShard(col, hi) {
    return wrapSvg(`
      <polygon points="16,4 23,12 20.5,25.5 11.5,25.5 9,12" fill="#161E27" stroke="${OUT}" stroke-width="1.6" stroke-linejoin="round"/>
      <polygon points="16,5.8 21.2,12.2 19,24 13,24 10.8,12.2" fill="${col}" opacity="0.88"/>
      <polygon points="16,6 18.8,12 16,22 13.2,12" fill="${hi}" opacity="0.65"/>
    `);
  }

  const NAV_ICONS = {
    // Camp Navigation Rail
    townhall:   `<svg class="nav-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3c2.5 3.2 4.5 5.4 4.5 8.5a4.5 4.5 0 1 1-9 0c0-1.6.7-3.1 1.6-4.4.4 1.3 1.3 2.1 2.2 2.4C10.8 7 11.2 4.8 12 3z"/><path d="M5 20l14-2"/><path d="M5 18l14 2"/></svg>`,
    loadout:    `<svg class="nav-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M3 11h18"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><rect x="10.5" y="10" width="3" height="3.5" rx="0.6"/></svg>`,
    expedition: `<svg class="nav-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 20V11a7 7 0 0 1 14 0v9"/><path d="M9 20v-5a3 3 0 0 1 6 0v5"/><path d="M3 20h18"/></svg>`,
    market:     `<svg class="nav-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v16"/><path d="M7 20h10"/><path d="M5 8h14"/><path d="M5 8l-2 6h4l-2-6z"/><path d="M19 8l-2 6h4l-2-6z"/></svg>`,
    // Dungeon Navigation Rail
    room: `<svg class="nav-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 17.5L3 6V3h3l11.5 11.5"/><path d="M13 19l6-6"/><path d="M16 16l4 4"/><path d="M9.5 17.5L21 6V3h-3L6.5 14.5"/><path d="M11 19l-6-6"/><path d="M8 16l-4 4"/></svg>`,
    map:  `<svg class="nav-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polygon points="16.2,7.8 14.1,14.1 7.8,16.2 9.9,9.9" fill="currentColor" opacity="0.25"/><polygon points="16.2,7.8 14.1,14.1 7.8,16.2 9.9,9.9"/></svg>`,
    bag:  `<svg class="nav-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8h12l1.5 12h-15L6 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/><path d="M9 13h6"/></svg>`,
    stats:`<svg class="nav-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h16"/><rect x="6" y="12" width="3" height="8"/><rect x="11" y="7" width="3" height="13"/><rect x="16" y="4" width="3" height="16"/></svg>`,
    info: `<svg class="nav-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 4h11a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/><path d="M9 9h7"/><path d="M9 13h7"/><path d="M9 17h4"/></svg>`,
  };

  // Sliced 64x64 RGBA PNG icon manifest (assets/icons/<category>/)
  const PNG_ICONS = (() => {
    const map = {};
    const tiered = [
      // Armor — Magic (48)
      ['magic_head', 'armor_magic', 'runic_hats'],
      ['cape', 'armor_magic', 'runic_mantles'],
      ['magic_legs', 'armor_magic', 'runic_robe_bottoms'],
      ['magic_arm', 'armor_magic', 'runic_robes'],
      ['magic_boots', 'armor_magic', 'runic_slippers'],
      ['magic_gloves', 'armor_magic', 'runic_spellwraps'],
      // Armor — Melee (48)
      ['melee_cape', 'armor_melee', 'heavy_cloaks'],
      ['melee_arm', 'armor_melee', 'heavy_plate_armor'],
      ['gloves', 'armor_melee', 'plate_gauntlets'],
      ['legs', 'armor_melee', 'plate_greaves'],
      ['head', 'armor_melee', 'plate_helmets'],
      ['boots', 'armor_melee', 'plate_sabatons'],
      // Armor — Ranged (48)
      ['ranged_boots', 'armor_ranged', 'scout_boots'],
      ['ranged_gloves', 'armor_ranged', 'scout_bracers'],
      ['ranged_head', 'armor_ranged', 'scout_hoods'],
      ['ranged_arm', 'armor_ranged', 'scout_leather_armor'],
      ['ranged_legs', 'armor_ranged', 'scout_leggings'],
      ['ranged_cape', 'armor_ranged', 'scout_shrouds'],
      // Weapons (48)
      ['ranged_1h', 'weapons', 'armbroester'],
      ['ranged_wep', 'weapons', 'buer'],
      ['melee_1h', 'weapons', 'enhaandssvaerd'],
      ['magic_wep', 'weapons', 'stave'],
      ['melee_wep', 'weapons', 'tohaandssvaerd'],
      ['magic_1h', 'weapons', 'tryllestave'],
      // Tools & Ammo (40)
      ['arrows', 'tools_ammo', 'arrows'],
      ['rod', 'tools_ammo', 'fishing_rods'],
      ['hatchet', 'tools_ammo', 'hatchets'],
      ['pickaxe', 'tools_ammo', 'pickaxes'],
      ['runes', 'tools_ammo', 'runes'],
      // Resources — Farming (40)
      ['seed_tree', 'resources_farming', 'acorns'],
      ['seed_crop', 'resources_farming', 'crop_seeds'],
      ['crop', 'resources_farming', 'crops'],
      ['seed_herb', 'resources_farming', 'herb_seeds'],
      ['herb', 'resources_farming', 'herbs'],
      // Resources — Gathering (40)
      ['food', 'resources_gathering', 'cooked_fish'],
      ['log', 'resources_gathering', 'logs'],
      ['meal', 'resources_gathering', 'meals'],
      ['ore', 'resources_gathering', 'ores'],
      ['raw_fish', 'resources_gathering', 'raw_fish'],
      // Off-hands & Shields (24)
      ['shield', 'offhands', 'shield'],
      ['ranged_off', 'offhands', 'ranged_off'],
      ['magic_off', 'offhands', 'magic_off'],
      // Artisan Tools & Alembics (40)
      ['sickle', 'tools', 'sickle'],
      ['hammer', 'tools', 'hammer'],
      ['knife', 'tools', 'knife'],
      ['pan', 'tools', 'pan'],
      ['alembic', 'tools', 'alembic'],
      // Jewelry — Necklaces & Combat Rings (64)
      ['neck', 'jewelry', 'neck'],
      ['melee_neck', 'jewelry', 'melee_neck'],
      ['ranged_neck', 'jewelry', 'ranged_neck'],
      ['magic_neck', 'jewelry', 'magic_neck'],
      ['melee_ring', 'jewelry', 'melee_ring'],
      ['ranged_ring', 'jewelry', 'ranged_ring'],
      ['magic_ring', 'jewelry', 'magic_ring'],
      ['special_ring', 'jewelry', 'special_ring'],
    ];
    for (const [idPrefix, cat, filePrefix] of tiered) {
      for (let t = 1; t <= 8; t++) {
        map[`${idPrefix}_t${t}`] = `assets/icons/${cat}/${filePrefix}_t${t}.png`;
      }
    }
    // Resource Node Medallions (6 base fallbacks + 18 tiered variants)
    for (const id of ['crop_node', 'fishing_node', 'herb_node', 'ore_node', 'rune_node', 'tree_node']) {
      map[id] = `assets/icons/resource_nodes/${id}.png`;
      for (const band of ['low', 'mid', 'high']) {
        map[`${id}_${band}`] = `assets/icons/nodes/${id}_${band}.png`;
      }
    }
    // UI Icons (65)
    for (const id of [
      'armour', 'artisan', 'atk', 'blazer', 'combat', 'stat_con', 'expedition',
      'fishing_rod', 'gathering', 'grip', 'hatchet', 'herb_sickle', 'int',
      'loadout_presets', 'per', 'pickaxe', 'set_bonus', 'smithing_hammer',
      'str', 'toolbelt',
      'max_mp', 'relics', 'dungeon_pack', 'lock', 'merchant_scales', 'career_trophy',
      'refill', 'enter_door', 'quartermaster', 'skills_chart', 'attributes_star',
      'filter_all', 'filter_potions', 'filter_food', 'filter_materials',
      'ranged_bow', 'magic_wand', 'flee_boots', 'boss_crown', 'warning_counter', 'status_stun_vuln',
      'heal_vial', 'meal_meat', 'mana_orb', 'lightning_speed', 'drops_chest', 'timer_clock',
      'map_home', 'map_boss_skull', 'map_puzzle', 'map_key', 'map_waystone', 'map_trophy',
      'coin_gold', 'relic_token', 'pack_bag', 'lock_padlock', 'scroll_projection', 'compost_bucket',
      'boost_gather_low', 'boost_artisan_low', 'boost_combat_low',
      'boost_gather_high', 'boost_artisan_high', 'boost_combat_high',
    ]) {
      map[id] = `assets/icons/ui_icons/${id}.png`;
    }
    // High-tier Boost Potion & UI Key Aliases
    map.con = 'assets/icons/ui_icons/stat_con.png';
    map.pot_gatherer_high = 'assets/icons/ui_icons/boost_gather_high.png';
    map.pot_artisan_high = 'assets/icons/ui_icons/boost_artisan_high.png';
    map.pot_combat_high = 'assets/icons/ui_icons/boost_combat_high.png';
    map.boost_gatherer_low = 'assets/icons/ui_icons/boost_gather_low.png';
    map.boost_gatherer_high = 'assets/icons/ui_icons/boost_gather_high.png';
    map.coin = 'assets/icons/ui_icons/coin_gold.png';
    return map;
  })();

  const ITEM_ART_IDS = new Set([
    'heal_pot_1', 'heal_pot_2', 'heal_pot_t3', 'heal_pot_3', 'heal_pot_t5', 'heal_pot_4',
    'heal_pot_t7', 'heal_pot_t8', 'pot_mana', 'pot_mana_2', 'pot_mana_3', 'pot_mana_4',
    'pot_combat', 'pot_gatherer', 'pot_artisan', 'pot_rejuv', 'soul_heart',
    'gem_shard', 'frost_shard', 'dungeon_core', 'occult_essence', 'warped_crystal',
    'empty_vial', 'rune_essence', 'law_rune',
    'ring_crit_t1', 'ring_crit_t2', 'ring_crit_t3',
    'ring_wealth_t1', 'ring_wealth_t2', 'ring_wealth_t3',
    'ring_gather_t1', 'ring_gather_t2', 'ring_gather_t3',
    'ring_artisan_t1', 'ring_artisan_t2', 'ring_artisan_t3',
    'ring_ward_t1', 'ring_ward_t2', 'ring_ward_t3',
    'food_t1', 'food_t2', 'food_t3', 'food_t4', 'food_t5', 'food_t6', 'food_t7', 'food_t8',
    'meal_t1', 'meal_t2', 'meal_t3', 'meal_t4', 'meal_t5', 'meal_t6', 'meal_t7', 'meal_t8',
  ]);

  function renderIconHtml(itemId) {
    const baseId = (DH.Data && DH.Data.baseItemId) ? DH.Data.baseItemId(itemId) : String(itemId).replace(/__mw$/, '');
    const it = DH.Data && DH.Data.ITEMS && (DH.Data.ITEMS[itemId] || DH.Data.ITEMS[baseId]);
    const pngSrc = PNG_ICONS[baseId];
    if (pngSrc) {
      const alt = String((it && it.name) || baseId).replace(/"/g, '&quot;');
      return `<img src="${pngSrc}" class="ev-item-svg item-icon-png" style="object-fit:contain" alt="${alt}" draggable="false" />`;
    }

    if (!it) return '📦';

    if (ITEM_ART_IDS.has(baseId)) {
      const alt = String(it.name || baseId).replace(/"/g, '&quot;');
      return `<img class="ev-item-svg ev-item-art" src="assets/items/${baseId}.png" alt="${alt}" draggable="false" />`;
    }

    const c = palFor(it.tier || 1);

    // Rings
    if (it.slot === 'ring') {
      return svgRing(baseId, it.tier || 1, it.style || 'all');
    }

    // Toolbelt tools
    if (it.toolType) {
      if (it.toolType === 'pickaxe') return svgPickaxe(c);
      if (it.toolType === 'hatchet') return svgHatchet(c);
      if (it.toolType === 'rod') return svgRod(c);
      if (it.toolType === 'sickle') return svgSickle(c);
      if (it.toolType === 'hammer') return svgHammer(c);
      if (it.toolType === 'knife') return svgKnife(c);
      if (it.toolType === 'alembic' || it.toolType === 'pan') return svgAlembic(c);
    }

    // Weapons & Armour
    if (it.slot === 'weapon') {
      const is2h = it.handed === '2h';
      if (it.style === 'ranged') return svgBow(c, is2h);
      if (it.style === 'magic') return svgStaff(c, is2h);
      return svgSword(c, is2h);
    }
    if (it.slot === 'body') {
      if (it.style === 'ranged') return svgTunic(c);
      if (it.style === 'magic') return svgVestments(c);
      return svgCuirass(c);
    }
    if (it.slot === 'head') return svgHelm(c, it.style || 'melee');
    if (it.slot === 'legs') return svgLegs(c, it.style || 'melee');
    if (it.slot === 'shield') return svgShield(c, it.style || 'melee');
    if (it.slot === 'gloves') return svgGloves(c, it.style || 'melee');
    if (it.slot === 'boots') return svgBoots(c, it.style || 'melee');
    if (it.slot === 'cape') return svgCape(c, it.style || 'magic');
    if (it.slot === 'neck') return svgNeck(c, it.style || 'all');

    // Phase 2 Core Combat & Consumables (Potions, Ammo, Soul Heart)
    if (it.category === 'potion') return svgPotion(palFor(it.herbTier || it.tier || 1), it.effect);
    if (it.category === 'ammo') return it.ammoStyle === 'magic' ? svgRune(c) : svgArrow(c);
    if (baseId === 'soul_heart') return svgSoulHeart();

    // Phase 3 Resources, Food, Meals, Seeds, Base & Dungeon Materials
    if (baseId.startsWith('ore_')) return svgOre(c);
    if (baseId.startsWith('log_')) return svgLogs(c);
    if (baseId.startsWith('raw_fish_')) return svgRawFish(c);
    if (baseId.startsWith('food_')) return svgCookedFish();
    if (baseId.startsWith('meal_')) return svgMeal(c, baseId === 'meal_t2');
    if (baseId.startsWith('herb_')) return svgHerb(c);
    if (baseId.startsWith('crop_')) return svgCrop(c);
    if (it.category === 'seed' || baseId.startsWith('seed_')) return svgSeed(c, baseId.startsWith('seed_tree_'));
    if (baseId === 'empty_vial') return svgVial();
    if (baseId === 'rune_essence') return svgArcaneDust();
    if (baseId === 'law_rune') return svgLawRune();
    if (baseId === 'gem_shard') return svgShard('#4A90C2', '#BAE6FD');
    if (baseId === 'frost_shard') return svgShard('#38BDF8', '#E0F2FE');
    if (baseId === 'dungeon_core') return svgShard('#D9822B', '#FDE68A');
    if (baseId === 'occult_essence') return svgShard('#A855F7', '#E9D5FF');
    if (baseId === 'warped_crystal') return svgShard('#F43F5E', '#FDA4AF');

    return it.icon || '📦';
  }

  const NODE_ICON_IDS = {
    ore_node:     'ore_node',
    mining:       'ore_node',
    ore:          'ore_node',
    tree_node:    'tree_node',
    woodcutting:  'tree_node',
    tree:         'tree_node',
    log:          'tree_node',
    fishing_node: 'fishing_node',
    fishing:      'fishing_node',
    fish:         'fishing_node',
    raw_fish:     'fishing_node',
    herb_node:    'herb_node',
    herblore:     'herb_node',
    foraging:     'herb_node',
    herb:         'herb_node',
    rune_node:    'rune_node',
    runecrafting: 'rune_node',
    rune:         'rune_node',
    crop_node:    'crop_node',
    farming:      'crop_node',
    crop:         'crop_node',
  };

  function resolveNodeTierBand(nodeOrKey) {
    let tier = 0;
    if (typeof nodeOrKey === 'number') {
      tier = nodeOrKey;
    } else if (typeof nodeOrKey === 'string') {
      const m = nodeOrKey.trim().toLowerCase().match(/_t(\d+)$/);
      if (m) tier = Number(m[1]) || 0;
    } else if (nodeOrKey && typeof nodeOrKey === 'object') {
      if (Number(nodeOrKey.tier) > 0) {
        tier = Number(nodeOrKey.tier);
      } else {
        for (const cand of [nodeOrKey.itemId, nodeOrKey.dropId, nodeOrKey.id]) {
          if (typeof cand === 'string') {
            const m = cand.trim().toLowerCase().match(/_t(\d+)$/);
            if (m) { tier = Number(m[1]) || 0; break; }
          }
        }
      }
    }
    if (tier >= 7) return 'high';
    if (tier >= 4) return 'mid';
    if (tier >= 1) return 'low';
    return null;
  }

  function resolveNodeIconId(nodeOrKey) {
    if (!nodeOrKey) return null;
    if (typeof nodeOrKey === 'string') {
      const k = nodeOrKey.trim().toLowerCase();
      let base = null;
      if (NODE_ICON_IDS[k]) base = NODE_ICON_IDS[k];
      else if (k.startsWith('ore_') || k.includes('mining')) base = 'ore_node';
      else if (k.startsWith('log_') || k.includes('tree') || k.includes('woodcut')) base = 'tree_node';
      else if (k.startsWith('raw_fish') || k.includes('fish')) base = 'fishing_node';
      else if (k.startsWith('herb_') || k.includes('herblore') || k.includes('forag')) base = 'herb_node';
      else if (k.startsWith('rune') || k.includes('runecraft')) base = 'rune_node';
      else if (k.startsWith('crop_') || k.includes('farm')) base = 'crop_node';
      if (!base) return null;
      const band = resolveNodeTierBand(k);
      return (band && PNG_ICONS[`${base}_${band}`]) ? `${base}_${band}` : base;
    }
    if (typeof nodeOrKey === 'object') {
      const candidates = [
        nodeOrKey.nodeIcon,
        nodeOrKey.iconId,
        nodeOrKey.nodeType,
        nodeOrKey.type,
        nodeOrKey.kind,
        nodeOrKey.itemId,
        nodeOrKey.dropId,
        nodeOrKey.id,
        nodeOrKey.discipline,
      ];
      for (const cand of candidates) {
        const resolved = resolveNodeIconId(cand);
        if (resolved) {
          if (/_(?:low|mid|high)$/.test(resolved)) return resolved;
          const band = resolveNodeTierBand(nodeOrKey);
          return (band && PNG_ICONS[`${resolved}_${band}`]) ? `${resolved}_${band}` : resolved;
        }
      }
    }
    return null;
  }

  function renderNodeMedallion(nodeOrKey, opts = {}) {
    const iconId = resolveNodeIconId(nodeOrKey);
    const src = iconId && PNG_ICONS[iconId];
    if (!src) return (opts && opts.fallback) || (nodeOrKey && nodeOrKey.icon) || '🌿';
    const alt = String((opts && opts.alt) || (nodeOrKey && nodeOrKey.name) || iconId).replace(/"/g, '&quot;');
    const extraCls = opts && opts.className ? ` ${opts.className}` : '';
    return `<img src="${src}" class="room-node-medallion-img${extraCls}" alt="${alt}" draggable="false" />`;
  }

  const UI_ICON_FALLBACKS = {
    atk: '⚔️',
    str: '💪',
    con: '❤️',
    int: '🧠',
    per: '👁️',
    combat: '⚔️',
    gathering: '⛏️',
    artisan: '🔨',
    expedition: '🧭',
    armour: '🛡️',
    blazer: '🔥',
    set_bonus: '✨',
    grip: '✋',
    loadout_presets: '📋',
    toolbelt: '🧰',
    pickaxe: '⛏️',
    hatchet: '🪓',
    fishing_rod: '🎣',
    herb_sickle: '🌿',
    smithing_hammer: '🔨',
    max_mp: '✨',
    relics: '🔮',
    dungeon_pack: '🎒',
    lock: '🔒',
    merchant_scales: '⚖️',
    career_trophy: '🏆',
    refill: '🔁',
    enter_door: '🚪',
    quartermaster: '🧔',
    skills_chart: '📈',
    attributes_star: '⭐',
    filter_all: '📦',
    filter_potions: '🧪',
    filter_food: '🍖',
    filter_materials: '🪨',
    ranged_bow: '🏹',
    magic_wand: '🪄',
    flee_boots: '🏃',
    boss_crown: '👑',
    warning_counter: '🚨',
    status_stun_vuln: '💫',
    heal_vial: '🧪',
    meal_meat: '🍖',
    mana_orb: '🔵',
    lightning_speed: '⚡',
    drops_chest: '🎁',
    timer_clock: '⏱',
    map_home: '🏠',
    map_boss_skull: '💀',
    map_puzzle: '🧩',
    map_key: '🔑',
    map_waystone: '🌀',
    map_trophy: '🏆',
    coin_gold: '🪙',
    relic_token: '🔮',
    pack_bag: '🎒',
    lock_padlock: '🔒',
    scroll_projection: '📜',
    compost_bucket: '🪣',
    boost_gather_low: '🧪',
    boost_artisan_low: '🧪',
    boost_combat_low: '🧪',
    boost_gather_high: '🧪',
    boost_artisan_high: '🧪',
    boost_combat_high: '🧪',
  };

  function renderUiIcon(id, fallback = '', opts = {}) {
    const key = String(id || '').trim().toLowerCase();
    const fb = fallback || UI_ICON_FALLBACKS[key] || '';
    const src = PNG_ICONS[key];
    if (!src) return fb;
    const alt = String((opts && opts.alt) || key).replace(/"/g, '&quot;');
    const extraCls = opts && opts.className ? ` ${opts.className}` : '';
    const safeFb = String(fb).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/</g, '&lt;');
    return `<img src="${src}" class="ev-ui-icon${extraCls}" alt="${alt}" draggable="false" onerror="this.replaceWith(document.createTextNode('${safeFb}'))" />`;
  }

  function renderNavIcon(tabId) {
    return NAV_ICONS[tabId] || '';
  }

  DH.Icons = {
    TIER_PALETTE,
    PNG_ICONS,
    NODE_ICON_IDS,
    UI_ICON_FALLBACKS,
    html: renderIconHtml,
    ui: renderUiIcon,
    nav: renderNavIcon,
    nodeId: resolveNodeIconId,
    node: renderNodeMedallion,
  };
})(window.Eldervale);
