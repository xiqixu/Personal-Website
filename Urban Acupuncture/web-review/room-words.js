/* Letterpress layout in the plan's native coordinates. Canvas measures ink
   only. Both rooms stay SVG text, including the smallest infill. */
(() => {
  const plan = document.querySelector('.dw-plan');
  if (!plan) return;
  const ctx = document.createElement('canvas').getContext('2d');
  if (!ctx) return;
  const font = '400 512px RoomType, Archivo, Arial, sans-serif';
  const tiers = ['major', 'mid', 'secondary', 'small'];
  const node = name => document.createElementNS('http://www.w3.org/2000/svg', name);

  // Position the anchor words in the same coordinate system as the yellow
  // floor plan. Each entry gives ink bounds, label and grey value. Split a
  // few phrases so the narrow gaps between words can hold miniature type.
  // Empty slots reserve irregular pockets for the smaller infill.
  const rooms = [
    {
      id: 'a',
      vocabulary: ['Housing','Nano Flats','Affordability','Supply'],
      blocks: [
        [154,84,211,55,'Nano Flats',66],
        [87,144,278,72,'Affordability',164],
        [135,206,136,75,'Nano',182],[294,206,134,75,'Flats',182],
        [175,207,51,13,'Nano Flats',117],[230,207,59,15,'Affordability',138],
        [410,189,92,39,'Housing',149],[432,226,45,11,'Nano Flats',167],
        [431,241,68,18,'Affordability',89],[433,261,53,26,'Supply',132],
        [65,254,67,27,'Housing',171],[102,244,30,8],
        [112,287,392,103,'Affordability',163],
        [69,288,44,58],[67,348,41,20,'Supply',117],
        [216,287,63,16,'Affordability',153],[307,288,37,16,'Housing',87],
        [82,374,196,110,'Nano',135],[312,374,194,110,'Flats',135],
        [142,382,56,15,'Nano Flats',181],[202,374,91,22,'Nano Flats',171],
        [138,372,61,7],[281,399,28,80],[332,402,22,12],[332,454,23,27],
        [377,376,45,21,'Supply',112],[67,489,59,24,'Housing',175],
        [130,487,297,125,'Housing',116],
        [191,489,84,23,'Affordability',97],[279,486,32,22],
        [332,488,69,18,'Nano Flats',172],[405,486,24,21],
        [432,488,72,38,'Supply',96],
        [69,516,15,8],[88,515,37,20,'Supply',125],[81,538,45,17,'Housing',175],
        [90,559,36,18,'Supply',114],[67,585,59,32,'Supply',170],
        [431,532,69,30,'Housing',174],[427,564,57,24,'Housing',158],
        [429,589,54,22,'Housing',102],
        [129,592,221,113,'Supply',117],[349,642,155,79,'Supply',188],
        [176,594,78,19,'Affordability',157],[260,594,31,15,'Supply',115],
        [315,592,62,17,'Nano Flats',169],
        [365,617,97,26,'Affordability',157],[468,614,34,27],[379,645,42,10],[425,645,26,10],
        [85,619,41,13,'Nano Flats',127],[84,637,42,41],
        [84,688,88,46,'Supply',115],[96,738,78,20,'Nano Flats',158],
        [179,695,198,85,'Housing',139],[274,687,25,20],[232,688,20,17],
        [382,718,115,47,'Housing',65],[421,759,51,13,'Affordability',131],
        [139,767,146,63,'Housing',104],[289,774,206,55,'Affordability',163],
        [113,826,162,45,'Affordability',67],[288,824,162,41,'Nano Flats',115]
      ]
    },
    {
      id: 'b',
      vocabulary: ['Housing','Supply','Minimum','Area','Overcrowding','Living Space'],
      blocks: [
        [703,63,145,35,'Overcrowding',168],[704,99,137,35,'Living Space',145],
        [705,133,161,82,'Supply',173],[841,134,61,14,'Overcrowding',149],
        [906,143,54,14,'Overcrowding',122],[885,165,35,15,'Housing',161],
        [940,174,31,16,'Supply',159],[865,185,71,21,'Minimum',107],[941,195,31,18],
        [566,149,36,14,'Housing',178],[582,164,43,27,'Area',157],
        [583,195,80,20,'Living Space',90],
        [560,219,105,47,'Housing',182],[669,205,207,61,'Minimum',155],
        [884,219,76,49,'Area',93],[564,263,68,17,'Living Space',175],
        [566,282,66,34,'Supply',155],[637,270,258,64,'Overcrowding',92],
        [670,270,80,9],[758,270,51,9],[848,270,30,8],
        [913,290,57,15,'Living Space',95],[899,305,52,29,'Area',115],[908,273,57,14],
        [583,320,109,33,'Minimum',174],[558,321,22,34],
        [698,326,119,68,'Living',145],[829,326,119,68,'Space',145],
        [951,338,19,44],[730,327,24,9],[770,327,35,9],[599,356,60,12],
        [576,358,112,57,'Supply',147],[556,373,17,28],
        [722,385,58,24,'Housing',156],[782,397,27,13,'Housing',83],
        [831,395,25,15,'Area',156],[866,388,94,25,'Living Space',152],
        [561,405,30,20,'Area',170],[557,428,32,40],
        [590,410,96,56,'Area',101],[689,395,207,89,'Housing',168],
        [900,417,67,29,'Housing',161],[900,448,68,40,'Area',114],
        [610,472,27,16,'Area',120],[655,470,12,16],
        [670,473,74,17,'Overcrowding',171],[788,472,62,14,'Living Space',151],
        [558,471,172,102,'Living',146],[751,471,171,102,'Space',146],
        [733,494,15,47],[927,491,38,22,'Area',175],[926,518,39,21,'Supply',166],
        [923,549,45,24,'Supply',113],[636,556,54,16,'Minimum',128],
        [736,556,48,14,'Minimum',80],[805,558,51,13,'Living Space',132],
        [895,555,21,13,'Area',127],[559,558,24,45],
        [587,559,378,94,'Overcrowding',146],
        [576,639,300,91,'Minimum',64],
        [656,640,35,17,'Supply',145],[744,640,60,17,'Minimum',118],
        [808,640,64,15,'Overcrowding',158],[877,640,46,12,'Living Space',90],
        [880,658,82,36,'Housing',75],[880,702,85,21,'Overcrowding',164],[880,725,85,8],
        [561,735,112,28,'Living Space',114],[565,766,100,24,'Overcrowding',132],
        [565,790,44,13,'Minimum',101],[613,793,50,20,'Housing',113],[624,813,37,11,'Minimum',111],
        [668,735,144,86,'Area',64],[705,735,33,16],[742,735,44,18,'Housing',134],
        [816,735,141,60,'Housing',99],[816,789,144,43,'Minimum',65],
        [595,824,189,47,'Overcrowding',111],[789,836,119,29,'Overcrowding',166]
      ]
    }
  ];

  function draw() {
    ctx.font = font;
    const metrics = new Map();
    function measure(word) {
      if (!metrics.has(word)) {
        const m = ctx.measureText(word);
        metrics.set(word, {
          x:m.actualBoundingBoxLeft, y:m.actualBoundingBoxAscent,
          w:m.actualBoundingBoxLeft + m.actualBoundingBoxRight,
          h:m.actualBoundingBoxAscent + m.actualBoundingBoxDescent
        });
      }
      return metrics.get(word);
    }
    if (!measure('Housing').h) return;
    for (const {id, vocabulary, blocks} of rooms) {
      const svg = node('svg');
      svg.setAttribute('viewBox', '22 4 1590 920');
      svg.setAttribute('aria-hidden', 'true');
      svg.setAttribute('focusable', 'false');
      svg.setAttribute('class', 'dw-room-' + id);
      svg.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
      const bands = new Map();
      const style = node('style');
      // Blend adjacent reveal curves in eighth steps. Only the opacity
      // groups change on scroll. There is no text reflow or raster scaling.
      style.textContent = '.dw-motion .dw-plan .dw-ink{opacity:var(--reveal)}';
      svg.append(style);
      svg.setAttribute('paint-order','stroke fill');
      svg.setAttribute('stroke','#fffc');
      svg.setAttribute('stroke-width','9');
      svg.setAttribute('stroke-linejoin','round');
      let slot;
      function place(x, y, w, h, word, grey) {
        const m = measure(word);
        // Size and shade contribute independently to the reveal.
        const strength = h * measure('H').h / m.h + (125-grey)*.25;
        const band = Math.max(0, Math.min(24, Math.round((92-strength)/3.55)));
        if (!bands.has(band)) {
          const g = node('g');
          const t = Math.floor(band/8), u = band%8/8;
          const a = tiers[t], b = tiers[Math.min(t+1, 3)];
          g.setAttribute('class', 'dw-ink dw-' + a);
          g.style.font = font;
          g.style.letterSpacing = '0';
          g.style.setProperty('--reveal',
            'calc(var(--dw-'+a+',1) * '+(1-u)+' + var(--dw-'+b+',1) * '+u+')');
          bands.set(band, g);
          svg.append(g);
        }
        const text = node('text');
        text.setAttribute('transform', 'translate('+x+' '+y+') scale('+(w/m.w)+' '+(h/m.h)+')');
        text.setAttribute('x', m.x);
        text.setAttribute('y', m.y);
        text.setAttribute('fill', 'rgb('+grey+','+grey+','+grey+')');
        text.setAttribute('data-slot', slot);
        text.style.textRendering = 'geometricPrecision';
        text.textContent = word;
        bands.get(band).append(text);
      }
      // Divide each pocket into uneven lines. Prefer words that fit the
      // space with similar condensation and avoid immediate repetitions.
      let seed = id.charCodeAt(0), previous;
      function vary() {
        seed = (seed * 48271) % 2147483647;
        return seed / 2147483647;
      }
      function fill(x,y,w,h) {
        if (h > 17 || (h > 12 && w < h*2.1)) {
          const split = Math.round((h-3) * (.40 + .20*vary()));
          fill(x,y,w,split);
          fill(x,y+split+3,w,h-split-3);
        } else if (w > h*6.1) {
          const split = Math.round((w-4) * (.38 + .24*vary()));
          fill(x,y,split,h);
          fill(x+split+4,y,w-split-4,h);
        } else {
          let pick, best = Infinity;
          for (const word of vocabulary) {
            const m = measure(word);
            const fit = w*m.h/(h*m.w);
            const beside = blocks.some(([bx,by,bw,bh,label]) => label === word &&
              x < bx+bw+12 && x+w+12 > bx && y < by+bh+12 && y+h+12 > by);
            const score = Math.abs(Math.log(fit)) + .30*vary() +
              (word === previous ? .48 : 0) + (beside ? .6 : 0);
            if (score < best) { best = score; pick = word; }
          }
          place(x,y,w,h,pick,Math.round(94 + vary()*85));
          previous = pick;
        }
      }
      blocks.forEach((box, i) => {
        slot = i;
        if (box[4]) place(...box);
        else fill(...box);
      });
      plan.querySelector('.dw-room-' + id).replaceWith(svg);
    }
  }
  if (document.fonts) document.fonts.load(font).then(draw, draw);
  else draw();
})();
