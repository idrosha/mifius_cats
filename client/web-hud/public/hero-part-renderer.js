/**
 * Realistic 2D modular painterly feline & dynamic equipment renderer for Mythfel ("котики").
 *
 * Renders separate 512×512 transparent PNG layers for EVERY anatomical bone
 * (digitigrade cat legs, 3/4 feline head/muzzle, tufted ears, fox-like tail, muscular arms)
 * and fitted metallic/ember equipment slots — so bones animate cleanly with zero clipping
 * and armor/weapons sit naturally on the body.
 */

const PART_CACHE = new Map();

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w = 512, h = 512) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

/**
 * Paint realistic directional fur along an arbitrary polygon/bezier silhouette.
 */
function paintFurShape(ctx, tracePath, bounds, pal, opts = {}) {
  const rand = mulberry32(opts.seed || 101);
  const count = opts.count || 900;
  const hairLen = opts.len || 11;
  const hairW = opts.width || 1.35;
  const dirAngle = opts.dirAngle ?? Math.PI * 0.55;
  const [bx, by, bw, bh] = bounds;

  ctx.save();
  tracePath(ctx);
  ctx.clip();

  // Soft 3D painterly shading base
  const gx = bx + bw * (opts.lightX ?? 0.68);
  const gy = by + bh * (opts.lightY ?? 0.25);
  const grad = ctx.createRadialGradient(gx, gy, bw * 0.08, bx + bw * 0.5, by + bh * 0.5, Math.max(bw, bh) * 0.85);
  grad.addColorStop(0, pal.light);
  grad.addColorStop(0.45, pal.mid);
  grad.addColorStop(0.82, pal.dark);
  grad.addColorStop(1, pal.deep);
  ctx.fillStyle = grad;
  ctx.fillRect(bx - 10, by - 10, bw + 20, bh + 20);

  // Fine directional ticked fur strands
  ctx.lineCap = "round";
  for (let i = 0; i < count; i++) {
    const x = bx + rand() * bw;
    const y = by + rand() * bh;
    const ang = dirAngle + (rand() - 0.5) * 0.42;
    const len = hairLen * (0.55 + rand() * 0.85);
    const pick = rand();
    let col = pal.mid;
    if (pick < 0.20) col = pal.deep;
    else if (pick < 0.48) col = pal.dark;
    else if (pick < 0.78) col = pal.mid;
    else if (pick < 0.93) col = pal.light;
    else col = pal.tip || pal.light;

    ctx.strokeStyle = col;
    ctx.lineWidth = hairW * (0.55 + rand() * 0.75);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }
  ctx.restore();

  // Soft furred edge rim light (facing right -> warm rim on right/top)
  if (opts.rim !== false) {
    ctx.save();
    tracePath(ctx);
    ctx.strokeStyle = opts.rimColor || "rgba(255, 206, 145, 0.36)";
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }
}

/* ============================================================================
 * HERO 1: tank-fire — Рыжий сомалийский кот-танк (Огонь)
 * Real domestic Ginger Somali Cat in 3/4 combat stance facing RIGHT (512×512).
 * Massive, broad-shouldered tank build with digitigrade feline hind legs.
 * ============================================================================ */

const SOMALI = {
  deep: "#3b1506",
  dark: "#752c0c",
  mid: "#b84e17",
  light: "#de7e34",
  tip: "#f6c17c",
};

const SOMALI_CREAM = {
  deep: "#8c613e",
  dark: "#bc8d60",
  mid: "#dfb88d",
  light: "#f4dec4",
  tip: "#fff6ea",
};

