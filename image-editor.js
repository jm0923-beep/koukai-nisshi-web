// Image annotation editor: crop, text, line, arrow, rectangle, ellipse,
// freehand pen and click-by-click polyline, with colour / thickness / font-size
// choices and undo. Shift constrains rect/ellipse to squares/circles and
// lines to 45-degree steps. An ellipse is dragged out from its centre (v1.0.39).
// The 選択・移動 tool picks a drawn shape to drag, nudge with the arrow keys,
// recolour, change the line or text size of, delete, or copy and paste (v1.0.41).
// Dotted guide lines follow the pointer across the whole picture (v1.0.42), to read off
// where it is against a chart's time and price axes (always on since v1.0.244, the owner removed the 補助線 button).
// A picked shape has handles to resize it (v1.0.45); see resizeShape.
// v1.0.47: a click on a drawn shape picks it with any tool (a drag still draws over it; v1.0.48
// also with 文字 and 折れ線, and a shape under the pointer gets a faint frame and a hand), and
// text can wrap: Enter starts a new line, and text given a width (drag a box with 文字, or
// the left/right handles of picked text) wraps inside it ("wrap", in picture pixels).
// v1.0.49: Ctrl+click picks several shapes, to move, recolour, delete or copy them together.
// v1.0.51: double-clicking drawn text opens it for rewriting, keeping its colour, size and place.
// v1.0.56: 点 places filled dots (size from a list of numbers, like font sizes), and 塗りつぶし fills □ ○.
// v1.0.65: with 点 a click places a dot on top of other shapes too; it picks only a dot right under it (pickAt).
// A press on a picked shape moves it even where another shape's edge is near, e.g. a pasted copy (pressAt).
// v1.0.72: every drawing tool draws on top of other shapes (a 丸 no longer gets picked when a 折れ線 starts on it).
// Only 選択・移動 picks any shape with a click; 点 still picks a dot and 文字 a text right under it (pickAt).
// Double-clicking drawn text still rewrites it with any tool. 黄 became オレンジ (#FB8C00).
// v1.0.73: only white text has an outline (outlined); a line thickness 最細 (xxs) below 極細.
// v1.0.74: the thickness is a slider (0.4〜16) instead of named steps, and sets the thickness of text too.
// v1.0.75: the dot size is a slider too (2〜100, whole numbers) instead of a list.
// v1.0.76: a size set on picked dots carries on to the next dots. v1.0.77: a dot just placed is picked at once (isAutoPick).
// v1.0.79: so are shapes and text just drawn; Enter or a click lets go of it (the click no longer places the next dot).
// v1.0.80: pen strokes too; a picked line has a frame; every tool picks a shape by a click on it; a box dragged
//          with 選択・移動 picks the shapes inside; Ctrl+A picks all.
// v1.0.81: drawing tools draw on top of shapes again (a dot on a line); a right-click picks with any tool.
// v1.0.82: a click with a drawing tool always draws (it lets go of the picked shapes at the same time).
// v1.0.88: letters chosen in the text box take a colour of their own (runs); with none chosen, the whole text changes.
// v1.0.89: 文字の縁 turns an edge round text on or off, with its colour (the same six) and how strong it is (edge).
// v1.0.95: ✖ (cross) draws the two diagonals of a dragged box, like 四角 without its sides.
// v1.0.96: what is set on the thing just drawn carries on to the next ones again (isAutoPick).
// v1.0.110: ⇔ 両矢印 puts a head at the start of an arrow too (both), and 下線 underlines text (underline).
// v1.0.120: 重なり順 (最前面へ・前面へ・背面へ・最背面へ) in the bar and in a right-click menu reorders the picked
//           shapes. The order of shapes is the order they are painted in, so it is kept with the drawing.
// v1.0.137: ⛓ 一体化 (Ctrl+G) makes the picked shapes one (group): a click on any of them picks them all, so they
//           move, recolour, copy and delete together; 一体化を解除 (Ctrl+Shift+G) parts them again. ペンの矢印
//           (なし・片側・両側) puts a head at the end of a pen stroke, or at both ends (head).
// v1.0.139: 矢印 ← 始点 / 終点 → puts a head on or off at each end of a pen stroke or an arrow, whichever way it was
//           drawn (headsOf / setHeads). It replaces ⇔ 両矢印 and ペンの矢印 (なし・片側・両側).
// v1.0.140: the same for 折れ線 (head, as for pen strokes), except a closed one, which has no ends.
// v1.0.150: 縁 (before, 文字の縁) puts an edge round the drawn shapes too (edge, as for text), with its colour and 濃さ.
// v1.0.151: 縁の太さ makes the edge of text and shapes thicker or thinner than it comes by itself (edge.w).
// v1.0.236: 線の種類 (実線・破線・点線) for 直線 (dash). The picture is drawn in screen pixels (sizeBacking), straight lines
//           lie on whole screen pixels (crispLine), and a 直線 / 矢印 within 2 degrees of level or upright becomes exactly so.
// v1.0.246: a picked polyline has a round handle on each bend, dragged to move that bend alone (handlesFor "v<i>");
//           ⇅ 上下反転 in 選んだ書き込み and the right-click menu turns the picked shapes upside down (flipShapesV).
// v1.0.277: 揃え線. What is drawn, moved or resized lines up its left / centre / right and top / middle / bottom with
//           the other shapes and the picture (pulled within 6 screen pixels), and thin pink lines show it (alignSnap).
// v1.0.289: 太字 (B, Ctrl+B), 下線 (U, Ctrl+U) and 縁 go, like 色, to the letters chosen in the text box only (marks);
//           with none chosen, to the whole text. 太字 thickens the letters with a line of their own colour.
//
// Annotations are kept as data, not burned into the original:
//   crop   { x, y, w, h }                  in original-image pixels
//   shapes [{ type, color, size, ... }]    in original-image pixels
//     size: line width in units of longest side/1000 (v1.0.74); before, a name (xxs〜l, see LINE)
//     text: fontSize (units of longest side/1000); older data has only size;
//           wrap (optional, v1.0.47): width to wrap at, in original-image pixels
//           thick (optional, v1.0.74): thickness from the slider (textThick; every 0.1 shows since v1.0.326); no size
//           runs (optional, v1.0.88): [[start, end, colour], ...] letters in another colour than color
//           edge (optional, v1.0.89): false, or { color, alpha } for an edge round the letters; without it, white letters get a dark edge
//           bold (optional, v1.0.86 only): true bold / false regular; without it, as thick says (the 太字 button was removed in v1.0.87)
//           underline (optional, v1.0.110): true for a line under the letters (the 下線 button)
//           flow (optional, v1.0.325): true once a width drag took out the breaks inside sentences (joinBreaks)
//           marks (optional, v1.0.289): [[start, end, { b, u, e }], ...] letters in their own style, indices as in runs:
//                 b true 太字; u true / false 下線 other than underline; e an edge other than edge (false: none).
//                 Older versions draw those letters as the rest of the text.
//     arrow: a head at the end (x2, y2); both (optional, v1.0.110): true for a head at the start (x1, y1) too;
//            head (optional, v1.0.139): "start" for a head at the start only, "none" for no head (older versions draw the end's)
//     pen: points [[x,y]...]; head (optional, v1.0.137): "end" for a head where the stroke was let go, "both" for one at the start too,
//          "start" (v1.0.139) for one at the start only (older versions draw it at the end)
//     poly: points [[x,y]...], closed; head (optional, v1.0.140): as for pen, never on a closed one (older versions draw no head)
//     line: x1, y1, x2, y2; dash (optional, v1.0.236): "dash" 破線 or "dot" 点線 (older versions draw it solid)
//     dash on arrow, rect, ellipse, cross and poly too since v1.0.258 (older versions draw them solid). Since v1.0.258 there
//     is no 矢印 tool: 直線 with 矢じり makes an arrow, and 矢じり なし on an arrow makes it a line again (setHeads).
//     cross (v1.0.95): x1, y1, x2, y2 like rect, no fill
//     brace (v1.0.313): ｛ in the box x1, y1, x2, y2, along its longer side; the point is on the side of (x1, y1), so the order of
//                       the two corners is its direction: ｛ x1 < x2, ｝ x1 > x2, ⏞ y1 < y2, ⏟ y1 > y2 (older versions do not draw it)
//     rect / ellipse: fill (optional, v1.0.56): the inside is painted in the line's colour
//     dot (v1.0.56): x, y (centre), dotSize (diameter, same unit as fontSize); no size (thickness)
//     any shape: group (optional, v1.0.137): a number shared by the shapes made one with 一体化
//     any shape but text: edge (optional, v1.0.150): false or missing for none, or { color, alpha } for an edge round
//                         its lines, heads and fills (older versions draw it without)
//     edge.w (optional, v1.0.151, text and shapes): how many times as thick as the edge comes by itself (EDGE_W_MIN〜EDGE_W_MAX); without it, 1
// so an edit can be reopened later on top of the untouched original.
//
// window.ImageEditor.open({ url, crop, shapes, separateWindow, onApply }) resolves with
//   null                                  when cancelled / nothing changed
//   { empty:true }                        when everything was cleared (back to the original)
//   { empty:false, crop, shapes, blob }   with the rendered PNG otherwise
//
// separateWindow (Windows app, v1.0.36): the editor opens in its own window, which can be
// moved to another display while the record is edited in the main window. Only one such
// window at a time; opening another just brings it to the front (and resolves null).
// The main process places it (last position, if still on a screen) and remembers where it was.
//
// onApply (with separateWindow, v1.0.37): 「書き込みを反映」 hands the same result object to
// onApply (which returns a promise) and the window stays open for more work; only ✕ 閉じる
// closes it, and open() then resolves null. Each later 反映 again sends the whole drawing.
(function(){
  "use strict";

  var COLORS = [
    { v:"#E53935", n:"赤" }, { v:"#FB8C00", n:"オレンジ" }, { v:"#1E88E5", n:"青" },
    { v:"#43A047", n:"緑" }, { v:"#FFFFFF", n:"白" }, { v:"#111111", n:"黒" }
  ];
  var TOOLS = [
    // v1.0.258 (the owner): no 矢印 tool; 直線 with 矢じり draws one (stored as type "arrow", see setHeads)
    ["move","✥","選択・移動"], ["pen","✎","ペン"], ["poly","⋀","折れ線"], ["line","／","直線"], ["rect","□","四角"],
    ["ellipse","○","丸"], ["cross","✖","バツ"], ["dot","●","点"], ["brace","{","かっこ ｛"], ["text","A","文字"], ["crop","⌗","トリミング"]
  ];
  // Drawn one at a time unless started with Shift: the tool then goes back to 選択・移動 (v1.0.83 for the shapes,
  // v1.0.84 also ペン and 点; 折れ線 and 文字 do the same in finishPoly and commitText).
  var SHAPE_TOOLS = ["pen", "line", "arrow", "rect", "ellipse", "cross", "dot", "brace"];
  // 重なり順 (v1.0.120): [how, mark, name, title]. The shortcuts are the ones common drawing programs use.
  var ORDERS = [
    ["front", "⇈", "最前面へ", "選んだ書き込みをいちばん上に重ねる（Ctrl+Shift+]）"],
    ["forward", "↑", "前面へ", "選んだ書き込みを、上に重なっている書き込みの1つ上へ（Ctrl+]）"],
    ["backward", "↓", "背面へ", "選んだ書き込みを、下に重なっている書き込みの1つ下へ（Ctrl+[）"],
    ["back", "⇊", "最背面へ", "選んだ書き込みをいちばん下に置く（Ctrl+Shift+[）"]
  ];
  // 矢じり (v1.0.139 two buttons ← 始点 / 終点 →; v1.0.258 the owner: one pull-down in 道具 with なし・右・左・両方).
  // [value, mark, name]: 右 is the right-hand end as it looks, 左 the left-hand one (sideHeads; before, the end
  // where the drawing ended / began). An upright line: 右 where the drawing ended.
  // なし is written out: a ─ looked like 線の種類's 実線 beside it.
  var HEAD_CHOICES = [["", "●─●", "なし（矢じりを付けない）"], ["end", "→", "右（右側の端）"], ["start", "←", "左（左側の端）"], ["both", "↔", "両方"]];
  function headVal(h){ return h[0] && h[1] ? "both" : h[0] ? "start" : h[1] ? "end" : ""; }
  function valHeads(v){ return [v === "start" || v === "both", v === "end" || v === "both"]; }
  // 線の種類 (v1.0.236): [the line's dash value ("" = none), name] for 直線.
  // v1.0.253: the marks only (the owner, to fit the bar in two rows); the names are each option's title.
  // v1.0.258 (the owner): 四角・丸・✖・折れ線 (and 矢印) take it too.
  var LINE_DASHES = [["", "━", "実線"], ["dash", "╍", "破線"], ["dot", "┈", "点線"]];
  var DASH_TYPES = ["line", "arrow", "rect", "ellipse", "cross", "poly", "brace"];
  // 塗りつぶし (v1.0.258): the usual paint bucket (tipped bucket, a drop, and a bar in the colour being drawn with)
  var BUCKET_SVG = '<svg class="imged-bucket" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">' +
    '<path fill="currentColor" d="M16.56 8.94 7.62 0 6.21 1.41l2.38 2.38-5.15 5.15a1.49 1.49 0 0 0 0 2.12l5.5 5.5c.29.29.68.44 1.06.44s.77-.15 1.06-.44l5.5-5.5c.59-.58.59-1.53 0-2.12zM5.21 10 10 5.21 14.79 10H5.21zM19 11.5s-2 2.17-2 3.5c0 1.1.9 2 2 2s2-.9 2-2c0-1.33-2-3.5-2-3.5z"/>' +
    '<rect class="imged-bucket-bar" fill="currentColor" x="2" y="20" width="20" height="4" rx="1"/></svg>';
  // 縁 on / off (v1.0.282, the owner): a letter A with a red edge around it, like text with an edge
  var EDGE_SVG = '<svg class="imged-ico" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">' +
    '<text x="12" y="19.5" text-anchor="middle" font-size="20" font-weight="900" font-family="Arial, sans-serif"' +
    ' fill="currentColor" stroke="#E53935" stroke-width="3.2" stroke-linejoin="round" paint-order="stroke">A</text></svg>';
  function canDash(s){ return DASH_TYPES.indexOf(s.type) >= 0; }
  // The heads of a pen stroke, a polyline or an arrow as [at the start, at the end], and setting them (see the data notes above).
  function headsOf(s){
    if(s.type === "arrow"){ return s.both ? [true, true] : s.head === "start" ? [true, false] : s.head === "none" ? [false, false] : [false, true]; }
    return [s.head === "start" || s.head === "both", s.head === "end" || s.head === "both"];
  }
  function setHeads(s, h){
    delete s.head; delete s.both;
    if(s.type === "line" || s.type === "arrow"){
      // v1.0.258: a 直線 with a head is stored as an arrow (as older versions draw it), one with none as a 直線
      s.type = h[0] || h[1] ? "arrow" : "line";
      if(s.type === "arrow"){ if(h[0] && h[1]){ s.both = true; } else if(h[0]){ s.head = "start"; } }
    } else {
      var v = headVal(h);
      if(v){ s.head = v; }
    }
  }
  // 右・左 as they look (the owner): the pull-down's 右 is the end further right, whichever way the line was drawn
  // (before, 右 was the end where the drawing ended, so a line drawn from right to left got its head on the left).
  // An upright line (both ends level) keeps the drawing order: 左 where it began. Stored as before (headsOf / setHeads).
  function drawnLeftward(s){
    if(s.points){ return s.points.length > 1 && s.points[0][0] > s.points[s.points.length - 1][0]; }
    return s.x1 > s.x2;
  }
  function sideHeads(s){ var h = headsOf(s); return drawnLeftward(s) ? [h[1], h[0]] : h; }   // [left end, right end]
  function setSideHeads(s, h){ setHeads(s, drawnLeftward(s) ? [h[1], h[0]] : h); }
  function hasHeads(s){ return s.type === "pen" || s.type === "line" || s.type === "arrow" || (s.type === "poly" && !s.closed); }
  function headKey(type){ return type === "arrow" ? "line" : type; }   // the tool that draws it (nextHeads)
  // 破線・点線 (v1.0.236 for 直線, v1.0.258 for every shape in DASH_TYPES), spaced by the line's width; whole(v, min) rounds
  // to whole screen pixels for a level / upright line (crispLine). Round caps add a line width to each dash and take
  // it from each gap.
  function applyDash(ctx, s, lw, u, whole){
    if(!s.dash) return;
    whole = whole || function(v){ return v; };
    var lwd = Math.max(lw, 3 * u);
    if(s.dash === "dash"){ ctx.setLineDash([whole(1.2 * lwd, 2), whole(2.2 * lwd, 3)]); }
    if(s.dash === "dot"){ ctx.setLineDash([0, whole(3 * Math.max(lw, 1.2 * u), 3)]); }
  }
  // Line thickness (v1.0.74): a number, the line width in units of longest side/1000, chosen with a slider.
  // Shapes saved before have a name instead (最細 xxs, v1.0.73, 〜 太 l), read through LINE.
  var LINE = { xxs:0.75, xs:1.5, s:3, m:6, l:10 };
  var WIDTH_MIN = 0.4, WIDTH_MAX = 16, WIDTH_DEFAULT = 1.5, WIDTH_KEY = "imged-line-width";
  function lineW(v){ return typeof v === "number" ? v : (LINE[v] || LINE.m); }   // v: a shape's size
  // The slider (0〜WIDTH_STEPS) moves in even ratios, so the thin end has as much room as the thick end.
  // v1.0.326 (the owner): it sets whole tenths, the number shown is the very width used, and the arrow keys and the
  // wheel over it go 0.1 at a time (before, one step of the slider was up to 0.6, and 10 and over showed no tenths).
  var WIDTH_STEPS = 1000;
  function tenths(w){ return Math.min(WIDTH_MAX, Math.max(WIDTH_MIN, Math.round(w * 10) / 10)); }
  function widthToPos(w){ return Math.round(WIDTH_STEPS * Math.log(w / WIDTH_MIN) / Math.log(WIDTH_MAX / WIDTH_MIN)); }
  function posToWidth(p){ return tenths(WIDTH_MIN * Math.pow(WIDTH_MAX / WIDTH_MIN, p / WIDTH_STEPS)); }
  function widthLabel(w){ return w.toFixed(1); }
  function savedWidth(){
    try {
      var v = Number(window.localStorage.getItem(WIDTH_KEY));
      return v >= WIDTH_MIN && v <= WIDTH_MAX ? tenths(v) : WIDTH_DEFAULT;
    } catch(e){ return WIDTH_DEFAULT; }
  }
  function rememberWidth(v){ try { window.localStorage.setItem(WIDTH_KEY, String(v)); } catch(e){} }
  // Text thickness (v1.0.74) follows the same slider ("thick"; text without it looks as at 1.5, the default):
  // at 1.5 the bold font as before, and thicker than that the bold font with a line of its own colour around the
  // letters, growing with the font size. Below 1.5 (v1.0.326) the regular font with such a line, from none at 0.4 to
  // THIN_GAP at 1.5, where it is as dark as the bold font (measured), so every 0.1 shows (before, 0.4 to 1.1 all
  // looked the same, and so did 1.2 to 1.5).
  var THIN_GAP = 0.022;
  function textThick(s){ return typeof s.thick === "number" ? s.thick : WIDTH_DEFAULT; }
  function textWeightFor(thick){ return thick < WIDTH_DEFAULT ? "normal" : "bold"; }
  // Text saved by v1.0.86 may have "bold" (its 太字 button, removed in v1.0.87): that decides its weight.
  // Other text follows its thickness, which the 太さ slider sets (moving it takes "bold" off, v1.0.326).
  function textWeight(s){ return typeof s.bold === "boolean" ? (s.bold ? "bold" : "normal") : textWeightFor(textThick(s)); }
  function textExtra(s, fs){
    var t = textThick(s);
    if(t >= WIDTH_DEFAULT) return fs * 0.02 * (t / WIDTH_DEFAULT - 1);
    return typeof s.bold === "boolean" ? 0 : fs * THIN_GAP * Math.max(0, (t - WIDTH_MIN) / (WIDTH_DEFAULT - WIDTH_MIN));
  }
  var FONT = { s:28, m:44, l:64 };   // fallback for text saved before fontSize existed
  // Font sizes as numbers (v1.0.40), in the same unit as before: longest side / 1000, so on a
  // picture shown about 1000 pixels wide the number is roughly the letter height in pixels.
  // Includes every value the old named list (極小〜超特大) could save.
  // Since v1.0.132 the list shows points of the printed record instead (the body is 10.5pt), for the
  // picture placed 「大」 (the full A4 text width, 180mm, at most 240mm tall), whatever its pixel size:
  // runEditor's fontPt / fontUnit convert. Saved text still keeps fontSize in the unit above.
  // A blank (白紙, v1.0.133, opts.mmPerPx) is shown at its own printed size wherever it is placed, so its
  // points are the real ones.
  var NUM_MARKS = ["①","②","③","④","⑤","⑥","⑦","⑧","⑨","⑩"];
  var FONT_PTS = [6, 7, 8, 9, 10, 10.5, 11, 12, 14, 16, 18, 20, 22, 24, 28, 32, 36, 40, 48, 56, 64, 72];
  var FONT_PT_DEFAULT = 10.5;
  var PAPER_W_MM = 180, PAPER_H_MM = 240, PT_MM = 25.4 / 72;
  var BODY_FAMILY = '"Yu Gothic UI","Yu Gothic",Meiryo,sans-serif';   // the record's body text (style.css, PRINT_CSS)
  // The last size chosen (in points), used as the next default.
  var FONT_KEY = "imged-font-pt";
  function savedFontPt(){
    try {
      var v = Number(window.localStorage.getItem(FONT_KEY));
      return FONT_PTS.indexOf(v) >= 0 ? v : FONT_PT_DEFAULT;
    } catch(e){ return FONT_PT_DEFAULT; }
  }
  function rememberFontPt(v){ try { window.localStorage.setItem(FONT_KEY, String(v)); } catch(e){} }
  // Dots (v1.0.56): filled circles. Their size is the diameter in the same unit as font sizes, a whole
  // number; the last one chosen is the next default. Chosen with a slider since v1.0.75 (before, a list
  // of 4〜64), moving in even ratios like the 太さ slider.
  var DOT_MIN = 2, DOT_MAX = 100, DOT_DEFAULT = 12, DOT_KEY = "imged-dot-size";
  function dotToPos(v){ return Math.round(100 * Math.log(Math.min(Math.max(v, DOT_MIN), DOT_MAX) / DOT_MIN) / Math.log(DOT_MAX / DOT_MIN)); }
  function posToDot(p){ return Math.round(DOT_MIN * Math.pow(DOT_MAX / DOT_MIN, p / 100)); }
  function savedDotSize(){
    try {
      var v = Number(window.localStorage.getItem(DOT_KEY));
      return v >= DOT_MIN && v <= DOT_MAX && v === Math.round(v) ? v : DOT_DEFAULT;
    } catch(e){ return DOT_DEFAULT; }
  }
  function rememberDotSize(v){ try { window.localStorage.setItem(DOT_KEY, String(v)); } catch(e){} }
  // Shapes whose size is a number (font size or dot size) and that have no line thickness.
  var noLine = function(s){ return s.type === "text" || s.type === "dot"; };
  var dotR = function(s, u){ return (s.dotSize || DOT_DEFAULT) * u / 2; };
  // The pointer guide lines are always shown (v1.0.244). The old 補助線 switch was kept here; drop it.
  try { window.localStorage.removeItem("imged-guides"); } catch(e){}
  var FONT_FAMILY = '"BIZ UDPGothic","Yu Gothic UI","Yu Gothic","Meiryo",sans-serif';

  function esc(s){
    return String(s).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]; });
  }
  function loadImage(url){
    return new Promise(function(resolve, reject){
      var im = new Image();
      im.onload = function(){ resolve(im); };
      im.onerror = function(){ reject(new Error("画像を読み込めませんでした")); };
      im.src = url;
    });
  }
  // A white sheet of w × h to draw on in place of a blank's picture (v1.0.234, the blank's frame dragged to
  // another size): paint() reads naturalWidth / naturalHeight, which a canvas does not have of its own.
  function whiteSheet(doc, w, h){
    var c = doc.createElement("canvas");
    c.width = w;
    c.height = h;
    var x = c.getContext("2d");
    x.fillStyle = "#FFFFFF";
    x.fillRect(0, 0, w, h);
    c.naturalWidth = w;
    c.naturalHeight = h;
    return c;
  }
  // Stroke widths and font sizes scale with the image so they look the same on any resolution.
  function unitFor(w, h){ return Math.max(w, h) / 1000; }
  // Only white text gets an outline (dark), to stand out on light pictures; other colours are drawn
  // in their own colour alone (v1.0.73; before, each colour had a white or dark outline).
  // c: a colour (v1.0.88, since letters of one text can have different colours).
  function outlined(c){ return String(c).toUpperCase() === "#FFFFFF"; }
  // The edge around text (v1.0.89): s.edge is false (none) or { color, alpha } (one of COLORS, 0.1〜1).
  // Text saved before has no edge and keeps the old rule: white letters get a dark edge.
  // Shapes (v1.0.150) have the same kind of edge, remembered apart from the text's (SHAPE_EDGE_KEY), so turning it on
  // for arrows does not give the next text one too.
  var EDGE_KEY = "imged-text-edge", SHAPE_EDGE_KEY = "imged-shape-edge", EDGE_ALPHA_MIN = 0.1;
  var EDGE_DEFAULT = { on:false, color:"#111111", alpha:0.85, w:1 };
  // 縁の太さ (v1.0.151): a slider (0〜100) moving in even ratios, like 太さ, with 1 (as before) in the middle.
  var EDGE_W_MIN = 0.25, EDGE_W_MAX = 4;
  function edgeWToPos(w){ return Math.round(100 * Math.log(w / EDGE_W_MIN) / Math.log(EDGE_W_MAX / EDGE_W_MIN)); }
  function posToEdgeW(p){ return Math.round(EDGE_W_MIN * Math.pow(EDGE_W_MAX / EDGE_W_MIN, p / 100) * 100) / 100; }
  function savedEdge(key){
    try {
      var v = JSON.parse(window.localStorage.getItem(key));
      if(v && v.w === undefined){ v.w = 1; }
      if(v && typeof v.on === "boolean" && /^#[0-9A-F]{6}$/i.test(v.color) && v.alpha >= EDGE_ALPHA_MIN && v.alpha <= 1 && v.w >= EDGE_W_MIN && v.w <= EDGE_W_MAX) return v;
    } catch(e){}
    return Object.assign({}, EDGE_DEFAULT);
  }
  function rememberEdge(key, v){ try { window.localStorage.setItem(key, JSON.stringify(v)); } catch(e){} }
  // The edge setting { on, color, alpha } a text's edge stands for (old text: as its old rule draws it).
  // A shape's (v1.0.150): without edge, none.
  function edgeSetting(edge, base){
    if(edge === undefined) return outlined(base) ? { on:true, color:"#111111", alpha:0.85, w:1 } : { on:false, color:null, alpha:null, w:null };
    return edge ? { on:true, color:edge.color, alpha:edge.alpha, w:edge.w || 1 } : { on:false, color:null, alpha:null, w:null };
  }
  function shapeEdgeSetting(s){ return s.type === "text" ? edgeSetting(s.edge, s.color) : edgeSetting(s.edge || false, s.color); }
  // How far a shape's edge reaches out from its lines (v1.0.150): with the line's thickness (a dot's size), at least a little.
  function shapeEdgeW(s, u){ return Math.max((s.type === "dot" ? dotR(s, u) / 2 : lineW(s.size) * u) * 0.6, 1.2 * u) * (s.edge && s.edge.w || 1); }
  // The colour of the edge around letters of colour c, or null for none.
  function edgeColor(edge, c){
    if(edge === undefined) return outlined(c) ? "rgba(0,0,0,0.85)" : null;
    if(!edge) return null;
    var n = parseInt(edge.color.slice(1), 16);
    return "rgba(" + (n >> 16) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + edge.alpha + ")";
  }
  function edgeValue(x){
    if(!x.on) return false;
    var v = { color:x.color, alpha:x.alpha };
    if(x.w && x.w !== 1){ v.w = x.w; }
    return v;
  }
  function edgeWidth(s, fs, w){ return Math.max(fs / 7, 1) * (w || 1) + textExtra(s, fs); }   // w: 縁の太さ (v1.0.151)
  // Letters of a text in another colour (v1.0.88): s.runs [[start, end, colour], ...], indices into s.text
  // as in JavaScript strings; the other letters are in s.color. cols: a colour (or null) for each index.
  function runsToCols(runs, len){
    var cols = [];
    for(var k = 0; k < len; k++){ cols.push(null); }
    (runs || []).forEach(function(r){ for(var k = r[0]; k < Math.min(r[1], len); k++){ cols[k] = r[2]; } });
    return cols;
  }
  function colsToRuns(cols, len, base){
    var runs = [], i = 0, j, c;
    while(i < len){
      c = cols[i];
      if(!c || c === base){ i++; continue; }
      for(j = i + 1; j < len && cols[j] === c; j++){}
      runs.push([i, j, c]);
      i = j;
    }
    return runs;
  }
  // Letters of a text in a style of their own (v1.0.289, the owner): s.marks [[start, end, { b, u, e }], ...], indices
  // as in runs. b: true for 太字 (the B button). u: true / false, a 下線 other than the text's (s.underline). e: an
  // edge other than the text's (s.edge), false for none. Only what differs from the whole text is kept.
  // fx: one of those objects (or null) for each index, like cols for runs. The objects are never changed in place.
  function marksToFx(marks, len){
    var fx = [];
    for(var k = 0; k < len; k++){ fx.push(null); }
    (marks || []).forEach(function(r){ for(var k = r[0]; k < Math.min(r[1], len); k++){ fx[k] = r[2]; } });
    return fx;
  }
  function fxKey(f){ return f ? JSON.stringify(f) : ""; }
  function fxToMarks(fx, len){
    var marks = [], i = 0, j, k;
    while(i < len){
      k = fxKey(fx[i]);
      if(!k){ i++; continue; }
      for(j = i + 1; j < len && fxKey(fx[j]) === k; j++){}
      marks.push([i, j, fx[i]]);
      i = j;
    }
    return marks;
  }
  // f with key set to v (undefined: taken away), or null when nothing is left.
  function fxWith(f, key, v){
    var n = Object.assign({}, f || {});
    if(v === undefined){ delete n[key]; } else { n[key] = v; }
    return Object.keys(n).length ? n : null;
  }
  function sameEdge(a, b){ return JSON.stringify(a) === JSON.stringify(b); }
  // 太字 (v1.0.289): letters are thickened by a line of their own colour, so they keep their width and the text wraps
  // where it did (the box being typed in has one font for all its letters). fs times this.
  var BOLD_EXTRA = 0.06;
  // Each letter's look (as Array.from splits the text): { c colour, b 太字, u 下線, e edge (undefined: the old rule) }.
  function charStyles(s){
    var text = String(s.text), cols = s.runs && s.runs.length ? runsToCols(s.runs, text.length) : null;
    var fx = s.marks && s.marks.length ? marksToFx(s.marks, text.length) : null, out = [], at = 0;
    Array.from(text).forEach(function(ch){
      var f = fx && fx[at];
      out.push({ c: cols && cols[at] || s.color, b: !!(f && f.b), u: f && typeof f.u === "boolean" ? f.u : !!s.underline,
                 e: f && f.e !== undefined ? f.e : s.edge });
      at += ch.length;
    });
    return out;
  }
  // The text's marks (as fx) after f(fx[k], k) for every letter, saved back onto s (and dropped when empty).
  function mapMarks(s, f){
    var len = String(s.text).length, fx = marksToFx(s.marks, len);
    for(var k = 0; k < len; k++){ fx[k] = f(fx[k], k); }
    var marks = fxToMarks(fx, len);
    if(marks.length){ s.marks = marks; } else { delete s.marks; }
  }
  // Whether every letter of s is 太字.
  function allBold(s){
    var len = String(s.text).length, fx = marksToFx(s.marks, len);
    for(var k = 0; k < len; k++){ if(!(fx[k] && fx[k].b)) return false; }
    return len > 0;
  }
  // Moves the end point of a drag shape to p. With Shift, rect/ellipse/cross become
  // square/circle (a cross in a square) and line/arrow snap to 45-degree steps.
  function setEnd(s, p, shift){
    if(s.type === "ellipse"){
      // Dragged from the centre (cx, cy): the pointer sets the radii.
      var rx = Math.abs(p.x - s.cx), ry = Math.abs(p.y - s.cy);
      if(shift){ rx = ry = Math.max(rx, ry); }
      s.x1 = s.cx - rx; s.x2 = s.cx + rx;
      s.y1 = s.cy - ry; s.y2 = s.cy + ry;
      return;
    }
    s.x2 = p.x; s.y2 = p.y;
    if(s.type === "brace"){
      // ｛ (v1.0.313): drawn almost straight down (or across), it still gets a little depth, or it would be a plain line.
      var bw = Math.abs(p.x - s.x1), bh = Math.abs(p.y - s.y1);
      if(bw < bh * BRACE_DEPTH){ s.x2 = s.x1 + (p.x < s.x1 ? -1 : 1) * bh * BRACE_DEPTH; }
      else if(bh < bw * BRACE_DEPTH){ s.y2 = s.y1 + (p.y < s.y1 ? -1 : 1) * bw * BRACE_DEPTH; }
      return;
    }
    if(!shift){
      // v1.0.236: a 直線 or 矢印 drawn within 2 degrees of level or upright becomes exactly so. Drawn by hand it
      // was a pixel off, and the line stepped from one row of pixels to the next halfway (sharp, then blurred).
      if(s.type === "line" || s.type === "arrow"){
        var ddx = Math.abs(p.x - s.x1), ddy = Math.abs(p.y - s.y1);
        if(ddy && ddy <= ddx * Math.tan(Math.PI / 90)){ s.y2 = s.y1; }
        else if(ddx && ddx <= ddy * Math.tan(Math.PI / 90)){ s.x2 = s.x1; }
      }
      return;
    }
    var dx = p.x - s.x1, dy = p.y - s.y1;
    if(s.type === "rect" || s.type === "cross"){
      var m = Math.max(Math.abs(dx), Math.abs(dy));
      s.x2 = s.x1 + (dx < 0 ? -m : m);
      s.y2 = s.y1 + (dy < 0 ? -m : m);
    } else {
      var q = snap45(s.x1, s.y1, p);
      s.x2 = q.x; s.y2 = q.y;
    }
  }
  function snap45(x0, y0, p){
    var dx = p.x - x0, dy = p.y - y0;
    var len = Math.sqrt(dx*dx + dy*dy);
    var n = Math.round(Math.atan2(dy, dx) / (Math.PI/4)), a = n * (Math.PI/4);
    // level and upright exactly (cos 90° is not quite 0), so the line can lie on whole pixels (crispLine)
    if(n % 4 === 0){ return { x: x0 + (n ? -len : len), y: y0 }; }
    if(n % 2 === 0){ return { x: x0, y: y0 + (n > 0 ? len : -len) }; }
    return { x: x0 + len * Math.cos(a), y: y0 + len * Math.sin(a) };
  }
  // ｛ (v1.0.313): its line as pieces [from, control point or null, to] (curves are quadratic). It runs along the longer side
  // of its box, with the point in the middle of the side where (x1, y1) is.
  var BRACE_DEPTH = 0.06;   // the least depth a new one gets, for its length
  function bracePieces(s){
    var wide = Math.abs(s.x2 - s.x1) > Math.abs(s.y2 - s.y1), r = norm(s);
    var a0 = wide ? r.x : r.y, a1 = a0 + (wide ? r.w : r.h), mid = (a0 + a1) / 2;   // along it
    var tip = wide ? s.y1 : s.x1, open = wide ? s.y2 : s.x2, d = (tip + open) / 2;  // across it
    var q = Math.min((a1 - a0) / 4, Math.abs(open - tip) * 0.6);
    function at(a, c){ return wide ? [a, c] : [c, a]; }
    return [
      [at(a0, open), at(a0, d), at(a0 + q, d)], [at(a0 + q, d), null, at(mid - q, d)], [at(mid - q, d), at(mid, d), at(mid, tip)],
      [at(mid, tip), at(mid, d), at(mid + q, d)], [at(mid + q, d), null, at(a1 - q, d)], [at(a1 - q, d), at(a1, d), at(a1, open)]
    ];
  }
  function norm(s){
    return { x:Math.min(s.x1, s.x2), y:Math.min(s.y1, s.y2), w:Math.abs(s.x2 - s.x1), h:Math.abs(s.y2 - s.y1) };
  }

  // Selecting and moving (v1.0.39). All in original-image pixels.
  function distSeg(p, a, b){
    var dx = b[0] - a[0], dy = b[1] - a[1];
    var t = dx || dy ? ((p.x - a[0]) * dx + (p.y - a[1]) * dy) / (dx*dx + dy*dy) : 0;
    t = Math.max(0, Math.min(1, t));
    var x = a[0] + t * dx - p.x, y = a[1] + t * dy - p.y;
    return Math.sqrt(x*x + y*y);
  }
  function textFont(s, u){ return (s.fontSize || FONT[s.size]) * u; }
  // 「・」「１）」「①」などで始まる行 (v1.0.326, the owner: as in the record's body): the lines it wraps into start under the
  // letter after the mark. How far that is: the width of the mark with the spaces round it (app.js HANG_LABEL, the
  // same marks as in the body), 0 for a line without one, or where it would take more than half of the width.
  function hangWidth(ctx, para, wrap){
    var re = window.ImageEditor.hangLabel, m = re && wrap ? re.exec(para) : null;
    var w = m ? ctx.measureText(m[0]).width : 0;
    return w <= wrap / 2 ? w : 0;
  }
  // How far each line of the text (paras: its own lines) is set in: [{ first, rest, n, gap }], first where it starts, rest
  // where the lines it wraps into start; after its first n letters (the mark and its spaces) comes a room of gap.
  // A line typed with Enter under a line with a mark goes on under the letter after the mark too (v1.0.339, the
  // owner), until an empty line or the next mark; one that starts with spaces (lined up by hand) is only moved as far as
  // the spaces fall short. "x": a line with only a mark so far is an item being typed.
  // Marks of one kind in a row (1）…10）) start their texts where the widest of them ends (v1.0.340, the owner), by the
  // body's own rules (app.js hangInfo / hangGroupOf, handed over as ImageEditor.hangGroup).
  function lineSets(ctx, paras, wrap){
    var re = window.ImageEditor.hangLabel, G = window.ImageEditor.hangGroup, stack = [], under = null;
    return paras.map(function(para){
      if(!/[^\s\u200b]/.test(para)){ stack = []; under = null; return null; }
      if(re && re.test(para + "x")){
        var w = hangWidth(ctx, para, wrap || Infinity), info = w && G && G.info(para);
        under = w ? (info ? G.groupOf(stack, info) : { members:[] }) : null;
        if(!w) return null;
        under.members.push(w);
        return { group:under, own:w, n:re.exec(para)[0].length };
      }
      if(!under){ stack = []; return null; }
      return { group:under, own:ctx.measureText(/^\s*/.exec(para)[0]).width, n:0 };
    }).map(function(it){
      if(!it) return { first:0, rest:0, n:0, gap:0 };
      var w = Math.max.apply(null, it.group.members);
      if(it.n) return { first:0, rest:w, n:it.n, gap:w - it.own };
      return { first:Math.max(0, w - it.own), rest:wrap && it.own > wrap / 2 ? w : Math.max(w, it.own), n:0, gap:0 };
    });
  }
  var NO_CUT = { n:0, gap:0 };
  // The lines text is drawn in: its own line breaks, and with s.wrap, also wherever a line
  // would get wider than that (character by character, which suits Japanese).
  // ctx.font must already be the text's font. starts (optional) gets where each line begins,
  // counted in letters as Array.from splits the text (for charStyles). ins (optional) gets how far each line is
  // set in, and cuts (optional) its { n, gap } (lineSets).
  function textLines(ctx, s, starts, ins, cuts){
    var paras = String(s.text).split("\n"), sets = lineSets(ctx, paras, s.wrap), out = [], at = 0;
    paras.forEach(function(para, n){
      var chars = Array.from(para);
      if(!s.wrap){ out.push(para); if(starts){ starts.push(at); } if(ins){ ins.push(sets[n].first); } if(cuts){ cuts.push(sets[n]); } }
      else {
        var line = "", from = at, x = sets[n].first, cut = sets[n];
        var put = function(){ out.push(line); if(starts){ starts.push(from); } if(ins){ ins.push(x); } if(cuts){ cuts.push(cut); } };
        chars.forEach(function(ch, k){
          if(line && ctx.measureText(line + ch).width > s.wrap - x - cut.gap + 1e-6){ put(); line = ch; from = at + k; x = sets[n].rest; cut = NO_CUT; }
          else { line += ch; }
        });
        put();
      }
      at += chars.length + 1;
    });
    return out;
  }
  // 範囲の幅に合わせて並べ直す (v1.0.324, the owner): line breaks typed (or pasted) in the text stayed when its box was
  // made wider, so it never filled the wider box. When the width is dragged, the breaks that only cut a sentence
  // are taken out of the text object s (its runs and marks follow) and it wraps at the new width alone.
  // Kept: breaks beside an empty line, after the end of a sentence (。！？：), after a line shorter than half the
  // widest one around it (a heading), after a line like 「名前：山田」, before a line that starts a new item (a mark, a space,
  // 「名前：」, 「10:00 」, or a digit under a line that starts with one too), and between lines in columns (「起床 6:00」). Between ASCII
  // letters a break becomes a space.
  // s.flow (v1.0.325): true once this was done. The breaks left were meant, so later drags leave them alone (joined
  // lines are longer, and each drag took out one more). commitText takes it off when the letters are rewritten.
  var ITEM_START = /^(?:[\s\u00a0\u3000]|[\u2460-\u24ff\u2776-\u277f\u3251-\u325f]|[-・●○■□◆◇▪★☆※＊*◎▶▷→⇒✓✔]|[（(]?[0-9０-９A-Za-zＡ-Ｚａ-ｚア-ヶ一二三四五六七八九十Ⅰ-Ⅻ]{1,3}[）)]|[0-9０-９Ⅰ-Ⅻ]{1,3}[．.、](?![0-9０-９])|第[0-9０-９一二三四五六七八九十]{1,3}[条章項]|[^\s：:]{0,7}[^\s：:0-9０-９][：:](?!\/\/)|[0-9０-９]{1,2}[：:][0-9０-９]{2}(?=[\s\u00a0\u3000〜～ー-]))/;
  var SENTENCE_END = /[。．.！？!?‼⁉：:][」』）)]*\s*$/, DIGIT_START = /^[0-9０-９]/, LABEL_LINE = /^[^\s：:]{0,7}[^\s：:0-9０-９][：:](?!\/\/).{0,9}$/;
  var COLUMNS = /[^\x00-\xff][ \u00a0]+[^\sA-Za-z]|\S[\u3000\t]+\S/;   // 「起床 6:00」「出航　神戸」
  function joinBreaks(ctx, s, u){
    var text = String(s.text), lines = text.split("\n");
    if(lines.length < 2 || s.flow) return;
    s.flow = true;
    var blank = function(l){ return !/[^\s\u200b]/.test(l); };
    ctx.save();
    ctx.font = textWeight(s) + " " + textFont(s, u) + "px " + FONT_FAMILY;
    var ws = lines.map(function(l){ return ctx.measureText(l).width; });
    ctx.restore();
    // The widest line of each run of lines without an empty one between them.
    var widest = [], i, j, k;
    for(i = 0; i < lines.length; i = j){
      for(j = i + 1; j < lines.length && !blank(lines[j]) && !blank(lines[j - 1]); j++){}
      var m = Math.max.apply(null, ws.slice(i, j));
      for(k = i; k < j; k++){ widest.push(m); }
    }
    var cols = runsToCols(s.runs, text.length), fx = marksToFx(s.marks, text.length);
    var out = lines[0], at = lines[0].length;   // at: where the break after line i stands in text as changed so far
    for(i = 0; i + 1 < lines.length; i++){
      var a = lines[i], b = lines[i + 1], gap = "\n";
      if(!blank(a) && !blank(b) && !SENTENCE_END.test(a) && !LABEL_LINE.test(a) && ws[i] >= widest[i] / 2 && !ITEM_START.test(b) &&
         !(DIGIT_START.test(a) && DIGIT_START.test(b)) && !(COLUMNS.test(a) && COLUMNS.test(b))){
        gap = /[!-,.-~]$/.test(a) && /^[!-~]/.test(b) ? " " : "";
      }
      if(!gap){ cols.splice(at, 1); fx.splice(at, 1); }
      out += gap + b;
      at += gap.length + b.length;
    }
    if(out === text) return;
    s.text = out;
    var runs = colsToRuns(cols, out.length, s.color), marks = fxToMarks(fx, out.length);
    if(runs.length){ s.runs = runs; } else { delete s.runs; }
    if(marks.length){ s.marks = marks; } else { delete s.marks; }
  }
  // A drawn line cut where its look changes (charStyles): [{ i, t, x, w, c, b, u, e }], x from the line's left end.
  // cut (lineSets): also cut after its mark, with the room there (counted to the mark's w, so an underline runs on).
  function lineParts(ctx, line, sts, from, cut){
    var chars = Array.from(line), parts = [], i = 0, j;
    var key = function(k){ var g = sts[from + k]; return g.c + "|" + g.b + "|" + g.u + "|" + JSON.stringify(g.e); };
    while(i < chars.length){
      for(j = i + 1; j < chars.length && key(j) === key(i) && !(cut.gap > 0 && j === cut.n); j++){}
      var g = sts[from + i], room = cut.gap > 0 && i >= cut.n ? cut.gap : 0;
      parts.push({ i:parts.length, t:chars.slice(i, j).join(""), x:i ? ctx.measureText(chars.slice(0, i).join("")).width + room : 0, c:g.c, b:g.b, u:g.u, e:g.e, room:!!room && i === cut.n });
      i = j;
    }
    var all = parts.length ? ctx.measureText(line).width + cut.gap : 0;
    parts.forEach(function(g, k){ g.w = (k + 1 < parts.length ? parts[k + 1].x : all) - g.x; });
    return parts;
  }
  // Neighbouring parts with the same key(g) as one: [{ k, g (the first), t, x, w }]; parts whose key is null are left out.
  // letters: they are to be drawn as letters, so not across the room after a mark.
  function joinParts(parts, key, letters){
    var out = [];
    parts.forEach(function(g){
      var k = key(g);
      if(k === null) return;
      var last = out[out.length - 1];
      if(last && last.k === k && last.end === g.i && !(letters && g.room)){ last.t += g.t; last.w = g.x + g.w - last.x; last.end = g.i + 1; }
      else { out.push({ k:k, g:g, t:g.t, x:g.x, w:g.w, end:g.i + 1 }); }
    });
    return out;
  }
  // The box a shape covers, for hit-testing text and drawing the selection frame.
  function shapeBox(ctx, s, u){
    if(s.type === "text"){
      var fs = textFont(s, u), lines, w = 0, ins = [], cuts = [];
      ctx.save();
      ctx.font = textWeight(s) + " " + fs + "px " + FONT_FAMILY;
      lines = textLines(ctx, s, null, ins, cuts);
      lines.forEach(function(l, i){ w = Math.max(w, ins[i] + cuts[i].gap + ctx.measureText(l).width); });
      ctx.restore();
      if(s.wrap){ w = s.wrap; }
      return { x:s.x, y:s.y, w:w, h:fs * (1.25 * (lines.length - 1) + 1.1) };
    }
    if(s.type === "dot"){ var dr = dotR(s, u); return { x:s.x - dr, y:s.y - dr, w:dr * 2, h:dr * 2 }; }
    if(s.points){
      var xs = s.points.map(function(q){ return q[0]; }), ys = s.points.map(function(q){ return q[1]; });
      var x0 = Math.min.apply(null, xs), y0 = Math.min.apply(null, ys);
      return { x:x0, y:y0, w:Math.max.apply(null, xs) - x0, h:Math.max.apply(null, ys) - y0 };
    }
    return norm(s);
  }
  // How far p is from the drawn line of a shape (0 inside text).
  function outlineDist(ctx, s, p, u){
    var i, d = Infinity, r;
    switch(s.type){
      case "pen":
      case "poly":
        if(s.points.length === 1) return Math.sqrt(Math.pow(p.x - s.points[0][0], 2) + Math.pow(p.y - s.points[0][1], 2));
        for(i=1;i<s.points.length;i++){ d = Math.min(d, distSeg(p, s.points[i-1], s.points[i])); }
        if(s.closed){ d = Math.min(d, distSeg(p, s.points[s.points.length-1], s.points[0])); }
        return d;
      case "line":
      case "arrow":
        return distSeg(p, [s.x1, s.y1], [s.x2, s.y2]);
      case "rect":
        r = norm(s);
        var c = [[r.x, r.y], [r.x + r.w, r.y], [r.x + r.w, r.y + r.h], [r.x, r.y + r.h]];
        for(i=0;i<4;i++){ d = Math.min(d, distSeg(p, c[i], c[(i+1)%4])); }
        return d;
      case "cross":
        r = norm(s);
        return Math.min(distSeg(p, [r.x, r.y], [r.x + r.w, r.y + r.h]), distSeg(p, [r.x + r.w, r.y], [r.x, r.y + r.h]));
      case "brace":
        bracePieces(s).forEach(function(g){
          var a = g[0], c = g[1], b = g[2], n = c ? 8 : 1, from = a;
          for(var k = 1; k <= n; k++){
            var t = k / n, v = 1 - t;
            var to = c ? [v*v*a[0] + 2*v*t*c[0] + t*t*b[0], v*v*a[1] + 2*v*t*c[1] + t*t*b[1]] : b;
            d = Math.min(d, distSeg(p, from, to));
            from = to;
          }
        });
        return d;
      case "ellipse":
        r = norm(s);
        var rx = Math.max(r.w/2, 0.5), ry = Math.max(r.h/2, 0.5);
        var ex = (p.x - r.x - rx) / rx, ey = (p.y - r.y - ry) / ry;
        return Math.abs(Math.sqrt(ex*ex + ey*ey) - 1) * Math.min(rx, ry);
      case "text":
        r = shapeBox(ctx, s, u);
        var ox = Math.max(r.x - p.x, 0, p.x - r.x - r.w), oy = Math.max(r.y - p.y, 0, p.y - r.y - r.h);
        return Math.sqrt(ox*ox + oy*oy);
      case "dot":                          // 0 anywhere on the dot
        return Math.max(0, Math.sqrt(Math.pow(p.x - s.x, 2) + Math.pow(p.y - s.y, 2)) - dotR(s, u));
    }
    return Infinity;
  }
  // The topmost shape under p: first by its line (within tol), then the inside of a box or circle.
  function hitShape(ctx, shapes, p, u, tol){
    var i, s;
    for(i=shapes.length-1;i>=0;i--){
      s = shapes[i];
      var w = noLine(s) ? 0 : lineW(s.size) * u / 2;
      if(outlineDist(ctx, s, p, u) <= tol + w) return i;
    }
    for(i=shapes.length-1;i>=0;i--){
      s = shapes[i];
      if(s.type !== "rect" && s.type !== "ellipse") continue;
      var r = norm(s);
      if(p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) return i;
    }
    return -1;
  }
  function moveShape(s, dx, dy){
    if(s.points){ s.points = s.points.map(function(q){ return [q[0] + dx, q[1] + dy]; }); }
    if(s.type === "text" || s.type === "dot"){ s.x += dx; s.y += dy; }
    if(s.x1 !== undefined){ s.x1 += dx; s.y1 += dy; s.x2 += dx; s.y2 += dy; }
  }
  // Resize handles (v1.0.45): the two ends of a line or arrow, the four corners and the left and
  // right middles of text, and the corners and edge middles of the frame around anything else.
  // [x, y] along the frame.
  var HANDLES = { nw:[0,0], n:[0.5,0], ne:[1,0], e:[1,0.5], se:[1,1], s:[0.5,1], sw:[0,1], w:[0,0.5] };
  var HANDLE_CURSOR = { nw:"nwse-resize", se:"nwse-resize", ne:"nesw-resize", sw:"nesw-resize",
    n:"ns-resize", s:"ns-resize", e:"ew-resize", w:"ew-resize", p1:"crosshair", p2:"crosshair" };
  // 折れ線 (v1.0.246): each bend has a round handle "v<number>" too, which moves that point alone. They come first,
  // so where one sits near a corner of the frame, a press there takes the bend.
  function handlesFor(ctx, s, u, pad){
    if(s.type === "line" || s.type === "arrow") return [{ id:"p1", x:s.x1, y:s.y1 }, { id:"p2", x:s.x2, y:s.y2 }];
    var b = shapeBox(ctx, s, u);
    var bends = s.type === "poly" ? s.points.map(function(q, i){ return { id:"v" + i, x:q[0], y:q[1] }; }) : [];
    // Text: corners and left/right. Dots: corners only (a dot stays round).
    return bends.concat(Object.keys(HANDLES).filter(function(id){ return s.type === "dot" ? id.length === 2 : s.type !== "text" || id.length === 2 || id === "e" || id === "w"; }).map(function(id){
      var f = HANDLES[id];
      return { id:id, x: b.x - pad + f[0] * (b.w + pad*2), y: b.y - pad + f[1] * (b.h + pad*2) };
    }));
  }
  function isPointHandle(id){ return id === "p1" || id === "p2" || /^v\d+$/.test(id); }
  // The shape orig resized by dragging handle id by (dx, dy), as a new object.
  //   line / arrow: that end moves (Shift: 45-degree steps).
  //   ellipse: about its centre, so the centre stays where it was put; corners keep the proportions.
  //   rect, cross, pen, polyline: the opposite side stays; corners with Shift keep the proportions.
  //   brace (v1.0.313): the same, and dragged past the opposite side it turns over (｛ ⇔ ｝, ⏞ ⇔ ⏟).
  //   text: corners change the font size (whole numbers) and the opposite corner stays;
  //         the left and right handles set the width it wraps at (v1.0.47), and breaks inside a sentence go (joinBreaks).
  // Line thickness is not scaled.
  function resizeShape(ctx, orig, id, dx, dy, u, shift, minSize){
    var s = JSON.parse(JSON.stringify(orig));
    if(id === "p1" || id === "p2"){
      var k = id === "p1" ? ["x1","y1","x2","y2"] : ["x2","y2","x1","y1"];
      var p = { x: orig[k[0]] + dx, y: orig[k[1]] + dy };
      if(shift){ p = snap45(orig[k[2]], orig[k[3]], p); }
      s[k[0]] = p.x; s[k[1]] = p.y;
      return s;
    }
    if(/^v\d+$/.test(id)){
      // 折れ線の折れ目 (v1.0.246): that point moves; Shift keeps the segment from the point before it (the next one
      // for the first point) at 45-degree steps.
      var vi = +id.slice(1), pts = orig.points;
      if(!pts[vi]) return s;
      var vp = { x: pts[vi][0] + dx, y: pts[vi][1] + dy };
      var from = pts[vi - 1] || (orig.closed ? pts[pts.length - 1] : pts[vi + 1]);
      if(shift && from && from !== pts[vi]){ vp = snap45(from[0], from[1], vp); }
      s.points[vi] = [vp.x, vp.y];
      return s;
    }
    var b = shapeBox(ctx, orig, u), f = HANDLES[id];
    if(orig.type === "dot"){
      // A dot grows from its centre: the size (a whole number) follows the corner being dragged.
      var g0 = orig.dotSize || DOT_DEFAULT;
      var grow = ((f[0] === 1 ? dx : -dx) + (f[1] === 1 ? dy : -dy)) / 2;
      s.dotSize = Math.max(1, Math.round(g0 + grow * 2 / u));
      return s;
    }
    if(orig.type === "text" && f[1] === 0.5){
      var ww = Math.max(b.w + (f[0] === 1 ? dx : -dx), textFont(orig, u), minSize);   // at least one letter wide
      s.wrap = ww;
      if(f[0] === 0){ s.x = b.x + b.w - ww; }
      if(Math.abs(ww - b.w) >= minSize){ joinBreaks(ctx, s, u); }   // not for a press that only shook a little
      return s;
    }
    var centre = orig.type === "ellipse", twice = centre ? 2 : 1;
    var corner = f[0] !== 0.5 && f[1] !== 0.5;
    var nw = b.w + (f[0] === 0.5 ? 0 : (f[0] === 1 ? dx : -dx) * twice);
    var nh = b.h + (f[1] === 0.5 ? 0 : (f[1] === 1 ? dy : -dy) * twice);
    var sx = b.w > 0 ? Math.max(nw, minSize) / b.w : 1, sy = b.h > 0 ? Math.max(nh, minSize) / b.h : 1;
    if(orig.type === "brace"){
      // Below zero the box has been pulled through its opposite side: x1 and x2 (y1 and y2) change places in map().
      var gx = nw < 0 ? -1 : 1, gy = nh < 0 ? -1 : 1;
      sx = b.w > 0 ? Math.max(Math.abs(nw), minSize) / b.w : 1;
      sy = b.h > 0 ? Math.max(Math.abs(nh), minSize) / b.h : 1;
      if(corner && shift){ sx = sy = Math.abs(sx - 1) > Math.abs(sy - 1) ? sx : sy; }
      sx *= gx; sy *= gy;
    } else if(orig.type === "text"){
      // Text is short and wide: follow both directions together, so a small drag makes a small change.
      sx = sy = Math.max(nw + nh, minSize) / Math.max(b.w + b.h, 1e-6);
    } else if(corner && (shift || centre)){
      var m = Math.abs(sx - 1) > Math.abs(sy - 1) ? sx : sy;
      sx = sy = m;
    }
    var fs1;
    if(orig.type === "text"){
      var fs0 = orig.fontSize || FONT[orig.size];
      fs1 = Math.max(1, Math.round(fs0 * sx));
      sx = sy = fs1 / fs0;
    }
    var ax = centre ? b.x + b.w/2 : (f[0] === 0 ? b.x + b.w : b.x);
    var ay = centre ? b.y + b.h/2 : (f[1] === 0 ? b.y + b.h : b.y);
    function map(x, y){ return [ax + (x - ax) * sx, ay + (y - ay) * sy]; }
    if(s.points){ s.points = s.points.map(function(q){ return map(q[0], q[1]); }); }
    if(s.x1 !== undefined){
      var a1 = map(s.x1, s.y1), a2 = map(s.x2, s.y2);
      s.x1 = a1[0]; s.y1 = a1[1]; s.x2 = a2[0]; s.y2 = a2[1];
    }
    if(s.type === "text"){
      var t = map(s.x, s.y);
      s.x = t[0]; s.y = t[1]; s.fontSize = fs1;
      if(s.wrap){ s.wrap *= sx; }
    }
    return s;
  }
  // 一体化の拡大・縮小 (v1.0.249): the shapes of a 一体化 group resized together by dragging handle id of the box round
  // them all by (dx, dy), as new objects. A corner keeps the proportions (the opposite corner stays) and also grows
  // the letters and dots; a side handle stretches across or down only (the opposite side stays), and letters and dots
  // keep their size. Line thickness is not scaled, as when resizing one shape.
  function resizeGroup(ctx, list, id, dx, dy, u, minSize){
    var out = list.map(function(s){ return JSON.parse(JSON.stringify(s)); }), f = HANDLES[id];
    if(!f) return out;
    var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    list.forEach(function(s){ var b = shapeBox(ctx, s, u); x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.w); y1 = Math.max(y1, b.y + b.h); });
    var bw = x1 - x0, bh = y1 - y0;
    var nw = bw + (f[0] === 0.5 ? 0 : (f[0] === 1 ? dx : -dx)), nh = bh + (f[1] === 0.5 ? 0 : (f[1] === 1 ? dy : -dy));
    var sx = bw > 0 && f[0] !== 0.5 ? Math.max(nw, minSize) / bw : 1, sy = bh > 0 && f[1] !== 0.5 ? Math.max(nh, minSize) / bh : 1;
    var corner = f[0] !== 0.5 && f[1] !== 0.5, k = 1;
    if(corner){
      // Follows whichever way the pointer went further; a box with no width (or height) follows the other way.
      k = bw <= 0 ? sy : bh <= 0 ? sx : (Math.abs(sx - 1) > Math.abs(sy - 1) ? sx : sy);
      k = Math.max(k, minSize / Math.max(bw, bh, 1e-6));
      sx = sy = k;
    }
    var ax = f[0] === 0 ? x1 : f[0] === 1 ? x0 : (x0 + x1) / 2, ay = f[1] === 0 ? y1 : f[1] === 1 ? y0 : (y0 + y1) / 2;
    function map(x, y){ return [ax + (x - ax) * sx, ay + (y - ay) * sy]; }
    out.forEach(function(s){
      if(s.points){ s.points = s.points.map(function(q){ return map(q[0], q[1]); }); }
      if(s.x1 !== undefined){
        var a1 = map(s.x1, s.y1), a2 = map(s.x2, s.y2);
        s.x1 = a1[0]; s.y1 = a1[1]; s.x2 = a2[0]; s.y2 = a2[1];
      }
      if(s.cx !== undefined){ var c = map(s.cx, s.cy); s.cx = c[0]; s.cy = c[1]; }
      if(s.type === "text"){
        var t = map(s.x, s.y);
        s.x = t[0]; s.y = t[1];
        if(corner){ s.fontSize = Math.max(1, Math.round((s.fontSize || FONT[s.size]) * k)); }   // whole numbers, as the size list shows
        if(s.wrap){
          s.wrap *= sx;
          if(!corner && Math.abs(nw - bw) >= minSize && sx !== 1){ joinBreaks(ctx, s, u); }
        }
      }
      if(s.type === "dot"){
        var d = map(s.x, s.y);
        s.x = d[0]; s.y = d[1];
        if(corner){ s.dotSize = Math.max(1, Math.round((s.dotSize || DOT_DEFAULT) * k)); }
      }
    });
    return out;
  }
  // 上下反転 (v1.0.246, the owner's choices): turns the shapes upside down within the box they cover together.
  // Lines, arrows, pen strokes, polylines, boxes and dots are mirrored (a head stays at the same end of its line);
  // text keeps reading the right way up, and only its place is mirrored. Changes the shapes in place.
  function flipShapesV(ctx, shapes, u){
    var y0 = Infinity, y1 = -Infinity;
    shapes.forEach(function(s){ var b = shapeBox(ctx, s, u); y0 = Math.min(y0, b.y); y1 = Math.max(y1, b.y + b.h); });
    if(!(y1 > y0)) return false;
    var c = y0 + y1;   // y becomes c - y
    shapes.forEach(function(s){
      if(s.type === "text"){ var b = shapeBox(ctx, s, u); s.y = c - b.y - b.h; return; }
      if(s.points){ s.points = s.points.map(function(q){ return [q[0], c - q[1]]; }); }
      if(s.type === "dot"){ s.y = c - s.y; }
      if(s.y1 !== undefined){ s.y1 = c - s.y1; s.y2 = c - s.y2; }
      if(s.cy !== undefined){ s.cy = c - s.cy; }
    });
    return true;
  }
  // Scales positions by k (about the origin). Thickness and font size are relative to the
  // picture already, so a shape pasted into a picture of another size keeps its look.
  function scaleShape(s, k){
    if(s.points){ s.points = s.points.map(function(q){ return [q[0] * k, q[1] * k]; }); }
    if(s.type === "text"){ s.x *= k; s.y *= k; if(s.wrap){ s.wrap *= k; } }
    if(s.type === "dot"){ s.x *= k; s.y *= k; }
    if(s.x1 !== undefined){ s.x1 *= k; s.y1 *= k; s.x2 *= k; s.y2 *= k; }
  }
  // Multiplies what is in units of the picture (thickness, font size, dot size) by f (v1.0.135).
  function scaleSizes(s, f){
    if(s.type === "text"){
      s.fontSize = (s.fontSize || FONT[s.size]) * f;   // its thickness goes with the letters' size (textExtra): not scaled (v1.0.326)
    } else if(s.type === "dot"){
      s.dotSize = Math.max(1, Math.round((s.dotSize || DOT_DEFAULT) * f));
    } else {
      s.size = lineW(s.size) * f;
    }
  }

  // くっきりした直線 (v1.0.236): a straight line (直線 and the shaft of 矢印) is at least one screen pixel wide, and a level
  // or upright one begins exactly on a screen pixel's border. Placed anywhere, a thin level line
  // otherwise fell across two rows of pixels and came out as a pale blurred band, or sharp where it happened to fit.
  // It sets the line width (lw, plus ew either side for the edge) on ctx and returns the ends to draw [x1, y1, x2, y2, k],
  // k: screen pixels per picture pixel when level or upright (dashes are then made whole screen pixels), else 0.
  // v1.0.310: the width is no longer rounded to whole pixels (0.4 to 1.4 all came out one pixel wide, so the 太さ slider
  // did nothing there). What is over a whole pixel goes to one more row, always on the same side, so the line looks the
  // same wherever it lies; under one pixel the line stays one pixel wide and gets paler instead (globalAlpha, which
  // the caller puts back before drawing anything else), never fading out altogether.
  function crispLine(ctx, x1, y1, x2, y2, lw, ew){
    var m = ctx.getTransform ? ctx.getTransform() : null;
    if(!m || m.b || m.c || !(m.a > 0) || !(m.d > 0)) return [x1, y1, x2, y2, 0];
    var dx = Math.abs(x2 - x1), dy = Math.abs(y2 - y1);
    var level = dy <= 1e-6 * dx, upright = dx <= 1e-6 * dy;
    if(level === upright){   // slanting (or a dot): only not thinner than a screen pixel
      var ks = Math.min(m.a, m.d);
      ctx.lineWidth = Math.max(lw, 1 / ks) + 2 * ew;
      if(!ew){ ctx.globalAlpha = thinAlpha(lw * ks); }
      return [x1, y1, x2, y2, 0];
    }
    var k = level ? m.d : m.a;   // screen pixels per picture pixel (a and d differ only by rounding)
    var w = Math.max(1, lw * k), e = ew ? Math.max(1, Math.round(ew * k)) : 0;
    ctx.lineWidth = (w + 2 * e) / k;
    if(!ew){ ctx.globalAlpha = thinAlpha(lw * k); }
    // Its upper (left) side on the border of a pixel; the ends too, so the round ends and the dashes of 破線・点線
    // all fall on the pixels in the same way.
    function on(v, kk, off){ var c = v * kk + off; return (Math.round(c - w / 2) + w / 2 - off) / kk; }
    var ya = on(y1, m.d, m.f), xa = on(x1, m.a, m.e);
    return level ? [xa, ya, on(x2, m.a, m.e), ya, m.a] : [xa, ya, xa, on(y2, m.d, m.f), m.d];
  }
  // How dark a line t screen pixels wide is drawn when it is thinner than one.
  function thinAlpha(t){ return t < 1 ? 0.2 + 0.8 * t : 1; }
  // Arrow heads: their length for a line of width lw, and a filled head with its tip at (x, y) pointing in direction d.
  function arrowLen(lw, u){ return Math.max(lw * 3, 10 * u); }   // v1.0.261 (the owner): smaller heads (was 4 / 14)
  function arrowHead(ctx, x, y, d, len, ew){
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - len*Math.cos(d - 0.45), y - len*Math.sin(d - 0.45));
    ctx.lineTo(x - len*Math.cos(d + 0.45), y - len*Math.sin(d + 0.45));
    ctx.closePath();
    fillEdge(ctx, ew);
  }
  // Fills the path; drawing a shape's edge (ew, v1.0.150), it also reaches ew out round it.
  function fillEdge(ctx, ew){
    ctx.fill();
    if(ew){ var k = ctx.lineWidth; ctx.lineWidth = 2 * ew; ctx.stroke(); ctx.lineWidth = k; }
  }
  // The stroke pts cut back by back from its last point: { base, rest } (rest ends at base), or null when it is shorter.
  function cutEnd(pts, back){
    var left = back;
    for(var i = pts.length - 1; i > 0; i--){
      var a = pts[i], b = pts[i-1], seg = Math.sqrt(Math.pow(a[0] - b[0], 2) + Math.pow(a[1] - b[1], 2));
      if(seg > 0 && seg >= left){
        var t = left / seg, base = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
        return { base: base, rest: pts.slice(0, i).concat([base]) };
      }
      left -= seg;
    }
    return null;
  }
  // ペンの矢印 (v1.0.137): the heads of a pen stroke at the ends h says ([at the start, at the end], v1.0.139), as [x, y, direction],
  // and the stroke (pts, or null for none) cut back to their bases, as an arrow's shaft is (back: the head's length along it).
  // Each head points from its base to its tip, so it follows the last stretch of the stroke, not one shaky step of the hand.
  function penHeads(pts, h, back){
    var out = { pts: pts, heads: [] };
    if(!(h[0] || h[1]) || pts.length < 2) return out;
    var tip = pts[pts.length - 1], start = pts[0], rest = pts;
    var along = Math.atan2(tip[1] - start[1], tip[0] - start[0]);
    // Shorter than its heads: the heads alone, along the line from the start to the end.
    function headsOnly(){
      if(tip[0] === start[0] && tip[1] === start[1]) return { pts: pts, heads: [] };
      out.pts = null; out.heads = [];
      if(h[1]){ out.heads.push([tip[0], tip[1], along]); }
      if(h[0]){ out.heads.push([start[0], start[1], along + Math.PI]); }
      return out;
    }
    if(h[1]){
      var c = cutEnd(rest, back);
      if(!c) return headsOnly();
      out.heads.push([tip[0], tip[1], Math.atan2(tip[1] - c.base[1], tip[0] - c.base[0])]);
      rest = c.rest;
    }
    if(h[0]){
      var c2 = cutEnd(rest.slice().reverse(), back);
      if(!c2) return headsOnly();
      out.heads.push([start[0], start[1], Math.atan2(start[1] - c2.base[1], start[0] - c2.base[0])]);
      rest = c2.rest.reverse();
    }
    out.pts = rest;
    return out;
  }

  // 縁 (v1.0.150): a shape with an edge is drawn twice, first wider in the edge's colour, then itself on top.
  // A pale edge is drawn whole on a layer of its own and laid on at its 濃さ, so it does not get darker
  // where its line meets a head or a fill.
  var edgeLayers = typeof WeakMap === "function" ? new WeakMap() : null;
  function drawShape(ctx, s, u){
    if(s.type !== "text" && s.edge){
      var ew = shapeEdgeW(s, u), c = ctx.canvas, lay = s.edge.alpha < 1 && edgeLayers ? edgeLayers.get(c) : null;
      if(s.edge.alpha >= 1 || !edgeLayers){ drawBody(ctx, s, u, ew, edgeColor(s.edge, s.color)); }
      else {
        if(!lay){
          lay = c.ownerDocument ? c.ownerDocument.createElement("canvas") : new OffscreenCanvas(1, 1);
          edgeLayers.set(c, lay);
        }
        if(lay.width !== c.width || lay.height !== c.height){ lay.width = c.width; lay.height = c.height; }
        var lc = lay.getContext("2d");
        lc.setTransform(1, 0, 0, 1, 0, 0);
        lc.clearRect(0, 0, lay.width, lay.height);
        lc.setTransform(ctx.getTransform());
        drawBody(lc, s, u, ew, s.edge.color);
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalAlpha = s.edge.alpha;
        ctx.drawImage(lay, 0, 0);
        ctx.restore();
      }
    }
    drawBody(ctx, s, u, 0, null);
  }
  // ew, ec: drawing the edge of a shape (not text), how far it reaches out and its colour; else 0, null.
  function drawBody(ctx, s, u, ew, ec){
    ctx.save();
    ctx.strokeStyle = ctx.fillStyle = ec || s.color;
    var lw = lineW(s.size) * u;
    ctx.lineWidth = lw + 2 * ew;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    var r;
    switch(s.type){
      case "pen":
      case "poly":
        // ペンの矢印 (v1.0.137): heads at the end (or both ends) of a pen stroke, sized as those of 矢印; a polyline's too (v1.0.140)
        var hlen = arrowLen(lw, u);
        var ph = hasHeads(s) ? penHeads(s.points, headsOf(s), hlen * Math.cos(0.45)) : { pts: s.points, heads: [] }, pts = ph.pts;
        if(pts){
          if(s.type === "poly"){ applyDash(ctx, s, lw, u); }
          ctx.beginPath();
          ctx.moveTo(pts[0][0], pts[0][1]);
          if(pts.length === 1){ ctx.lineTo(pts[0][0] + 0.1, pts[0][1]); }
          for(var i=1;i<pts.length;i++){ ctx.lineTo(pts[i][0], pts[i][1]); }
          if(s.closed){ ctx.closePath(); }
          ctx.stroke();
          ctx.setLineDash([]);   // the heads stay whole
        }
        ph.heads.forEach(function(h){ arrowHead(ctx, h[0], h[1], h[2], hlen, ew); });
        break;
      case "line":
        // 線の種類 (v1.0.236): 破線 / 点線, spaced by the line's width (the edge follows the same dashes)
        var lx = crispLine(ctx, s.x1, s.y1, s.x2, s.y2, lw, ew), lwd = Math.max(lw, 3 * u), lk = lx[4];
        var whole = function(v, min){ return lk ? Math.max(min, Math.round(v * lk)) / lk : v; };   // in whole screen pixels when level / upright
        // v1.0.237: finer 破線 (the owner found them too long).
        applyDash(ctx, s, lw, u, whole);
        ctx.beginPath();
        ctx.moveTo(lx[0], lx[1]);
        ctx.lineTo(lx[2], lx[3]);
        ctx.stroke();
        break;
      case "arrow":
        var ax = crispLine(ctx, s.x1, s.y1, s.x2, s.y2, lw, ew), ak = ax[4];
        s = { x1: ax[0], y1: ax[1], x2: ax[2], y2: ax[3], type: s.type, both: s.both, head: s.head, dash: s.dash };
        var a = Math.atan2(s.y2 - s.y1, s.x2 - s.x1);
        var len = arrowLen(lw, u);
        // The shaft stops at the base of the head (v1.0.44): drawn to the tip, its round end
        // and its width stuck out past the point and the sides of the triangle on thick arrows.
        // both (v1.0.110): a head at the start too, and the shaft stops at its base as well.
        // Since v1.0.139 each end has a head or not (headsOf); with none it is a plain line.
        var ah = headsOf(s), back = len * Math.cos(0.45), back1 = ah[0] ? back : 0, back2 = ah[1] ? back : 0;
        var total = Math.sqrt(Math.pow(s.x2 - s.x1, 2) + Math.pow(s.y2 - s.y1, 2));
        if(total > back1 + back2 || (!ah[0] && !ah[1])){
          applyDash(ctx, s, lw, u, function(v, min){ return ak ? Math.max(min, Math.round(v * ak)) / ak : v; });
          ctx.beginPath();
          ctx.moveTo(s.x1 + back1 * Math.cos(a), s.y1 + back1 * Math.sin(a));
          ctx.lineTo(s.x2 - back2 * Math.cos(a), s.y2 - back2 * Math.sin(a));
          ctx.stroke();
          ctx.setLineDash([]);   // the heads stay whole
        }
        ctx.globalAlpha = 1;   // and as dark as ever (crispLine)
        if(ah[1]){ arrowHead(ctx, s.x2, s.y2, a, len, ew); }
        if(ah[0]){ arrowHead(ctx, s.x1, s.y1, a + Math.PI, len, ew); }
        break;
      // fill (v1.0.56): the inside is painted in the same colour as the line
      case "rect":
        r = norm(s);
        if(s.fill){ ctx.fillRect(r.x, r.y, r.w, r.h); }
        applyDash(ctx, s, lw, u);
        ctx.strokeRect(r.x, r.y, r.w, r.h);   // with an edge, the wider line covers the fill's edge too
        break;
      case "ellipse":
        r = norm(s);
        ctx.beginPath();
        ctx.ellipse(r.x + r.w/2, r.y + r.h/2, Math.max(r.w/2, 0.5), Math.max(r.h/2, 0.5), 0, 0, Math.PI*2);
        if(s.fill){ ctx.fill(); }
        applyDash(ctx, s, lw, u);
        ctx.stroke();
        break;
      // ✖ (v1.0.95): the two diagonals of the box it was dragged over
      case "cross":
        r = norm(s);
        applyDash(ctx, s, lw, u);
        ctx.beginPath();
        ctx.moveTo(r.x, r.y);
        ctx.lineTo(r.x + r.w, r.y + r.h);
        ctx.moveTo(r.x + r.w, r.y);
        ctx.lineTo(r.x, r.y + r.h);
        ctx.stroke();
        break;
      case "brace":
        applyDash(ctx, s, lw, u);
        ctx.beginPath();
        bracePieces(s).forEach(function(g, k){
          if(!k){ ctx.moveTo(g[0][0], g[0][1]); }
          if(g[1]){ ctx.quadraticCurveTo(g[1][0], g[1][1], g[2][0], g[2][1]); } else { ctx.lineTo(g[2][0], g[2][1]); }
        });
        ctx.stroke();
        break;
      case "dot":
        ctx.beginPath();
        ctx.arc(s.x, s.y, Math.max(dotR(s, u), 0.5), 0, Math.PI*2);
        fillEdge(ctx, ew);
        break;
      case "text":
        var fs = (s.fontSize || FONT[s.size]) * u;
        ctx.font = textWeight(s) + " " + fs + "px " + FONT_FAMILY;
        ctx.textBaseline = "top";
        var extra = textExtra(s, fs), bx = fs * BOLD_EXTRA, sts = charStyles(s), starts = [], ins = [], cuts = [];
        textLines(ctx, s, starts, ins, cuts).forEach(function(line, idx){
          var y = s.y + idx * fs * 1.25, parts = lineParts(ctx, line, sts, starts[idx], cuts[idx]);
          parts.forEach(function(g){ g.x += ins[idx]; });   // under the letter after the mark (lineSets)
          var ul = { y:y + fs * 1.0, h:Math.max(fs / 16, u) + (textThick(s) > WIDTH_DEFAULT ? extra : 0) };
          // The dark outline of white text goes outside the thickening line of its own colour.
          // Each layer for the whole line first, so an outline never covers the letters beside it.
          // A chosen edge (v1.0.89) goes round all the letters that share it at once (v1.0.289: and share 太字, whose
          // edge reaches further), so a pale one does not get darker where parts meet. The old rule: by each part's colour.
          joinParts(parts, function(g){ return (g.e === undefined ? "o" + g.c : JSON.stringify(g.e)) + (g.b ? "b" : ""); }, true).forEach(function(r){
            var ec = edgeColor(r.g.e, r.g.c);
            if(ec){ ctx.lineWidth = edgeWidth(s, fs, r.g.e && r.g.e.w) + (r.g.b ? bx : 0); ctx.strokeStyle = ec; ctx.strokeText(r.t, s.x + r.x, y); }
          });
          // 下線 (v1.0.110): under each run in its colour, with its letters' edge round it too (v1.0.289: only under
          // the letters that have it)
          if(line){
            joinParts(parts, function(g){ return g.u ? (g.e === undefined ? "o" : JSON.stringify(g.e)) : null; }).forEach(function(r){
              var uec = edgeColor(r.g.e, r.g.e === undefined ? s.color : r.g.c);
              if(uec){ ctx.lineWidth = edgeWidth(s, fs, r.g.e && r.g.e.w); ctx.strokeStyle = uec; ctx.strokeRect(s.x + r.x, ul.y, r.w, ul.h); }
            });
          }
          parts.forEach(function(g){
            var lw = extra + (g.b ? bx : 0);
            if(lw){ ctx.lineWidth = lw; ctx.strokeStyle = g.c; ctx.strokeText(g.t, s.x + g.x, y); }
          });
          parts.forEach(function(g){
            ctx.fillStyle = g.c;
            ctx.fillText(g.t, s.x + g.x, y);
            if(g.u && line){ ctx.fillRect(s.x + g.x, ul.y, g.w, ul.h); }
          });
        });
        break;
    }
    ctx.restore();
  }

  // The box for typing text (v1.0.326; v1.0.339 also without a width): a textarea cannot set in single lines
  // (lineSets), so this is an editable div with one div per line, used like a textarea: value, selectionStart / End,
  // setSelectionRange, setRangeText, select. Only plain text ever stays in it (tidy).
  function lineField(doc, win){
    var el = doc.createElement("div"), saved = [0, 0], composing = false;
    el.setAttribute("contenteditable", "true");
    // The text, and where in it the given points [node, offset] are.
    function scan(points){
      var out = "", used = false, closed = false;   // used: this line has something; closed: its div has ended
      var pts = points.map(function(p){
        var n = p[0], k = p[1];
        while(n.nodeType === 1 && n.childNodes.length){
          if(k < n.childNodes.length){ n = n.childNodes[k]; k = 0; }
          else { n = n.lastChild; k = n.nodeType === 1 ? n.childNodes.length : n.nodeValue.length; }
        }
        return { n:n, k:k, at:0 };
      });
      function mark(n, len){ pts.forEach(function(p){ if(p.n === n){ p.at = out.length + Math.min(p.k, len); } }); }
      function visit(n){
        if(n.nodeType === 3){
          if(n.nodeValue && closed){ out += "\n"; closed = false; }
          mark(n, n.nodeValue.length);
          if(n.nodeValue){ out += n.nodeValue.replace(/\r/g, ""); used = true; }
          return;
        }
        if(n.nodeType !== 1) return;
        if(n.nodeName === "BR"){
          if(closed){ out += "\n"; closed = false; }
          mark(n, 0);
          if(n.nextSibling){ out += "\n"; used = false; } else { used = true; }
          return;
        }
        var block = n !== el && /^(DIV|P|LI|UL|OL|H[1-6]|PRE|BLOCKQUOTE|TABLE|TR)$/.test(n.nodeName);
        if(block && used){ out += "\n"; used = closed = false; }
        if(!n.childNodes.length){ mark(n, 0); }
        Array.prototype.forEach.call(n.childNodes, visit);
        if(block){ used = closed = true; }
      }
      visit(el);
      return { text: out, at: pts.map(function(p){ return p.at; }) };
    }
    function build(text){
      el.textContent = "";
      String(text).replace(/\r\n?/g, "\n").split("\n").forEach(function(l){
        var d = doc.createElement("div");
        d.appendChild(l ? doc.createTextNode(l) : doc.createElement("br"));
        el.appendChild(d);
      });
    }
    // One div per line, with only text (or a lone br) in it.
    function isTidy(){
      return el.childNodes.length > 0 && Array.prototype.every.call(el.childNodes, function(d){
        if(d.nodeName !== "DIV") return false;
        if(d.childNodes.length === 1 && d.firstChild.nodeName === "BR") return true;
        return !!d.textContent && Array.prototype.every.call(d.childNodes, function(t){ return t.nodeType === 3 && !/[\r\n]/.test(t.nodeValue); });
      });
    }
    function tidy(){
      if(isTidy()) return false;
      var r = range(), g = scan(r ? [[r.startContainer, r.startOffset], [r.endContainer, r.endOffset]] : []);
      build(g.text);
      if(r){ choose(g.at[0], g.at[1]); }
      return true;
    }
    function range(){
      var sel = win.getSelection && win.getSelection();
      var r = sel && sel.rangeCount ? sel.getRangeAt(0) : null;
      return r && el.contains(r.startContainer) && el.contains(r.endContainer) ? r : null;
    }
    // The chosen part [start, end]; while something else has the selection, as it was last.
    function chosen(){
      var r = range();
      if(r){ saved = scan([[r.startContainer, r.startOffset], [r.endContainer, r.endOffset]]).at; }
      return saved;
    }
    function pointAt(pos){
      for(var i = 0; i < el.childNodes.length; i++){
        var d = el.childNodes[i], len = d.textContent.length;
        if(pos <= len){
          for(var t = d.firstChild; t; t = t.nextSibling){
            if(t.nodeType !== 3) break;
            if(pos <= t.nodeValue.length) return [t, pos];
            pos -= t.nodeValue.length;
          }
          return [d, 0];
        }
        pos -= len + 1;
      }
      return [el, el.childNodes.length];
    }
    function choose(a, z){
      saved = [a, z];
      var sel = win.getSelection(), p = pointAt(a), q = pointAt(z);
      if(sel){ sel.setBaseAndExtent(p[0], p[1], q[0], q[1]); }
    }
    function put(text){
      text = text.replace(/\r\n?/g, "\n");
      if(text){ doc.execCommand("insertText", false, text); }
    }
    Object.defineProperties(el, {
      value: { get: function(){ return scan([]).text; }, set: function(v){ build(v); saved = [0, 0]; } },
      selectionStart: { get: function(){ return chosen()[0]; } },
      selectionEnd: { get: function(){ return chosen()[1]; } }
    });
    var focus0 = el.focus;
    el.focus = function(){
      if(doc.activeElement === el && range()) return;
      var s = chosen().slice();
      focus0.call(el);
      choose(s[0], s[1]);
    };
    el.setSelectionRange = choose;
    el.select = function(){ choose(0, el.value.length); };
    el.setRangeText = function(v, a, z){ el.focus(); choose(a, z); put(v); };
    build("");
    el.addEventListener("compositionstart", function(){ composing = true; });
    el.addEventListener("compositionend", function(){
      composing = false;
      if(tidy()){ el.dispatchEvent(new win.Event("input")); }
    });
    el.addEventListener("input", function(){ if(!composing){ tidy(); } });
    el.addEventListener("beforeinput", function(e){
      var t = e.inputType || "";
      if(/^format/.test(t)){ e.preventDefault(); }
      if(t === "insertLineBreak"){ e.preventDefault(); doc.execCommand("insertParagraph"); }   // Shift+Enter: as Enter
    });
    el.addEventListener("paste", function(e){
      e.preventDefault();
      e.stopPropagation();
      put(e.clipboardData ? e.clipboardData.getData("text/plain") : "");
    });
    ["copy", "cut"].forEach(function(t){
      el.addEventListener(t, function(e){
        var s = chosen();
        e.preventDefault();
        e.stopPropagation();
        if(s[0] === s[1] || !e.clipboardData) return;
        e.clipboardData.setData("text/plain", el.value.slice(s[0], s[1]));
        if(t === "cut"){ doc.execCommand("delete"); }
      });
    });
    el.addEventListener("dragstart", function(e){ e.preventDefault(); });
    el.addEventListener("drop", function(e){
      e.preventDefault();
      e.stopPropagation();
      el.focus();
      put(e.dataTransfer ? e.dataTransfer.getData("text/plain") : "");
    });
    doc.addEventListener("selectionchange", function follow(){
      if(!el.isConnected){ doc.removeEventListener("selectionchange", follow); return; }
      chosen();
    });
    return el;
  }

  // Draws the image with the crop applied (or the full image when crop is null) plus shapes.
  // under (v1.0.248, 下敷き): { el, x, y, w, h, alpha }, a picture between the image and the shapes, drawn only on
  // the screen (the picture that goes out never has it).
  function paint(ctx, img, crop, shapes, extra, under){
    var u = unitFor(img.naturalWidth, img.naturalHeight);
    ctx.save();
    if(crop){ ctx.translate(-crop.x, -crop.y); }
    ctx.drawImage(img, 0, 0);
    if(under && under.el){
      ctx.save();
      ctx.globalAlpha = under.alpha;
      ctx.drawImage(under.el, under.x, under.y, under.w, under.h);
      ctx.restore();
    }
    shapes.forEach(function(s){ drawShape(ctx, s, u); });
    if(extra){ drawShape(ctx, extra, u); }
    ctx.restore();
  }

  // 重なり順 (v1.0.120): shapes in their new order after moving the picked ones (how: an ORDERS name).
  // 前面へ / 背面へ take each picked shape past the next shape it overlaps (overlap(a, b)) that way, as
  // common drawing programs do, so every press shows; with none it overlaps, one step. They are moved one
  // at a time, the nearest to the way they go first, and never past another picked shape, so the picked
  // ones keep their order among themselves.
  function reorderShapes(shapes, picked, how, overlap){
    var isP = function(s){ return picked.indexOf(s) >= 0; };
    var mine = shapes.filter(isP), rest = shapes.filter(function(s){ return !isP(s); });
    if(how === "front") return rest.concat(mine);
    if(how === "back") return mine.concat(rest);
    var up = how === "forward", list = shapes.slice();
    (up ? mine.slice().reverse() : mine).forEach(function(s){
      var i = list.indexOf(s), step = up ? 1 : -1, first = -1, to = -1;
      for(var j = i + step; j >= 0 && j < list.length; j += step){
        if(isP(list[j])) break;
        if(first < 0){ first = j; }
        if(overlap(s, list[j])){ to = j; break; }
      }
      if(to < 0){ to = first; }
      if(to < 0) return;
      list.splice(i, 1);
      list.splice(to, 0, s);
    });
    return list;
  }

  // The separate editor window while it is open: { w, cancel }.
  var winState = null;
  // The shape copied with コピー / Ctrl+C. Kept while the app runs, so it can be pasted
  // into another picture too. Each paste lands a little further down and to the right.
  var clip = null, clipPastes = 0;   // clip: { shape (JSON), u (unitFor of its picture) }
  function isOpen(){ return !!(winState && !winState.w.closed); }
  // 本文の中で描いている間 (v1.0.233, opts.inline): only one at a time.
  var inlineOpen = false, inlineCancel = null, inlineChanged = null;
  // Something drawn in the separate window since it opened or since the last 反映.
  // In the body too (bug check 2026-11-13): the window's ✕ and a record window closing with the main one come
  // without a press on the page, so the drawing was dropped without a question (beforeunload, __nisshiBusy).
  function hasUnapplied(){ return (isOpen() && winState.changed()) || !!(inlineOpen && inlineChanged && inlineChanged()); }
  // Closes the separate window without applying anything (the open() promise resolves null).
  // Drawing in the body ends with it too (the lock or leaving the edit screen), without putting it in.
  function closeWindow(){ if(winState){ winState.cancel(); } if(inlineCancel){ inlineCancel(); } }

  // 書き込みの画面が開いている間に別の画像の「書き込み」を押したとき (v1.0.104): before, nothing happened.
  // Drawing not yet applied is asked about (保存して次へ / 保存しないで次へ / 戻る), then the same window
  // shows the next picture.
  // opts.key names the picture (its untouched original): the one already open is only brought to the front,
  // since reopening it would start from what the caller had before the drawing now on screen.
  // 知らせ (v1.0.252, the owner: 「✎ 書き込み」 seemed to do nothing, with the window on another display): every way
  // this can end without showing the next picture says so, in the window's status line and through
  // opts.onNotice(kind) for app.js to tell in the main window: "same" (that picture is the one shown), "ask" (the
  // question about the drawing not yet applied is up), "switched", "gone" (the window closed meanwhile), "failed".
  function switchImage(opts){
    var st = winState;
    var notice = function(kind){ if(opts.onNotice){ try { opts.onNotice(kind); } catch(e){} } };
    try { st.w.focus(); } catch(e){}
    if(opts.key && opts.key === st.key){
      st.status("この画像は、もう書き込みの画面に出ています");
      notice("same");
      return Promise.resolve(null);
    }
    var asking = st.changed();
    var answer = asking ? st.ask() : Promise.resolve("discard");
    if(asking){ st.status("前の画像の書き込みをどうするか、選んでください"); notice("ask"); }
    return answer.then(function(ans){
      if(ans === "stay"){ if(winState === st){ st.status(""); } return null; }
      if(winState !== st){ notice("gone"); return null; }
      return (ans === "apply" ? st.apply() : Promise.resolve()).then(function(){
        if(winState !== st){ notice("gone"); return null; }
        st.status("次の画像を開いています…");
        return loadImage(opts.url).then(function(img){
          if(winState !== st){ notice("gone"); return null; }
          var w = st.w;
          st.release();
          return new Promise(function(resolve){
            runEditor(img, opts, resolve, { doc: w.document, win: w, popup: w });
            notice("switched");
          });
        }, function(err){
          if(winState === st){ st.status("次の画像を開けませんでした"); }
          notice("failed");
          throw err;
        });
      }, function(){
        // it could not be applied: stay on this picture
        if(winState === st){ st.status("前の画像の書き込みを反映できなかったため、この画像のままにしました"); }
        notice("failed");
        return null;
      });
    });
  }
  // A line in the open window's status (app.js: the next picture is still being fetched).
  function notify(text){ if(isOpen() && winState.status){ winState.status(text); } }

  function open(opts){
    if(opts.inline){
      if(inlineOpen) return Promise.resolve(null);
      inlineOpen = true;
      return loadImage(opts.url).then(function(img){
        return new Promise(function(resolve){
          if(!opts.inline.target.isConnected){ inlineOpen = false; resolve(null); return; }
          runEditor(img, Object.assign({}, opts, { separateWindow: false }), resolve, { doc: document, win: window, popup: null });
        });
      }, function(err){ inlineOpen = false; throw err; });
    }
    if(opts.separateWindow && isOpen()){ return switchImage(opts); }
    return loadImage(opts.url).then(function(img){
      return new Promise(function(resolve){
        var host = (opts.separateWindow && openHostWindow()) || { doc: document, win: window, popup: null };
        runEditor(img, opts, resolve, host);
      });
    });
  }

  // An empty same-origin window (the main process allows only this name) that the editor
  // is built into from here, with the app's own style sheets.
  function openHostWindow(){
    var w = window.open("", "imged");
    if(!w) return null;
    var d = w.document;
    d.title = "画像への書き込み — log";
    d.documentElement.lang = "ja";
    Array.prototype.forEach.call(document.querySelectorAll('link[rel="stylesheet"]'), function(l){
      var c = d.createElement("link");
      c.rel = "stylesheet";
      c.href = l.href;
      d.head.appendChild(c);
    });
    d.body.style.margin = "0";
    d.body.style.background = "#0B101A";
    return { doc: d, win: w, popup: w };
  }

  function runEditor(img, opts, resolve, host){
    var doc = host.doc, hwin = host.win;
    var W = img.naturalWidth, H = img.naturalHeight;
    var full = { x:0, y:0, w:W, h:H };
    var state = {
      crop: opts.crop ? Object.assign({}, opts.crop) : Object.assign({}, full),
      shapes: (opts.shapes || []).map(function(s){ return JSON.parse(JSON.stringify(s)); })
    };
    // 白紙の大きさを変える (v1.0.234): a blank drawn on in the body (opts.inline with opts.mmPerPx) has grips on its
    // frame. The paper grows or shrinks to the right and down; what is drawn keeps its place and size, and the
    // paper never gets smaller than it. state.paper = its size now (so 1つ戻す takes a resize back too); a size
    // other than the original's (origW × origH) goes out with the result as r.paper, and app.js makes a new blank
    // of that size. A blank trimmed earlier (in the editor window) starts as a sheet of its trimmed size.
    var paperMode = !host.popup && !!(opts.inline && opts.inline.target) && opts.mmPerPx > 0;
    var origW = W, origH = H;
    if(paperMode){
      var c0 = state.crop;
      if(c0.x || c0.y || c0.w !== W || c0.h !== H){
        var f0 = unitFor(W, H) / unitFor(c0.w, c0.h);
        state.shapes.forEach(function(s){ moveShape(s, -c0.x, -c0.y); scaleSizes(s, f0); });
        W = Math.max(1, Math.round(c0.w));
        H = Math.max(1, Math.round(c0.h));
        img = whiteSheet(doc, W, H);
        full = { x:0, y:0, w:W, h:H };
        state.crop = Object.assign({}, full);
      }
      state.paper = { w: W, h: H };
    }
    // 下敷き (v1.0.248, the owner): a picture from the PC under a blank drawn on in the body, to trace over. It is
    // seen only while drawing; what goes out is the drawing alone. It stays with the blank (app.js keeps it as
    // img.under, a file of its own on Drive) until 「消す」 takes it away. state.under = { id, x, y, w, h, alpha }
    // in the blank's pixels (its top left stays put when the paper grows), so 1つ戻す takes it back too;
    // underPics[id] = { el, data } (data: what app.js gave for it, without the place).
    // v1.0.250 (the owner): the editor window has it too, on any picture, when app.js gives opts.pickUnder (the edit
    // screen). There state.under is in the original picture's pixels (the trim is not folded in as on a blank in the
    // body), so it lies on the same place of the picture whatever is trimmed.
    var underPicker = paperMode ? opts.inline.pickUnder : (!(opts.inline && opts.inline.target) && opts.pickUnder) || null;
    var underOn = paperMode || !!underPicker;
    var underPics = {}, underMove = false, underDrag = null, alphaEdit = false, underClipWide = false;
    if(underOn){
      state.under = null;
      if(opts.under && opts.under.id){
        var u0 = opts.under, cx0 = paperMode && opts.crop ? (opts.crop.x || 0) : 0, cy0 = paperMode && opts.crop ? (opts.crop.y || 0) : 0;
        state.under = { id: u0.id, x: u0.x - cx0, y: u0.y - cy0, w: u0.w, h: u0.h, alpha: u0.alpha };
        underPics[u0.id] = { el: null, data: u0 };
        loadImage(u0.url).then(function(el){ underPics[u0.id].el = el; if(!done){ draw(); } }, function(){});
      }
    }
    var initial = JSON.stringify(state);
    var history = [];
    var future = [];         // steps 1つ戻す took back, for 1つ進む (the last one at the end)
    var tool = "move", color = "#111111",   // black to start with (v1.0.312, the owner)
        size = savedWidth(), newPt = savedFontPt();   // size: line width (and text thickness) for new things; newPt: their text size in points
    var dotSize = savedDotSize(), fillMode = false;   // the next dot's size; whether the next □ ○ is filled (v1.0.56)
    var underMode = false;                            // whether the next text has an underline (v1.0.110)
    var boldMode = false;                             // whether the next text is 太字 (v1.0.289)
    // the heads of the next pen stroke / polyline / 直線, [at the start, at the end] (v1.0.139, poly v1.0.140, 直線 v1.0.258)
    var nextHeads = { pen: [false, false], poly: [false, false], line: [false, false] };
    var nextDash = "";       // 線の種類 of the next 直線 (v1.0.236), and since v1.0.258 of the next □ ○ ✖ 折れ線 too
    var DASH_TOOLS = ["line", "rect", "ellipse", "cross", "poly", "brace"];
    var current = null;      // shape being drawn
    var keepTool = false;    // Shift was down when the thing being drawn was started: the tool stays for the next one (v1.0.83, all tools v1.0.84)
    var cropDraft = null;    // {x1,y1,x2,y2} while dragging in crop mode
    var textBox = null;
    // 続けて文字を書く (v1.0.247): after a text is finished the tool goes back to 選択・移動 (v1.0.84), so the owner's
    // next press on the picture opened no box, and the Japanese IME, with nowhere to write, showed its window at
    // the screen's top left. Now a press on an empty spot right after a text was written opens the next box there
    // (the box opens at the press, not at the first key, so the IME starts in it).
    var poly = null;         // polyline being built click by click
    var polyHover = null;    // where the next segment would go
    var lastClick = null;    // {t, x, y} in screen pixels, to detect a double-click
    var lastRaw = null;      // last pointer position, to re-apply Shift on key press
    var selection = [];      // indexes in state.shapes of the picked shapes (Ctrl+click picks more than one, v1.0.49)
    var dragMove = null;     // { start, idx, orig, moved, handle, clickOn } while dragging the picked shapes (handle: resizing one)
    var lastNudge = 0, nudged = "";   // arrow-key moves of the same shapes within a moment of each other undo together
    var hover = -1;          // the shape under the pointer (gets a faint frame), or -1
    var clickDots = [];      // [{ s, t }]: the last two dots (or pen dabs, v1.0.72) placed by a click and when, so the clicks of a double-click on text can take them back (v1.0.65)
    var widthEdit = false;   // the 太さ slider is being moved over picked shapes (one undo step for the whole move)
    var dotEdit = false;     // the same for the 点の大きさ slider over picked dots
    var edgeEdit = false;    // the same for the 縁の濃さ and 縁の太さ sliders over picked texts and shapes
    var nextEdge = savedEdge(EDGE_KEY);   // the edge of the next text { on, color, alpha } (v1.0.89)
    var nextShapeEdge = savedEdge(SHAPE_EDGE_KEY);   // the same for the next shape (v1.0.150)
    var autoIdx = -1;        // index of the thing just drawn and picked at once (see isAutoPick)
    var polySaved = 0;       // when a polyline was last finished and kept, so its closing double-click does not rewrite text under it
    var textDraft = null;    // { x1, y1, x2, y2, cx, cy } while pressing / dragging with 文字
    var marquee = null;      // { x1, y1, x2, y2 } while dragging a box with 選択・移動 to pick the shapes inside (v1.0.80)
    var menu = null;         // the right-click menu (重なり順, v1.0.120) while it is shown
    var menuArmed = false;   // the right-button press picked a shape: the contextmenu event after it shows the menu
    // Points on the printed record (picture placed 「大」, as cropped now) ⇄ the fontSize unit (v1.0.132).
    function mmPerPx(){
      if(opts.mmPerPx > 0) return opts.mmPerPx;
      var c = state.crop;
      return Math.min(PAPER_W_MM, PAPER_H_MM * c.w / c.h) / c.w;
    }
    // FONT_FAMILY draws its letters larger than the record's body font at the same size (BIZ UDPGothic
    // about 7% taller than Yu Gothic UI), so the size is scaled until a 本 is as tall as in the body.
    var glyphK = (function(){
      try {
        var m = doc.createElement("canvas").getContext("2d");
        function tall(f){ m.font = "100px " + f; var r = m.measureText("本"); return r.actualBoundingBoxAscent + r.actualBoundingBoxDescent; }
        var k = tall(BODY_FAMILY) / tall(FONT_FAMILY);
        return k > 0.8 && k < 1.25 ? k : 1;
      } catch(e){ return 1; }
    })();
    function fontPt(fs){ return Math.round(fs * unitFor(W, H) * mmPerPx() / PT_MM / glyphK * 10) / 10; }
    function fontUnit(pt){ return pt * glyphK * PT_MM / mmPerPx() / unitFor(W, H); }
    function newFont(){ return fontUnit(newPt); }
    // A new shape gets the edge set for the next shapes (v1.0.150).
    function withEdge(s){ if(nextShapeEdge.on){ s.edge = edgeValue(nextShapeEdge); } else { delete s.edge; } return s; }
    var fontTip = opts.mmPerPx > 0 ? "日誌での大きさ（ポイント）。本文は10.5です（白紙はどこに置いてもこの大きさ）"
                                   : "日誌に「大」で置いたときの大きさ（ポイント）。本文は10.5です";

    var root = doc.createElement("div");
    root.className = "imged";
    // The bar (v1.0.156, rearranged because the owner found it hard to read): labelled boxes.
    // v1.0.157: one flow of boxes that wraps (two rows in the owner's maximised window, more when narrower),
    // with ✕ 閉じる at the top right outside it. 選択・移動 moved from 道具 to the start of 全体.
    // v1.0.170: the same two rows on every PC (the owner was confused that the laptop, 2560 wide at 137.5% = 1862,
    // wrapped them into three in another order than the desktop): 全体 道具 文字 縁 | 色・太さ 線・図形 選んだ書き込み,
    // placed by the imged-oN classes (CSS order) and .imged-rowbreak, and the whole bar is shrunk (fitBar) where they
    // do not fit. A phone (max-width 760px) still wraps it as before.
    // v1.0.242 (the owner): 全体 道具 文字 色・太さ 縁 | 線・図形 選んだ書き込み, the 文字 tool (「A」) in the 文字 box.
    //   全体 (選択・移動 | 1つ戻す) | 道具 (the shapes | 文字 | トリミング)
    // v1.0.244 (the owner, to shorten the bar): 補助線 (always on), トリミング解除 (a right-click with トリミング)
    //   and 書き込みを全部消す are gone.
    //   | 色・太さ (both lines and text) | 線・図形 | 文字 | 縁 | 選んだ書き込み (重なり順, 一体化, コピー・貼り付け)
    // Every control keeps its class / data-act, so syncBar and the handlers below find them as before
    // (the line 太さ slider must stay the first .imged-width). A box whose groups are all hidden (トリミング) is hidden too.
    // v1.0.253 (the owner, to fit the bar in two rows): the boxes 道具, 文字 and 線・図形 show their marks only;
    // the name is in the title (shown on hover). 選択・移動 in 全体 keeps its name.
    function toolBtn(t, bare){
      return '<button type="button" class="imged-tool' + (bare ? ' imged-icon' : '') + '" data-tool="'+t[0]+'" title="'+t[2]+'"><span>'+esc(t[1])+'</span>' + (bare ? '' : t[2]) + '</button>';
    }
    function toolsFor(names, bare){ return TOOLS.filter(function(t){ return names.indexOf(t[0]) >= 0; }).map(function(t){ return toolBtn(t, bare); }).join(""); }
    // v1.0.282 (the owner): 道具, 色・太さ, 表示 and 縁 have no name (title ""), so the bar is shorter and can be larger.
    function sec(title, body, cls){ return '<div class="imged-sec' + (title ? "" : " imged-sec-bare") + (cls ? " " + cls : "") + '">' + (title ? '<span class="imged-sec-title">' + title + '</span>' : '') + body + '</div>'; }
    root.innerHTML =
      '<div class="imged-bar imged-bar-rows">' +
        '<span class="imged-bar-move" title="ドラッグで帯を好きな所へ動かせます（ダブルクリックで絵のすぐ上に戻ります）">⠿</span>' +
        '<div class="imged-flow">' +
          sec("",
            '<div class="imged-group">' + toolsFor(SHAPE_TOOLS.concat(["poly"]), true) + '</div>' +
            // v1.0.258 (the owner): 線の種類 and 矢じり came here from the 線・図形 box, which is gone
            '<div class="imged-group imged-dashes">' +
              '<select class="imged-dash" title="線の種類：実線・破線・点線（直線・四角・丸・✖・折れ線・｛。選んだものにも使えます）">' + LINE_DASHES.map(function(d){
                return '<option value="'+d[0]+'" title="'+d[2]+'">'+d[1]+'</option>';
              }).join("") + '</select>' +
            '</div>' +
            '<div class="imged-group imged-heads">' +
              '<select class="imged-head" title="矢じり：ペンの線・直線・折れ線の端に付ける（右＝右側の端、左＝左側の端。線を引いた向きにかかわらず見た目どおり。選んだものにも使えます。閉じた折れ線には付きません）">' + HEAD_CHOICES.map(function(h){
                return '<option value="'+h[0]+'" title="'+h[2]+'">'+h[1]+'</option>';
              }).join("") + '</select>' +
            '</div>' +
            '<span class="imged-sep"></span>' +
            // v1.0.242 (the owner): the 文字 tool, shown as just 「A」, before its 大きさ and 下線; a box of its own
            // until v1.0.255, when the owner put it into 道具.
            '<div class="imged-group">' +
              '<button type="button" class="imged-tool imged-tool-a" data-tool="text" title="文字を書く"><span>A</span></button>' +
            '</div>' +
            // v1.0.254 (the owner): no 「大きさ」 before the list; its title says it
            '<div class="imged-group imged-fonts">' +
              '<select class="imged-font" title="' + fontTip + '">' + FONT_PTS.map(function(f){
                return '<option value="'+f+'">'+f+'</option>';
              }).join("") + '</select>' +
              // v1.0.289 (the owner): 太字 B beside 下線 U; both (and 色・縁) go to the letters chosen in the box being typed in
              '<button type="button" class="imged-size imged-bold" data-act="bold" title="太字にする・戻す（Ctrl+B）。入力中・書き換え中は、なぞって選んだ文字だけに付きます"><b>B</b></button>' +
              '<button type="button" class="imged-size" data-act="underline" title="下線を付ける・外す（Ctrl+U）。入力中・書き換え中は、なぞって選んだ文字だけに付きます"><u>U</u></button>' +
              // v1.0.311 (the owner): ①〜⑩ from a pull-down, right of the U button
              '<select class="imged-font imged-num" title="①〜⑩の数字を入れます。入力中はカーソルの所に、そうでなければ次に押した所に書きます">' +
                '<option value="" hidden>①〜</option>' + NUM_MARKS.map(function(n){ return '<option value="'+n+'">'+n+'</option>'; }).join("") +
              '</select>' +
            '</div>' +
            '<span class="imged-sep"></span>' +
            '<div class="imged-group">' + toolsFor(["crop"], true) + '</div>', "imged-sec-tools imged-o1") +
          // 色 and 太さ are used by lines and text alike. The 太さ label says which one it is changing now (syncBar).
          sec("",
            '<div class="imged-group">' + COLORS.map(function(c){
              return '<button type="button" class="imged-color" data-color="'+c.v+'" title="'+c.n+'" style="background:'+c.v+'"></button>';
            }).join("") + '</div>' +
            // 塗りつぶし: in 線・図形 as ■ until v1.0.258, when the owner moved it here as a paint bucket
            '<div class="imged-group imged-fills">' +
              '<button type="button" class="imged-size imged-fill imged-icon" data-act="fill" title="塗りつぶし：四角と丸の中を線の色で塗る（選んだ四角・丸にも使えます）">' + BUCKET_SVG + '</button>' +
            '</div>' +
            '<div class="imged-group imged-sizes"><span class="imged-label imged-width-lbl">線の太さ</span>' +
              '<input type="range" class="imged-width" min="0" max="' + WIDTH_STEPS + '" step="1" title="線の太さ・文字の太さ（選んだ書き込みにも使えます）。つまみの上でマウスのホイールを回すか、←→キーで0.1ずつ変わります">' +
              '<span class="imged-width-val"></span>' +
            '</div>' +
            // 点の大きさ: in 線・図形 until v1.0.255 (the owner). After the line 太さ, which must stay the first .imged-width.
            '<div class="imged-group imged-dots"><span class="imged-label">点の大きさ</span>' +
              '<input type="range" class="imged-width imged-dot" min="0" max="100" step="1" title="点の大きさ（選んだ点にも使えます）">' +
              '<span class="imged-width-val imged-dot-val"></span>' +
            '</div>', "imged-o2") +
          // 縁 (v1.0.89 文字の縁, shapes too since v1.0.150): on / off, its colour, how strong (濃さ) and how wide it is.
          // The sliders say what their ends mean (うすい・こい, 細い・太い) instead of showing numbers.
          // Its colours show only while it is on (v1.0.160, .edge-off): they look like the drawing colours above them,
          // and the owner pressed them instead, so every next shape got an edge of the other colour.
          // v1.0.162: the こさ and 太さ sliders show only while it is on too (.imged-edge-more): moving them while it was
          // なし turned the edge on, and the owner got edges they had not asked for.
          // v1.0.161: the box is named 縁 and has two buttons あり / なし. The one toggle that read 縁あり / 縁なし
          // sat first in the box, and the owner took it for the box's name like 全体 or 文字.
          // v1.0.282 (the owner): no name, and one button with a mark (an outlined A) that turns the edge on and off
          // in place of あり / なし. It is lit while the edge is on.
          sec("",
            '<div class="imged-group imged-edges">' +
              '<button type="button" class="imged-size imged-icon imged-edge-onoff" data-act="edge" title="縁：押すたびに、文字や図形のまわりの縁をつける・外す（つけると縁の色を選べます。選んだものにも使えます）">' + EDGE_SVG + '</button>' +
              '<span class="imged-label imged-gap imged-edge-lbl">色</span>' +
              COLORS.map(function(c){
                return '<button type="button" class="imged-edge-color" data-edge="'+c.v+'" title="縁の色：'+c.n+'" style="background:'+c.v+'"></button>';
              }).join("") +
              '<span class="imged-label imged-end-lbl imged-gap imged-edge-more">うすい</span>' +
              '<input type="range" class="imged-width imged-edge-alpha imged-edge-more" min="10" max="100" step="5" title="縁の色のこさ（左ほど下の絵が透けて見えます。選んだものにも使えます）">' +
              '<span class="imged-label imged-end-lbl imged-edge-more">こい</span>' +
              '<span class="imged-width-val imged-edge-val imged-edge-more"></span>' +
              '<span class="imged-label imged-end-lbl imged-gap imged-edge-more">細い</span>' +
              '<input type="range" class="imged-width imged-edge-w imged-edge-more" min="0" max="100" step="1" title="縁の幅（選んだものにも使えます）">' +
              '<span class="imged-label imged-end-lbl imged-edge-more">太い</span>' +
              '<span class="imged-width-val imged-edge-wval imged-edge-more"></span>' +
            // v1.0.256 (the owner): 縁 starts the second row and 線・図形 ends the first (o7 ⇄ o5), so the rows are
            // nearer in length and the bar shrinks less.
            '</div>', "imged-o7") +
          // (the 表示 box below is o5, the end of the first row)
          // v1.0.263 (the owner): 倍率 and 書き込みを反映 moved up here from the picture's corner and the footer
          '<div class="imged-sec imged-sec-bare imged-view imged-o5">' +
            // v1.0.287 (the owner): no 選択・移動 button; a right-click goes back to it (contextPick)
            '<div class="imged-group">' +
              '<button type="button" class="imged-btn imged-icon" data-act="undo" title="1つ戻す（Ctrl+Z）"><span class="imged-undo-mark">↶</span></button>' +
              '<button type="button" class="imged-btn imged-icon" data-act="redo" title="1つ進む（Ctrl+Y）"><span class="imged-undo-mark">↷</span></button>' +
            '</div>' +
            '<span class="imged-sep"></span>' +
            '<div class="imged-zoom imged-group" title="Ctrl＋ホイール（タッチパッドは2本指で広げる・つまむ）、Ctrl＋＋／Ctrl＋－でも変えられます。拡大中はホイールで上下、Shift＋ホイールで左右、スペースを押しながらドラッグで動かせます">' +
          '<button type="button" data-zoom="out" title="縮小（Ctrl＋－）">－</button>' +
          '<span class="imged-zoom-val">100%</span>' +
          '<button type="button" data-zoom="in" title="拡大（Ctrl＋＋）">＋</button>' +
        '</div>' +
            '<button type="button" class="btn btn-ghost btn-small imged-reset" data-act="reset" title="書き込みを全部消し、トリミングも元の大きさに戻します（1つ戻すで取り消せます）">元の画像に戻す</button>' +
          '</div>' +
          '<div class="imged-rowbreak"></div>' +
          // 線・図形 (o5) was here until v1.0.258: its 線の種類 and 矢じり went to 道具, 塗りつぶし to 色・太さ.
          // v1.0.284 (the owner): no box name here either
          sec("",
            // 全部を選択 (v1.0.274, the owner): every shape and text, as Ctrl+A does
            '<div class="imged-group imged-all">' +
              '<button type="button" class="imged-size" data-act="selectall" title="描いた書き込み（文字・図形・線）を全部選ぶ（Ctrl+A）">▣ 全部を選択</button>' +
            '</div>' +
            // 重なり順 (v1.0.120): the picked shapes, as in the right-click menu
            '<div class="imged-group imged-orders">' + ORDERS.map(function(o){
              return '<button type="button" class="imged-size" data-order="'+o[0]+'" title="'+o[3]+'">'+o[1]+' '+o[2]+'</button>';
            }).join("") + '</div>' +
            // 一体化 (v1.0.137): the picked shapes, as in the right-click menu
            '<div class="imged-group imged-groups">' +
              '<button type="button" class="imged-size" data-act="group" title="選んだ2つ以上の書き込みを1つにまとめる。どれかをクリックすると全部が選ばれ、まとめて動きます（Ctrl+G）">⛓ 一体化</button>' +
              '<button type="button" class="imged-size" data-act="ungroup" title="一体化した書き込みを、元のばらばらに戻す（Ctrl+Shift+G）">✂ 一体化を解除</button>' +
            '</div>' +
            // 上下反転 (v1.0.246)
            '<div class="imged-group imged-flips">' +
              '<button type="button" class="imged-size" data-act="flipv" title="選んだ書き込みを、その範囲の中で上下にひっくり返す（文字は読める向きのまま、場所だけ入れ替わります）">⇅ 上下反転</button>' +
            '</div>' +
            '<div class="imged-group imged-clip">' +
              '<button type="button" class="imged-btn" data-act="copy" title="選んだ書き込みをコピー（Ctrl+C）">コピー</button>' +
              '<button type="button" class="imged-btn" data-act="paste" title="コピーした書き込みを貼り付け（Ctrl+V）">貼付</button>' +
            '</div>', "imged-sec-picks imged-o8") +
          // 下敷き (v1.0.248): only on a blank drawn on in the body (not built at all elsewhere, so fitBarRows does
          // not count it in the editor window).
          // v1.0.248–v1.0.252 a third row of its own (on the second one it made that row the longest, and the whole
          // bar shrank). v1.0.253 (the owner): the second row again, now that the marks have no names: with it that
          // row is still shorter than the first with 縁 あり.
          (underOn ? sec("",
            '<div class="imged-group imged-unders">' +
              // v1.0.254 (the owner): 貼る and 動かす show their marks only; the names are in the titles
              '<button type="button" class="imged-size imged-icon" data-under="pick" title="貼る：パソコンの画像か過去の記録の画像を下に敷いて、上からなぞって描けます。下敷きは読む画面・印刷には出ず、描いたものだけが残ります"><span><svg class="imged-ico" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="14" height="14" rx="2"/><circle cx="8" cy="9" r="1.5"/><path d="M3 15l4-4 4 4 3-3 3 3"/><path d="M19 14v8M15 18h8" stroke-width="2.2"/></svg></span></button>' +
              '<button type="button" class="imged-size imged-icon" data-under="move" title="動かす：下敷きをドラッグで動かし、角のつまみで大きさを変えます（もう一度押すと終わります）"><span><svg class="imged-ico" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2v20M2 12h20M12 2l-3 3M12 2l3 3M12 22l-3-3M12 22l3-3M2 12l3-3M2 12l3 3M22 12l-3-3M22 12l-3 3"/></svg></span></button>' +
              '<span class="imged-label imged-end-lbl imged-gap">うすい</span>' +
              '<input type="range" class="imged-under-alpha" min="10" max="100" step="5" title="下敷きのこさ">' +
              '<span class="imged-label imged-end-lbl">こい</span>' +
              '<button type="button" class="imged-size imged-icon imged-gap" data-under="del" title="削除：下敷きの画像を削除します。なぞって描いたものは残ります"><svg class="imged-ico" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6"/></svg></button>' +
            '</div>', "imged-o10") : "") +
        '</div>' +
        // Its own way out at the top right, so the window's ✕ (which quits the app) is not the obvious one.
        // v1.0.281 (the owner): 書き込みを反映 left 表示 and sits beside ✕ 閉じる as a boxed button of its own.
        '<button type="button" class="imged-apply" data-act="save">書き込みを反映</button>' +
        '<button type="button" class="imged-close" data-act="close">✕ 閉じる</button>' +
      '</div>' +
      // 拡大・縮小 (v1.0.157): the picture scrolls inside .imged-scroll; the stage itself does not scroll, so the
      // guides, the text box and these buttons stay placed in its own coordinates.
      '<div class="imged-stage"><div class="imged-scroll"><canvas></canvas></div>' +
      '</div>' +
      '<div class="imged-foot">' +
        '<span class="imged-hint"></span>' +
        '<span class="imged-status"></span>' +
      '</div>';
    // 本文の中で描く (v1.0.233, opts.inline = { target: the <img> in the body, scroller, clip() }): the bar sits at
    // the top of the window and the picture lies exactly over the image in the body, so the text around it stays in
    // view. Nothing else of the page can be used meanwhile: a press outside, Esc or 「✓ 描き終わる」 finish it, and
    // what was drawn goes to the record at once (the promise resolves with it, as 反映 does).
    var inline = !host.popup && opts.inline && opts.inline.target ? opts.inline : null;
    if(inline){
      root.classList.add("imged-inline");
      Array.prototype.forEach.call(root.querySelectorAll('[data-tool="crop"]'), function(el){ el.hidden = true; });
      var doneBtn = root.querySelector(".imged-close");
      doneBtn.textContent = "✓ 描き終わる";
      doneBtn.title = "描いたものを本文に入れて、文章を書く画面に戻ります（Esc・絵の外を押しても同じです）";
      var quitBtn = doc.createElement("button");
      quitBtn.type = "button";
      quitBtn.className = "imged-close imged-quit";
      quitBtn.textContent = "やめる";
      quitBtn.title = "今回描いたものを入れずに、文章を書く画面に戻ります";
      doneBtn.parentNode.insertBefore(quitBtn, doneBtn);
    }
    doc.body.appendChild(root);
    // 反映 keeps the window open: the footer's キャンセル becomes 閉じる (nothing to cancel once applied).
    var keepOpen = !!(host.popup && opts.onApply);
    var statusEl = root.querySelector(".imged-status");
    var saveBtn = root.querySelector('[data-act="save"]');
    var applying = false;

    var stage = root.querySelector(".imged-stage");
    var canvas = root.querySelector("canvas");
    var ctx = canvas.getContext("2d");
    var hint = root.querySelector(".imged-hint");
    var fontSel = root.querySelector(".imged-font");
    var numSel = root.querySelector(".imged-num"), pendingNum = "";   // ①〜⑩ chosen, for the next text box
    var widthSel = root.querySelector(".imged-width"), widthVal = root.querySelector(".imged-width-val"), widthLbl = root.querySelector(".imged-width-lbl");
    var dotSel = root.querySelector(".imged-dot"), dotVal = root.querySelector(".imged-dot-val"), fillBtn = root.querySelector('[data-act="fill"]');
    var underBtn = root.querySelector('[data-act="underline"]'), boldBtn = root.querySelector('[data-act="bold"]');
    var edgeOnBtn = root.querySelector('[data-act="edge"]');   // one on / off button since v1.0.282
    var edgeGroup = root.querySelector(".imged-edges"), edgeSel = root.querySelector(".imged-edge-alpha"), edgeVal = root.querySelector(".imged-edge-val");
    var edgeWSel = root.querySelector(".imged-edge-w"), edgeWVal = root.querySelector(".imged-edge-wval");
    var orderBtns = root.querySelectorAll("[data-order]");
    var headSel = root.querySelector(".imged-head");
    var dashSel = root.querySelector(".imged-dash");
    var bucketBar = root.querySelector(".imged-bucket-bar");
    // A pull-down shows "–" for picked shapes that differ (an option only there while they do).
    function showChoice(sel, v){
      var mixed = sel.querySelector('option[value="-"]');
      if(v === null && !mixed){
        mixed = doc.createElement("option");
        mixed.value = "-";
        mixed.textContent = "–";
        sel.insertBefore(mixed, sel.firstChild);
      } else if(v !== null && mixed){
        mixed.remove();
      }
      sel.value = v === null ? "-" : v;
    }
    var groupBtn = root.querySelector('[data-act="group"]'), ungroupBtn = root.querySelector('[data-act="ungroup"]');
    var flipBtn = root.querySelector('[data-act="flipv"]');
    var allBtn = root.querySelector('[data-act="selectall"]');

    // Guide lines: two thin elements over the stage, so following the pointer never repaints the picture.
    var guideH = doc.createElement("div"), guideV = doc.createElement("div");
    guideH.className = "imged-guide imged-guide-h";
    guideV.className = "imged-guide imged-guide-v";
    stage.appendChild(guideH);
    stage.appendChild(guideV);
    function hideGuides(){ guideH.style.display = guideV.style.display = "none"; }
    function moveGuides(e){
      var c = canvas.getBoundingClientRect(), st = stage.getBoundingClientRect();
      if(e.clientX < c.left || e.clientX > c.right || e.clientY < c.top || e.clientY > c.bottom){ hideGuides(); return; }
      var x = Math.round(e.clientX - st.left), y = Math.round(e.clientY - st.top);
      guideH.style.left = (c.left - st.left) + "px";
      guideH.style.width = c.width + "px";
      guideH.style.top = y + "px";
      guideV.style.top = (c.top - st.top) + "px";
      guideV.style.height = c.height + "px";
      guideV.style.left = x + "px";
      guideH.style.display = guideV.style.display = "block";
    }
    canvas.addEventListener("pointermove", moveGuides);
    canvas.addEventListener("pointerleave", hideGuides);

    // 揃え線 (v1.0.277, the owner: "like common drawing programs"). While a shape is drawn, moved or resized, text is
    // placed or a 折れ線 point is set, the left, centre and right (top, middle, bottom) of what moves are compared with
    // those of the other shapes and of the picture. Within ALIGN_PX screen pixels it is pulled onto them, and a thin
    // line shows each side that lines up. Alt held: no pull and no lines. Pen strokes are not lined up with
    // (handwriting would give lines everywhere), but a moved pen stroke lines up with the others.
    var aligns = [];   // [{ axis:"x"|"y", v, from, to }] in picture pixels, drawn by draw()
    var ALIGN_PX = 6, ALIGN_COLOR = "#FF2D9B";
    function screenPx(){ return cvW / Math.max(canvas.getBoundingClientRect().width, 1); }
    function boxOf(list){
      var u = unitFor(W, H), x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      list.forEach(function(s){ var b = shapeBox(ctx, s, u); x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.w); y1 = Math.max(y1, b.y + b.h); });
      return { x:x0, y:y0, w:x1 - x0, h:y1 - y0 };
    }
    function pointBox(p){ return { x:p.x, y:p.y, w:0, h:0 }; }
    // The boxes to line up with: the picture as shown, and every shape but those in skip (and text being rewritten).
    function alignTargets(skip, extra){
      var u = unitFor(W, H), v = state.crop, out = [{ x:v.x, y:v.y, w:v.w, h:v.h }];
      state.shapes.forEach(function(s){
        if(s.type === "pen" || skip.indexOf(s) >= 0 || (textBox && s === textBox.orig)) return;
        out.push(shapeBox(ctx, s, u));
      });
      return out.concat(extra || []);
    }
    function alignSides(b, axis){ return axis === "x" ? [b.x, b.x + b.w / 2, b.x + b.w] : [b.y, b.y + b.h / 2, b.y + b.h]; }
    // How far to move the pointer (picture pixels) so that make(dx, dy), the box of what moves with the pointer moved
    // by (dx, dy), lines up with targets; sets the lines of that place. Each side's pull is measured by moving the
    // pointer a little (a box's centre follows half as far when its corner is dragged; a side that stays is not pulled).
    // noPull: only the lines (where the size goes in whole steps, as a text's letters, a pull cannot land exactly).
    function alignSnap(make, targets, e, noPull){
      aligns = [];
      var off = { x:0, y:0 };
      if(e && e.altKey) return off;
      var tol = ALIGN_PX * screenPx(), d = 4 * screenPx();
      if(!noPull){
        ["x", "y"].forEach(function(axis){
          var b0 = make(off.x, off.y), b1 = make(off.x + (axis === "x" ? d : 0), off.y + (axis === "y" ? d : 0));
          var m0 = alignSides(b0, axis), m1 = alignSides(b1, axis), best = null;
          m0.forEach(function(m, i){
            var k = (m1[i] - m) / d;
            if(Math.abs(k) < 0.2) return;
            targets.forEach(function(t){
              alignSides(t, axis).forEach(function(tv){
                var gap = Math.abs(tv - m);
                if(gap <= tol && (!best || gap < best.gap)){ best = { gap:gap, shift:(tv - m) / k }; }
              });
            });
          });
          if(best){ off[axis] += best.shift; }
        });
      }
      aligns = alignLines(make(off.x, off.y), targets);
      return off;
    }
    // The lines where a side of box b lies on a side of a target: each across both boxes.
    function alignLines(b, targets){
      var eps = 0.5 * screenPx(), out = [];
      ["x", "y"].forEach(function(axis){
        var other = axis === "x" ? "y" : "x", len = axis === "x" ? "h" : "w";
        alignSides(b, axis).forEach(function(m){
          if(out.some(function(g){ return g.axis === axis && Math.abs(g.v - m) <= eps; })) return;
          var line = null;
          targets.forEach(function(t){
            var tv = alignSides(t, axis).filter(function(v){ return Math.abs(v - m) <= eps; })[0];
            if(tv === undefined) return;
            var lo = Math.min(b[other], t[other]), hi = Math.max(b[other] + b[len], t[other] + t[len]);
            if(line){ line.from = Math.min(line.from, lo); line.to = Math.max(line.to, hi); }
            else { line = { axis:axis, v:tv, from:lo, to:hi }; }
          });
          if(line){ out.push(line); }
        });
      });
      return out;
    }
    function alignPoint(p, targets, e){
      var o = alignSnap(function(dx, dy){ return pointBox({ x:p.x + dx, y:p.y + dy }); }, targets, e);
      return { x:p.x + o.x, y:p.y + o.y };
    }
    // The shape being drawn follows the pointer at p: its end, or a dot's centre, lined up with the other shapes.
    function moveCurrent(p, e){
      moveCurrentEnd(p, e);
      // 右・左 as they look: the head goes to the side chosen, whichever way the pointer is going (sideHeads)
      var nh = nextHeads[headKey(current.type)];
      if(nh){ setSideHeads(current, nh); }
    }
    function moveCurrentEnd(p, e){
      if(current.type === "pen"){ current.points.push([p.x, p.y]); return; }
      var shift = !!e.shiftKey, u = unitFor(W, H);
      var o = alignSnap(function(dx, dy){
        var c = Object.assign({}, current), q = { x:p.x + dx, y:p.y + dy };
        if(c.type === "dot"){ c.x = q.x; c.y = q.y; } else { setEnd(c, q, shift); }
        return shapeBox(ctx, c, u);
      }, alignTargets([]), e);
      var q = { x:p.x + o.x, y:p.y + o.y };
      if(current.type === "dot"){ current.x = q.x; current.y = q.y; } else { setEnd(current, q, shift); }
    }
    // The place on the screen (client pixels) of picture point p.
    function clientOf(p){
      var rect = canvas.getBoundingClientRect(), view = tool === "crop" ? full : state.crop;
      return { x: rect.left + (p.x - view.x) * rect.width / cvW, y: rect.top + (p.y - view.y) * rect.height / cvH };
    }

    // 白紙の枠のつまみ (v1.0.234): right edge, bottom edge and the corner between them. The top left stays put.
    // At most the text column's width (180mm) and the tallest picture a sheet takes (240mm); at least 15 × 10mm
    // and never smaller than what is drawn on it.
    function paperLimits(){
      var mm = opts.mmPerPx, u = unitFor(W, H);
      var lo = { w: Math.round(15 / mm), h: Math.round(10 / mm) }, room = 1.5 / mm;
      state.shapes.forEach(function(s){
        var b = shapeBox(ctx, s, u), pad = framePad(s, 0) + room;
        lo.w = Math.max(lo.w, Math.ceil(b.x + b.w + pad));
        lo.h = Math.max(lo.h, Math.ceil(b.y + b.h + pad));
      });
      var hi = { w: Math.max(W, Math.floor(PAPER_W_MM / mm)), h: Math.max(H, Math.floor(PAPER_H_MM / mm)) };
      return { lo: { w: Math.min(lo.w, hi.w), h: Math.min(lo.h, hi.h) }, hi: hi };
    }
    var gripDrag = null;   // { id, x, y, w, h, k, shapes, lim, snapped, el, pointer } while a grip is dragged
    function startGrip(e){
      if(e.button !== 0 || gripDrag) return;
      e.preventDefault();
      e.stopPropagation();
      commitPending();
      var el = e.currentTarget, r = canvas.getBoundingClientRect();
      // hf (bug check 2026-11-13): a blank placed 中央 in the body grows to both sides, so its right edge moved only
      // half as far as the pointer and the grip was left behind. Learned from the first change of width: how much
      // of the growth went to the left (0 left-aligned, 0.5 centred), and the width then grows so the right edge
      // keeps up with the pointer. A right-aligned one (all to the left) keeps 1.
      var t0 = inline.target.getBoundingClientRect();
      gripDrag = { id: el.getAttribute("data-grip"), x: e.clientX, y: e.clientY, w: W, h: H,
                   k: cvW / Math.max(r.width, 1), shapes: JSON.stringify(state.shapes),
                   lim: paperLimits(), snapped: false, el: el, pointer: e.pointerId,
                   left0: t0.left, width0: t0.width, hf: 1, learned: false };
      try { el.setPointerCapture(e.pointerId); } catch(err){}
      root.classList.add("imged-gripping");
      hideGuides();
    }
    function moveGrip(e){
      var g = gripDrag;
      if(!g || e.pointerId !== g.pointer) return;
      e.preventDefault();
      var w = g.w, h = g.h;
      if(g.id !== "s"){ w = Math.round(g.w + (e.clientX - g.x) * g.k * g.hf); }
      if(g.id !== "e"){ h = Math.round(g.h + (e.clientY - g.y) * g.k); }
      w = Math.min(Math.max(w, g.lim.lo.w), g.lim.hi.w);
      h = Math.min(Math.max(h, g.lim.lo.h), g.lim.hi.h);
      if(w === W && h === H) return;
      if(!g.snapped){ snapshot(); g.snapped = true; }
      // Thickness and letter sizes are kept in units of the picture's longest side: they are taken from the
      // drag's start each time, so what is drawn keeps its look however long the drag goes on.
      var f = unitFor(g.w, g.h) / unitFor(w, h);
      state.shapes = JSON.parse(g.shapes);
      if(f !== 1){ state.shapes.forEach(function(s){ scaleSizes(s, f); }); }
      setPaperSize(w, h);
      draw();
      fit();
      if(!g.learned && g.id !== "s"){
        var t1 = inline.target.getBoundingClientRect(), dw = t1.width - g.width0;
        if(Math.abs(dw) >= 4){
          var a = Math.min(1, Math.max(0, (g.left0 - t1.left) / dw));
          g.hf = a < 0.8 ? 1 / (1 - a) : 1;
          g.learned = true;
        }
      }
    }
    function endGrip(e){
      var g = gripDrag;
      if(!g || (e && e.pointerId !== g.pointer)) return;
      gripDrag = null;
      try { g.el.releasePointerCapture(g.pointer); } catch(err){}
      root.classList.remove("imged-gripping");
      syncBar();
    }
    if(paperMode){
      [["e", "右へ広げる・縮める"], ["s", "下へ広げる・縮める"], ["se", "右下へ広げる・縮める"]].forEach(function(gr){
        var el = doc.createElement("div");
        el.className = "imged-grip imged-grip-" + gr[0];
        el.setAttribute("data-grip", gr[0]);
        el.title = "つまんで紙の大きさを変えます（" + gr[1] + "）。描いたものの大きさと位置はそのままで、描いたものより小さくはなりません";
        el.addEventListener("pointerdown", startGrip);
        el.addEventListener("pointermove", moveGrip);
        el.addEventListener("pointerup", endGrip);
        el.addEventListener("pointercancel", endGrip);
        el.addEventListener("lostpointercapture", endGrip);
        stage.appendChild(el);
      });
    }

    function snapshot(){
      history.push(JSON.stringify(state));
      if(history.length > 100){ history.shift(); }
      future = [];   // a new change: what 1つ戻す took back can no longer come again
      lastNudge = 0;
      // Here and not only in syncBar (v1.0.341): the arrow keys and the 下敷き change things without it, and ↶ stayed grey.
      root.querySelector('[data-act="undo"]').disabled = false;
      root.querySelector('[data-act="redo"]').disabled = true;
      statusEl.textContent = "";   // 「反映しました」 no longer describes what is on screen
    }
    // 1つ戻す / 1つ進む (v1.0.253, the owner). Only these two fill `future`; the other history.pop() calls take back
    // a step that was just begun (a cancelled drag, the dots of a double click), which is not a step to come again.
    // Not while the 下敷き or a blank's grip is being dragged (v1.0.341): the drag went on from what was taken back.
    function undoStep(){
      if(!history.length || underDrag || gripDrag) return;
      future.push(JSON.stringify(state));
      restore(history.pop());
      selection = []; draw(); syncBar();
    }
    function redoStep(){
      if(!future.length || underDrag || gripDrag) return;
      history.push(JSON.stringify(state));
      restore(future.pop());
      selection = []; draw(); syncBar();
    }
    function restore(json){
      var s = JSON.parse(json);
      state.crop = s.crop;
      state.shapes = s.shapes;
      hover = autoIdx = -1;   // places in the list as it was before (v1.0.341)
      lastNudge = 0;
      widthEdit = dotEdit = edgeEdit = alphaEdit = false;   // the next move of a slider is a step of its own
      if(paperMode && s.paper && (s.paper.w !== W || s.paper.h !== H)){ setPaperSize(s.paper.w, s.paper.h); }
      if(underOn){ state.under = s.under || null; if(!state.under){ underMove = false; } }
    }
    // The blank's size (v1.0.234): its white picture, the whole of it shown, and the image in the body at that size.
    function setPaperSize(w, h){
      W = w;
      H = h;
      img = whiteSheet(doc, W, H);
      full = { x:0, y:0, w:W, h:H };
      state.crop = Object.assign({}, full);
      state.paper = { w:W, h:H };
      if(inline && inline.resize){ inline.resize(W, H); }
      if(inline){ placeInline(); }
    }

    // 下敷き (v1.0.248): what draw() puts under the shapes, the frame that moves it, and the bar's controls.
    function underShown(){
      var u = underOn && state.under, p = u && underPics[u.id];
      return p && p.el ? { el: p.el, x: u.x, y: u.y, w: u.w, h: u.h, alpha: u.alpha } : null;
    }
    var underFrame = null;
    // The part of the picture the canvas shows (v1.0.250): the trimmed part, or all of it while トリミング is on.
    function underView(){ return tool === "crop" ? full : state.crop; }
    function placeUnderFrame(){
      if(!underOn) return;
      var u = state.under;
      if(!underMove || !u){
        if(underFrame){ underFrame.remove(); underFrame = null; }
        return;
      }
      if(!underFrame){
        underFrame = doc.createElement("div");
        underFrame.className = "imged-under-frame";
        underFrame.title = "ドラッグで下敷きを動かします。角のつまみで大きさを変えます（形はそのまま）";
        ["nw", "ne", "sw", "se"].forEach(function(k){
          var h = doc.createElement("div");
          h.className = "imged-under-h imged-under-" + k;
          h.setAttribute("data-corner", k);
          underFrame.appendChild(h);
        });
        underFrame.addEventListener("pointerdown", startUnderDrag);
        underFrame.addEventListener("pointermove", moveUnderDrag);
        underFrame.addEventListener("pointerup", endUnderDrag);
        underFrame.addEventListener("pointercancel", endUnderDrag);
        underFrame.addEventListener("lostpointercapture", endUnderDrag);
        stage.appendChild(underFrame);
      }
      var c = canvas.getBoundingClientRect(), st = stage.getBoundingClientRect();
      var k = c.width / Math.max(cvW, 1), vb = underView();
      underFrame.style.left = (c.left - st.left + (u.x - vb.x) * k) + "px";
      underFrame.style.top = (c.top - st.top + (u.y - vb.y) * k) + "px";
      underFrame.style.width = Math.max(u.w * k, 4) + "px";
      underFrame.style.height = Math.max(u.h * k, 4) + "px";
    }
    function startUnderDrag(e){
      if(e.button !== 0 || underDrag || !state.under) return;
      e.preventDefault();
      e.stopPropagation();
      commitPending();
      var c = canvas.getBoundingClientRect();
      underDrag = { corner: e.target.getAttribute("data-corner") || "", x: e.clientX, y: e.clientY,
                    k: cvW / Math.max(c.width, 1), from: JSON.parse(JSON.stringify(state.under)),
                    snapped: false, pointer: e.pointerId };
      try { underFrame.setPointerCapture(e.pointerId); } catch(err){}
      root.classList.add("imged-gripping");
      hideGuides();
    }
    function moveUnderDrag(e){
      var d = underDrag;
      if(!d || e.pointerId !== d.pointer) return;
      e.preventDefault();
      var dx = (e.clientX - d.x) * d.k, dy = (e.clientY - d.y) * d.k, f = d.from;
      var n = { x: f.x, y: f.y, w: f.w, h: f.h };
      if(!d.corner){
        n.x = Math.round(f.x + dx);
        n.y = Math.round(f.y + dy);
      } else {
        // The shape stays: the width follows the pointer (or the height, whichever moved more), from the far corner.
        var sx = d.corner.indexOf("e") >= 0 ? 1 : -1, sy = d.corner.indexOf("s") >= 0 ? 1 : -1;
        var r = f.w / f.h, w = Math.max(f.w + sx * dx, (f.h + sy * dy) * r);
        w = Math.max(w, 12 * d.k, 4);
        n.w = Math.round(w);
        n.h = Math.max(1, Math.round(w / r));
        n.x = sx > 0 ? f.x : Math.round(f.x + f.w - n.w);
        n.y = sy > 0 ? f.y : Math.round(f.y + f.h - n.h);
      }
      // Never all of it off the paper: at least a little stays to take hold of.
      var keep = 16 * d.k, vb = underView();
      n.x = Math.round(Math.min(Math.max(n.x, vb.x + keep - n.w), vb.x + vb.w - keep));
      n.y = Math.round(Math.min(Math.max(n.y, vb.y + keep - n.h), vb.y + vb.h - keep));
      var u = state.under;
      if(n.x === u.x && n.y === u.y && n.w === u.w && n.h === u.h) return;
      if(!d.snapped){ snapshot(); d.snapped = true; }
      state.under = Object.assign({}, u, n);
      draw();
    }
    function endUnderDrag(e){
      var d = underDrag;
      if(!d || (e && e.pointerId !== d.pointer)) return;
      underDrag = null;
      try { if(underFrame){ underFrame.releasePointerCapture(d.pointer); } } catch(err){}
      root.classList.remove("imged-gripping");
    }
    function syncUnder(){
      if(!underOn) return;
      var has = !!state.under;
      if(!has){ underMove = false; }
      var pick = root.querySelector('[data-under="pick"]');
      pick.title = (has ? "貼り替える：" : "貼る：") + "パソコンの画像か過去の記録の画像を下に敷いて、上からなぞって描けます。下敷きは読む画面・印刷には出ず、描いたものだけが残ります";
      var mv = root.querySelector('[data-under="move"]');
      mv.disabled = !has;
      mv.classList.toggle("on", underMove);
      root.querySelector('[data-under="del"]').disabled = !has;
      var al = root.querySelector(".imged-under-alpha");
      al.disabled = !has;
      if(!alphaEdit){ al.value = String(Math.round((has ? state.under.alpha : 0.5) * 100)); }
      if(inline && underMove !== underClipWide){ underClipWide = underMove; placeInline(); }
      placeUnderFrame();
    }
    // A new picture from the PC (app.js: opts.inline.pickUnder → { id, mime, width, height, size, bytes, url }),
    // as large as fits the paper, in its middle, half strong.
    // v1.0.250: first a small menu under the button, 「パソコンの画像」 or 「過去の記録の画像」 (the owner); app.js gets
    // which one and this editor's document (a file chooser must open from the window that was pressed).
    var underMenu = null;
    function closeUnderMenu(){ if(underMenu){ underMenu.remove(); underMenu = null; } }
    function pickUnder(btn){
      if(!underPicker) return;
      if(underMenu){ closeUnderMenu(); return; }
      commitPending();
      underMenu = doc.createElement("div");
      underMenu.className = "imged-under-menu";
      underMenu.innerHTML = '<button type="button" data-from="file">🖥 パソコンの画像から</button>' +
                            '<button type="button" data-from="past">↺ 過去の記録の画像から</button>';
      // (the bar's CSS zoom is already in getBoundingClientRect)
      var br = btn.getBoundingClientRect();
      underMenu.style.left = Math.round(br.left) + "px";
      underMenu.style.top = Math.round(br.bottom + 4) + "px";
      underMenu.addEventListener("pointerdown", function(e){ e.stopPropagation(); });
      underMenu.addEventListener("mousedown", function(e){ e.stopPropagation(); });
      underMenu.addEventListener("click", function(e){
        e.stopPropagation();
        var b = e.target.closest("[data-from]");
        if(!b) return;
        var from = b.getAttribute("data-from");
        closeUnderMenu();
        pickUnderFrom(from);
      });
      root.appendChild(underMenu);   // inside the editor: a press on it is not a press outside (the body's drawing)
      var mr = underMenu.getBoundingClientRect();
      if(mr.right > hwin.innerWidth - 4){ underMenu.style.left = Math.max(4, hwin.innerWidth - 4 - mr.width) + "px"; }
    }
    function underMenuAway(e){ if(underMenu && !underMenu.contains(e.target) && !(e.target.closest && e.target.closest('[data-under="pick"]'))){ closeUnderMenu(); } }
    if(underOn){ doc.addEventListener("pointerdown", underMenuAway, true); }
    function pickUnderFrom(from){
      underPicker(from, doc).then(function(data){
        if(!data || done) return;
        return loadImage(data.url).then(function(el){
          if(done) return;
          underPics[data.id] = { el: el, data: data };
          var iw = el.naturalWidth || data.width || 1, ih = el.naturalHeight || data.height || 1;
          var vb = state.crop;   // as large as fits the part shown, in its middle
          var k = Math.min(vb.w / iw, vb.h / ih), w = Math.max(1, Math.round(iw * k)), h = Math.max(1, Math.round(ih * k));
          snapshot();
          state.under = { id: data.id, x: Math.round(vb.x + (vb.w - w) / 2), y: Math.round(vb.y + (vb.h - h) / 2), w: w, h: h,
                          alpha: state.under ? state.under.alpha : 0.5 };
          underMove = true;
          draw();
          syncUnder();
          showTip("下敷きを貼りました。枠の中をドラッグで動かし、角のつまみで大きさを変えられます。なぞるときは、使う道具を押してください");
        });
      }).catch(function(){
        if(!done){ showTip("この画像は下敷きにできませんでした"); }
      });
    }
    // What goes out with the drawing: the picture app.js gave plus where it lies now, or null when there is none.
    function underResult(){
      if(!underOn) return undefined;
      var u = state.under, p = u && underPics[u.id];
      if(!p) return null;
      return Object.assign({}, p.data, { x: u.x, y: u.y, w: u.w, h: u.h, alpha: u.alpha });
    }
    if(underOn){
      root.querySelector(".imged-unders").addEventListener("click", function(e){
        var b = e.target.closest("[data-under]");
        if(!b || b.disabled) return;
        var what = b.getAttribute("data-under");
        if(what !== "pick"){ closeUnderMenu(); }
        if(what === "pick"){ pickUnder(b); return; }
        if(what === "move"){ commitPending(); underMove = !underMove && !!state.under; syncUnder(); return; }
        if(what === "del" && state.under){ commitPending(); snapshot(); state.under = null; underMove = false; draw(); syncUnder(); }
      });
      var alphaIn = root.querySelector(".imged-under-alpha");
      alphaIn.addEventListener("input", function(){
        if(!state.under) return;
        var a = Math.min(1, Math.max(0.1, Number(alphaIn.value) / 100));
        if(a === state.under.alpha) return;
        if(!alphaEdit){ snapshot(); alphaEdit = true; }
        state.under = Object.assign({}, state.under, { alpha: a });
        draw();
      });
      alphaIn.addEventListener("change", function(){ alphaEdit = false; });
    }

    // zoom (v1.0.157): times the size that shows the whole picture (100% = 全体を表示).
    var zoom = 1;
    function fitStyle(){
      if(inline){ placeInline(); }
      var pad = inline ? 0 : 24;   // 24: the padding of .imged-scroll (none in the body: the picture is the stage)
      var sw = stage.clientWidth - pad, sh = stage.clientHeight - pad;
      var scale = Math.min(sw / cvW, sh / cvH, inline ? 100 : 2) * zoom;
      canvas.style.width = Math.max(1, Math.floor(cvW * scale)) + "px";
      canvas.style.height = Math.max(1, Math.floor(cvH * scale)) + "px";
    }
    function fit(){
      fitStyle();
      if(sizeBacking()){ draw(); }
      if(textBox){ textBox.place(); }   // the window changed size while text is typed (v1.0.341)
    }
    // 画面の画素で描く (v1.0.236): the canvas has as many pixels as it covers on the screen, and draw() scales the
    // picture's pixels (cvW × cvH, what every measure here is in) onto them. Before, it had the picture's own pixels
    // and the browser stretched it to its size on the screen, so a thin line came out sharp or blurred depending on
    // where it fell. Zoomed far in, it keeps at most the picture's own pixels (or 16M), as before.
    var cvW = 0, cvH = 0;
    function sizeBacking(){
      if(!cvW || !cvH) return false;
      var r = canvas.getBoundingClientRect(), dpr = hwin.devicePixelRatio || 1;
      var bw = Math.max(1, Math.round(r.width * dpr)), bh = Math.max(1, Math.round(r.height * dpr));
      var cap = Math.max(1, Math.sqrt(16e6 / (cvW * cvH)));
      if(bw > cvW * cap){ bw = Math.round(cvW * cap); bh = Math.round(cvH * cap); }
      if(canvas.width === bw && canvas.height === bh) return false;
      canvas.width = bw;
      canvas.height = bh;
      return true;
    }

    function draw(){
      var cropMode = tool === "crop";
      var view = cropMode ? full : state.crop;
      if(cvW !== view.w || cvH !== view.h){
        cvW = view.w;
        cvH = view.h;
        fitStyle();
      }
      sizeBacking();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(canvas.width / cvW, 0, 0, canvas.height / cvH, 0, 0);
      ctx.imageSmoothingQuality = "high";
      var extra = current;
      if(poly){
        extra = Object.assign({}, poly, { points: polyHover ? poly.points.concat([[polyHover.x, polyHover.y]]) : poly.points });
      }
      // Text being rewritten is left out: its box shows it.
      var shown = textBox && textBox.orig ? state.shapes.filter(function(s){ return s !== textBox.orig; }) : state.shapes;
      paint(ctx, img, cropMode ? null : state.crop, shown, extra, underShown());
      placeUnderFrame();
      var px = cvW / Math.max(canvas.getBoundingClientRect().width, 1);   // image pixels per screen pixel
      if(textDraft && textDraft.x2 !== textDraft.x1){
        // The box being dragged with 文字: the text will wrap at its width.
        var tb = norm(textDraft);
        ctx.save();
        ctx.translate(-view.x, -view.y);
        ctx.lineWidth = 1.5 * px;
        ctx.setLineDash([6 * px, 4 * px]);
        ctx.strokeStyle = "#CBA35F";
        ctx.strokeRect(tb.x, tb.y, tb.w, Math.max(tb.h, newFont() * unitFor(W, H) * 1.25));
        ctx.restore();
      }
      if(marquee){
        // The box being dragged with 選択・移動: the shapes wholly inside it get picked.
        var mb = norm(marquee);
        ctx.save();
        ctx.translate(-view.x, -view.y);
        ctx.fillStyle = "rgba(203,163,95,0.12)";
        ctx.fillRect(mb.x, mb.y, mb.w, mb.h);
        ctx.lineWidth = 1.5 * px;
        ctx.setLineDash([6 * px, 4 * px]);
        ctx.strokeStyle = "#CBA35F";
        ctx.strokeRect(mb.x, mb.y, mb.w, mb.h);
        ctx.restore();
      }
      var hv = !dragMove && !isPicked(hover) && tool !== "crop" ? state.shapes[hover] : null;
      if(hv){
        // A faint frame around the shape a click would pick (round the whole of a 一体化 group).
        var hb = framesFor(hv.group ? state.shapes.filter(function(s){ return s.group === hv.group; }) : [hv], px)[0];
        ctx.save();
        ctx.translate(-view.x, -view.y);
        ctx.lineWidth = 1.5 * px;
        ctx.setLineDash([4 * px, 4 * px]);
        ctx.strokeStyle = "rgba(203,163,95,0.9)";
        ctx.strokeRect(hb.x, hb.y, hb.w, hb.h);
        ctx.restore();
      }
      var picks = pickedShapes(), sel = selectedShape();
      if(picks.length || (current && current.type === "ellipse")){
        ctx.save();
        ctx.translate(-view.x, -view.y);
        ctx.lineWidth = 1.5 * px;
        if(picks.length){
          // A dotted frame around each picked shape. Handles only when one is picked (resizing
          // works on one shape); a picked line alone has them at its two ends. (Before v1.0.80 such a line
          // had no frame, and showing only its two small ends it did not look picked.)
          // A 一体化 group has one frame round the whole of it (v1.0.137), so it shows as one thing.
          framesFor(picks, px).forEach(function(b){
            ctx.lineDashOffset = 0;
            ctx.setLineDash([6 * px, 4 * px]);
            ctx.strokeStyle = "#FFFFFF";
            ctx.strokeRect(b.x, b.y, b.w, b.h);
            ctx.lineDashOffset = 5 * px;
            ctx.strokeStyle = "#111111";
            ctx.strokeRect(b.x, b.y, b.w, b.h);
          });
          ctx.setLineDash([]);
          if(sel){
            // Handles: white squares (circles at the ends of a line and on the bends of a polyline) with a dark edge.
            var hs = 4.5 * px;
            ctx.fillStyle = "#FFFFFF";
            ctx.strokeStyle = "#111111";
            ctx.lineWidth = 1.5 * px;
            handlesFor(ctx, sel, unitFor(W, H), framePad(sel, px)).forEach(function(h){
              ctx.beginPath();
              if(isPointHandle(h.id)){ ctx.arc(h.x, h.y, hs, 0, Math.PI*2); } else { ctx.rect(h.x - hs, h.y - hs, hs*2, hs*2); }
              ctx.fill();
              ctx.stroke();
            });
          } else if(pickedGroup()){
            // A picked 一体化 group: the eight square handles of its one frame (v1.0.249).
            var ghs = 4.5 * px;
            ctx.fillStyle = "#FFFFFF";
            ctx.strokeStyle = "#111111";
            ctx.lineWidth = 1.5 * px;
            groupHandles(picks, px).forEach(function(h){
              ctx.beginPath();
              ctx.rect(h.x - ghs, h.y - ghs, ghs*2, ghs*2);
              ctx.fill();
              ctx.stroke();
            });
          }
        } else {
          // The centre of the circle being drawn.
          var m = 7 * px;
          [["#111111", 3 * px], [current.color, 1.5 * px]].forEach(function(st){
            ctx.strokeStyle = st[0]; ctx.lineWidth = st[1];
            ctx.beginPath();
            ctx.moveTo(current.cx - m, current.cy); ctx.lineTo(current.cx + m, current.cy);
            ctx.moveTo(current.cx, current.cy - m); ctx.lineTo(current.cx, current.cy + m);
            ctx.stroke();
          });
        }
        ctx.restore();
      }
      if(aligns && aligns.length && !cropMode){
        // 揃え線 (v1.0.277): one screen pixel wide, a little past the boxes they join.
        var ga = 6 * px;
        ctx.save();
        ctx.translate(-view.x, -view.y);
        ctx.lineWidth = px;
        ctx.strokeStyle = ALIGN_COLOR;
        ctx.beginPath();
        aligns.forEach(function(g){
          if(g.axis === "x"){ ctx.moveTo(g.v, g.from - ga); ctx.lineTo(g.v, g.to + ga); }
          else { ctx.moveTo(g.from - ga, g.v); ctx.lineTo(g.to + ga, g.v); }
        });
        ctx.stroke();
        ctx.restore();
      }
      if(cropMode){
        var r = cropDraft ? norm(cropDraft) : state.crop;
        ctx.save();
        ctx.fillStyle = "rgba(0,0,0,0.55)";
        ctx.beginPath();
        ctx.rect(0, 0, W, H);
        ctx.rect(r.x, r.y, r.w, r.h);
        ctx.fill("evenodd");
        ctx.strokeStyle = "#FFFFFF";
        ctx.lineWidth = Math.max(2, 2 * unitFor(W, H));
        ctx.setLineDash([10 * unitFor(W, H), 6 * unitFor(W, H)]);
        ctx.strokeRect(r.x, r.y, r.w, r.h);
        ctx.restore();
      }
    }

    function syncBar(){
      syncUnder();
      // With shapes picked, the bar shows their colour / thickness / font size (when they all
      // share it); the settings for drawing new things (color, size, newPt) stay as they were.
      var picks = pickedShapes(), move = tool === "move";
      var texts = picks.filter(function(s){ return s.type === "text"; });
      var thicks = picks.filter(function(s){ return s.type !== "dot"; });   // lines and text: they have a thickness
      var dots = picks.filter(function(s){ return s.type === "dot"; });
      var boxes = picks.filter(function(s){ return s.type === "rect" || s.type === "ellipse"; });
      function common(list, f){ var v = list.length ? f(list[0]) : null; return list.every(function(s){ return f(s) === v; }) ? v : null; }
      var showColor = picks.length ? common(picks, function(s){ return s.color; }) : color;
      var thickOf = function(s){ return s.type === "text" ? textThick(s) : lineW(s.size); };
      var showSize = thicks.length ? common(thicks, thickOf) : size;
      // Picked texts of different sizes show "–": a number already shown could not be chosen again
      // (no change event), so they could not all be set to it.
      // Shown in points (v1.0.132).
      var showFont = texts.length ? common(texts, function(s){ return fontPt(s.fontSize || FONT[s.size]); }) : newPt;
      // Drawn text open for rewriting (double-click): the bar shows that text's colour and size.
      var rewriting = !!(textBox && textBox.orig);
      if(textBox){
        showColor = textBox.color;
        var cpart = boxPart();   // v1.0.289: the colour of the letters chosen, when they share one
        if(cpart){
          var cc = [];
          for(var ck = cpart[0]; ck < cpart[1]; ck++){ if(!/\s/.test(textBox.el.value[ck])){ cc.push(textBox.cols[ck] || textBox.color); } }
          showColor = cc.length && cc.every(function(c){ return c === cc[0]; }) ? cc[0] : null;
        }
      }
      if(rewriting){ showFont = fontPt(textBox.fontSize); }
      if(textBox){ showSize = textBox.thick; }
      Array.prototype.forEach.call(root.querySelectorAll(".imged-tool"), function(b){ b.classList.toggle("on", b.getAttribute("data-tool") === tool); });
      Array.prototype.forEach.call(root.querySelectorAll(".imged-color"), function(b){ b.classList.toggle("on", b.getAttribute("data-color") === showColor); });
      // 太さ (v1.0.74): the picked lines' and texts' thickness ("–" when they differ; the slider then stays at the
      // first one's), the text being typed, or the next thing's. Not moved while it is being dragged.
      widthSel.disabled = rewriting ? false : picks.length ? !thicks.length : move || tool === "dot";
      if(!widthEdit){ widthSel.value = String(widthToPos(showSize !== null ? showSize : thickOf(thicks[0]))); }
      widthVal.textContent = showSize === null ? "–" : widthLabel(showSize);
      // Its label (v1.0.156) says what it changes now: the letters (文字, text picked or being typed),
      // the lines, or both (texts and lines picked together).
      var lineish = thicks.length - texts.length;
      widthLbl.textContent = textBox || (picks.length ? (texts.length && !lineish) : tool === "text") ? "文字の太さ"
        : picks.length && texts.length && lineish ? "線・文字の太さ" : "線の太さ";
      // 塗りつぶし (v1.0.56): with □ ○ picked it shows / switches theirs, with the □ ○ tools the next shape's
      fillBtn.classList.toggle("on", boxes.length ? boxes.every(function(s){ return s.fill; }) : (!picks.length && fillMode && (tool === "rect" || tool === "ellipse")));
      fillBtn.disabled = picks.length ? !boxes.length : !(tool === "rect" || tool === "ellipse");
      bucketBar.setAttribute("fill", boxes.length ? (common(boxes, function(s){ return s.color; }) || "currentColor") : color);
      // 下線 (v1.0.110): like 塗りつぶし, the picked texts' (or the text being typed), or the next one's
      // v1.0.289: with letters chosen in the box, theirs; 太字 B as 下線
      var bsel = textBox ? boxLetters() : null;
      var boxAll = function(f){ return bsel.ks.length ? bsel.ks.every(function(k){ return f(boxLetter(textBox, k)); }) : null; };
      underBtn.classList.toggle("on", textBox ? (bsel.part ? boxAll(function(L){ return L.u; }) : !!textBox.underline)
        : texts.length ? texts.every(function(s){ return s.underline; }) : (!picks.length && underMode && tool === "text"));
      underBtn.disabled = textBox ? false : picks.length ? !texts.length : tool !== "text";
      boldBtn.classList.toggle("on", textBox ? (bsel.ks.length ? boxAll(function(L){ return L.b; }) : !!textBox.bold0)
        : texts.length ? texts.every(allBold) : (!picks.length && boldMode && tool === "text"));
      boldBtn.disabled = underBtn.disabled;
      fontSel.disabled = rewriting ? false : picks.length ? !texts.length : move;
      // 縁 (v1.0.89): the text being typed, the picked texts' and shapes' (v1.0.150; colour and 濃さ when they share them),
      // or the next text's (with 文字) or shape's (with the other tools).
      var epart = textBox ? boxPart() : null, eks = [];
      if(epart){ for(var ek = epart[0]; ek < epart[1]; ek++){ eks.push(edgeSetting(boxLetter(textBox, ek).e, textBox.cols[ek] || textBox.color)); } }
      var edges = epart ? eks : textBox ? [edgeSetting(textBox.edge, textBox.color)]
        : picks.length ? picks.map(shapeEdgeSetting) : [tool === "text" ? nextEdge : nextShapeEdge];
      var edgeAll = edges.every(function(x){ return x.on; });
      var edgeColorShown = edgeAll ? common(edges, function(x){ return x.color; }) : null;
      var edgeAlpha = edgeAll ? common(edges, function(x){ return x.alpha; }) : null;
      var edgeOff = textBox ? false : picks.length ? false : move || tool === "crop";
      showEdgeOn(edgeAll);
      edgeOnBtn.disabled = edgeOff;   // its colours only while it is on (v1.0.160)
      Array.prototype.forEach.call(root.querySelectorAll(".imged-edge-color"), function(b){
        b.classList.toggle("on", b.getAttribute("data-edge") === edgeColorShown);
        b.disabled = edgeOff;
      });
      if(!edgeEdit){ edgeSel.value = String(Math.round((edgeAlpha !== null ? edgeAlpha : (tool === "text" ? nextEdge : nextShapeEdge).alpha) * 100)); }
      edgeVal.textContent = edgeAll && edgeAlpha === null ? "–" : edgeSel.value + "%";
      edgeSel.disabled = edgeOff;
      // 縁の太さ (v1.0.151): shown as times the edge as it comes by itself
      var edgeW = edgeAll ? common(edges, function(x){ return x.w; }) : null;
      if(!edgeEdit){ edgeWSel.value = String(edgeWToPos(edgeW !== null ? edgeW : (tool === "text" ? nextEdge : nextShapeEdge).w)); }
      edgeWVal.textContent = edgeAll && edgeW === null ? "–" : "×" + posToEdgeW(Number(edgeWSel.value)).toFixed(1);
      edgeWSel.disabled = edgeOff;
      // 点の大きさ (slider since v1.0.75): the picked dots' size ("–" when they differ; the slider then stays
      // at the first one's), or the next dot's. A size beyond the slider (a dragged corner) shows its own number.
      var dotOf = function(s){ return s.dotSize || DOT_DEFAULT; };
      var showDot = dots.length ? common(dots, dotOf) : dotSize;
      if(!dotEdit){ dotSel.value = String(dotToPos(showDot !== null ? showDot : dotOf(dots[0]))); }
      dotVal.textContent = showDot === null ? "–" : String(showDot);
      dotSel.disabled = picks.length ? !dots.length : tool !== "dot";
      root.querySelector(".imged-dots").hidden = tool === "crop";
      // 重なり順 (v1.0.120): greyed out when nothing is picked, or the picked ones are already at that end.
      var canOrder = orderable(picks);
      Array.prototype.forEach.call(orderBtns, function(b){ b.disabled = !canOrder[b.getAttribute("data-order")]; });
      root.querySelector(".imged-orders").hidden = tool === "crop";
      // 一体化 (v1.0.137): greyed out when it would change nothing
      var canGroup = groupable(picks);
      groupBtn.disabled = !canGroup.group;
      ungroupBtn.disabled = !canGroup.ungroup;
      root.querySelector(".imged-groups").hidden = tool === "crop";
      flipBtn.disabled = !picks.length;
      root.querySelector(".imged-flips").hidden = tool === "crop";
      // 全部を選択 (v1.0.274): greyed out with nothing drawn, or everything already picked
      allBtn.disabled = !state.shapes.length || !!poly || selection.length === state.shapes.length;
      root.querySelector(".imged-all").hidden = tool === "crop";
      // 矢じり (v1.0.139, a pull-down since v1.0.258): the picked pen strokes', 直線s' and open polylines' ("–" when
      // they differ), the polyline being built, or the next one's
      var headed = picks.filter(hasHeads), nextH = nextHeads[tool];
      showChoice(headSel, headed.length ? common(headed, function(s){ return headVal(sideHeads(s)); }) : poly ? headVal(sideHeads(poly)) : nextH ? headVal(nextH) : "");
      headSel.disabled = picks.length ? !headed.length : !nextH;
      root.querySelector(".imged-heads").hidden = tool === "crop";
      // 線の種類 (v1.0.236): the picked lines' and shapes' ("–" when they differ), or the next one's
      var dashed = picks.filter(canDash);
      showChoice(dashSel, dashed.length ? common(dashed, function(s){ return s.dash || ""; }) : nextDash);
      dashSel.disabled = picks.length ? !dashed.length : DASH_TOOLS.indexOf(tool) < 0;
      root.querySelector(".imged-dashes").hidden = tool === "crop";
      root.querySelector('[data-act="undo"]').disabled = !history.length && !poly;
      root.querySelector('[data-act="redo"]').disabled = !future.length;
      root.querySelector('[data-act="copy"]').disabled = !picks.length;
      root.querySelector('[data-act="paste"]').disabled = !clip || tool === "crop";
      // Both groups stay on screen (greyed out when they do not apply), so picking a shape
      // never changes the bar's height and moves the picture under the pointer.
      root.querySelector(".imged-sizes").hidden = tool === "crop";
      root.querySelector(".imged-fills").hidden = tool === "crop";
      root.querySelector(".imged-fonts").hidden = tool === "crop";
      canvas.style.cursor = dragMove ? "move" : (move ? "default" : "");
      var blank = fontSel.querySelector('option[value=""]');
      if(showFont === null && !blank){
        blank = doc.createElement("option");
        blank.value = "";
        blank.textContent = "–";
        fontSel.insertBefore(blank, fontSel.firstChild);
      } else if(showFont !== null && blank){
        blank.remove();
      }
      // Text saved with a size that is not in the list still shows its own number.
      if(showFont !== null && !fontSel.querySelector('option[value="'+showFont+'"]')){
        var o = doc.createElement("option");
        o.value = o.textContent = String(showFont);
        var next = Array.prototype.filter.call(fontSel.options, function(x){ return Number(x.value) > showFont; })[0];
        fontSel.insertBefore(o, next || null);
      }
      fontSel.value = showFont === null ? "" : String(showFont);
      var oneGroup = picks.length > 1 && !!picks[0].group && picks.every(function(s){ return s.group === picks[0].group; });
      var picked = oneGroup
        ? "一体化した書き込み（" + picks.length + "個）を選んでいます：ドラッグか矢印キー（Shiftで大きく）でまとめて移動。まわりの□をつまむと全体の大きさが変わります（角の□は形を保ったまま文字も一緒に、辺の□は横か縦だけ）。色・太さ・文字の大きさはまとめて変わります。文字はダブルクリックで書き換え。「✂ 一体化を解除」（Ctrl+Shift+G）でばらばらに戻せます。Ctrl+C／Ctrl+Vでコピー・貼り付け、Deleteで削除、Escで選択を外す"
        : picks.length > 1
        ? picks.length + "個を選んでいます：「⛓ 一体化」（Ctrl+G）で1つにまとめられます。ドラッグか矢印キー（Shiftで大きく）でまとめて移動。色・太さ・文字の大きさは選んだものがまとめて変わります。重なり順は上の「重なり順」か右クリックで変えられます。Ctrl+クリックで追加・外す、Ctrl+C／Ctrl+Vでコピー・貼り付け、Deleteで削除、Escで選択を外す"
        : "選んだ書き込み：ドラッグか矢印キー（Shiftで大きく）で移動、□や○で大きさ（Shiftで比を保つ。文字の左右の□は折り返しの幅）。色・太さ・大きさ・塗りつぶしはこの書き込みだけ変わります。文字はダブルクリックで書き換え。重なり順（最前面へ・前面へ・背面へ・最背面へ）は上の「重なり順」か右クリックで。Ctrl+クリックでほかの書き込みも選べます。Ctrl+C／Ctrl+Vでコピー・貼り付け、Deleteで削除、Escで選択を外す";
      // 折れ線 (v1.0.246): its bends' round handles
      if(picks.length === 1 && picks[0].type === "poly"){ picked = "折れ線を選んでいます：折れ目の○をドラッグすると、その折れ目だけ動きます（Shiftで45度ずつ）。線をドラッグか矢印キーで全体を移動、まわりの□で大きさ。「⇅ 上下反転」で上下にひっくり返せます。Deleteで削除、Escで選択を外す"; }
      var brace = picks.length === 1 && picks[0].type === "brace";
      if(brace){ picked = "｛を選んでいます：まわりの□をつまんで反対側まで引くと、向きがひっくり返ります（縦長の ｛ は左右に引くと ｝ に、横長のものは上下に引くと、とがった所が上・下に入れ替わります）。横長に変えると横向き、縦長に変えると縦向きになります。線をドラッグか矢印キーで移動、色・太さ・線の種類も変えられます。Deleteで削除、Escで選択を外す"; }
      var auto = brace ? picked : "描いた書き込みを選んでいます：色・太さ・大きさ・塗りつぶしを変えると、次に描くものにも引き継ぎます。ドラッグで移動、□や○で大きさ。Enterで確定（選択を外す）、続けて描けば自動で外れます。Deleteで削除";
      hint.textContent = rewriting
        ? "文字を書き換えています（大きさと色はそのまま）：Enterで改行、一部の文字をなぞって選んで色を押すと、その文字だけ色が変わります。Ctrl+Enterかほかの場所をクリックで確定、Escで元のまま。全部消して確定すると、その文字を削除します"
        : isAutoPick() ? auto
        : picks.length ? picked : {
        move:"動かしたい線・丸・文字などをクリックして選びます（Ctrl+クリックで複数、何もない所からドラッグで囲んで複数、Ctrl+Aで全部）。文字はダブルクリックで書き換えられます",
        pen:"ドラッグして自由に描きます。「道具」の矢じり（→▾）で、右側・左側・両方の端に矢じりを付けられます（描いたあとでも変えられます）。1つ描くと「選択・移動」に戻ります。Shiftを押しながら描き始めると、続けて描けます。描いたものの上にもそのまま描けます（右クリックで「選択・移動」に戻ります。描いたものの上なら、それを選びます）",
        poly: poly
          ? "クリックで点を追加します。ダブルクリックかEnterで終了、始点をクリックすると閉じた図形になります（Ctrl+Zで1点戻す、Escで取り消し）"
          : "クリックするたびに点を打ち、線をつないでいきます（Shiftで水平・垂直・45°）。「道具」の線の種類（━▾）で破線・点線に、矢じり（→▾）で右側・左側・両方の端に矢じりを付けられます（描いている途中・描いたあとでも。閉じた図形には矢じりは付きません）。1つ描くと「選択・移動」に戻ります。Shiftを押しながら描き始めると、続けて描けます。描いたものの上にもそのまま描けます（右クリックで「選択・移動」に戻ります。描いたものの上なら、それを選びます）",
        line:"始点から終点までドラッグします（Shiftで水平・垂直・45°）。「道具」の線の種類（━▾）で破線・点線に、矢じり（→▾）で矢印にできます（右＝右側の端、左＝左側の端、両方。右から左へ引いても見た目どおりに付きます）。1つ描くと「選択・移動」に戻ります。Shiftを押しながら描き始めると、続けて同じ図形を描けます。描いたものの上にもそのまま描けます（右クリックで「選択・移動」に戻ります。描いたものの上なら、それを選びます）",
        rect:"対角線の方向にドラッグします（Shiftで正方形）。「色・太さ」のバケツで中を塗れます。「道具」の線の種類（━▾）で破線・点線にできます。1つ描くと「選択・移動」に戻ります。Shiftを押しながら描き始めると、続けて同じ図形を描けます。描いたものの上にもそのまま描けます（右クリックで「選択・移動」に戻ります。描いたものの上なら、それを選びます）",
        cross:"✖の対角線の方向にドラッグします（Shiftで縦横が同じ✖）。「道具」の線の種類（━▾）で破線・点線にできます。1つ描くと「選択・移動」に戻ります。Shiftを押しながら描き始めると、続けて同じ図形を描けます。描いたものの上にもそのまま描けます（右クリックで「選択・移動」に戻ります。描いたものの上なら、それを選びます）",
        ellipse:"円の中心にしたい場所から外へドラッグします（Shiftで真円）。「色・太さ」のバケツで中を塗れます。「道具」の線の種類（━▾）で破線・点線にできます。1つ描くと「選択・移動」に戻ります。Shiftを押しながら描き始めると、続けて同じ図形を描けます。描いたものの上にもそのまま描けます（右クリックで「選択・移動」に戻ります。描いたものの上なら、それを選びます）",
        dot:"クリックした所に塗りつぶした点を置きます（押したまま動かすと、離した所に置きます）。置いた点は選んだ状態になり、「点の大きさ」と色をそのまま変えられます（次の点にも引き継ぎます）。1つ置くと「選択・移動」に戻ります。Shiftを押しながらクリックすると、続けて次の点を置けます。描いたものの上にもそのまま置けます（右クリックで「選択・移動」に戻ります。描いたものの上なら、それを選びます）",
        brace:"かっこを付けたい範囲をドラッグします。縦に長く引くと ｛（右から左へ引くと ｝）、横に長く引くと横向き（とがった所が上。下から上へ引くと下）になります。描いたあと、まわりの□をつまんで反対側まで引くと、左右・上下にひっくり返せます。「道具」の線の種類（━▾）で破線・点線にできます。1つ描くと「選択・移動」に戻ります。Shiftを押しながら描き始めると、続けて同じ図形を描けます",
        text:"クリックした所に入力します。横にドラッグして枠を作ると、その幅で折り返します。Enterで改行、Ctrl+Enterかほかの場所をクリックで確定（Escで取り消し）。打った文字の一部をなぞって選び、色・B（太字）・U（下線）・縁を押すと、その文字だけに付きます（選ばなければ全体）。縁のボタン（ふちだけの A）は押すたびにつく・外れるで、その色・こさ・太さも選べます。1つ書くと「選択・移動」に戻ります。Shiftを押しながらクリックして書き始めると、続けて書けます。図形の上にも書けます。書いた文字はクリックで選び、ダブルクリックで書き換え（右クリックで「選択・移動」に戻ります。ほかの書き込みの上なら、それを選びます）",
        crop:"残したい範囲をドラッグで囲みます。右クリックでトリミングを解除して、元の画像全体に戻します（切り取っていないときは「選択・移動」に戻ります）。ほかの道具に切り替えるとトリミング後の表示に戻ります"
      }[tool];
    }

    function toImage(e, noClamp){
      var rect = canvas.getBoundingClientRect();
      var view = tool === "crop" ? full : state.crop;
      var x = (e.clientX - rect.left) * cvW / rect.width + view.x;
      var y = (e.clientY - rect.top) * cvH / rect.height + view.y;
      if(noClamp) return { x:x, y:y };
      return { x: Math.min(Math.max(x, 0), W), y: Math.min(Math.max(y, 0), H) };
    }
    // Moves the shapes back together so the middle of the box around them stays on the visible
    // picture (they cannot get lost off the edge, and keep their places against each other).
    function keepInView(list){
      var u = unitFor(W, H), v = state.crop;
      var boxes = list.map(function(s){ return shapeBox(ctx, s, u); });
      var x0 = Math.min.apply(null, boxes.map(function(b){ return b.x; })), y0 = Math.min.apply(null, boxes.map(function(b){ return b.y; }));
      var x1 = Math.max.apply(null, boxes.map(function(b){ return b.x + b.w; })), y1 = Math.max.apply(null, boxes.map(function(b){ return b.y + b.h; }));
      var cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      var dx = Math.min(Math.max(cx, v.x), v.x + v.w) - cx, dy = Math.min(Math.max(cy, v.y), v.y + v.h) - cy;
      if(dx || dy){ list.forEach(function(s){ moveShape(s, dx, dy); }); }
    }
    function framePad(s, px){
      var e = s.type !== "text" && s.edge ? shapeEdgeW(s, unitFor(W, H)) : 0;   // the frame goes round a shape's edge too (v1.0.150)
      return (noLine(s) ? 4 * px : 6 * px + lineW(s.size) * unitFor(W, H) / 2) + e;
    }
    // The dotted frames round shapes, padding included: one for each shape, and one round the whole of each 一体化 group.
    function framesFor(list, px){
      var u = unitFor(W, H), out = [], byGroup = {};
      list.forEach(function(s){
        var b = shapeBox(ctx, s, u), pad = framePad(s, px);
        var r = { x0:b.x - pad, y0:b.y - pad, x1:b.x + b.w + pad, y1:b.y + b.h + pad }, g = s.group ? byGroup[s.group] : null;
        if(g){ g.x0 = Math.min(g.x0, r.x0); g.y0 = Math.min(g.y0, r.y0); g.x1 = Math.max(g.x1, r.x1); g.y1 = Math.max(g.y1, r.y1); }
        else { out.push(r); if(s.group){ byGroup[s.group] = r; } }
      });
      return out.map(function(r){ return { x:r.x0, y:r.y0, w:r.x1 - r.x0, h:r.y1 - r.y0 }; });
    }
    // The handle of the picked shape under p (image pixels), or null.
    function handleAt(p){
      var sel = selectedShape();
      if(!sel){
        // A picked 一体化 group (v1.0.249): the handles of the frame round the whole of it.
        var grp = pickedGroup(), gpx = cvW / Math.max(canvas.getBoundingClientRect().width, 1), gr = 8 * gpx, gfound = null;
        if(!grp) return null;
        groupHandles(grp, gpx).forEach(function(h){
          if(!gfound && Math.abs(p.x - h.x) <= gr && Math.abs(p.y - h.y) <= gr){ gfound = h.id; }
        });
        return gfound;
      }
      // On a dot it is always a move: a dot that looks smaller than about 8 screen pixels has its
      // corner handles over its middle, and dragging it resized it instead (found in the v1.0.56 recheck).
      // "On" means within the dotted frame's padding (4 screen pixels), as a tiny dot is hard to hit exactly;
      // the corner handles sit diagonally outside that, so they can still be grabbed to resize it.
      var px = cvW / Math.max(canvas.getBoundingClientRect().width, 1), r = 8 * px, found = null;
      if(sel.type === "dot" && outlineDist(ctx, sel, p, unitFor(W, H)) <= 4 * px) return null;
      handlesFor(ctx, sel, unitFor(W, H), framePad(sel, px)).forEach(function(h){
        if(!found && Math.abs(p.x - h.x) <= r && Math.abs(p.y - h.y) <= r){ found = h.id; }
      });
      return found;
    }
    // Picking works with every tool but トリミング and a polyline being built.
    function pickedShapes(){
      if(tool === "crop" || poly) return [];
      return selection.map(function(i){ return state.shapes[i]; }).filter(Boolean);
    }
    // The picked shape when exactly one is picked (it gets the resize handles), else null.
    function selectedShape(){ var l = pickedShapes(); return l.length === 1 ? l[0] : null; }
    // The picked shapes when they are exactly one whole 一体化 group (it gets the handles of its frame, v1.0.249), else null.
    function pickedGroup(){
      var l = pickedShapes(), g = l.length > 1 ? l[0].group : 0;
      if(!g || !l.every(function(s){ return s.group === g; })) return null;
      return state.shapes.filter(function(s){ return s.group === g; }).length === l.length ? l : null;
    }
    // The eight handles on the one dotted frame round a group (the same frame framesFor draws).
    function groupHandles(list, px){
      var b = framesFor(list, px)[0];
      return Object.keys(HANDLES).map(function(id){
        var f = HANDLES[id];
        return { id:id, x: b.x + f[0] * b.w, y: b.y + f[1] * b.h };
      });
    }
    function isPicked(i){ return i >= 0 && selection.indexOf(i) >= 0; }
    // A dot just placed is picked at once (v1.0.77), and since v1.0.79 so is a line, arrow, box, circle, polyline
    // or text just drawn (v1.0.80: a pen stroke too), so its colour, thickness and size can be changed straight away; they
    // carry on to the next ones. Enter or a click lets go of it (the click does not draw the next one).
    // Also once the tool has gone back to 選択・移動 after it was drawn (v1.0.96; since v1.0.83 that happens
    // at once, so a thickness, colour or size set on it no longer carried on). Any other pick resets autoIdx.
    function isAutoPick(){
      return autoIdx >= 0 && selection.length === 1 && selection[0] === autoIdx && !!state.shapes[autoIdx];
    }
    function autoPick(){ var i = state.shapes.length - 1; select(i); autoIdx = i; }
    // Starts dragging the picked shapes: a body moves them all, a handle resizes the one picked.
    // clickOn: the shape pressed; a click on it without a drag leaves only it picked.
    function startDrag(e, q, handle, clickOn){
      hover = -1;
      canvas.setPointerCapture(e.pointerId);
      dragMove = { start: q, idx: selection.slice(), orig: selection.map(function(i){ return JSON.stringify(state.shapes[i]); }),
                   moved: false, handle: handle || null, clickOn: clickOn === undefined ? -1 : clickOn, auto: isAutoPick() };
    }
    function hitAt(p){
      var tol = 8 * cvW / Math.max(canvas.getBoundingClientRect().width, 1);
      return hitShape(ctx, state.shapes, p, unitFor(W, H), tol);
    }
    // The shape a plain press at p picks. 選択・移動 picks any shape near the pointer. A drawing tool draws on
    // top of other shapes, so a dot can go on a line (v1.0.81; v1.0.80 picked the shape under a click instead);
    // only 文字 picks a text right under the pointer, to move or rewrite it. With any tool a right-click picks
    // (see contextPick), and picked shapes still move by their body (see pressAt).
    function pickAt(p, touch){
      if(tool === "move") return hitAt(p);
      if(tool !== "text") return -1;
      for(var i=state.shapes.length-1;i>=0;i--){
        var s = state.shapes[i];
        if(s.type === "text" && rightOn(s, p, touch)) return i;
      }
      return -1;
    }
    // Whether p is right on shape s: on its line, text or dot (2 screen pixels; 8 for a finger), or inside it when filled.
    function rightOn(s, p, touch){
      var u = unitFor(W, H), px = cvW / Math.max(canvas.getBoundingClientRect().width, 1);
      var w = (noLine(s) ? 0 : lineW(s.size) * u / 2) + (touch ? 8 : 2) * px;
      if(outlineDist(ctx, s, p, u) <= w) return true;
      if(!s.fill) return false;
      var r = norm(s);
      if(s.type === "ellipse"){
        var rx = Math.max(r.w / 2, 0.5), ry = Math.max(r.h / 2, 0.5), ex = (p.x - r.x - rx) / rx, ey = (p.y - r.y - ry) / ry;
        return ex*ex + ey*ey <= 1;
      }
      return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
    }
    // The shape a press at p acts on while shapes are picked (v1.0.65). A picked one under it wins over a
    // shape the pointer is only near, such as the original under a pasted copy (its edge took the press).
    // A shape the pointer is right on still gets picked (text inside a picked frame, say), unless it lies
    // below a picked shape that the pointer is right on too (hidden under a filled box).
    function pressAt(p, touch){
      var on = pickAt(p, touch);
      if(isPicked(on) || !selection.length) return on;
      // The thing just drawn moves only by a press right on it, so the next stroke can start close beside it.
      if(isAutoPick()) return rightOn(state.shapes[autoIdx], p, touch) ? autoIdx : on;
      var tol = 8 * cvW / Math.max(canvas.getBoundingClientRect().width, 1);
      var idx = selection.slice().sort(function(a, b){ return a - b; });
      var j = hitShape(ctx, idx.map(function(i){ return state.shapes[i]; }), p, unitFor(W, H), tol);
      if(j < 0) return on;
      var mine = idx[j];
      if(on >= 0 && rightOn(state.shapes[on], p, touch) && (on > mine || !rightOn(state.shapes[mine], p, touch))) return on;
      return mine;
    }
    function copySelected(){
      // In the order they are painted in, not the order they were picked in (v1.0.341): the copy of a filled box picked
      // after the text on it hid the text's copy.
      var picks = pickedShapes().sort(function(a, b){ return state.shapes.indexOf(a) - state.shapes.indexOf(b); });
      if(!picks.length) return;
      clip = { shapes: JSON.stringify(picks), u: unitFor(W, H), mm: opts.mmPerPx > 0 ? opts.mmPerPx : 0 };
      clipPastes = 0;
      setStatus(picks.length > 1 ? picks.length + "個をコピーしました" : "コピーしました");
      syncBar();
    }
    // The copies go on top, offset from the originals, and are picked so they can be moved at once.
    function pasteClip(){
      if(!clip || tool === "crop") return;
      commitPending();
      var list = JSON.parse(clip.shapes);
      var u = unitFor(W, H), k = u / clip.u, f = 1;
      // From one blank (白紙) to another (v1.0.135): the same size on paper, so text pasted from a 大 blank
      // onto a 小 one stays 10.5 (before, it shrank with the picture to about 3.8).
      if(clip.mm > 0 && opts.mmPerPx > 0){ k = clip.mm / opts.mmPerPx; f = k * clip.u / u; }
      clipPastes++;
      var off = 20 * clipPastes * cvW / Math.max(canvas.getBoundingClientRect().width, 1);
      // Copies of a 一体化 group are one group of their own, not joined to the originals (v1.0.137).
      var gmap = {}, gnext = nextGroup();
      list.forEach(function(s){
        if(s.group){ if(!gmap[s.group]){ gmap[s.group] = gnext++; } s.group = gmap[s.group]; }
        if(Math.abs(k - 1) > 1e-6){ scaleShape(s, k); }
        if(Math.abs(f - 1) > 1e-6){ scaleSizes(s, f); }
        moveShape(s, off, off);
      });
      keepInView(list);
      snapshot();
      var first = state.shapes.length;
      list.forEach(function(s){ state.shapes.push(s); });
      if(tool === "poly"){ tool = "move"; }   // picking does not work while 折れ線 is chosen
      selection = list.map(function(s, j){ return first + j; });
      draw(); syncBar();
    }
    // Ctrl+A (v1.0.80) and 全部を選択 (v1.0.274): pick every shape.
    function selectAll(){
      if(tool === "crop" || poly || !state.shapes.length){ return; }
      selection = state.shapes.map(function(s, i){ return i; });
      autoIdx = -1;
      draw(); syncBar();
    }
    // 重なり順 (v1.0.120): which of the four would change anything for the picked shapes.
    function orderable(picks){
      var same = function(list){ return list.every(function(s, i){ return s === state.shapes[i]; }); };
      var up = !!picks.length && !same(reorderShapes(state.shapes, picks, "front"));
      var down = !!picks.length && !same(reorderShapes(state.shapes, picks, "back"));
      return { front:up, forward:up, backward:down, back:down };
    }
    // Whether two shapes cover each other (their dotted frames meet), for 前面へ / 背面へ.
    function overlaps(a, b){
      var u = unitFor(W, H), px = cvW / Math.max(canvas.getBoundingClientRect().width, 1);
      var p = shapeBox(ctx, a, u), q = shapeBox(ctx, b, u), pa = framePad(a, px), pb = framePad(b, px);
      return p.x - pa <= q.x + q.w + pb && q.x - pb <= p.x + p.w + pa && p.y - pa <= q.y + q.h + pb && q.y - pb <= p.y + p.h + pa;
    }
    // Moves the picked shapes in the order they are painted in; they stay picked (the thing just drawn too).
    function reorder(how){
      var picks = pickedShapes();
      if(!orderable(picks)[how]) return;
      var auto = isAutoPick() ? state.shapes[autoIdx] : null;
      var list = reorderShapes(state.shapes, picks, how, overlaps);
      snapshot();
      state.shapes = list;
      selection = picks.map(function(s){ return list.indexOf(s); });
      if(auto){ autoIdx = list.indexOf(auto); }
      hover = -1;
      setStatus({ front:"最前面へ移動しました", forward:"前面へ移動しました", backward:"背面へ移動しました", back:"最背面へ移動しました" }[how]);
      draw(); syncBar();
    }
    // 上下反転 (v1.0.246): the picked shapes, which stay picked.
    function flipPicked(){
      var picks = pickedShapes();
      if(!picks.length) return;
      var copies = picks.map(function(s){ return JSON.parse(JSON.stringify(s)); });
      if(!flipShapesV(ctx, copies, unitFor(W, H))) return;
      snapshot();
      selection.forEach(function(i, j){ state.shapes[i] = copies[j]; });
      hover = -1;
      setStatus("上下反転しました");
      draw(); syncBar();
    }
    // The right-click menu at screen point (x, y) for the picked shapes.
    function openMenu(x, y){
      closeMenu();
      var can = orderable(pickedShapes()), cg = groupable(pickedShapes());
      menu = doc.createElement("div");
      menu.className = "imged-menu";
      menu.innerHTML = ORDERS.map(function(o){
        var key = o[3].replace(/^.*（(.*)）$/, "$1");
        return '<button type="button" data-order="'+o[0]+'"'+(can[o[0]] ? "" : " disabled")+'><span class="imged-menu-mark">'+o[1]+'</span>'+o[2]+'<span class="imged-menu-key">'+key+'</span></button>';
      }).join("") +
        // 一体化 (v1.0.137)
        '<div class="imged-menu-sep"></div>' +
        '<button type="button" data-group="on"'+(cg.group ? "" : " disabled")+'><span class="imged-menu-mark">⛓</span>一体化<span class="imged-menu-key">Ctrl+G</span></button>' +
        '<button type="button" data-group="off"'+(cg.ungroup ? "" : " disabled")+'><span class="imged-menu-mark">✂</span>一体化を解除<span class="imged-menu-key">Ctrl+Shift+G</span></button>' +
        // 上下反転 (v1.0.246)
        '<div class="imged-menu-sep"></div>' +
        '<button type="button" data-flip="v"'+(pickedShapes().length ? "" : " disabled")+'><span class="imged-menu-mark">⇅</span>上下反転<span class="imged-menu-key"></span></button>';
      root.appendChild(menu);
      // Kept inside the window: opened up or to the left when it would run off the edge.
      var r = menu.getBoundingClientRect(), vw = hwin.innerWidth, vh = hwin.innerHeight;
      menu.style.left = Math.max(4, x + r.width > vw - 4 ? x - r.width : x) + "px";
      menu.style.top = Math.max(4, y + r.height > vh - 4 ? y - r.height : y) + "px";
      menu.addEventListener("click", function(e){
        var b = e.target.closest("button");
        if(!b || b.disabled) return;
        closeMenu();
        if(b.hasAttribute("data-group")){ setGroup(b.getAttribute("data-group") === "on"); return; }
        if(b.hasAttribute("data-flip")){ flipPicked(); return; }
        reorder(b.getAttribute("data-order"));
      });
    }
    function closeMenu(){ if(menu){ menu.remove(); menu = null; } }
    // A press anywhere but on the menu, or the window losing focus, closes it.
    function menuAway(e){ if(menu && !menu.contains(e.target)){ closeMenu(); } }
    doc.addEventListener("pointerdown", menuAway, true);
    hwin.addEventListener("blur", closeMenu);
    // Picks shape i alone (-1: nothing), with the rest of its 一体化 group.
    function select(i){ selection = i >= 0 ? withGroup(i) : []; autoIdx = -1; widthEdit = dotEdit = edgeEdit = false; }
    // Ctrl+click: adds shape i (and its group) to the picked ones, or takes them out if it is already picked.
    function togglePick(i){
      var members = withGroup(i);
      if(isPicked(i)){ selection = selection.filter(function(j){ return members.indexOf(j) < 0; }); }
      else { members.forEach(function(j){ if(selection.indexOf(j) < 0){ selection.push(j); } }); }
    }
    // 一体化 (v1.0.137): shapes made one share a number in "group". Picking one of them picks them all.
    function withGroup(i){
      var g = state.shapes[i] && state.shapes[i].group;
      if(!g) return [i];
      var out = [];
      state.shapes.forEach(function(s, j){ if(s.group === g){ out.push(j); } });
      return out;
    }
    function nextGroup(){
      var n = 0;
      state.shapes.forEach(function(s){ if(s.group > n){ n = s.group; } });
      return n + 1;
    }
    // Whether the picked shapes can be made one (two or more, not one group already), or parted.
    function groupable(picks){
      var g = picks.length ? picks[0].group : 0;
      return { group: picks.length >= 2 && !(g && picks.every(function(s){ return s.group === g; })),
               ungroup: picks.some(function(s){ return !!s.group; }) };
    }
    // 一体化 (on) or 一体化を解除: the picked shapes stay picked. Picked groups made one with others become one group.
    function setGroup(on){
      var picks = pickedShapes(), can = groupable(picks);
      if(!(on ? can.group : can.ungroup)) return;
      snapshot();
      var g = on ? nextGroup() : 0;
      picks.forEach(function(s){ if(g){ s.group = g; } else { delete s.group; } });
      autoIdx = -1;
      setStatus(on ? picks.length + "個を一体化しました" : "一体化を解除しました");
      draw(); syncBar();
    }

    // The letters chosen in the box being typed in, [start, end] (indices into its text), or null when none or all of
    // the text is chosen: 色 (v1.0.88) and 太字・下線・縁 (v1.0.289) then go to the whole text.
    function boxPart(){
      if(!textBox) return null;
      var a = textBox.el.selectionStart, z = textBox.el.selectionEnd;
      return a < z && !(a === 0 && z >= textBox.el.value.replace(/\s+$/, "").length) ? [a, z] : null;
    }
    // The look of letter k in the box: { b 太字, u 下線, e edge }, as charStyles has it.
    function boxLetter(box, k){
      var f = box.fx[k];
      return { b: !!(f && f.b), u: f && typeof f.u === "boolean" ? f.u : !!box.underline, e: f && f.e !== undefined ? f.e : box.edge };
    }
    // The chosen letters, or (none chosen) all of them, for the B / U buttons; part: whether only some.
    // ks: those that are not spaces (what the buttons show and check); all: every index chosen (what they change, so a
    // 下線 goes on under the spaces between the words chosen).
    function boxLetters(){
      var part = boxPart(), n = textBox.el.value.replace(/\s+$/, "").length, out = [], all = [];
      var a = part ? part[0] : 0, z = part ? part[1] : n;
      for(var k = a; k < z; k++){ all.push(k); if(!/\s/.test(textBox.el.value[k])){ out.push(k); } }
      return { part: !!part, ks: out, all: all };
    }
    // 太字 (v1.0.289) for the chosen letters, or the whole text: on unless every one of them is 太字 already.
    function boxBold(){
      var sel = boxLetters(), fx = textBox.fx;
      var on = sel.ks.length ? !sel.ks.every(function(k){ return boxLetter(textBox, k).b; }) : !textBox.bold0;
      if(sel.part){ sel.all.forEach(function(k){ fx[k] = fxWith(fx[k], "b", on || undefined); }); return; }
      for(var k = 0; k < fx.length; k++){ fx[k] = fxWith(fx[k], "b", on || undefined); }
      textBox.bold0 = on;
      if(!textBox.orig){ boldMode = on; }   // new text: the texts after it too, as 下線
    }
    // 下線 for the chosen letters (v1.0.289), or the whole text (v1.0.110: its own underline; the letters' own go).
    function boxUnderline(){
      var sel = boxLetters(), fx = textBox.fx, k;
      if(sel.part){
        var on = !sel.ks.every(function(k){ return boxLetter(textBox, k).u; });
        sel.all.forEach(function(k){ fx[k] = fxWith(fx[k], "u", on === !!textBox.underline ? undefined : on); });
        return;
      }
      textBox.underline = !textBox.underline;
      for(k = 0; k < fx.length; k++){ fx[k] = fxWith(fx[k], "u", undefined); }
      if(!textBox.orig){ underMode = textBox.underline; }
    }

    function commitText(){
      if(!textBox) return;
      var box = textBox;
      textBox = null;
      var text = box.el.value.replace(/\s+$/, "");
      var runs = colsToRuns(box.cols, text.length, box.color);
      var marks = fxToMarks(box.fx, text.length);
      box.el.remove();
      box.mirror.remove();
      box.back.remove();
      if(box.orig){
        // Rewriting drawn text (v1.0.51): the same text object keeps its place, colour and width;
        // emptied, it is removed. It stays picked, so it can be moved or recoloured at once.
        var i = state.shapes.indexOf(box.orig);
        var same = text === box.orig.text && box.color === box.orig.color && box.fontSize === (box.orig.fontSize || FONT[box.orig.size])
          && box.thick === textThick(box.orig) && box.bold === box.orig.bold && JSON.stringify(runs) === JSON.stringify(box.orig.runs || [])
          && JSON.stringify(marks) === JSON.stringify(box.orig.marks || [])
          && JSON.stringify(box.edge) === JSON.stringify(box.orig.edge) && box.underline === !!box.orig.underline;
        if(i >= 0 && !same){
          snapshot();
          if(text){
            state.shapes[i] = Object.assign({}, box.orig, { text:text, fontSize:box.fontSize, color:box.color, thick:box.thick });
            if(runs.length){ state.shapes[i].runs = runs; } else { delete state.shapes[i].runs; }
            if(marks.length){ state.shapes[i].marks = marks; } else { delete state.shapes[i].marks; }
            if(box.edge !== undefined){ state.shapes[i].edge = box.edge; }
            if(box.bold === undefined){ delete state.shapes[i].bold; }
            // Only breaks or spaces changed: a break put back by hand stays (joinBreaks).
            if(text.replace(/\s+/g, "") !== box.orig.text.replace(/\s+/g, "")){ delete state.shapes[i].flow; }
            if(box.underline){ state.shapes[i].underline = true; } else { delete state.shapes[i].underline; }
            select(i);
          }
          else { state.shapes.splice(i, 1); select(-1); }
        } else if(i >= 0){ select(i); }
        draw();
        syncBar();
        return;
      }
      if(text){
        snapshot();
        var t = { type:"text", x:box.x, y:box.y, text:text, color:box.color, fontSize:box.fontSize, thick:box.thick };
        if(box.wrap){ t.wrap = box.wrap; }
        if(runs.length){ t.runs = runs; }
        if(marks.length){ t.marks = marks; }
        t.edge = box.edge;
        if(box.underline){ t.underline = true; }
        state.shapes.push(t);
        autoPick();
        if(tool === "text" && !keepTool){ tool = "move"; }   // one at a time unless started with Shift (v1.0.84)
        draw();
        syncBar();
      }
    }
    // A text box at screen point (cx, cy) for picture point p. With wrap (picture pixels) the
    // box has that width and wraps like the finished text; without, it grows with the text.
    // orig: drawn text being rewritten (double-click); the box starts with its text, colour and size.
    function openTextBox(cx, cy, p, wrap, orig){
      commitText();
      if(tipEl){ tipEl.hidden = true; }
      var el = lineField(doc, hwin);
      el.className = "imged-text";
      var rect = canvas.getBoundingClientRect();
      var srect = stage.getBoundingClientRect();
      var scale = rect.width / cvW;
      var size0 = orig ? (orig.fontSize || FONT[orig.size]) : newFont();
      var fs = size0 * unitFor(W, H) * scale;
      el.style.left = (cx - srect.left) + "px";
      el.style.top = (cy - srect.top) + "px";
      // Wrapping text is typed at its real size, so it breaks where the finished text will.
      el.style.fontSize = (wrap ? Math.max(fs, 6) : Math.max(fs, 12)) + "px";
      // The box's own letters are invisible (only the cursor and the chosen part show); a copy of the
      // text on top of it (mirror) shows each letter in its colour (v1.0.88).
      el.style.color = "transparent";
      el.style.caretColor = orig ? orig.color : color;
      var thick0 = orig ? textThick(orig) : size;
      el.style.fontWeight = orig ? textWeight(orig) : textWeightFor(thick0);
      if(wrap){ el.style.minWidth = "0"; el.style.width = (wrap * scale + 10) + "px"; el.setAttribute("wrap", "soft"); }   // + its padding and border (v1.0.325)
      else { el.setAttribute("wrap", "off"); }
      if(orig){ el.value = orig.text; }
      var mirror = doc.createElement("div");
      mirror.className = "imged-text imged-text-mirror" + (wrap ? " wrap" : "");
      // v1.0.289: the edges in a layer of their own under the mirror, since a letter's own line (太字) takes the
      // mirror's text-stroke
      var back = doc.createElement("div");
      back.className = mirror.className;
      stage.appendChild(el);
      stage.appendChild(back);
      stage.appendChild(mirror);
      // The picture's size or place on the screen changed: the box goes along with it (not touched when nothing did,
      // so the IME is left alone).
      var placed = rect;
      function place(){
        var r = canvas.getBoundingClientRect(), box = textBox;
        if(r.width === placed.width && r.left === placed.left && r.top === placed.top) return;
        placed = r;
        var sr = stage.getBoundingClientRect(), k = r.width / cvW, at = clientOf({ x:box.x, y:box.y });
        el.style.left = (at.x - 5 - sr.left) + "px";
        el.style.top = (at.y - 3 - sr.top) + "px";
        el.style.fontSize = Math.max(box.fontSize * unitFor(W, H) * k, wrap ? 6 : 12) + "px";
        if(wrap){ el.style.width = (wrap * k + 10) + "px"; }
        fit();
      }
      textBox = { place:place, el:el, mirror:mirror, back:back, x:p.x, y:p.y, wrap:wrap || 0, fit:fit, orig:orig || null, fontSize:size0, color: orig ? orig.color : color, thick:thick0,
                  bold: orig ? orig.bold : undefined,   // text of v1.0.86 (textWeight), until the 太さ slider is moved
                  cols: orig ? runsToCols(orig.runs, orig.text.length) : [],
                  fx: orig ? marksToFx(orig.marks, orig.text.length) : [],   // 太字・下線・縁 of single letters (v1.0.289)
                  bold0: orig ? allBold(orig) : boldMode,                     // 太字 for letters typed into an empty box
                  edge: orig ? orig.edge : edgeValue(nextEdge),   // edge: undefined for text from before v1.0.89
                  underline: orig ? !!orig.underline : underMode };
      var shown = el.value;   // the text as it was at the last input, to see what an input changed
      function fit(){
        hangLines();   // the height grows by itself (lineField)
        if(!wrap){ el.style.width = "auto"; el.style.width = Math.max(120, el.scrollWidth + 4) + "px"; }
        paintMirror();
      }
      // Lines with a mark and those under them (lineSets): each line of the box and of its copies is set in as the finished text.
      var hangCtx = null;
      function hangsOf(lines){
        var cs = hwin.getComputedStyle(el);
        if(!hangCtx){ hangCtx = doc.createElement("canvas").getContext("2d"); }
        hangCtx.font = cs.fontWeight + " " + cs.fontSize + " " + FONT_FAMILY;
        return lineSets(hangCtx, lines, wrap ? parseFloat(el.style.width) - 10 : 0);
      }
      function setHang(d, g){
        var pad = g.rest ? g.rest + "px" : "", ind = g.first !== g.rest ? (g.first - g.rest) + "px" : "";
        if(d.style.paddingLeft !== pad){ d.style.paddingLeft = pad; }
        if(d.style.textIndent !== ind){ d.style.textIndent = ind; }
      }
      // The room after a mark in the box itself: only its style changes (style.css .hang-gap::first-letter), so typing,
      // the IME and undo go on as without it. In 「11）」 it stands inside the mark, where only the cursor shows it: the
      // letters seen are the mirror's, which has the room in its place.
      function setGap(d, g){
        var w = g.gap > 0.01 ? g.gap.toFixed(3) + "px" : "";
        if(d.style.getPropertyValue("--hang-gap") !== w){ if(w){ d.style.setProperty("--hang-gap", w); } else { d.style.removeProperty("--hang-gap"); } }
        if(d.classList.contains("hang-gap") !== !!w){ d.classList.toggle("hang-gap", !!w); }
      }
      function hangLines(){
        var ds = Array.prototype.filter.call(el.children, function(d){ return d.nodeName === "DIV"; });
        hangsOf(ds.map(function(d){ return d.textContent; })).forEach(function(g, i){ setHang(ds[i], g); setGap(ds[i], g); });
      }
      // The mirror takes the box's place, size and font, and shows the letters in runs of one look (colour, and since
      // v1.0.289 太字 and 下線); the layer under it (back) their edges.
      function paintMirror(){
        var cs = hwin.getComputedStyle(el);
        ["boxSizing", "left", "top", "width", "height", "fontFamily", "fontSize", "fontWeight", "lineHeight", "letterSpacing", "wordSpacing",
         "paddingTop", "paddingRight", "paddingBottom", "paddingLeft", "borderTopWidth", "borderRightWidth", "borderBottomWidth", "borderLeftWidth",
         "marginTop", "marginLeft", "textIndent", "tabSize"].forEach(function(k){ mirror.style[k] = back.style[k] = cs[k]; });
        var box = textBox && textBox.el === el ? textBox : null;
        if(!box) return;
        var v = el.value, cols = box.cols, i = 0, j;
        // Lines as the finished text will have them, in screen pixels: the edge, and the letters' own thickening.
        var sc = canvas.getBoundingClientRect().width / cvW, fsu = box.fontSize * unitFor(W, H), look = { thick:box.thick, bold:box.bold }, extra = textExtra(look, fsu);
        var key = function(k){ return (cols[k] || box.color) + "|" + fxKey(box.fx[k]); };
        mirror.textContent = "";
        back.textContent = "";
        // One block for each line (v1.0.326), as in the box, so a line with a mark is set in the same way.
        var pm = null, pb = null, eol = -1, hangs = hangsOf(v.split("\n")), lineNo = 0, cutAt = -1, cutW = 0;
        var nextLine = function(){
          var from = eol + 1;
          eol = v.indexOf("\n", from);
          if(eol < 0){ eol = v.length; }
          pm = doc.createElement("div"); pb = doc.createElement("div");
          mirror.appendChild(pm); back.appendChild(pb);
          var g = hangs[lineNo++];
          setHang(pm, g); setHang(pb, g);
          cutAt = g.gap > 0.01 ? from + g.n : -1; cutW = g.gap;
          if(eol === from){ pm.appendChild(doc.createElement("br")); pb.appendChild(doc.createElement("br")); }
        };
        nextLine();
        while(i < v.length){
          if(i === eol){ nextLine(); i++; continue; }
          for(j = i + 1; j < eol && key(j) === key(i) && j !== cutAt; j++){}
          var c = cols[i] || box.color, L = boxLetter(box, i);
          var span = doc.createElement("span"), bspan = doc.createElement("span");
          span.style.color = c;
          if(L.u){ span.style.textDecoration = "underline"; }
          var lw = extra + (L.b ? fsu * BOLD_EXTRA : 0);
          if(lw){ span.style.webkitTextStroke = (lw * sc) + "px " + c; span.style.paintOrder = "stroke fill"; }
          var ec = edgeColor(L.e, c);
          bspan.style.color = "transparent";
          if(ec){ bspan.style.webkitTextStroke = ((edgeWidth(look, fsu, L.e && L.e.w) + (L.b ? fsu * BOLD_EXTRA : 0)) * sc) + "px " + ec; }
          if(i === cutAt){ span.style.marginLeft = bspan.style.marginLeft = cutW + "px"; }
          span.textContent = bspan.textContent = v.slice(i, j);
          pm.appendChild(span);
          pb.appendChild(bspan);
          i = j;
        }
        el.style.caretColor = box.color;
      }
      // Letters typed take the colour (and 太字・下線・縁, v1.0.289) of the letters they replace, or of the letter before them.
      function trackInput(){
        var v = el.value, cols = textBox.cols, fx = textBox.fx, p = 0, q = 0, n = Math.min(v.length, shown.length);
        // What follows the cursor is what was there before (v1.0.341): from the front alone, with the red 0 of 「100」 taken
        // out the other 0 was taken for it and turned red.
        var after = Math.min(n, v.length - el.selectionEnd);
        while(q < after && v[v.length - 1 - q] === shown[shown.length - 1 - q]){ q++; }
        while(p < n - q && v[p] === shown[p]){ p++; }
        while(q < n - p && v[v.length - 1 - q] === shown[shown.length - 1 - q]){ q++; }
        var removed = shown.length - p - q, added = v.length - p - q;
        var c = removed > 0 ? cols[p] : p > 0 ? cols[p - 1] : cols[0];
        var f = removed > 0 ? fx[p] : p > 0 ? fx[p - 1] : fx.length ? fx[0] : (textBox.bold0 ? { b:true } : null);
        var mid = [], midf = [];
        for(var k = 0; k < added; k++){ mid.push(c || null); midf.push(f || null); }
        cols.splice.apply(cols, [p, removed].concat(mid));
        fx.splice.apply(fx, [p, removed].concat(midf));
        shown = v;
      }
      // Enter starts a new line; Ctrl+Enter or a click elsewhere finishes; Esc throws it away.
      // Ctrl+B / Ctrl+U: 太字 / 下線, as the B / U buttons (v1.0.289).
      el.addEventListener("keydown", function(ev){
        ev.stopPropagation();
        if(ev.key === "Enter" && (ev.ctrlKey || ev.metaKey) && !ev.isComposing){ ev.preventDefault(); commitText(); }
        // Chrome's Home stops after a ::first-letter (setGap), so 「1）」 beside 「10）」 could not be reached with it.
        if(ev.key === "Home" && !ev.altKey && !ev.metaKey && !ev.isComposing && el.querySelector(".hang-gap")){
          var sel = hwin.getSelection();
          ev.preventDefault();
          sel.modify(ev.shiftKey ? "extend" : "move", "backward", ev.ctrlKey ? "documentboundary" : "lineboundary");
          var fn = sel.focusNode, fd = fn && (fn.nodeType === 3 ? fn.parentNode : fn);
          var fm = fd && fn !== fd && fd.classList.contains("hang-gap") && fn === fd.firstChild ? window.ImageEditor.hangLabel.exec(fd.textContent) : null;
          if(fm && sel.focusOffset <= fm[0].length){
            if(ev.shiftKey){ sel.extend(fn, 0); } else { sel.collapse(fn, 0); }
          }
        }
        if((ev.ctrlKey || ev.metaKey) && !ev.altKey && !ev.shiftKey && !ev.isComposing && /^[bu]$/i.test(ev.key)){
          ev.preventDefault();
          if(ev.key.toLowerCase() === "b"){ boxBold(); } else { boxUnderline(); }
          fit();
          syncBar();
        }
        if(ev.key === "Escape"){
          ev.preventDefault();
          textBox = null;
          el.remove();
          mirror.remove();
          back.remove();
          // Rewriting: the text goes back as it was, still picked.
          if(orig){ select(state.shapes.indexOf(orig)); draw(); }
          syncBar();
        }
      });
      el.addEventListener("input", function(){ trackInput(); fit(); });
      // The number chosen with the pull-down (v1.0.311) starts the new box, with the cursor after it.
      if(!orig && pendingNum){
        el.value = pendingNum;
        pendingNum = "";
        trackInput();
        el.setSelectionRange(el.value.length, el.value.length);
      }
      // The bar shows the look of the letters chosen (v1.0.289), so it follows the choice.
      ["select", "keyup", "mouseup"].forEach(function(t){ el.addEventListener(t, function(){ if(textBox && textBox.el === el){ syncBar(); } }); });
      fit();
      el.addEventListener("blur", function(ev){
        // Choosing a font size or a thickness while typing keeps the box open and changes it.
        if(ev.relatedTarget === fontSel || ev.relatedTarget === numSel || ev.relatedTarget === widthSel || ev.relatedTarget === edgeSel || ev.relatedTarget === edgeWSel) return;
        // Only this box: by the time the timer runs, a click may already have opened the next one (v1.0.86).
        setTimeout(function(){ if(textBox && textBox.el === el){ commitText(); } }, 0);
      });
      // Rewriting starts with all of the text chosen: typing replaces it, a click or an arrow key edits part of it.
      // It is opened by a double-click, after the clicks, so it can take the keyboard at once.
      if(orig){ el.focus(); el.select(); }
      setTimeout(function(){ if(doc.activeElement !== el){ el.focus(); } }, 0);
    }
    function typedLetter(e){
      if(e.ctrlKey || e.metaKey || e.altKey) return false;
      if(e.key === "Process" || e.keyCode === 229) return true;   // the IME
      return !!e.key && e.key.length === 1 && e.key !== " ";
    }
    // A short note: in the footer's status in the editor window; in the body (no footer) just under the bar.
    var tipEl = null, tipTimer = 0;
    function showTip(text){
      if(!inline){ setStatus(text); return; }
      if(!tipEl){
        tipEl = doc.createElement("div");
        tipEl.className = "imged-tip";
        root.appendChild(tipEl);
      }
      tipEl.textContent = text;
      var b = barEl.getBoundingClientRect();
      tipEl.style.left = Math.max(8, b.left) + "px";
      tipEl.style.top = Math.min(hwin.innerHeight - 40, b.bottom + 6) + "px";
      tipEl.hidden = false;
      clearTimeout(tipTimer);
      tipTimer = setTimeout(function(){ if(tipEl){ tipEl.hidden = true; } }, 5000);
    }
    // Double-click on drawn text (any tool but トリミング): rewrite it in place (v1.0.51). The text is
    // hidden from the picture while its box is open (see draw), so only the box shows.
    function editText(i){
      var s = state.shapes[i];
      if(!s || s.type !== "text") return false;
      commitPending();
      dragMove = null;
      hover = -1;
      select(-1);
      var rect = canvas.getBoundingClientRect(), scale = rect.width / cvW, v = state.crop;
      // The box's padding and border (.imged-text: 2px 4px + 1px) are moved back, so its letters sit where the drawn ones were.
      openTextBox(rect.left + (s.x - v.x) * scale - 5, rect.top + (s.y - v.y) * scale - 3, { x:s.x, y:s.y }, s.wrap || 0, s);
      draw();
      syncBar();
      return true;
    }
    canvas.addEventListener("dblclick", function(e){
      if(tool === "crop" || poly || e.ctrlKey || e.metaKey) return;
      // The first click of a double-click has picked the text. If it has not (a polyline was just
      // finished with this double-click, say), the double-click was not aimed at the text.
      var q = toImage(e, true);
      // Drawing tools draw on the text instead of picking it (点 v1.0.65, the others v1.0.72). With 点 and ペン the
      // clicks may have put a dot or a dab (or two) on it: take them back and rewrite the text. 直線・矢印・四角・丸
      // leave nothing after a click. 折れ線: a polyline just finished with this double-click was the aim, not the text.
      // Since v1.0.84 the first click of a double-click with 点 or ペン puts a dot or a dab and goes back to
      // 選択・移動, so the takeback below runs with 選択・移動 too, but only when such clicks were just made.
      if(tool !== "text"){
        if(Date.now() - polySaved < 600) return;
        // The clicks picked the text (v1.0.80): rewrite it, as with 選択・移動.
        var pi = hitAt(q);
        if(isPicked(pi) && state.shapes[pi].type === "text"){ editText(pi); e.preventDefault(); return; }
        var n = state.shapes.length, k = 0, now = Date.now();
        while(k < clickDots.length && k < history.length && clickDots[clickDots.length - 1 - k].s === state.shapes[n - 1 - k]
              && now - clickDots[clickDots.length - 1 - k].t < 600){ k++; }
        if(tool === "move" && !k) return;
        for(var t = n - 1 - k; t >= 0; t--){
          if(state.shapes[t].type === "text" && rightOn(state.shapes[t], q)){
            clickDots = [];
            while(k--){ restore(history.pop()); }
            editText(t);
            e.preventDefault();
            return;
          }
        }
        return;
      }
      var i = hitAt(q);
      if(isPicked(i) && editText(i)){ e.preventDefault(); }
    });

    function finishPoly(closed){
      if(!poly) return;
      var s = poly;
      poly = null; polyHover = null; lastClick = null; aligns = [];
      if(s.points.length >= 2){
        if(closed){ s.closed = true; delete s.head; }   // a closed one has no ends for heads
        snapshot();
        state.shapes.push(s);
        autoPick();
        polySaved = Date.now();
        if(tool === "poly" && !keepTool){ tool = "move"; }   // one at a time unless started with Shift (v1.0.84)
      }
      draw();
      syncBar();
    }
    // Anything that leaves the current tool finishes what is in progress.
    function commitPending(){ commitText(); finishPoly(false); }

    // Without Shift a point lines up with the other shapes and with this polyline's own points (v1.0.277).
    function polyPoint(e){
      var p = toImage(e);
      if(e.shiftKey && poly && poly.points.length){
        var last = poly.points[poly.points.length - 1];
        aligns = [];
        return snap45(last[0], last[1], p);
      }
      var own = poly ? poly.points.map(function(q){ return pointBox({ x:q[0], y:q[1] }); }) : [];
      return alignPoint(p, alignTargets([], own), e);
    }
    // Takes back the last point of the polyline being built (Ctrl+Z, Backspace, ↶).
    function popPoint(){
      poly.points.pop();
      lastClick = null;
      if(!poly.points.length){ poly = null; polyHover = null; aligns = []; }
      draw(); syncBar();
    }
    function onPolyDown(e){
      e.preventDefault();
      var now = Date.now();
      if(!poly){
        commitText();
        keepTool = e.shiftKey;
        var p0 = polyPoint(e);
        poly = withEdge({ type:"poly", color:color, size:size, points:[[p0.x, p0.y]] });
        setSideHeads(poly, nextHeads.poly);
        if(nextDash){ poly.dash = nextDash; }
        lastClick = { t:now, x:e.clientX, y:e.clientY };
        draw(); syncBar();
        return;
      }
      if(lastClick && now - lastClick.t < 400 && Math.abs(e.clientX - lastClick.x) < 6 && Math.abs(e.clientY - lastClick.y) < 6){
        finishPoly(false);
        return;
      }
      var p = polyPoint(e);
      var first = poly.points[0];
      var tol = 12 * cvW / canvas.getBoundingClientRect().width;
      if(poly.points.length >= 3 && Math.abs(p.x - first[0]) < tol && Math.abs(p.y - first[1]) < tol){
        finishPoly(true);
        return;
      }
      poly.points.push([p.x, p.y]);
      setSideHeads(poly, nextHeads.poly);   // 右・左 as they look (sideHeads)
      lastClick = { t:now, x:e.clientX, y:e.clientY };
      draw();
    }

    // Right-click (v1.0.81): picks the shape under the pointer with any tool, as 選択・移動 does with a left click
    // (nothing there: lets go). The drawing tools keep the left button for drawing, on top of shapes too.
    // v1.0.120: on a shape it also shows the 重なり順 menu. On a picked shape (even one under another shape)
    // the picked ones stay picked, so the menu acts on all of them.
    function contextPick(e){
      e.preventDefault();
      menuArmed = false;
      // トリミング解除 (v1.0.244, in place of its button): a right-click with トリミング shows the whole picture again.
      if(tool === "crop"){
        if(cropDraft) return;
        if(state.crop.x !== 0 || state.crop.y !== 0 || state.crop.w !== W || state.crop.h !== H){
          snapshot(); state.crop = Object.assign({}, full); draw(); syncBar();
        } else {
          tool = "move"; keepTool = false; draw(); syncBar();   // nothing cut off: back to 選択・移動 (v1.0.287)
        }
        return;
      }
      if(poly || dragMove || current || textDraft || marquee) return;
      if(textBox && textBox.orig){ commitText(); return; }
      commitText();
      // v1.0.287 (the owner, in place of the 選択・移動 button): a right-click with a drawing tool goes back to
      // 選択・移動, and on a drawn shape picks it too (below). The 下敷き being moved keeps its own mode.
      if(tool !== "move" && !underMove){ tool = "move"; keepTool = false; }
      var q = toImage(e, true), tol = 8 * cvW / Math.max(canvas.getBoundingClientRect().width, 1);
      // A shape right under the pointer wins over a picked one it is only near or inside (a dot in a picked box).
      var i = hitAt(q), onPicked = isPicked(i) || (selection.length > 0 && !(i >= 0 && rightOn(state.shapes[i], q))
        && hitShape(ctx, pickedShapes(), q, unitFor(W, H), tol) >= 0);
      if(!onPicked){ select(i); }
      menuArmed = selection.length > 0;
      hover = -1;
      draw(); syncBar();
    }
    // The menu opens on the contextmenu event, after the button is let go (on Windows), so letting go
    // does not land on it.
    canvas.addEventListener("contextmenu", function(e){
      e.preventDefault();
      if(menuArmed && pickedShapes().length){ openMenu(e.clientX, e.clientY); }
      menuArmed = false;
    });
    canvas.addEventListener("pointerdown", function(e){
      if(e.button === 2){ contextPick(e); return; }
      if(e.button !== 0) return;
      // The presses below call preventDefault, which keeps the focus where it was: after choosing a
      // font size, the arrow keys and Delete would still go to that box instead of the picked shapes.
      if(doc.activeElement === fontSel){ fontSel.blur(); }
      if(doc.activeElement === numSel){ numSel.blur(); }
      if(doc.activeElement === dashSel){ dashSel.blur(); }
      if(doc.activeElement === headSel){ headSel.blur(); }
      if(doc.activeElement === widthSel){ widthSel.blur(); }
      if(doc.activeElement === dotSel){ dotSel.blur(); }
      if(doc.activeElement === edgeSel){ edgeSel.blur(); }     // 縁 (v1.0.322): the arrow keys still moved its sliders,
      if(doc.activeElement === edgeWSel){ edgeWSel.blur(); }   // and Delete did nothing, after a shape was picked
      // A click on the picture while drawn text is being rewritten only finishes it, with any tool
      // (preventDefault keeps the box from losing focus, so its own blur would not do it).
      if(textBox && textBox.orig){ e.preventDefault(); commitText(); return; }
      var p = toImage(e), q = toImage(e, true);
      // Ctrl+click on a drawn shape adds it to the picked ones (or takes it out), whatever the
      // tool; it never draws. Not while cropping or building a polyline.
      if((e.ctrlKey || e.metaKey) && tool !== "crop" && !poly){
        e.preventDefault();
        commitText();
        var ci = hitAt(q);
        if(ci >= 0){ togglePick(ci); hover = -1; draw(); syncBar(); }
        return;
      }
      // Picked shapes: the handles of a single one resize it and a body moves them all, whatever the tool.
      if(pickedShapes().length){
        var h = handleAt(q), on = pressAt(q, e.pointerType === "touch");
        if(h || isPicked(on)){
          if(tool === "dot"){ keepTool = e.shiftKey; }   // this click may place the next dot (see endStroke, v1.0.85)
          e.preventDefault(); commitText(); startDrag(e, q, h, h ? -1 : on); return;
        }
      }
      if(tool === "move"){
        e.preventDefault();
        commitText();
        var i = hitAt(q);
        select(i);
        draw(); syncBar();
        // Measured after the bar is updated, in case that moved the picture.
        if(i >= 0){ startDrag(e, toImage(e, true), null); }
        // On an empty spot a drag draws a box: the shapes wholly inside it get picked (v1.0.80).
        // v1.0.247–v1.0.259 a press right after a text opened the next text box there; since v1.0.260 (the owner)
        // it does not, as with the other tools: one text, then 選択・移動 (the box came and went by turns).
        else { canvas.setPointerCapture(e.pointerId); marquee = { x1:q.x, y1:q.y, x2:q.x, y2:q.y }; }
        return;
      }
      if(tool === "poly" && poly){ onPolyDown(e); return; }
      if(tool === "crop"){ commitText(); canvas.setPointerCapture(e.pointerId); cropDraft = { x1:p.x, y1:p.y, x2:p.x, y2:p.y }; return; }
      var hit = pickAt(q, e.pointerType === "touch");
      // A press elsewhere lets go of the picked shapes and draws at once (v1.0.82), like common drawing programs,
      // so every click with 点 places a dot. (v1.0.79〜1.0.81: such a click only let go, and dots in a row
      // needed one click, then two, by turns.) Enter still lets go without drawing.
      if(selection.length){ select(-1); draw(); syncBar(); }
      if(tool === "poly"){ onPolyDown(e); return; }   // 折れ線's first point goes on shapes too (v1.0.72)
      if(tool === "text"){
        e.preventDefault();
        // A click while typing only finishes the text (v1.0.247–v1.0.259 it also opened the next box there).
        if(textBox){
          commitText();
          return;
        }
        // A click on drawn text picks it (and can drag it); anywhere else, other shapes too, starts new text.
        if(hit >= 0){ select(hit); draw(); syncBar(); startDrag(e, q, null); return; }
        canvas.setPointerCapture(e.pointerId);
        p = alignPoint(p, alignTargets([]), e);   // the text's top left lines up (v1.0.277)
        textDraft = { x1:p.x, y1:p.y, x2:p.x, y2:p.y, cx:e.clientX, cy:e.clientY };
        draw();
        keepTool = e.shiftKey;
        return;
      }
      commitText();
      canvas.setPointerCapture(e.pointerId);
      if(tool !== "pen" && tool !== "dot"){ p = alignPoint(p, alignTargets([]), e); }   // the start lines up (v1.0.277)
      current = tool === "pen" ? { type:"pen", color:color, size:size, points:[[p.x, p.y]] }
        : tool === "dot" ? { type:"dot", color:color, dotSize:dotSize, x:p.x, y:p.y }   // follows the pointer until let go
        : { type:tool, color:color, size:size, x1:p.x, y1:p.y, x2:p.x, y2:p.y };
      if(tool === "ellipse"){ current.cx = p.x; current.cy = p.y; }
      if((tool === "rect" || tool === "ellipse") && fillMode){ current.fill = true; }
      if(nextHeads[tool]){ setSideHeads(current, nextHeads[tool]); }   // a 直線 with a head becomes an arrow
      if(canDash(current) && nextDash){ current.dash = nextDash; }
      withEdge(current);
      if(tool === "dot"){ moveCurrent(p, e); }   // a dot lines up by its centre and sides
      keepTool = e.shiftKey;
      draw();
    });
    canvas.addEventListener("pointermove", function(e){
      if(poly){ polyHover = polyPoint(e); lastRaw = { e:{ clientX:e.clientX, clientY:e.clientY } }; draw(); return; }
      if(marquee){ var mq = toImage(e, true); marquee.x2 = mq.x; marquee.y2 = mq.y; draw(); return; }
      if(textDraft){
        var tp = toImage(e), t0 = textDraft;
        // The box's width lines up by its right side and centre (its top left already did).
        var to = alignSnap(function(dx, dy){ return norm({ x1:t0.x1, y1:t0.y1, x2:tp.x + dx, y2:t0.y1 }); }, alignTargets([]), e);
        textDraft.x2 = tp.x + to.x; textDraft.y2 = tp.y;
        draw();
        return;
      }
      if(!dragMove && !current && !cropDraft && tool !== "crop"){
        // While drawn text is being rewritten, a click anywhere only finishes it: no hand, no frame
        // (the frame would outline the hidden text under its box).
        if(textBox && textBox.orig){
          canvas.style.cursor = "";
          if(hover !== -1){ hover = -1; draw(); }
          return;
        }
        // Over a handle or a shape: show what a press there would do (a hand: a click picks it).
        var hq = toImage(e, true), hh = handleAt(hq), hi = pressAt(hq);
        canvas.style.cursor = hh ? (HANDLE_CURSOR[hh] || "crosshair")
          : hi >= 0 ? (isPicked(hi) ? "move" : "pointer")
          : (tool === "move" ? "default" : "");
        var nh = hh ? -1 : hi;
        if(nh !== hover){ hover = nh; draw(); }
        return;
      }
      if(dragMove){
        var q = toImage(e, true), idx = dragMove.idx;
        // Undone or deleted mid-drag (that also lets go of the picked shapes).
        if(selection.join() !== idx.join() || !idx.every(function(i){ return state.shapes[i]; })){ dragMove = null; return; }
        var dx = q.x - dragMove.start.x, dy = q.y - dragMove.start.y;
        if(!dragMove.moved){
          if(!dx && !dy) return;
          snapshot();
          dragMove.moved = true;
        }
        var moved = dragMove.orig.map(function(j){ return JSON.parse(j); });
        // 揃え線 (v1.0.277): the shapes being dragged line up with all the others.
        var targets = alignTargets(idx.map(function(i){ return state.shapes[i]; }));
        if(dragMove.handle){
          var px = cvW / Math.max(canvas.getBoundingClientRect().width, 1), hid = dragMove.handle, u0 = unitFor(W, H);
          var origs = moved, resized = function(ox, oy){
            return origs.length > 1 ? resizeGroup(ctx, origs, hid, dx + ox, dy + oy, u0, 6 * px)   // a 一体化 group (v1.0.249)
              : [resizeShape(ctx, origs[0], hid, dx + ox, dy + oy, u0, e.shiftKey, 6 * px)];
          };
          var ro, o1 = origs[0];
          if(origs.length === 1 && isPointHandle(hid)){
            // An end of a line or a bend of a polyline lines up as a point (not with Shift: it keeps its 45-degree steps).
            var vm = /^v(\d+)$/.exec(hid), vq = vm ? o1.points[+vm[1]] : null;
            var pt = vm ? (vq ? { x:vq[0], y:vq[1] } : null) : hid === "p1" ? { x:o1.x1, y:o1.y1 } : { x:o1.x2, y:o1.y2 };
            if(pt){ ro = alignSnap(function(ox, oy){ return pointBox({ x:pt.x + dx + ox, y:pt.y + dy + oy }); }, targets, e, e.shiftKey); }
            else { ro = { x:0, y:0 }; aligns = []; }
          } else {
            // Text corners change the letter size and dots their size in whole steps: lines only, no pull.
            var steps = origs.length === 1 && (o1.type === "dot" || (o1.type === "text" && hid.length === 2));
            ro = alignSnap(function(ox, oy){ return boxOf(resized(ox, oy)); }, targets, e, steps || (e.shiftKey && origs.length === 1));
          }
          moved = resized(ro.x, ro.y);
        } else {
          var mb = boxOf(moved);
          var mo = alignSnap(function(ox, oy){ return { x:mb.x + dx + ox, y:mb.y + dy + oy, w:mb.w, h:mb.h }; }, targets, e);
          moved.forEach(function(s){ moveShape(s, dx + mo.x, dy + mo.y); });
          var bx = boxOf(moved);
          keepInView(moved);
          var ax = boxOf(moved);
          if(ax.x !== bx.x || ax.y !== bx.y){ aligns = e.altKey ? [] : alignLines(ax, targets); }   // held back on the picture
        }
        idx.forEach(function(i, j){ state.shapes[i] = moved[j]; });
        draw();
        return;
      }
      if(!current && !cropDraft) return;
      var p = toImage(e);
      lastRaw = { p:p };
      if(cropDraft){ cropDraft.x2 = p.x; cropDraft.y2 = p.y; }
      else { moveCurrent(p, e); }
      draw();
    });
    canvas.addEventListener("pointerleave", function(){
      if(hover >= 0){ hover = -1; draw(); }
      if(poly && polyHover){ polyHover = null; aligns = []; draw(); }
    });
    // Pressing or releasing Shift mid-drag updates the shape without moving the mouse.
    function onShift(e){
      if(e.key !== "Shift" || !lastRaw) return;
      if(current && lastRaw.p && current.type !== "pen" && current.type !== "dot"){ moveCurrent(lastRaw.p, e); draw(); }
      else if(poly && lastRaw.e){ polyHover = polyPoint({ clientX:lastRaw.e.clientX, clientY:lastRaw.e.clientY, shiftKey:e.shiftKey }); draw(); }
    }
    doc.addEventListener("keydown", onShift);
    doc.addEventListener("keyup", onShift);
    function endStroke(e){
      aligns = [];   // every branch below draws again
      if(marquee){
        var mr = norm(marquee), mu = unitFor(W, H);
        marquee = null;
        if(mr.w > 2 || mr.h > 2){
          selection = [];
          state.shapes.forEach(function(s, i){
            var b = shapeBox(ctx, s, mu);
            if(b.x >= mr.x && b.y >= mr.y && b.x + b.w <= mr.x + mr.w && b.y + b.h <= mr.y + mr.h){ selection.push(i); }
          });
          // A 一体化 group is picked only when the whole of it is inside (v1.0.137).
          var inside = selection;
          selection = inside.filter(function(i){ return withGroup(i).every(function(j){ return inside.indexOf(j) >= 0; }); });
        }
        draw(); syncBar();
        return;
      }
      if(dragMove){
        // A click (no drag) on one of several picked shapes leaves only that one picked.
        var d = dragMove;
        dragMove = null;
        if(!d.moved && d.clickOn >= 0 && selection.length > 1 && selection.join() === d.idx.join()){ select(d.clickOn); }
        // A click (no drag) on the thing just drawn lets go of it (v1.0.79). With 点 it also places the next dot
        // there (v1.0.82), so every click with 点 places one, even on a big dot just placed.
        if(!d.moved && d.auto){
          select(-1);
          if(tool === "dot"){
            var nd = withEdge({ type:"dot", color:color, dotSize:dotSize, x:Math.min(Math.max(d.start.x, 0), W), y:Math.min(Math.max(d.start.y, 0), H) });
            snapshot(); state.shapes.push(nd);
            clickDots = clickDots.slice(-1).concat([{ s:nd, t:Date.now() }]);
            autoPick();
            if(!keepTool){ tool = "move"; }   // one at a time unless this click was made with Shift (v1.0.85)
          }
        }
        draw(); syncBar();
        return;
      }
      if(textDraft){
        // A drag sideways made a box: the text wraps at its width. A click: plain text there.
        var t = textDraft;
        textDraft = null;
        var wide = e && Math.abs(e.clientX - t.cx) > 12;
        // The box opens where the text will be, which may be a little off the press when it lined up (v1.0.277);
        // its padding and border are moved back, as in editText (v1.0.325: the letters jumped when typing ended).
        var ta = wide ? { x:Math.min(t.x1, t.x2), y:Math.min(t.y1, t.y2) } : { x:t.x1, y:t.y1 }, tc = clientOf(ta);
        openTextBox(tc.x - 5, tc.y - 3, ta, wide ? Math.abs(t.x2 - t.x1) : 0);
        draw();
        return;
      }
      var minSize = 4 * unitFor(W, H);
      if(cropDraft){
        var r = norm(cropDraft);
        cropDraft = null;
        if(r.w > minSize * 4 && r.h > minSize * 4){
          snapshot();
          // Its ends are rounded, not its size (v1.0.341): from 10.5 to the right edge came out one pixel wider than the
          // picture, a clear line along the edge.
          var rx = Math.round(r.x), ry = Math.round(r.y);
          state.crop = { x:rx, y:ry, w:Math.round(r.x + r.w) - rx, h:Math.round(r.y + r.h) - ry };
        }
      } else if(current){
        var s = current;
        current = null;
        delete s.cx; delete s.cy;
        var big = s.type === "pen" || s.type === "dot" || Math.abs(s.x2 - s.x1) > minSize || Math.abs(s.y2 - s.y1) > minSize;
        if(big){
          snapshot(); state.shapes.push(s);
          // A dot, or a pen stroke no bigger than a click (6 screen pixels), may be half of a double-click on text.
          var sb = shapeBox(ctx, s, unitFor(W, H)), spx = cvW / Math.max(canvas.getBoundingClientRect().width, 1);
          var dab = s.type === "dot" || (s.type === "pen" && sb.w <= 6 * spx && sb.h <= 6 * spx);
          clickDots = dab ? clickDots.slice(-1).concat([{ s:s, t:Date.now() }]) : [];
          autoPick();
          // Drawn one at a time: the tool goes back to 選択・移動, so a click elsewhere does not draw another
          // (v1.0.83, ペン and 点 too v1.0.84). Started with Shift held, the tool stays for the next one.
          if(SHAPE_TOOLS.indexOf(s.type) >= 0 && tool === headKey(s.type) && !keepTool){ tool = "move"; }
        }
      }
      draw();
      syncBar();
    }
    canvas.addEventListener("pointerup", endStroke);
    canvas.addEventListener("pointercancel", endStroke);

    // 拡大・縮小 (v1.0.157). The canvas keeps the picture's own pixels; only its size on screen changes,
    // and everything that measures goes through its rect (toImage, the px of frames and handles), as before.
    var scroller = root.querySelector(".imged-scroll");
    var zoomBox = root.querySelector(".imged-zoom"), zoomVal = root.querySelector(".imged-zoom-val");
    var ZOOM_STEPS = [0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4, 6, 8];
    var ZOOM_MIN = ZOOM_STEPS[0], ZOOM_MAX = ZOOM_STEPS[ZOOM_STEPS.length - 1];
    function showZoom(){
      zoomVal.textContent = Math.round(zoom * 100) + "%";
      zoomBox.querySelector('[data-zoom="out"]').disabled = zoom <= ZOOM_MIN + 1e-6;
      zoomBox.querySelector('[data-zoom="in"]').disabled = zoom >= ZOOM_MAX - 1e-6;
    }
    // (ax, ay): the point on screen that stays where it is (the middle of the picture area by default).
    function setZoom(z, ax, ay){
      if(inline) return;   // drawn in place in the body (v1.0.233): always the image's own size there
      z = Math.min(Math.max(z, ZOOM_MIN), ZOOM_MAX);
      // A wheel or a pinch passing 100% (or coming near it) stops there. Only on the way towards 100%:
      // a touchpad pinch comes in many small steps, and pulling each one back to 100% kept it from ever
      // leaving 100% (v1.0.158).
      var d0 = zoom - 1, d1 = z - 1;
      if(d0 * d1 < 0 || (Math.abs(d1) < 0.03 && Math.abs(d1) < Math.abs(d0))){ z = 1; }
      if(z === zoom) return;
      // The text box is placed and sized for the old scale: finish it first.
      commitText();
      closeMenu();
      hideGuides();
      var sr = scroller.getBoundingClientRect();
      if(ax == null){ ax = sr.left + sr.width / 2; ay = sr.top + sr.height / 2; }
      var r0 = canvas.getBoundingClientRect();
      var fx = (ax - r0.left) / r0.width, fy = (ay - r0.top) / r0.height;
      zoom = z;
      fit();
      var r1 = canvas.getBoundingClientRect();
      scroller.scrollLeft += r1.left + fx * r1.width - ax;
      scroller.scrollTop += r1.top + fy * r1.height - ay;
      showZoom();
      draw();   // frames and handles are drawn in screen pixels
    }
    function stepZoom(dir, ax, ay){
      var next = dir > 0 ? ZOOM_STEPS.filter(function(z){ return z > zoom + 1e-6; })[0]
                         : ZOOM_STEPS.filter(function(z){ return z < zoom - 1e-6; }).pop();
      if(next){ setZoom(next, ax, ay); }
    }
    zoomBox.addEventListener("click", function(e){
      var b = e.target.closest("[data-zoom]");
      if(!b) return;
      var how = b.getAttribute("data-zoom");
      if(how === "fit"){ setZoom(1); } else { stepZoom(how === "in" ? 1 : -1); }
    });
    // Ctrl+wheel (a touchpad pinch comes as one too) zooms at the pointer; a plain wheel scrolls.
    scroller.addEventListener("wheel", function(e){
      if(!(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      var d = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY;
      setZoom(zoom * Math.exp(-d * 0.002), e.clientX, e.clientY);
    }, { passive:false });
    // Text being typed is in the stage's coordinates: it follows the picture when it scrolls.
    var lastSL = 0, lastST = 0;
    scroller.addEventListener("scroll", function(){
      var dx = scroller.scrollLeft - lastSL, dy = scroller.scrollTop - lastST;
      lastSL = scroller.scrollLeft; lastST = scroller.scrollTop;
      closeMenu();
      hideGuides();
      if(textBox && (dx || dy)){
        textBox.el.style.left = (parseFloat(textBox.el.style.left) - dx) + "px";
        textBox.el.style.top = (parseFloat(textBox.el.style.top) - dy) + "px";
        textBox.fit();
      }
    });
    // Moving the zoomed picture: drag with Space held or with the wheel button (PC), two fingers (touch).
    // These run before the canvas's own handlers (capture) and keep them from drawing.
    var spaceDown = false, pan = null, touches = new Map(), pinch = null, pinchHold = false;
    function panCursor(){ scroller.classList.toggle("pan", spaceDown || !!pan); scroller.classList.toggle("panning", !!pan); }
    // Whatever the first finger had started is taken back when the second one comes.
    function abortStroke(){
      if(dragMove){ if(dragMove.moved && history.length){ restore(history.pop()); } dragMove = null; }
      current = null; cropDraft = null; marquee = null; textDraft = null; aligns = [];
      if(poly && lastClick && Date.now() - lastClick.t < 500){ popPoint(); return; }   // the point that finger put down (v1.0.341)
      draw(); syncBar();
    }
    function twoTouches(){
      var t = Array.from(touches.values()).slice(0, 2);
      return { d: Math.max(Math.hypot(t[1].x - t[0].x, t[1].y - t[0].y), 1), x: (t[0].x + t[1].x) / 2, y: (t[0].y + t[1].y) / 2 };
    }
    scroller.addEventListener("mousedown", function(e){ if(e.button === 1){ e.preventDefault(); } }, true);   // no auto-scroll mode
    scroller.addEventListener("pointerdown", function(e){
      if(e.pointerType === "touch"){
        touches.set(e.pointerId, { x:e.clientX, y:e.clientY });
        if(touches.size >= 2){
          if(!pinch){ abortStroke(); var t2 = twoTouches(); pinch = { d0:t2.d, z0:zoom, x:t2.x, y:t2.y }; }
          e.preventDefault(); e.stopPropagation();
        } else if(pinchHold){ e.preventDefault(); e.stopPropagation(); }
        return;
      }
      if(!(e.button === 1 || (e.button === 0 && spaceDown))) return;
      e.preventDefault(); e.stopPropagation();
      closeMenu();
      pan = { id:e.pointerId, x:e.clientX, y:e.clientY, sl:scroller.scrollLeft, st:scroller.scrollTop };
      scroller.setPointerCapture(e.pointerId);
      panCursor();
    }, true);
    scroller.addEventListener("pointermove", function(e){
      if(pan && e.pointerId === pan.id){
        e.stopPropagation();
        scroller.scrollLeft = pan.sl - (e.clientX - pan.x);
        scroller.scrollTop = pan.st - (e.clientY - pan.y);
        return;
      }
      if(e.pointerType !== "touch" || !touches.has(e.pointerId)) return;
      touches.set(e.pointerId, { x:e.clientX, y:e.clientY });
      if(pinch){
        e.preventDefault(); e.stopPropagation();
        var t = twoTouches();
        setZoom(pinch.z0 * t.d / pinch.d0, pinch.x, pinch.y);   // the point between the fingers stays…
        scroller.scrollLeft -= t.x - pinch.x;                     // …and follows them
        scroller.scrollTop -= t.y - pinch.y;
        pinch.x = t.x; pinch.y = t.y;
      } else if(pinchHold){ e.stopPropagation(); }
    }, true);
    function pointerEnd(e){
      if(pan && e.pointerId === pan.id){ e.stopPropagation(); pan = null; panCursor(); return; }
      if(!touches.has(e.pointerId)) return;
      touches.delete(e.pointerId);
      if(pinch || pinchHold){
        e.stopPropagation();
        // The finger left on the screen after a pinch does not draw until it is lifted too.
        if(touches.size < 2){ pinch = null; pinchHold = touches.size > 0; }
      }
    }
    scroller.addEventListener("pointerup", pointerEnd, true);
    scroller.addEventListener("pointercancel", pointerEnd, true);
    function onKeyUp(e){ if(e.key === " " && spaceDown){ e.preventDefault(); spaceDown = false; panCursor(); } }
    function onPanBlur(){ spaceDown = false; panCursor(); }
    doc.addEventListener("keyup", onKeyUp, true);
    hwin.addEventListener("blur", onPanBlur);
    showZoom();

    // While text is being typed or rewritten, pressing a colour must not take the focus from its box
    // (that would finish it in the old colour, and the colour would only go to the next text).
    root.querySelector(".imged-bar").addEventListener("mousedown", function(e){
      if(textBox && e.target.closest('[data-color], [data-edge], [data-act="edge"], [data-act="underline"], [data-act="bold"]')){ e.preventDefault(); }
    });
    root.querySelector(".imged-bar").addEventListener("click", function(e){
      var b = e.target.closest("button");
      if(!b) return;
      // A colour chosen while typing goes to that text (v1.0.52); for new text it is also the
      // colour of the texts after it, as before.
      // With part of the text chosen in the box, only those letters take the colour (v1.0.88);
      // with nothing or all of it chosen, the whole text does.
      if(textBox && b.hasAttribute("data-color")){
        var tc = b.getAttribute("data-color"), cpart = boxPart();
        if(cpart){
          for(var k = cpart[0]; k < cpart[1]; k++){ textBox.cols[k] = tc === textBox.color ? null : tc; }
        } else {
          textBox.color = tc;
          textBox.cols = textBox.cols.map(function(){ return null; });   // the whole text: one colour again
          if(!textBox.orig){ color = textBox.color; }
        }
        textBox.fit();
        textBox.el.focus();
        syncBar();
        return;
      }
      // A colour applies to a polyline in progress instead of ending it (the 太さ slider too, see below).
      if(poly && b.hasAttribute("data-color")){
        color = poly.color = b.getAttribute("data-color");
        draw(); syncBar();
        return;
      }
      // 文字の縁 (v1.0.89): on / off, or a colour for it (which also turns it on)
      if(b.getAttribute("data-act") === "edge"){
        var turnOn = !b.classList.contains("on");   // v1.0.282: one button, lit while on
        changeEdge(function(x){ return Object.assign({}, x, { on:turnOn }); });
        return;
      }
      if(b.hasAttribute("data-edge")){
        var ecv = b.getAttribute("data-edge");
        changeEdge(function(x){ return Object.assign({}, x, { on:true, color:ecv }); });
        return;
      }
      // 下線 (v1.0.110): the text being typed (for new text also the texts after it; v1.0.289: only the letters chosen
      // in it, when some are), else the picked texts (wholly), else the next text
      if(b.getAttribute("data-act") === "underline"){
        if(textBox){
          boxUnderline();
          textBox.fit();
          textBox.el.focus();
        } else {
          var uts = pickedShapes().filter(function(s){ return s.type === "text"; });
          if(uts.length){
            var uon = !uts.every(function(s){ return s.underline && !(s.marks || []).some(function(r){ return r[2].u === false; }); });
            if(isAutoPick()){ underMode = uon; }
            snapshot();
            uts.forEach(function(s){
              if(uon){ s.underline = true; } else { delete s.underline; }
              mapMarks(s, function(f){ return fxWith(f, "u", undefined); });
            });
          } else { underMode = !underMode; }
          draw();
        }
        syncBar();
        return;
      }
      // 太字 (v1.0.289), as 下線: the letters chosen in the text being typed or all of it, else the picked texts, else the next text
      if(b.getAttribute("data-act") === "bold"){
        if(textBox){
          boxBold();
          textBox.fit();
          textBox.el.focus();
        } else {
          var bts = pickedShapes().filter(function(s){ return s.type === "text"; });
          if(bts.length){
            var bon = !bts.every(allBold);
            if(isAutoPick()){ boldMode = bon; }
            snapshot();
            bts.forEach(function(s){ mapMarks(s, function(f){ return fxWith(f, "b", bon || undefined); }); });
          } else { boldMode = !boldMode; }
          draw();
        }
        syncBar();
        return;
      }
      // Any other button finishes text being rewritten first (it stays picked).
      if(textBox && textBox.orig){ commitText(); }
      // 重なり順 (v1.0.120)
      if(b.hasAttribute("data-order")){ reorder(b.getAttribute("data-order")); return; }
      // 一体化 (v1.0.137)
      if(b.getAttribute("data-act") === "group" || b.getAttribute("data-act") === "ungroup"){ setGroup(b.getAttribute("data-act") === "group"); return; }
      // 上下反転 (v1.0.246)
      if(b.getAttribute("data-act") === "flipv"){ flipPicked(); return; }
      // 全部を選択 (v1.0.274)
      if(b.getAttribute("data-act") === "selectall"){ selectAll(); return; }
      // A colour changes the picked shapes (the 太さ slider too, see below).
      var picks = pickedShapes();
      if(picks.length && b.hasAttribute("data-color")){
        var val = b.getAttribute("data-color");
        if(isAutoPick()){ color = val; }   // the thing just drawn: the next ones get the colour too
        // Picked text becomes one colour, letters coloured on their own too (v1.0.88).
        var targets = picks.filter(function(s){ return s.color !== val || s.runs; });
        if(targets.length){ snapshot(); targets.forEach(function(s){ s.color = val; delete s.runs; }); }
        draw(); syncBar();
        return;
      }
      // 塗りつぶし: picked □ ○ are all filled, or all unfilled when every one was filled already
      if(b.getAttribute("data-act") === "fill"){
        var boxes = picks.filter(function(s){ return s.type === "rect" || s.type === "ellipse"; });
        if(boxes.length){
          var on = !boxes.every(function(s){ return s.fill; });
          if(isAutoPick()){ fillMode = on; }   // the □ ○ just drawn: the next ones too
          snapshot();
          boxes.forEach(function(s){ if(on){ s.fill = true; } else { delete s.fill; } });
        } else {
          fillMode = !fillMode;              // the next □ ○ drawn
        }
        draw(); syncBar();
        return;
      }
      // ↶ while a polyline is built takes back one point, as Ctrl+Z does (v1.0.341: the whole polyline went)
      if(poly && b.getAttribute("data-act") === "undo"){ popPoint(); return; }
      var prevTool = tool;
      commitPending();
      if(b.hasAttribute("data-tool")){
        // The tool already chosen, pressed again, lets go of it: back to 選択・移動 (v1.0.86).
        var nt = b.getAttribute("data-tool");
        pendingNum = "";
        // While the 下敷き is being moved (v1.0.248), the tool already chosen pressed again keeps it: it only ends the
        // moving, so the next stroke traces over the 下敷き with it.
        tool = nt === prevTool && nt !== "move" && !underMove ? "move" : nt;
        underMove = false;   // a tool picked: the drawing goes on the paper, not into the 下敷き's frame
        selection = []; draw();
      }
      if(b.hasAttribute("data-color")){ color = b.getAttribute("data-color"); }
      var act = b.getAttribute("data-act");
      if(act === "undo"){ undoStep(); }
      if(act === "redo"){ redoStep(); }
      if(act === "copy"){ copySelected(); return; }
      if(act === "paste"){ pasteClip(); return; }
      syncBar();
    });

    dashSel.addEventListener("change", function(){
      var v = dashSel.value;
      if(v === "-") return;   // "–" (picked lines of different kinds)
      var dashed = pickedShapes().filter(canDash);
      if(dashed.length){
        if(isAutoPick()){ nextDash = v; }   // the shape just drawn: the next ones too
        var targets = dashed.filter(function(s){ return (s.dash || "") !== v; });
        if(targets.length){ snapshot(); targets.forEach(function(s){ if(v){ s.dash = v; } else { delete s.dash; } }); }
      } else {
        nextDash = v;
        if(poly){ if(v){ poly.dash = v; } else { delete poly.dash; } }   // the polyline being built shows it at once
      }
      draw(); syncBar();
    });

    // 矢じり (v1.0.258, buttons ← 始点 / 終点 → before): なし・右・左・両方 for the picked pen strokes, 直線s and open
    // polylines (a 直線 becomes an arrow and back, setHeads), or the next one's
    headSel.addEventListener("change", function(){
      var v = headSel.value;
      if(v === "-") return;
      var h = valHeads(v);
      var headed = pickedShapes().filter(hasHeads);
      if(headed.length){
        var hauto = isAutoPick();
        var targets = headed.filter(function(s){ return headVal(sideHeads(s)) !== v; });
        if(targets.length){ snapshot(); targets.forEach(function(s){ setSideHeads(s, h.slice()); }); }
        if(hauto){ headed.forEach(function(s){ nextHeads[headKey(s.type)] = h.slice(); }); }   // the one just drawn: the next ones too
      } else if(nextHeads[tool]){
        nextHeads[tool] = h.slice();
        if(poly){ setSideHeads(poly, nextHeads.poly); }   // a polyline being built shows it at once (v1.0.140)
      }
      draw(); syncBar();
    });

    // ①〜⑩ (v1.0.311): into the box being typed in, else the next press with 「A」 opens a box starting with it.
    numSel.addEventListener("change", function(){
      var v = numSel.value;
      numSel.value = "";   // so the same number can be chosen again
      if(!v) return;
      if(textBox){
        var el = textBox.el;
        el.setRangeText(v, el.selectionStart, el.selectionEnd, "end");
        el.dispatchEvent(new hwin.Event("input"));
        el.focus();
        syncBar();
        return;
      }
      numSel.blur();
      commitPending();
      pendingNum = v;
      tool = "text";
      underMove = false;
      select(-1);
      draw();
      syncBar();
      showTip(v + " を書きたい所を押してください。続けて文字も打てます");
    });

    fontSel.addEventListener("change", function(){
      if(!fontSel.value) return;   // "–" (picked texts of different sizes)
      var texts = pickedShapes().filter(function(s){ return s.type === "text"; });
      if(texts.length){
        var pt = Number(fontSel.value), v = fontUnit(pt);
        var targets = texts.filter(function(s){ return fontPt(s.fontSize || FONT[s.size]) !== pt; });
        if(isAutoPick()){ newPt = pt; rememberFontPt(pt); }   // the text just written: the next texts too
        if(targets.length){ snapshot(); targets.forEach(function(s){ s.fontSize = v; }); }
        draw(); syncBar();
        return;
      }
      // While rewriting drawn text, the size is that text's own; the size for new text stays as it was.
      if(!(textBox && textBox.orig)){
        newPt = Number(fontSel.value);
        rememberFontPt(newPt);
      }
      if(textBox){
        textBox.fontSize = fontUnit(Number(fontSel.value));
        var scale = canvas.getBoundingClientRect().width / cvW;
        textBox.el.style.fontSize = Math.max(textBox.fontSize * unitFor(W, H) * scale, textBox.wrap ? 6 : 12) + "px";
        textBox.fit();
        textBox.el.focus();
      }
    });

    // 太さ (v1.0.74): the slider changes, as it moves, the picked lines and texts, or the text being typed,
    // or a polyline in progress; and (except while rewriting drawn text) the thickness of the next things.
    widthSel.addEventListener("input", function(){
      var w = posToWidth(Number(widthSel.value));
      widthVal.textContent = widthLabel(w);
      var targets = pickedShapes().filter(function(s){ return s.type !== "dot"; });
      if(targets.length){
        if(!widthEdit){ snapshot(); widthEdit = true; }
        targets.forEach(function(s){ if(s.type === "text"){ s.thick = w; delete s.bold; } else { s.size = w; } });
        if(isAutoPick()){ size = w; rememberWidth(w); }   // the thing just drawn: the next ones too
        draw();
        return;
      }
      if(textBox){
        textBox.thick = w;
        textBox.bold = undefined;
        textBox.el.style.fontWeight = textWeightFor(w);
        textBox.fit();
        if(textBox.orig) return;
      }
      size = w;
      rememberWidth(w);
      if(poly){ poly.size = w; draw(); }
    });
    // 0.1 at a time (v1.0.326): the arrow keys, and the wheel over the slider (one undo step for a run of notches).
    var wheelDone = 0;
    function stepWidth(d){
      var picks = pickedShapes().filter(function(s){ return s.type !== "dot"; });
      var now = textBox ? textBox.thick : picks.length ? (picks[0].type === "text" ? textThick(picks[0]) : lineW(picks[0].size)) : size;
      widthSel.value = String(widthToPos(tenths(tenths(now) + d * 0.1)));
      widthSel.dispatchEvent(new hwin.Event("input"));
    }
    widthSel.addEventListener("keydown", function(e){
      var d = { ArrowRight:1, ArrowUp:1, ArrowLeft:-1, ArrowDown:-1 }[e.key];
      if(!d || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      stepWidth(d);
      widthSel.dispatchEvent(new hwin.Event("change"));
    });
    widthSel.addEventListener("wheel", function(e){
      if(e.ctrlKey || e.metaKey || widthSel.disabled || !e.deltaY) return;
      e.preventDefault();
      e.stopPropagation();
      stepWidth(e.deltaY < 0 ? 1 : -1);
      clearTimeout(wheelDone);
      wheelDone = setTimeout(function(){ if(!done){ widthEdit = false; syncBar(); } }, 500);
    }, { passive:false });
    // 点の大きさ and 縁の太さ by the arrow keys (v1.0.341): their numbers are rounded, so one step of the slider could be the
    // same number again and the slider went back to where it was. A key goes on to the next number.
    function keySteps(sel, toValue){
      sel.addEventListener("keydown", function(e){
        var d = { ArrowRight:1, ArrowUp:1, ArrowLeft:-1, ArrowDown:-1 }[e.key], pos = Number(sel.value), v = toValue(pos);
        if(!d || e.ctrlKey || e.metaKey || e.altKey) return;
        e.preventDefault();
        do { pos += d; } while(pos > Number(sel.min) && pos < Number(sel.max) && toValue(pos) === v);
        if(pos < Number(sel.min) || pos > Number(sel.max)) return;
        sel.value = String(pos);
        sel.dispatchEvent(new hwin.Event("input"));
        sel.dispatchEvent(new hwin.Event("change"));
      });
    }
    keySteps(dotSel, posToDot);
    keySteps(edgeWSel, posToEdgeW);
    // Let go (or a key press): the move is done. Typing goes on in the text box.
    widthSel.addEventListener("change", function(){
      widthEdit = false;
      syncBar();
      if(textBox){ textBox.el.focus(); }
    });

    // 点の大きさ: the slider changes, as it moves, the picked dots, and the next dot's size (remembered for next
    // time). A size set on a picked dot carries on to the next dots too (v1.0.76; before, only the picked dots changed).
    dotSel.addEventListener("input", function(){
      var v = posToDot(Number(dotSel.value));
      dotVal.textContent = String(v);
      dotSize = v;
      rememberDotSize(v);
      var dots = pickedShapes().filter(function(s){ return s.type === "dot"; });
      if(dots.length){
        if(!dotEdit){ snapshot(); dotEdit = true; }
        dots.forEach(function(s){ s.dotSize = v; });
        draw();
      }
    });
    dotSel.addEventListener("change", function(){ dotEdit = false; syncBar(); });

    // 縁 (v1.0.89): f turns an edge setting { on, color, alpha } into the new one. It changes the text being
    // typed (new text: the next texts' too), or the picked texts and shapes (v1.0.150; the one just drawn: the
    // next ones' too), or else the next text's (with 文字) or shape's. Settings for the next ones are remembered.
    function changeEdge(f, sliding){
      var forText = function(isText){ return isText ? nextEdge : nextShapeEdge; };
      var fill = function(x, isText){ var n = forText(isText); return { on:x.on, color:x.color || n.color, alpha:x.alpha || n.alpha, w:x.w || n.w || 1 }; };
      var setNext = function(x, isText){
        if(isText){ nextEdge = x; rememberEdge(EDGE_KEY, x); } else { nextShapeEdge = x; rememberEdge(SHAPE_EDGE_KEY, x); }
      };
      if(textBox){
        var part = boxPart(), fx = textBox.fx, k;
        if(part){
          // v1.0.289: only the letters chosen get it. An old text's edge rule is written out first, so its other letters keep their look.
          if(textBox.edge === undefined){ textBox.edge = edgeValue(edgeSetting(undefined, textBox.color)); }
          for(k = part[0]; k < part[1]; k++){
            var lv = edgeValue(f(fill(edgeSetting(boxLetter(textBox, k).e, textBox.color), true)));
            fx[k] = fxWith(fx[k], "e", sameEdge(lv, textBox.edge) ? undefined : lv);
          }
        } else {
          var nb = f(fill(edgeSetting(textBox.edge, textBox.color), true));
          textBox.edge = edgeValue(nb);
          for(k = 0; k < fx.length; k++){ fx[k] = fxWith(fx[k], "e", undefined); }   // the whole text: one edge again
          if(!textBox.orig){ setNext(nb, true); }
        }
        textBox.fit();
        if(!sliding){ textBox.el.focus(); }
        syncBar();
        return;
      }
      var picks = pickedShapes();
      if(picks.length){
        if(!sliding){ snapshot(); } else if(!edgeEdit){ snapshot(); edgeEdit = true; }
        picks.forEach(function(s){
          var v = edgeValue(f(fill(shapeEdgeSetting(s), s.type === "text")));
          if(v || s.type === "text"){ s.edge = v; } else { delete s.edge; }
          if(s.type === "text"){ mapMarks(s, function(m){ return fxWith(m, "e", undefined); }); }   // v1.0.289: one edge again
        });
        if(isAutoPick()){ setNext(f(fill(shapeEdgeSetting(picks[0]), picks[0].type === "text")), picks[0].type === "text"); }
        draw();
        if(!sliding){ syncBar(); }
        return;
      }
      setNext(f(forText(tool === "text")), tool === "text");
      if(poly){ withEdge(poly); draw(); }   // a polyline being built takes it too
      if(!sliding){ syncBar(); }
    }
    // 縁 (v1.0.282: one button) is lit while on. Its colours and sliders hid while it was off (v1.0.160, v1.0.162)
    // until v1.0.283 (the owner): .edge-off is still set but no longer hides anything.
    function showEdgeOn(on){
      edgeOnBtn.classList.toggle("on", on);
      edgeGroup.classList.toggle("edge-off", !on);
    }
    // 濃さ: shown only while the edge is on (v1.0.162), so it no longer turns it on by itself.
    edgeSel.addEventListener("input", function(){
      var a = Number(edgeSel.value) / 100;
      edgeVal.textContent = edgeSel.value + "%";
      changeEdge(function(x){ return Object.assign({}, x, { alpha:a }); }, true);
    });
    edgeSel.addEventListener("change", function(){
      edgeEdit = false;
      syncBar();
      if(textBox){ textBox.el.focus(); }
    });
    // 縁の太さ (v1.0.151): like 濃さ, shown only while the edge is on (v1.0.162).
    edgeWSel.addEventListener("input", function(){
      var w = posToEdgeW(Number(edgeWSel.value));
      edgeWVal.textContent = "×" + w.toFixed(1);
      changeEdge(function(x){ return Object.assign({}, x, { w:w }); }, true);
    });
    edgeWSel.addEventListener("change", function(){
      edgeEdit = false;
      syncBar();
      if(textBox){ textBox.el.focus(); }
    });

    var done = false;
    var askResolve = null;   // the 保存しますか？ question over the picture, while it is shown
    function close(result, keepWindow){
      if(done) return;
      done = true;
      if(askResolve){ askResolve("stay"); }
      hwin.removeEventListener("resize", fit);
      hwin.removeEventListener("blur", closeMenu);
      doc.removeEventListener("pointerdown", underMenuAway, true);
      closeUnderMenu();
      doc.removeEventListener("pointerdown", menuAway, true);
      doc.removeEventListener("keydown", onKey, true);
      doc.removeEventListener("keydown", onShift);
      doc.removeEventListener("keyup", onShift);
      doc.removeEventListener("keyup", onKeyUp, true);
      hwin.removeEventListener("blur", onPanBlur);
      if(ro){ ro.disconnect(); }
      if(barRo){ barRo.disconnect(); }
      if(inline){
        // The press that finished it is still being swallowed for a moment (onOutside checks swallowUntil, not done).
        var later = Math.max(0, swallowUntil - Date.now());
        setTimeout(function(){
          ["pointerdown", "mousedown", "mouseup", "pointerup", "click"].forEach(function(t){ doc.removeEventListener(t, onOutside, true); });
        }, later);
        doc.removeEventListener("scroll", onInlineScroll, true);
        doc.removeEventListener("keydown", onInlineKeyIn, true);
        inlineOpen = false;
        inlineCancel = null;
        inlineChanged = null;
      }
      if(host.popup){
        winState = null;
        if(keepWindow){ root.remove(); }
        else if(!host.popup.closed){ host.popup.close(); }
      } else {
        root.remove();
      }
      resolve(result);
    }
    function changed(){ return JSON.stringify(state) !== initial || !!textBox || !!poly; }
    // ✕ 閉じる: the same as キャンセル, after asking if something was drawn (since the last 反映).
    function askClose(){
      commitPending();
      if(JSON.stringify(state) !== initial && !hwin.confirm("書き込みを反映せずに閉じますか？")) return;
      close(null);
    }
    root.querySelector(".imged-close").addEventListener("click", askClose);
    // 本文の中で描く (v1.0.233): the picture follows the image in the body as the page scrolls, cut off where
    // the bar or the edges of the page's scrolling area cover it.
    var swallowUntil = 0;
    function placeInline(){
      var t = inline.target;
      if(!t.isConnected){ if(!done){ setTimeout(function(){ close(null); }, 0); } return; }
      var r = t.getBoundingClientRect();
      // A tall picture held by max-height (75vh on a narrow screen) is drawn smaller in the middle of its box
      // (object-fit: contain): the stage, and a blank's grips with it, go over what is drawn (bug check 2026-11-13).
      var cw = state.crop.w, ch = state.crop.h;
      if(r.width > 0 && r.height > 0 && cw > 0 && ch > 0){
        var ra = cw / ch, rb = r.width / r.height;
        if(Math.abs(rb - ra) > ra * 0.02){
          var nw = rb > ra ? r.height * ra : r.width, nh = rb > ra ? r.height : r.width / ra;
          var nl = r.left + (r.width - nw) / 2, nt = r.top + (r.height - nh) / 2;
          r = { left: nl, top: nt, width: nw, height: nh, right: nl + nw, bottom: nt + nh };
        }
      }
      stage.style.left = r.left + "px";
      stage.style.top = r.top + "px";
      stage.style.width = Math.max(r.width, 1) + "px";
      stage.style.height = Math.max(r.height, 1) + "px";
      var c = inline.clip ? inline.clip() : null;
      placeBar(r, c);
      // The picture is cut off under the bar only while the bar is in its own place above it: a bar moved by the
      // owner (v1.0.247) lies over the picture instead.
      var top = Math.max(c ? c.top : 0, barPos ? 0 : barEl.getBoundingClientRect().bottom);
      var bottom = c ? c.bottom : hwin.innerHeight, left = c ? c.left : 0, right = c ? c.right : hwin.innerWidth;
      // While the 下敷き is being moved (v1.0.248) its frame may stick out of the paper: the stage then shows all that
      // lies in the page's area, so its grips can still be taken hold of.
      var lo = underMove ? -1e5 : 0;
      stage.style.clipPath = "inset(" + Math.max(lo, top - r.top) + "px " + Math.max(lo, r.right - right) + "px " +
                             Math.max(lo, r.bottom - bottom) + "px " + Math.max(lo, left - r.left) + "px)";
    }
    // The bar (v1.0.234, the owner's choice): its own box just above the picture, moving with it as the page
    // scrolls, and held at the top of the page's area (under the band that stays there) once the picture's top
    // goes above it. Its width is what its two rows need, at most that area's (fitBar).
    // The page's scrolling area (the whole window in the app): the bar may be as wide as that, so its tools keep
    // their size on a wide screen (kept to the text column, they came out at about half size).
    function barRoom(c){
      return c || { top: 0, bottom: hwin.innerHeight, left: 0, right: hwin.innerWidth };
    }
    // 帯を動かす (v1.0.247, the owner): dragged by its grip ⠿ (or a bare part of it), the bar stays where it was put
    // in the window, also while the page scrolls, until the drawing ends; a double click on the grip puts it back
    // above the picture. barPos: its left and top in window pixels, or null for the place above the picture.
    var barPos = null;
    function placeBar(r, c){
      c = barRoom(c);
      var b = barEl.getBoundingClientRect(), gap = 8;
      var left, top;
      if(barPos){
        // At least a part of it stays in the window to take hold of again (also after the window got smaller).
        left = Math.max(60 - b.width, Math.min(barPos.x, hwin.innerWidth - 60));
        top = Math.max(0, Math.min(barPos.y, hwin.innerHeight - 30));
      } else {
        left = Math.max(c.left + gap, Math.min(r.left, c.right - gap - b.width));
        top = Math.max(c.top + 4, r.top - b.height - gap);
      }
      // left and top of a zoomed bar (fitBar) are zoomed with it
      var z = parseFloat(barEl.style.zoom) || 1;
      barEl.style.left = Math.round(left / z) + "px";
      barEl.style.top = Math.round(top / z) + "px";
    }
    function onInlineScroll(){ if(!done){ placeInline(); } }
    // A press anywhere outside finishes the drawing; that press does nothing else (it could be 保存 or another
    // record, which must not run before the drawing is in).
    function onOutside(e){
      if(swallowUntil > Date.now() && (e.type === "click" || e.type === "mousedown" || e.type === "mouseup" || e.type === "pointerup")){
        e.preventDefault(); e.stopPropagation(); return;
      }
      if(done) return;
      if(e.type !== "pointerdown" || root.contains(e.target)) return;
      e.preventDefault();
      e.stopPropagation();
      swallowUntil = Date.now() + 600;
      doApply().catch(function(){});
    }
    function onInlineWheel(e){
      if(e.ctrlKey || e.metaKey || !inline.scroller) return;
      e.preventDefault();
      var k = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1;
      inline.scroller.scrollBy(e.deltaX * k, e.deltaY * k);
    }
    // Keys typed while drawing are the drawing's (the app's own shortcuts and the body do not see them).
    function onInlineKeyOut(e){ e.stopPropagation(); }
    // The body can keep the focus (the canvas takes none, and its pointerdown is prevented): a key pressed
    // there must not write into the body. Runs after onKey, which has already done what the key means here.
    function onInlineKeyIn(e){
      if(done || root.contains(e.target)) return;
      e.preventDefault();
      e.stopPropagation();
    }
    function dropBodyFocus(){
      var a = doc.activeElement;
      if(a && a !== doc.body && !root.contains(a) && a.blur){ a.blur(); }
      // The caret left in the body would still take text put in without a key press (pasting, the IME).
      var sel = hwin.getSelection && hwin.getSelection();
      if(sel && sel.rangeCount && !root.contains(sel.anchorNode)){ sel.removeAllRanges(); }
    }
    if(inline){
      root.querySelector(".imged-close:not(.imged-quit)").addEventListener("click", function(){ doApply().catch(function(){}); });
      ["pointerdown", "mousedown", "mouseup", "pointerup", "click"].forEach(function(t){ doc.addEventListener(t, onOutside, true); });
      doc.addEventListener("scroll", onInlineScroll, true);
      stage.addEventListener("wheel", onInlineWheel, { passive: false });
      root.addEventListener("keydown", onInlineKeyOut);
      stage.addEventListener("pointerdown", dropBodyFocus, true);
      dropBodyFocus();
      inlineCancel = function(){ close(null); };
      inlineChanged = changed;
    }
    // The separate window's own ✕: the same question; closing it otherwise counts as キャンセル.
    var ro = null, barRo = null;
    if(host.popup){
      winState = {
        w: host.popup, key: opts.key || null, cancel: function(){ close(null); }, changed: changed,
        apply: doApply, ask: askSwitch, release: function(){ close(null, true); }, status: setStatus
      };
      hwin.addEventListener("beforeunload", function(e){
        if(done || !changed()) return;
        e.preventDefault();
        e.returnValue = "";
        setTimeout(function(){
          if(!done && hwin.confirm("書き込みを反映せずに閉じますか？")){ close(null); }
        }, 0);
      });
      hwin.addEventListener("pagehide", function(){ close(null); });
    }
    // Fit the picture whenever the stage changes size: in the separate window the style sheets load after
    // the editor is built and the window can be resized or maximised on another display; everywhere the bar
    // gets lower or taller when トリミング hides or shows its boxes (v1.0.158: the web version had only the
    // window's resize, so after トリミング the picture stayed too tall and its bottom was cut off at 100%).
    if(hwin.ResizeObserver){ ro = new hwin.ResizeObserver(fit); ro.observe(stage); }
    // The two rows of the bar (v1.0.170): shrink the whole bar (CSS zoom) until its wider row fits beside ✕ 閉じる.
    // Measured as if 縁 were あり and nothing were hidden by トリミング, so the bar keeps one size while it is open
    // instead of growing and shrinking under the pointer. Again whenever the window (root) changes size; in the
    // separate window that is also when the style sheets have loaded.
    var barEl = root.querySelector(".imged-bar"), flowEl = root.querySelector(".imged-flow");
    // 帯を動かす (v1.0.247): see barPos at placeBar.
    function onBarDown(e){
      if(e.button !== 0 || done) return;
      var t = e.target;
      var grip = t.closest && t.closest(".imged-bar-move");
      // the grip, or a bare part of the bar (its edge, the gaps between the boxes, a box's title)
      if(!grip && !(t === barEl || t.classList.contains("imged-flow") || t.classList.contains("imged-sec-title"))) return;
      e.preventDefault();   // a text being typed keeps its box
      var b = barEl.getBoundingClientRect();
      var drag = { id: e.pointerId, dx: e.clientX - b.left, dy: e.clientY - b.top, x0: e.clientX, y0: e.clientY, moved: false };
      function move(ev){
        if(ev.pointerId !== drag.id) return;
        if(!drag.moved){
          if(Math.abs(ev.clientX - drag.x0) + Math.abs(ev.clientY - drag.y0) < 3) return;
          // Taken hold of only once it moves: a capture from the press would send the double click to the bar, not the grip.
          try { barEl.setPointerCapture(ev.pointerId); } catch(err){}
          drag.moved = true;
          barEl.classList.add("moving");
        }
        barPos = { x: ev.clientX - drag.dx, y: ev.clientY - drag.dy };
        if(!done){ placeInline(); }
      }
      function up(ev){
        if(ev.pointerId !== drag.id) return;
        doc.removeEventListener("pointermove", move, true);
        doc.removeEventListener("pointerup", up, true);
        doc.removeEventListener("pointercancel", up, true);
        barEl.classList.remove("moving");
      }
      // On the whole page: a quick first move can leave the bar before it is taken hold of.
      doc.addEventListener("pointermove", move, true);
      doc.addEventListener("pointerup", up, true);
      doc.addEventListener("pointercancel", up, true);
    }
    if(inline){
      barEl.addEventListener("pointerdown", onBarDown);
      root.querySelector(".imged-bar-move").addEventListener("dblclick", function(){
        barPos = null;
        if(!done){ placeInline(); }
      });
    }
    function fitBar(){
      barEl.style.zoom = "";
      // In the body (v1.0.234) the bar is a box of its own: measured at the width of the page's area.
      var area = inline ? barRoom(inline.clip ? inline.clip() : null) : null;
      var areaW = area ? Math.max(200, area.right - area.left - 16) : 0;
      if(inline){ barEl.style.width = areaW + "px"; }
      fitBarRows();
      if(inline && !done){ placeInline(); }
    }
    function fitBarRows(){
      var inlineW = inline ? parseFloat(barEl.style.width) : 0;
      if(hwin.matchMedia && hwin.matchMedia("(max-width: 760px)").matches) return;   // a phone wraps it
      var hiddenEls = Array.prototype.slice.call(barEl.querySelectorAll("[hidden]"));
      hiddenEls.forEach(function(el){ el.hidden = false; });
      var offEl = barEl.querySelector(".edge-off");
      if(offEl) offEl.classList.remove("edge-off");
      var rows = [0, 0], gap = 8;
      Array.prototype.forEach.call(flowEl.children, function(el){
        var m = /imged-o(\d+)/.exec(el.className);
        var bw = el.getBoundingClientRect().width;
        // imged-o1..o5 are the first row, o7 and o8 the second (.imged-rowbreak is order 6). v1.0.243: this said
        // o1..o4 after v1.0.242 moved 縁 (o5) up, so the first row was measured short: it wrapped into a third row,
        // and 縁 jumped between the rows (and the picture shrank and grew) as its colours showed and hid.
        // o10 (下敷き, v1.0.248) is on the second row too since v1.0.253 (a third row of its own before).
        if(m && bw) rows[Number(m[1]) <= 5 ? 0 : 1] += bw + gap;
      });
      // The padding shrinks with the rest, so the whole width is what must fit. 2% spare: the letters of a
      // shrunk bar come out a little wider than at full size (about 0.6% at 0.8), and a row must not wrap.
      var cs = hwin.getComputedStyle(barEl);
      var room = barEl.getBoundingClientRect().width;
      var closeW = 0;   // ✕ 閉じる (in the body: やめる and ✓ 描き終わる)
      // and the bar's grip in the body (v1.0.247)
      Array.prototype.forEach.call(barEl.querySelectorAll(".imged-close, .imged-apply, .imged-bar-move"), function(el){
        var cw = el.getBoundingClientRect().width;
        if(cw){ closeW += cw + gap; }
      });
      var need = (Math.max(rows[0], rows[1]) - gap + closeW +
                  parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight)) * 1.02;
      if(offEl) offEl.classList.add("edge-off");
      hiddenEls.forEach(function(el){ el.hidden = true; });
      if(need > room && room > 0){
        var z = Math.floor(room / need * 1000) / 1000;
        barEl.style.zoom = String(z);
        // A width set on the bar is zoomed with it: the zoomed bar still fills the area.
        if(inline){ barEl.style.width = Math.floor(inlineW / z) + "px"; }
      } else if(inline && need > 0){
        barEl.style.width = Math.ceil(need) + "px";   // no wider than its rows
      }
    }
    if(hwin.ResizeObserver){ barRo = new hwin.ResizeObserver(fitBar); barRo.observe(root); }
    function isEmpty(){
      return !state.shapes.length && state.crop.x === 0 && state.crop.y === 0 && state.crop.w === W && state.crop.h === H;
    }
    saveBtn.addEventListener("click", function(){ doApply().catch(function(){}); });
    root.querySelector('[data-act="reset"]').addEventListener("click", function(){
      commitPending();
      if(isEmpty()) return;   // nothing to take away: not a step of its own (it threw away what ↷ would bring back)
      snapshot(); selection = []; state.shapes = []; state.crop = Object.assign({}, full); draw(); syncBar();
    });
    root.querySelector(".imged-foot").addEventListener("click", function(e){
      var b = e.target.closest("button");
      if(!b) return;
      var act = b.getAttribute("data-act");
      if(act === "cancel"){ if(keepOpen){ askClose(); } else { close(null); } return; }
      if(act === "save"){ doApply().catch(function(){}); }
    });
    // What 書き込みを反映 does. Resolves once applied (or when there is nothing to apply); rejects when it
    // could not be applied.
    function doApply(){
      commitPending();
      if(applying) return Promise.reject();
      if(JSON.stringify(state) === initial){
        if(keepOpen){ setStatus("反映していない書き込みはありません"); } else { close(null); }
        return Promise.resolve();
      }
      // A blank of another size than its original (v1.0.234): app.js makes a new white original of this size.
      var paper = paperMode && (W !== origW || H !== origH) ? { w:W, h:H } : null;
      var under = underResult();
      // Taken now, with the picture (v1.0.341): making the PNG of a large one takes a moment, and what was drawn meanwhile
      // counted as applied, so closing the window lost it without a question. A second press in that moment sent the
      // picture twice.
      var applied = JSON.stringify(state);
      if(keepOpen){
        applying = true;
        saveBtn.disabled = true;
        setStatus("反映しています…");
      }
      if(isEmpty()){ return finish({ empty:true, paper:paper, under:under }, applied); }
      var crop = JSON.parse(JSON.stringify(state.crop)), shapes = JSON.parse(JSON.stringify(state.shapes));
      return new Promise(function(resolveBlob, rejectBlob){
        var out = doc.createElement("canvas");
        out.width = state.crop.w;
        out.height = state.crop.h;
        paint(out.getContext("2d"), img, state.crop, state.shapes, null);
        out.toBlob(function(blob){ if(blob){ resolveBlob(blob); } else { rejectBlob(new Error("画像を作れませんでした")); } }, "image/png");
      }).then(function(blob){
        return finish({ empty:false, crop:crop, shapes:shapes, blob:blob, paper:paper, under:under }, applied);
      }, function(err){
        applying = false;
        saveBtn.disabled = false;
        if(!done){ setStatus("反映できませんでした"); }
        throw err;
      });
    }
    // Over the picture: another picture was chosen while this one has drawing not yet applied.
    function askSwitch(){
      commitPending();
      if(askResolve){ askResolve("stay"); }   // asked again meanwhile: only the latest choice counts
      return new Promise(function(resolveAsk){
        var ov = doc.createElement("div");
        ov.className = "imged-ask";
        ov.innerHTML =
          '<div class="imged-ask-box">' +
            '<p class="imged-ask-title">前の画像の書き込みを保存しますか？</p>' +
            '<p class="imged-ask-sub">この画像には、まだ反映していない書き込みがあります。次の画像に切り替える前に、どうしますか？</p>' +
            '<div class="imged-ask-btns">' +
              '<button type="button" class="btn btn-primary btn-small" data-ans="apply">保存して次の画像へ</button>' +
              '<button type="button" class="btn btn-ghost btn-small" data-ans="discard">保存しないで次の画像へ</button>' +
              '<button type="button" class="btn btn-ghost btn-small" data-ans="stay">戻る（この画像を続ける）</button>' +
            '</div>' +
          '</div>';
        root.appendChild(ov);
        askResolve = function(ans){ askResolve = null; ov.remove(); resolveAsk(ans); };
        ov.addEventListener("click", function(e){
          var b = e.target.closest("button");
          if(b && askResolve){ askResolve(b.getAttribute("data-ans")); }
        });
      });
    }
    function setStatus(text){ statusEl.textContent = text; }
    // Overlay / no onApply: 反映 closes. keepOpen: hand it over and stay open; what was applied
    // becomes the new starting point, so closing afterwards asks only about later drawing.
    // applied: the drawing (JSON) the result was made of.
    function finish(result, applied){
      if(!keepOpen){ close(result); return Promise.resolve(); }
      return Promise.resolve().then(function(){ return opts.onApply(result); }).then(function(){
        applying = false;
        saveBtn.disabled = false;
        if(done) return;
        initial = applied;
        setStatus(JSON.stringify(state) === applied ? "反映しました（続けて書き込めます）" : "反映しました（その後の書き込みはまだ反映していません）");
      }, function(err){
        applying = false;
        saveBtn.disabled = false;
        if(!done){ setStatus("反映できませんでした"); }
        throw err;
      });
    }

    function onKey(e){
      // 下敷き's picture list is over the editor (app.js pickPastImages): the keys are its own (v1.0.330; Esc closed
      // the whole editor before).
      if(doc.querySelector(".past-over-editor")) return;
      // 「前の画像の書き込みを保存しますか？」 is over the picture (v1.0.341): Esc is 戻る, and no key changes the drawing behind it.
      if(askResolve){
        if(e.key === "Escape"){ e.preventDefault(); askResolve("stay"); }
        return;
      }
      if(menu && e.key === "Escape"){ e.preventDefault(); closeMenu(); return; }
      closeMenu();
      if(textBox) return;
      // Letters typed with no text box open go nowhere (with the Japanese IME, into a window at the screen's top
      // left): say how text is written (v1.0.247). Not for the bar's own fields.
      if(typedLetter(e) && !(root.contains(e.target) && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName))){
        showTip("文字を書くには、帯の「A」を押してから、書きたい所を押して打ってください");
      }
      // 拡大・縮小 (v1.0.157): Ctrl+＋ (also = and ; , which are ＋ without Shift on US / Japanese keyboards), Ctrl+－, Ctrl+0
      if((e.ctrlKey || e.metaKey) && !e.altKey){
        if(e.key === "+" || e.key === "=" || e.key === ";"){ e.preventDefault(); stepZoom(1); return; }
        if(e.key === "-" || e.key === "_"){ e.preventDefault(); stepZoom(-1); return; }
        if(e.key === "0"){ e.preventDefault(); setZoom(1); return; }
      }
      // Space held: a drag moves the zoomed picture (not on the font list, where Space opens it)
      if(e.key === " " && !e.ctrlKey && !e.metaKey && !e.altKey && e.target !== fontSel && e.target !== numSel && e.target !== dashSel && e.target !== headSel){
        e.preventDefault();
        if(!spaceDown){ spaceDown = true; panCursor(); }
        return;
      }
      if(poly){
        if(e.key === "Enter"){ e.preventDefault(); finishPoly(false); return; }
        if(e.key === "Escape"){ e.preventDefault(); poly = null; polyHover = null; lastClick = null; draw(); syncBar(); return; }
        if(((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") || e.key === "Backspace"){
          e.preventDefault();
          popPoint();
          return;
        }
        // 1つ進む waits until the polyline is finished (its Ctrl+Z takes back points, not steps)
        if((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y"){ e.preventDefault(); return; }
      }
      var picks = pickedShapes();
      // 重なり順 (v1.0.120): Ctrl+] 前面へ, Ctrl+[ 背面へ, with Shift 最前面へ / 最背面へ ("}" "{" with Shift on most keyboards)
      if((e.ctrlKey || e.metaKey) && !e.altKey && picks.length){
        var ord = { "]":"forward", "[":"backward", "}":"front", "{":"back" }[e.key];
        if(ord && e.shiftKey && ord === "forward"){ ord = "front"; }
        if(ord && e.shiftKey && ord === "backward"){ ord = "back"; }
        if(ord){ e.preventDefault(); reorder(ord); return; }
        // 一体化 (v1.0.137): Ctrl+G, and with Shift 一体化を解除
        if(e.key.toLowerCase() === "g"){ e.preventDefault(); setGroup(!e.shiftKey); return; }
      }
      if((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey){
        var k = e.key.toLowerCase();
        // 太字 / 下線, as the B and U buttons' titles say (v1.0.341: only in the box being typed in before)
        if(k === "b" || k === "u"){
          var fmt = k === "b" ? boldBtn : underBtn;
          e.preventDefault();
          if(!fmt.disabled && !poly){ fmt.click(); }
          return;
        }
        if(k === "c" && picks.length){ e.preventDefault(); copySelected(); return; }
        if(k === "v" && clip && tool !== "crop"){ e.preventDefault(); pasteClip(); return; }
        // Ctrl+A (v1.0.80): pick every shape.
        if(k === "a" && tool !== "crop" && !poly && state.shapes.length){
          e.preventDefault();
          selectAll();
          return;
        }
      }
      // On the bar's lists and sliders the arrow keys are theirs. Delete, Esc and Enter mean the picked shapes there too
      // (v1.0.341): after the 太さ slider was moved, Delete did nothing and Esc asked to close the whole window.
      if(picks.length){
        var onField = root.contains(e.target) && /^(INPUT|SELECT)$/.test(e.target.tagName);
        if(e.key === "Delete" || e.key === "Backspace"){
          e.preventDefault();
          snapshot();
          state.shapes = state.shapes.filter(function(s, i){ return !isPicked(i); });
          selection = [];
          hover = autoIdx = -1;
          draw(); syncBar();
          return;
        }
        var dir = { ArrowLeft:[-1,0], ArrowRight:[1,0], ArrowUp:[0,-1], ArrowDown:[0,1] }[e.key];
        if(dir && !onField){
          e.preventDefault();
          // One screen pixel per press (ten with Shift); a run of presses is one undo step.
          var step = (e.shiftKey ? 10 : 1) * cvW / Math.max(canvas.getBoundingClientRect().width, 1);
          var now = Date.now();
          if(now - lastNudge > 800 || nudged !== selection.join()){ snapshot(); }
          lastNudge = now;
          nudged = selection.join();
          picks.forEach(function(s){ moveShape(s, dir[0] * step, dir[1] * step); });
          keepInView(picks);
          draw();
          return;
        }
        // Enter (v1.0.79) lets go too: the way to finish the thing just drawn and picked.
        if(e.key === "Escape" || e.key === "Enter"){ e.preventDefault(); select(-1); draw(); syncBar(); return; }
      }
      // Ctrl+Y and Ctrl+Shift+Z: 1つ進む (v1.0.253)
      if((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === "y" || (e.key.toLowerCase() === "z" && e.shiftKey))){
        e.preventDefault();
        redoStep();
      } else if((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z"){
        e.preventDefault();
        undoStep();
      } else if(e.key === "Escape"){
        e.preventDefault();
        if(inline){ doApply().catch(function(){}); } else { askClose(); }
      }
    }
    doc.addEventListener("keydown", onKey, true);
    if(inline){ doc.addEventListener("keydown", onInlineKeyIn, true); }
    hwin.addEventListener("resize", fit);

    syncBar();
    draw();
    fit();
    if(host.popup){ try { hwin.focus(); } catch(e){} }
  }

  // 本文で白紙の大きさを変える (v1.0.251, the owner): the grips on a blank chosen in the body (rich-editor.js) change
  // its size outside this editor. p = { width, height (its untouched original), crop, shapes, mmPerPx }.
  // What is drawn is taken onto a sheet of the trimmed size (as paperMode does), its top left staying put.
  function paperSheet(p){
    var c = p.crop || { x:0, y:0, w:p.width, h:p.height };
    var shapes = (p.shapes || []).map(function(s){ return JSON.parse(JSON.stringify(s)); });
    if(c.x || c.y){ shapes.forEach(function(s){ moveShape(s, -c.x, -c.y); }); }
    return { shapes: shapes, w: Math.max(1, Math.round(c.w)), h: Math.max(1, Math.round(c.h)), u: unitFor(p.width, p.height) };
  }
  // The sizes the grips allow, in the blank's pixels: as paperLimits in the editor (15 × 10mm and what is drawn
  // plus 1.5mm at least, at most the text column's width and 240mm).
  function paperBounds(p){
    var sh = paperSheet(p), mm = p.mmPerPx, room = 1.5 / mm;
    var ctx = document.createElement("canvas").getContext("2d");
    var lo = { w: Math.round(15 / mm), h: Math.round(10 / mm) };
    sh.shapes.forEach(function(s){
      var b = shapeBox(ctx, s, sh.u);
      var e = s.type !== "text" && s.edge ? shapeEdgeW(s, sh.u) : 0;
      var pad = (noLine(s) ? 0 : lineW(s.size) * sh.u / 2) + e + room;
      lo.w = Math.max(lo.w, Math.ceil(b.x + b.w + pad));
      lo.h = Math.max(lo.h, Math.ceil(b.y + b.h + pad));
    });
    var hi = { w: Math.max(sh.w, Math.floor(PAPER_W_MM / mm)), h: Math.max(sh.h, Math.floor(PAPER_H_MM / mm)) };
    return { w: sh.w, h: sh.h, lo: { w: Math.min(lo.w, hi.w), h: Math.min(lo.h, hi.h) }, hi: hi };
  }
  // The blank at w × h: { shapes (on the new sheet, sizes kept in look), blob (null when nothing is drawn) }.
  function paperResize(p, w, h){
    var sh = paperSheet(p), f = sh.u / unitFor(w, h);
    if(f !== 1){ sh.shapes.forEach(function(s){ scaleSizes(s, f); }); }
    if(!sh.shapes.length){ return Promise.resolve({ shapes: [], blob: null }); }
    var out = document.createElement("canvas");
    out.width = w;
    out.height = h;
    paint(out.getContext("2d"), whiteSheet(document, w, h), null, sh.shapes, null);
    return new Promise(function(resolve, reject){
      out.toBlob(function(blob){ if(blob){ resolve({ shapes: sh.shapes, blob: blob }); } else { reject(new Error("画像を作れませんでした")); } }, "image/png");
    });
  }

  window.ImageEditor = { open: open, isOpen: isOpen, hasUnapplied: hasUnapplied, closeWindow: closeWindow, notify: notify,
                         drawingInline: function(){ return inlineOpen; },
                         paperBounds: paperBounds, paperResize: paperResize };
})();