function renderTankFirePart(partName) {
  const c = makeCanvas(512, 512);
  const ctx = c.getContext("2d");

  switch (partName) {
    case "tail": {
      // Lush S-curved fox-like Somali plume tail behind pelvis (pivot 226, 332)
      paintFurShape(
        ctx,
        (g) => {
          g.beginPath();
          g.moveTo(234, 336);
          g.bezierCurveTo(175, 368, 108, 354, 86, 286);
          g.bezierCurveTo(72, 240, 88, 198, 126, 186);
          g.bezierCurveTo(154, 178, 166, 206, 152, 236);
          g.bezierCurveTo(138, 266, 146, 304, 188, 306);
          g.bezierCurveTo(212, 308, 228, 314, 242, 322);
          g.closePath();
        },
        [70, 180, 180, 195],
        SOMALI,
        { count: 1600, len: 14, width: 1.5, dirAngle: -2.2, seed: 11 }
      );
      break;
    }

    case "pelvis": {
      // Heavy muscular tank hips + dark leather combat belt with bronze buckle
      paintFurShape(
        ctx,
        (g) => {
          g.beginPath();
          g.moveTo(218, 276);
          g.quadraticCurveTo(276, 268, 330, 278);
          g.quadraticCurveTo(344, 320, 326, 356);
          g.quadraticCurveTo(274, 366, 218, 352);
          g.quadraticCurveTo(206, 314, 218, 276);
          g.closePath();
        },
        [206, 268, 140, 100],
        SOMALI,
        { count: 900, len: 10, seed: 21 }
      );
      // Leather combat belt
      const bg = ctx.createLinearGradient(212, 286, 334, 316);
      bg.addColorStop(0, "#3b2112");
      bg.addColorStop(0.5, "#5c351d");
      bg.addColorStop(1, "#2a160b");
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.moveTo(214, 288);
      ctx.quadraticCurveTo(274, 298, 334, 288);
      ctx.lineTo(332, 312);
      ctx.quadraticCurveTo(274, 322, 214, 310);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#1b0d06";
      ctx.lineWidth = 2;
      ctx.stroke();
      // Forged bronze belt buckle
      ctx.strokeStyle = "#c98b44";
      ctx.lineWidth = 3.5;
      ctx.strokeRect(284, 292, 24, 20);
      ctx.fillStyle = "#e6ae65";
      ctx.fillRect(294, 295, 4, 14);
      break;
    }

    case "leg_back_up": {
      // Digitigrade rear thigh (planted back-left, pivot 238, 330)
      paintFurShape(
        ctx,
        (g) => {
          g.beginPath();
          g.moveTo(222, 320);
          g.quadraticCurveTo(264, 316, 276, 350);
          g.quadraticCurveTo(260, 404, 224, 424);
          g.quadraticCurveTo(192, 412, 196, 368);
          g.closePath();
        },
        [190, 316, 92, 112],
        SOMALI,
        { count: 800, len: 10, dirAngle: 1.9, seed: 31 }
      );
      break;
    }

    case "leg_back_low": {
      // Digitigrade rear hock/shin + planted cat paw with claws (pivot 212, 412)
      paintFurShape(
        ctx,
        (g) => {
          g.beginPath();
          g.moveTo(202, 404);
          g.lineTo(234, 408);
          g.quadraticCurveTo(232, 444, 244, 464);
          g.quadraticCurveTo(222, 476, 186, 472);
          g.quadraticCurveTo(176, 462, 192, 448);
          g.closePath();
        },
        [176, 404, 72, 74],
        SOMALI,
        { count: 550, len: 8, dirAngle: 1.6, seed: 32 }
      );
      // Claws
      ctx.fillStyle = "#d9c6b0";
      for (const cx of [190, 202, 214, 226]) {
        ctx.beginPath();
        ctx.moveTo(cx, 468);
        ctx.lineTo(cx + 3, 478);
        ctx.lineTo(cx - 2, 475);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }

    case "leg_front_up": {
      // Digitigrade forward muscular thigh (bent forward-right, pivot 302, 330)
      paintFurShape(
        ctx,
        (g) => {
          g.beginPath();
          g.moveTo(278, 322);
          g.quadraticCurveTo(328, 318, 354, 362);
          g.quadraticCurveTo(362, 398, 334, 422);
          g.quadraticCurveTo(298, 416, 282, 376);
          g.closePath();
        },
        [276, 318, 88, 108],
        SOMALI,
        { count: 850, len: 10, dirAngle: 1.15, seed: 41 }
      );
      break;
    }

    case "leg_front_low": {
      // Digitigrade forward hock/shin + forward feline paw (pivot 324, 412)
      paintFurShape(
        ctx,
        (g) => {
          g.beginPath();
          g.moveTo(310, 404);
          g.lineTo(344, 408);
          g.quadraticCurveTo(344, 440, 384, 456);
          g.quadraticCurveTo(392, 472, 356, 474);
          g.quadraticCurveTo(318, 470, 304, 442);
          g.closePath();
        },
        [302, 404, 92, 74],
        SOMALI,
        { count: 600, len: 8, dirAngle: 1.2, seed: 42 }
      );
      ctx.fillStyle = "#d9c6b0";
      for (const cx of [360, 372, 384]) {
        ctx.beginPath();
        ctx.moveTo(cx, 468);
        ctx.lineTo(cx + 6, 475);
        ctx.lineTo(cx, 475);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }

    case "torso": {
      // Massive broad-shouldered Somali tank chest + cream ruff (pivot 278, 286)
      paintFurShape(
        ctx,
        (g) => {
          g.beginPath();
          g.moveTo(222, 166);
          g.quadraticCurveTo(276, 146, 334, 166);
          g.quadraticCurveTo(354, 224, 332, 294);
          g.quadraticCurveTo(276, 308, 218, 292);
          g.quadraticCurveTo(204, 226, 222, 166);
          g.closePath();
        },
        [204, 146, 152, 164],
        SOMALI,
        { count: 1600, len: 12, dirAngle: 1.55, seed: 51 }
      );
      // Lush Somali chest ruff (cream-apricot)
      paintFurShape(
        ctx,
        (g) => {
          g.beginPath();
          g.moveTo(262, 156);
          g.quadraticCurveTo(318, 156, 336, 196);
          g.quadraticCurveTo(334, 246, 294, 258);
          g.quadraticCurveTo(256, 242, 262, 156);
          g.closePath();
        },
        [254, 156, 86, 106],
        SOMALI_CREAM,
        { count: 720, len: 12, dirAngle: 1.45, seed: 52, rim: false }
      );
      break;
    }

    case "arm_back_up": {
      // Forward-extended far arm (right side of 3/4 stance, pivot 324, 184)
      paintFurShape(
        ctx,
        (g) => {
          g.beginPath();
          g.moveTo(314, 174);
          g.quadraticCurveTo(364, 182, 386, 218);
          g.quadraticCurveTo(372, 246, 338, 240);
          g.quadraticCurveTo(308, 222, 314, 174);
          g.closePath();
        },
        [308, 174, 82, 74],
        SOMALI,
        { count: 600, len: 10, dirAngle: 0.5, seed: 61 }
      );
      break;
    }

    case "arm_back_low": {
      // Forearm + combat leather bracer + clenched cat fist (pivot 364, 224)
      paintFurShape(
        ctx,
        (g) => {
          g.beginPath();
          g.moveTo(354, 216);
          g.lineTo(410, 184);
          g.quadraticCurveTo(432, 198, 418, 224);
          g.lineTo(368, 246);
          g.closePath();
        },
        [354, 184, 78, 66],
        SOMALI,
        { count: 480, len: 9, dirAngle: -0.4, seed: 62 }
      );
      // Leather bracer wraps
      ctx.save();
      ctx.translate(384, 214);
      ctx.rotate(-0.52);
      ctx.fillStyle = "#3a2318";
      ctx.fillRect(-18, -14, 34, 28);
      ctx.strokeStyle = "#f97316";
      ctx.lineWidth = 1.6;
      ctx.strokeRect(-18, -14, 34, 28);
      ctx.restore();
      break;
    }

    case "arm_front_up": {
      // Near muscular upper arm (left side of torso, pivot 236, 186)
      paintFurShape(
        ctx,
        (g) => {
          g.beginPath();
          g.moveTo(220, 174);
          g.quadraticCurveTo(260, 172, 266, 218);
          g.quadraticCurveTo(256, 260, 224, 262);
          g.quadraticCurveTo(202, 232, 220, 174);
          g.closePath();
        },
        [204, 172, 66, 94],
        SOMALI,
        { count: 650, len: 10, dirAngle: 1.65, seed: 71 }
      );
      break;
    }

    case "arm_front_low": {
      // Near forearm raised in guard + ember rune bracer + fist (pivot 236, 246)
      paintFurShape(
        ctx,
        (g) => {
          g.beginPath();
          g.moveTo(222, 236);
          g.lineTo(304, 192);
          g.quadraticCurveTo(328, 206, 314, 232);
          g.lineTo(242, 266);
          g.closePath();
        },
        [222, 192, 108, 76],
        SOMALI,
        { count: 540, len: 9, dirAngle: -0.45, seed: 72 }
      );
      // Ember rune bracer
      ctx.save();
      ctx.translate(274, 224);
      ctx.rotate(-0.48);
      ctx.fillStyle = "#2d1a12";
      ctx.fillRect(-24, -15, 46, 30);
      ctx.strokeStyle = "#f97316";
      ctx.lineWidth = 2;
      ctx.strokeRect(-24, -15, 46, 30);
      ctx.restore();
      break;
    }

    case "ear_back": {
      // Far pointed Somali ear (pivot 322, 92)
      paintFurShape(
        ctx,
        (g) => {
          g.beginPath();
          g.moveTo(306, 96);
          g.quadraticCurveTo(322, 54, 344, 42);
          g.quadraticCurveTo(348, 76, 334, 102);
          g.closePath();
        },
        [304, 40, 46, 66],
        SOMALI,
        { count: 280, len: 7, dirAngle: -1.2, seed: 81 }
      );
      break;
    }

    case "ear_front": {
      // Near large pointed Somali ear with lynx tip & cream tuft (pivot 272, 96)
      paintFurShape(
        ctx,
        (g) => {
          g.beginPath();
          g.moveTo(256, 102);
          g.quadraticCurveTo(256, 56, 272, 34);
          g.quadraticCurveTo(298, 64, 294, 104);
          g.closePath();
        },
        [254, 32, 46, 74],
        SOMALI,
        { count: 340, len: 7, dirAngle: -1.4, seed: 82 }
      );
      // Inner ear pink-cream
      ctx.fillStyle = "#dfa792";
      ctx.beginPath();
      ctx.moveTo(264, 96);
      ctx.quadraticCurveTo(266, 64, 274, 48);
      ctx.quadraticCurveTo(286, 72, 284, 98);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case "head": {
      // Authentic 3/4 realistic Somali cat skull & snout facing RIGHT (pivot 286, 152)
      paintFurShape(
        ctx,
        (g) => {
          g.beginPath();
          g.moveTo(250, 114);
          g.quadraticCurveTo(272, 82, 316, 86);
          g.quadraticCurveTo(342, 94, 348, 116);
          // Realistic cat bridge of nose & snout protruding right
          g.lineTo(362, 130);
          g.quadraticCurveTo(362, 146, 344, 154);
          g.quadraticCurveTo(312, 164, 274, 158);
          g.quadraticCurveTo(244, 146, 250, 114);
          g.closePath();
        },
        [244, 82, 122, 84],
        SOMALI,
        { count: 1200, len: 8, dirAngle: 0.2, seed: 91 }
      );
      // Cream-white feline muzzle pad & chin
      paintFurShape(
        ctx,
        (g) => {
          g.beginPath();
          g.moveTo(316, 132);
          g.quadraticCurveTo(348, 126, 360, 136);
          g.quadraticCurveTo(356, 152, 332, 156);
          g.quadraticCurveTo(312, 152, 316, 132);
          g.closePath();
        },
        [312, 126, 52, 34],
        SOMALI_CREAM,
        { count: 220, len: 5, seed: 92, rim: false }
      );
      // Realistic terracotta cat nose
      ctx.fillStyle = "#b55246";
      ctx.beginPath();
      ctx.moveTo(352, 128);
      ctx.lineTo(362, 131);
      ctx.lineTo(354, 137);
      ctx.closePath();
      ctx.fill();
      // Stern mouth line
      ctx.strokeStyle = "#2b1008";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(354, 137);
      ctx.quadraticCurveTo(348, 145, 332, 144);
      ctx.stroke();
      // Fine realistic whiskers
      ctx.strokeStyle = "rgba(255, 244, 230, 0.78)";
      ctx.lineWidth = 1.1;
      for (const dy of [-2, 2, 6]) {
        ctx.beginPath();
        ctx.moveTo(334, 140 + dy);
        ctx.quadraticCurveTo(306, 139 + dy * 1.3, 286, 144 + dy * 1.6);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(354, 138 + dy);
        ctx.quadraticCurveTo(372, 138 + dy * 1.2, 386, 143 + dy * 1.5);
        ctx.stroke();
      }
      break;
    }

    case "eyes_open": {
      // Fierce 3/4 almond amber-gold cat eyes with vertical slit pupils
      const drawEye = (ex, ey, rx, ry) => {
        ctx.save();
        ctx.translate(ex, ey);
        ctx.fillStyle = "#1a0a04";
        ctx.beginPath();
        ctx.ellipse(0, 0, rx + 2, ry + 1.5, -0.08, 0, Math.PI * 2);
        ctx.fill();
        const ig = ctx.createRadialGradient(0, -1, 1, 0, 0, rx);
        ig.addColorStop(0, "#ffe47a");
        ig.addColorStop(0.55, "#f59e0b");
        ig.addColorStop(1, "#9a3412");
        ctx.fillStyle = ig;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, -0.08, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#120703";
        ctx.beginPath();
        ctx.ellipse(1, 0, 1.9, ry * 0.85, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fff9e6";
        ctx.beginPath();
        ctx.arc(-2, -2, 1.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };
      drawEye(318, 114, 9.5, 6.2); // near eye
      drawEye(344, 114, 6.0, 5.4); // far 3/4 eye
      break;
    }

    case "eyes_closed": {
      ctx.strokeStyle = "#240d04";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(308, 115);
      ctx.quadraticCurveTo(318, 120, 328, 115);
      ctx.moveTo(338, 115);
      ctx.quadraticCurveTo(344, 119, 350, 115);
      ctx.stroke();
      break;
    }

    /* ---------- FITTED DYNAMIC EQUIPMENT (FULL PLATE TANK ARMOR SET) ---------- */

    case "eq_cape_ember": {
      // Long crimson battle cloak strictly BEHIND the entire body (parent: root, z: 2)
      const cg = ctx.createLinearGradient(262, 156, 220, 446);
      cg.addColorStop(0, "#991b1b");
      cg.addColorStop(0.55, "#5c0f0f");
      cg.addColorStop(1, "#240505");
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.moveTo(202, 166);
      ctx.quadraticCurveTo(262, 154, 322, 166);
      ctx.quadraticCurveTo(340, 290, 326, 430);
      ctx.lineTo(286, 412);
      ctx.lineTo(256, 438);
      ctx.lineTo(220, 412);
      ctx.lineTo(174, 434);
      ctx.quadraticCurveTo(176, 294, 202, 166);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.strokeStyle = "#2b1208";
      ctx.lineWidth = 2;
      ctx.stroke();
      break;
    }

    case "eq_armor_iron": {
      // Full heavy steel breastplate + high gorget collar + forged belt
      const ag = ctx.createLinearGradient(204, 158, 322, 278);
      ag.addColorStop(0, "#64748b");
      ag.addColorStop(0.45, "#334155");
      ag.addColorStop(1, "#0f172a");
      ctx.fillStyle = ag;
      ctx.beginPath();
      ctx.moveTo(206, 166);
      ctx.quadraticCurveTo(263, 150, 320, 166);
      ctx.quadraticCurveTo(332, 214, 314, 272);
      ctx.quadraticCurveTo(263, 286, 212, 272);
      ctx.quadraticCurveTo(194, 214, 206, 166);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.strokeStyle = "#2b1208";
      ctx.lineWidth = 2;
      ctx.stroke();
      // Neck gorget collar
      ctx.fillStyle = "#475569";
      ctx.beginPath();
      ctx.moveTo(222, 164);
      ctx.quadraticCurveTo(263, 178, 304, 164);
      ctx.quadraticCurveTo(298, 186, 263, 190);
      ctx.quadraticCurveTo(228, 186, 222, 164);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 2.4;
      ctx.stroke();
      // Metallic highlight chest plate
      ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
      ctx.beginPath();
      ctx.moveTo(220, 184);
      ctx.quadraticCurveTo(263, 178, 306, 184);
      ctx.quadraticCurveTo(298, 212, 263, 218);
      ctx.quadraticCurveTo(228, 212, 220, 184);
      ctx.closePath();
      ctx.fill();
      // Glowing ember core centered cleanly on chest
      const fg = ctx.createRadialGradient(263, 222, 2, 263, 222, 22);
      fg.addColorStop(0, "#fef08a");
      fg.addColorStop(0.45, "#f97316");
      fg.addColorStop(1, "rgba(234, 88, 12, 0)");
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(263, 222, 22, 0, Math.PI * 2);
      ctx.fill();
      // Forged belt + buckle
      ctx.fillStyle = "#5c260a";
      ctx.beginPath();
      ctx.roundRect(212, 258, 102, 16, 5);
      ctx.fill();
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.fillStyle = "#fbbf24";
      ctx.beginPath();
      ctx.roundRect(253, 257, 20, 18, 3);
      ctx.fill();
      ctx.strokeStyle = "#2b1208";
      ctx.lineWidth = 2;
      ctx.stroke();
      break;
    }

    case "eq_armor_pelvis": {
      // Steel hip tassets & armored fauld skirt covering pelvis + upper thighs
      const pg = ctx.createLinearGradient(212, 268, 316, 344);
      pg.addColorStop(0, "#475569");
      pg.addColorStop(0.55, "#1e293b");
      pg.addColorStop(1, "#0f172a");
      ctx.fillStyle = pg;
      // Left & right armored tasset plates
      ctx.beginPath();
      ctx.moveTo(214, 272);
      ctx.lineTo(312, 272);
      ctx.lineTo(324, 332);
      ctx.lineTo(286, 342);
      ctx.lineTo(263, 326);
      ctx.lineTo(240, 342);
      ctx.lineTo(204, 332);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 3;
      ctx.stroke();
      // Center crimson tabard strip
      ctx.fillStyle = "#881337";
      ctx.beginPath();
      ctx.moveTo(248, 274);
      ctx.lineTo(278, 274);
      ctx.lineTo(274, 342);
      ctx.lineTo(263, 354);
      ctx.lineTo(252, 342);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 2.4;
      ctx.stroke();
      break;
    }

    case "eq_armor_arm_front_up": {
      // Heavy spiked steel pauldron + upper arm plate on front arm
      const sg = ctx.createLinearGradient(170, 152, 236, 248);
      sg.addColorStop(0, "#94a3b8");
      sg.addColorStop(0.45, "#334155");
      sg.addColorStop(1, "#0f172a");
      // Upper arm sleeve plate
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.roundRect(174, 186, 56, 62, 18);
      ctx.fill();
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 3;
      ctx.stroke();
      // Massive rounded shoulder pauldron cap
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.moveTo(166, 198);
      ctx.quadraticCurveTo(164, 152, 204, 152);
      ctx.quadraticCurveTo(242, 156, 238, 196);
      ctx.quadraticCurveTo(202, 212, 166, 198);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 3.5;
      ctx.stroke();
      // Highlight rim
      ctx.strokeStyle = "#2b1208";
      ctx.lineWidth = 2;
      ctx.stroke();
      // Glowing rivet
      ctx.fillStyle = "#fb923c";
      ctx.beginPath();
      ctx.arc(202, 176, 5.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case "eq_armor_arm_front_low": {
      // Heavy steel vambrace / forearm gauntlet armor
      const vg = ctx.createLinearGradient(174, 234, 224, 304);
      vg.addColorStop(0, "#64748b");
      vg.addColorStop(0.5, "#334155");
      vg.addColorStop(1, "#0f172a");
      ctx.fillStyle = vg;
      ctx.beginPath();
      ctx.roundRect(174, 234, 48, 68, 14);
      ctx.fill();
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.strokeStyle = "#2b1208";
      ctx.lineWidth = 1.8;
      ctx.stroke();
      // Elbow guard plate
      ctx.fillStyle = "#94a3b8";
      ctx.beginPath();
      ctx.ellipse(198, 240, 22, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 2.4;
      ctx.stroke();
      break;
    }

    case "eq_armor_arm_back_up": {
      // Darker back shoulder pauldron + upper arm plate
      const bg = ctx.createLinearGradient(298, 154, 354, 248);
      bg.addColorStop(0, "#475569");
      bg.addColorStop(1, "#0f172a");
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.roundRect(298, 184, 52, 62, 16);
      ctx.fill();
      ctx.strokeStyle = "#b45309";
      ctx.lineWidth = 2.8;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(294, 194);
      ctx.quadraticCurveTo(296, 154, 326, 154);
      ctx.quadraticCurveTo(356, 158, 354, 196);
      ctx.quadraticCurveTo(324, 208, 294, 194);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#b45309";
      ctx.lineWidth = 3;
      ctx.stroke();
      break;
    }

    case "eq_armor_arm_back_low": {
      // Darker back forearm vambrace (gloves slot: forearm + paw)
      const bg = ctx.createLinearGradient(304, 234, 350, 304);
      bg.addColorStop(0, "#475569");
      bg.addColorStop(1, "#0f172a");
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.roundRect(304, 234, 44, 68, 13);
      ctx.fill();
      ctx.strokeStyle = "#b45309";
      ctx.lineWidth = 2.8;
      ctx.stroke();
      break;
    }

    case "eq_glove_front": {
      // Heavy steel gauntlet covering the front paw/fist (overlaps weapon handle!)
      const gg = ctx.createLinearGradient(178, 288, 228, 342);
      gg.addColorStop(0, "#94a3b8");
      gg.addColorStop(0.5, "#334155");
      gg.addColorStop(1, "#0f172a");
      ctx.fillStyle = gg;
      ctx.beginPath();
      ctx.moveTo(182, 294);
      ctx.quadraticCurveTo(202, 286, 224, 296);
      ctx.quadraticCurveTo(230, 314, 224, 330);
      ctx.quadraticCurveTo(204, 342, 186, 334);
      ctx.quadraticCurveTo(174, 318, 182, 294);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.strokeStyle = "#2b1208";
      ctx.lineWidth = 1.8;
      ctx.stroke();
      // Armored knuckle plates & finger segments
      ctx.fillStyle = "#cbd5e1";
      ctx.beginPath();
      ctx.roundRect(186, 306, 34, 10, 4);
      ctx.fill();
      ctx.strokeStyle = "#2b1208";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(194, 316); ctx.lineTo(194, 334);
      ctx.moveTo(205, 316); ctx.lineTo(205, 335);
      ctx.moveTo(215, 315); ctx.lineTo(215, 332);
      ctx.stroke();
      break;
    }

    case "eq_glove_back": {
      // Darker steel gauntlet covering back paw/fist
      const gg = ctx.createLinearGradient(304, 290, 352, 340);
      gg.addColorStop(0, "#475569");
      gg.addColorStop(1, "#0f172a");
      ctx.fillStyle = gg;
      ctx.beginPath();
      ctx.moveTo(310, 292);
      ctx.quadraticCurveTo(328, 286, 348, 296);
      ctx.quadraticCurveTo(352, 314, 346, 330);
      ctx.quadraticCurveTo(328, 340, 312, 334);
      ctx.quadraticCurveTo(300, 316, 310, 292);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#b45309";
      ctx.lineWidth = 2.8;
      ctx.stroke();
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(320, 316); ctx.lineTo(320, 332);
      ctx.moveTo(332, 316); ctx.lineTo(332, 332);
      ctx.stroke();
      break;
    }

    case "eq_boot_thigh_front": {
      // Full steel cuisse (thigh armor) covering entire front thigh down to knee guard
      const tg = ctx.createLinearGradient(204, 294, 276, 404);
      tg.addColorStop(0, "#64748b");
      tg.addColorStop(0.5, "#334155");
      tg.addColorStop(1, "#0f172a");
      ctx.fillStyle = tg;
      ctx.beginPath();
      ctx.moveTo(212, 298);
      ctx.quadraticCurveTo(244, 290, 272, 304);
      ctx.quadraticCurveTo(280, 350, 268, 396);
      ctx.quadraticCurveTo(242, 406, 218, 394);
      ctx.quadraticCurveTo(204, 348, 212, 298);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.strokeStyle = "#2b1208";
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.24)";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(240, 308);
      ctx.quadraticCurveTo(248, 346, 246, 384);
      ctx.stroke();
      break;
    }

    case "eq_boot_thigh_back": {
      // Darker steel cuisse covering entire back thigh down to knee guard
      const tg = ctx.createLinearGradient(272, 294, 344, 404);
      tg.addColorStop(0, "#475569");
      tg.addColorStop(1, "#0f172a");
      ctx.fillStyle = tg;
      ctx.beginPath();
      ctx.moveTo(276, 298);
      ctx.quadraticCurveTo(306, 290, 336, 304);
      ctx.quadraticCurveTo(344, 350, 332, 396);
      ctx.quadraticCurveTo(306, 406, 282, 394);
      ctx.quadraticCurveTo(272, 348, 276, 298);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#b45309";
      ctx.lineWidth = 2.8;
      ctx.stroke();
      break;
    }

    case "eq_boot_front": {
      // Digitigrade curved feline greave + knee guard + armored sabaton boot (hugs cat hock & paw)
      const bg = ctx.createLinearGradient(204, 376, 284, 492);
      bg.addColorStop(0, "#64748b");
      bg.addColorStop(0.5, "#334155");
      bg.addColorStop(1, "#0f172a");
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.moveTo(216, 382);
      ctx.quadraticCurveTo(244, 372, 268, 388);
      // Forward knee bulge -> curving back to feline hock -> down to paw
      ctx.quadraticCurveTo(266, 414, 248, 434);
      ctx.quadraticCurveTo(244, 450, 256, 462);
      ctx.quadraticCurveTo(280, 468, 284, 480);
      ctx.quadraticCurveTo(282, 492, 244, 492);
      ctx.quadraticCurveTo(216, 492, 212, 474);
      // Back hock curve (covers rear ankle fur completely!)
      ctx.quadraticCurveTo(206, 452, 200, 436);
      ctx.quadraticCurveTo(212, 416, 216, 382);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 3.2;
      ctx.stroke();
      ctx.strokeStyle = "#2b1208";
      ctx.lineWidth = 2;
      ctx.stroke();
      // Gold-trimmed knee guard
      ctx.fillStyle = "#94a3b8";
      ctx.beginPath();
      ctx.ellipse(244, 390, 23, 13, 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 2.6;
      ctx.stroke();
      // Armored toe ridge
      ctx.strokeStyle = "#fbbf24";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(222, 480);
      ctx.lineTo(278, 480);
      ctx.stroke();
      break;
    }

    case "eq_boot_back": {
      // Darker digitigrade feline greave + knee guard + armored boot on back leg
      const bg = ctx.createLinearGradient(272, 376, 352, 492);
      bg.addColorStop(0, "#475569");
      bg.addColorStop(1, "#0f172a");
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.moveTo(284, 382);
      ctx.quadraticCurveTo(312, 372, 336, 388);
      ctx.quadraticCurveTo(334, 414, 316, 434);
      ctx.quadraticCurveTo(312, 450, 324, 462);
      ctx.quadraticCurveTo(348, 468, 352, 480);
      ctx.quadraticCurveTo(350, 492, 312, 492);
      ctx.quadraticCurveTo(284, 492, 280, 474);
      ctx.quadraticCurveTo(274, 452, 268, 436);
      ctx.quadraticCurveTo(280, 416, 284, 382);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#b45309";
      ctx.lineWidth = 3;
      ctx.stroke();
      // Knee cap
      ctx.fillStyle = "#64748b";
      ctx.beginPath();
      ctx.ellipse(312, 390, 21, 12, 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#b45309";
      ctx.lineWidth = 2.4;
      ctx.stroke();
      break;
    }

    case "eq_helmet_iron": {
      // Full knight barbute helmet covering the whole head (crown, back, cheeks, brow)
      // with clean T-visor opening so eyes & brows stay 100% visible!
      ctx.save();
      ctx.translate(0, 6);
      const hg = ctx.createLinearGradient(204, 56, 326, 174);
      hg.addColorStop(0, "#94a3b8");
      hg.addColorStop(0.48, "#334155");
      hg.addColorStop(1, "#0f172a");

      // Golden top crest fin
      ctx.fillStyle = "#f59e0b";
      ctx.beginPath();
      ctx.moveTo(250, 68);
      ctx.quadraticCurveTo(274, 42, 298, 68);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#2b1208";
      ctx.lineWidth = 2.8;
      ctx.stroke();

      // Main full-head dome + back skull + cheek/jaw guards (higher brow arch above eyes!)
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.moveTo(210, 114);
      ctx.quadraticCurveTo(212, 62, 270, 62);
      ctx.quadraticCurveTo(320, 64, 324, 104);
      // Higher brow ridge cleanly ABOVE the eyes
      ctx.lineTo(318, 98);
      ctx.quadraticCurveTo(286, 86, 250, 100);
      // Near cheek guard curving down around jaw
      ctx.lineTo(254, 134);
      ctx.quadraticCurveTo(266, 154, 294, 162);
      ctx.quadraticCurveTo(266, 176, 224, 166);
      ctx.quadraticCurveTo(202, 152, 202, 132);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 3.2;
      ctx.stroke();
      ctx.strokeStyle = "#2b1208";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Far cheek / chin guard strip on right edge
      ctx.fillStyle = "#1e293b";
      ctx.beginPath();
      ctx.moveTo(318, 100);
      ctx.quadraticCurveTo(330, 128, 320, 156);
      ctx.lineTo(306, 158);
      ctx.quadraticCurveTo(314, 132, 310, 106);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Glowing ember gem on brow crest
      ctx.fillStyle = "#f97316";
      ctx.beginPath();
      ctx.arc(282, 79, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#fef08a";
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.restore();
      break;
    }

    case "eq_weapon_hammer": {
      // Heavy forged warhammer gripped INSIDE front paw fist (x: 204, y: 314)
      // Angled cleanly forward-downward so hammer head never overlaps the shield!
      ctx.save();
      ctx.translate(204, 314);
      ctx.rotate(1.42);
      ctx.fillStyle = "#5c260a";
      ctx.beginPath();
      ctx.roundRect(-5, -88, 10, 120, 4);
      ctx.fill();
      ctx.strokeStyle = "#2b1208";
      ctx.lineWidth = 3;
      ctx.stroke();
      // Pommel cap
      ctx.fillStyle = "#f59e0b";
      ctx.beginPath();
      ctx.arc(0, 32, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#2b1208";
      ctx.lineWidth = 2.5;
      ctx.stroke();
      // Hammer head
      const mg = ctx.createLinearGradient(-32, -110, 32, -72);
      mg.addColorStop(0, "#64748b");
      mg.addColorStop(0.5, "#334155");
      mg.addColorStop(1, "#0f172a");
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.roundRect(-32, -108, 64, 36, 7);
      ctx.fill();
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 3.2;
      ctx.stroke();
      // Ember core
      ctx.fillStyle = "#fb923c";
      ctx.beginPath();
      ctx.arc(0, -90, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }

    case "eq_shield_ember": {
      // Heavy ember kite shield mounted cleanly on back paw/forearm (shifted +14px right, zero overlap with hammer)
      ctx.save();
      ctx.translate(350, 302);
      ctx.rotate(-0.08);
      const sg = ctx.createRadialGradient(-10, -12, 5, 0, 0, 56);
      sg.addColorStop(0, "#9a3412");
      sg.addColorStop(0.65, "#431407");
      sg.addColorStop(1, "#1c0a04");
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.moveTo(-34, -46);
      ctx.lineTo(34, -46);
      ctx.lineTo(30, 12);
      ctx.quadraticCurveTo(0, 56, 0, 56);
      ctx.quadraticCurveTo(-30, 12, -30, 12);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 2.4;
      ctx.stroke();
      const bg = ctx.createRadialGradient(0, -4, 2, 0, -4, 17);
      bg.addColorStop(0, "#fef08a");
      bg.addColorStop(0.55, "#f97316");
      bg.addColorStop(1, "#9a3412");
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(0, -4, 12.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }

    default:
      return "";
  }

  return c.toDataURL("image/png");
}

export function resolveProceduralPart(src) {
  if (typeof src !== "string" || !src.startsWith("procedural:")) return null;
  if (PART_CACHE.has(src)) return PART_CACHE.get(src);

  const spec = src.slice("procedural:".length);
  const [heroId, partName] = spec.split("/");
  let dataUrl = "";

  if (heroId === "tank-fire" && partName) {
    dataUrl = renderTankFirePart(partName);
  }

  if (dataUrl) {
    PART_CACHE.set(src, dataUrl);
  }
  return dataUrl || null;
}

export const TANK_FIRE_EQUIPMENT_PRESETS = Object.freeze({
  none: {
    helmet: null,
    armor_torso: null,
    armor_pelvis: null,
    armor_arm_front_up: null,
    armor_arm_front_low: null,
    armor_arm_back_up: null,
    armor_arm_back_low: null,
    glove_front: null,
    glove_back: null,
    boot_thigh_front: null,
    boot_thigh_back: null,
    boot_front: null,
    boot_back: null,
    cape: null,
    weapon_main: null,
    weapon_off: null,
  },
  starter: {
    helmet: null,
    armor_torso: null,
    armor_pelvis: null,
    armor_arm_front_up: null,
    armor_arm_front_low: null,
    armor_arm_back_up: null,
    armor_arm_back_low: null,
    glove_front: null,
    glove_back: null,
    boot_thigh_front: null,
    boot_thigh_back: null,
    boot_front: null,
    boot_back: null,
    cape: null,
    weapon_main: "procedural:tank-fire/eq_weapon_hammer",
    weapon_off: "procedural:tank-fire/eq_shield_ember",
  },
  full_tank: {
    // Шлем (закрывает всю голову)
    helmet: "procedural:tank-fire/eq_helmet_iron",
    // Торс (грудь + живот + пояс + плечи)
    armor_torso: "procedural:tank-fire/eq_armor_iron",
    armor_pelvis: "procedural:tank-fire/eq_armor_pelvis",
    armor_arm_front_up: "procedural:tank-fire/eq_armor_arm_front_up",
    armor_arm_back_up: "procedural:tank-fire/eq_armor_arm_back_up",
    // Перчатки (предплечья + лапы/кулаки)
    armor_arm_front_low: "procedural:tank-fire/eq_armor_arm_front_low",
    armor_arm_back_low: "procedural:tank-fire/eq_armor_arm_back_low",
    glove_front: "procedural:tank-fire/eq_glove_front",
    glove_back: "procedural:tank-fire/eq_glove_back",
    // Сапоги (закрывают полностью ноги: бёдра + голени + стопы)
    boot_thigh_front: "procedural:tank-fire/eq_boot_thigh_front",
    boot_thigh_back: "procedural:tank-fire/eq_boot_thigh_back",
    boot_front: "procedural:tank-fire/eq_boot_front",
    boot_back: "procedural:tank-fire/eq_boot_back",
    // Плащ (строго со спины) + Оружие (внутри лапы) + Щит
    cape: "procedural:tank-fire/eq_cape_ember",
    weapon_main: "procedural:tank-fire/eq_weapon_hammer",
    weapon_off: "procedural:tank-fire/eq_shield_ember",
  },
});
