// The body editor: the text is written straight into a page that looks like
// the finished record, and placed images are shown as they will appear.
// It still reads and writes the same plain body text as before
// (paragraph lines, "# 見出し", "- 箇条書き", **太字**, <u>下線</u> (v1.0.110), text size and colour as
// <span style="color:#E53935; font-size:14pt">…</span> (v1.0.49), and image lines such as
// "[画像1 小 左回り込み]"), so older records open unchanged and the viewer,
// print and export code keep working on that text.
//
//   var ed = RichEditor.create(element, {
//     body, escapeHtml, inlineMd,
//     markers: { isLine(line), parse(line) → [{ref,size,align}], text(ref,size,align) },
//     hasRef(ref), imageUrl(ref) → Promise<url|null>, onChange(), onHistory()
//   });
//   ed.getBody(), ed.insertImage(ref), ed.removeRef(ref), ed.refs(), ed.refreshImages()
//   ed.insertVideo({id,start})   (v1.0.171, with opts.video: a YouTube video on a line of its own)
//   ed.insertRule()   (v1.0.194, with opts.rule: a 区切り線 below the line the caret is on)
//   ed.insertVideo({pdf:true,ref}), ed.refreshVideos(fn(v)), ed.removeVideos(fn(v))   (v1.0.205: a PDF in the body
//     is a video row with v.pdf; opts.video handles both kinds)
//   ed.undo(), ed.redo(), ed.canUndo(), ed.canRedo()   (v1.0.78; onHistory() tells when these change)
//   opts.extra { get, same, set } + ed.recordStep()   (v1.0.215: the page's own state undone with the body)
//   ed.forEachPiece(fn(i, n)), ed.pieceCount()   (v1.0.179: Ctrl + drag chooses several pieces of text;
//     opts.onFormatKey("b"|"u") gets Ctrl+B / Ctrl+U while there are several, opts.keepMulti is a selector
//     of the format tools whose presses keep them)
(function(){
  "use strict";

  var SIZES = ["小", "中", "大"];
  // The size an image or video gets when it is first put in the text (v1.0.181; 中 before).
  // A marker without a size still reads as 中, so older records look the same.
  var NEW_SIZE = "小";
  var ALIGNS = ["左寄せ", "中央", "右寄せ", "右回り込み", "左回り込み"];
  // What the buttons say (the owner's wording): where the text goes. The saved words stay the same.
  var ALIGN_LABEL = { "左回り込み": "右文章", "右回り込み": "左文章" };
  var ALIGN_TITLE = {
    "左回り込み": "画像を左に置き、あとの文章を右側に流します（点線の枠が画像の横に入る範囲）",
    "右回り込み": "画像を右に置き、あとの文章を左側に流します（点線の枠が画像の横に入る範囲）"
  };
  var SIZE_CLASS = { "大":"l", "中":"m", "小":"s" };
  var ALIGN_CLASS = { "左寄せ":"al-l", "右寄せ":"al-r", "左回り込み":"float fl-l", "右回り込み":"float fl-r" };
  var DRAG_ROW = "application/x-nisshi-row";
  var DRAG_REF = "application/x-nisshi-ref";
  // 区切り線 (v1.0.194): the choices, and what the next one gets (the last one chosen, while the app runs).
  var RULE_STYLES = ["実線", "破線", "点線"];
  var RULE_WIDTHS = ["細い", "ふつう", "太い"];
  var lastRule = { style: "実線", width: "細い", color: "" };

  function create(root, opts){
    var M = opts.markers;
    // opts.paper (v1.0.90): the editor is the body of an A4 sheet (app.js renderEditor) and takes the
    // printed look (class "body" under .paper, PRINT_CSS) instead of the screen-sized 「読みやすく」 one.
    if(opts.paper){ root.classList.add("rich-editor", "body", "on-paper"); }
    else { root.classList.add("rich-editor", "view-body"); }
    root.setAttribute("contenteditable", "true");
    root.setAttribute("spellcheck", "false");
    try{ document.execCommand("defaultParagraphSeparator", false, "p"); } catch(e){}

    var lastRange = null;      // where the caret was when the editor last had it
    var selected = null;       // the image row chosen for the toolbar
    var dragRow = null;
    var dragFig = null;        // the image grabbed in dragRow (v1.0.184); none when a video or the row's gap was grabbed
    var toolbar = null;

    /* ---------- image rows ---------- */
    function itemsOf(row){
      return Array.prototype.map.call(row.querySelectorAll("figure[data-ref]"), function(f){
        return { ref: Number(f.getAttribute("data-ref")), size: f.getAttribute("data-size") || "中", align: f.getAttribute("data-align") || "" };
      });
    }
    // The same classes the viewer and print use, so the editor shows the real result.
    function buildRow(items){
      var align = (items.filter(function(it){ return it.align; })[0] || {}).align || "";
      var cls = ALIGN_CLASS[align] || "";
      var floating = /float/.test(cls);
      var row = document.createElement("div");
      row.className = "inline-row ed-row" + (items.length > 1 ? " multi" : "") + (cls ? " " + cls : "") +
                      (floating ? " sz-" + (SIZE_CLASS[items[0].size] || "m") : "");
      row.setAttribute("contenteditable", "false");
      row.setAttribute("draggable", "true");
      items.forEach(function(it){
        var fig = document.createElement("figure");
        fig.className = "inline-fig" + (floating ? "" : " sz-" + (SIZE_CLASS[it.size] || "m"));
        fig.setAttribute("data-ref", String(it.ref));
        fig.setAttribute("data-size", it.size || "中");
        fig.setAttribute("data-align", it.align === "中央" ? "" : (it.align || ""));
        // Each image drags on its own (v1.0.184), so one of several side by side can be moved or swapped.
        fig.setAttribute("draggable", "true");
        var img = document.createElement("img");
        img.alt = "画像" + it.ref;
        img.draggable = false;
        fig.appendChild(img);
        row.appendChild(fig);
        loadImage(fig);
      });
      return row;
    }
    // A blank (白紙, v1.0.133) keeps its own width whatever its size, as in the viewer (app.js paperPct).
    // forced (v1.0.234): the width a blank's frame is being dragged to, before the draft has it.
    function paperWidth(fig, forced){
      var pct = forced > 0 ? forced : opts.paperPct ? opts.paperPct(Number(fig.getAttribute("data-ref"))) : 0;
      // White on the white sheet: a faint frame shows where it is while writing (v1.0.233; not in print).
      fig.classList.toggle("paper-fig", !!pct);
      var row = fig.parentNode;
      if(row && row.classList.contains("float")){
        if(row.querySelector("figure[data-ref]") !== fig) return;
        row.style.width = pct ? pct + "%" : "";
        row.classList.toggle("paper", !!pct);
        if(pct){ row.style.setProperty("--paper-rest", opts.paperRest(pct) + "%"); } else { row.style.removeProperty("--paper-rest"); }
      } else {
        fig.style.flex = pct ? "0 1 " + pct + "%" : "";
        fig.style.width = pct ? pct + "%" : "";
      }
    }
    function loadImage(fig){
      paperWidth(fig);
      var img = fig.querySelector("img"), ref = Number(fig.getAttribute("data-ref"));
      img.style.aspectRatio = "";   // set while a blank's frame was dragged (previewPaper)
      // Its room is kept from the start (v1.0.176): the stored width and height give the box its shape before the
      // picture is decrypted and drawn. Without them a row was one line high until then and grew as each image came,
      // so in a long record the line under an image moved down just as it was clicked and the image took the click.
      var size = opts.imageSize ? opts.imageSize(ref) : null;
      function noRoom(){ img.removeAttribute("width"); img.removeAttribute("height"); }
      if(size && size.width > 0 && size.height > 0){ img.width = size.width; img.height = size.height; } else { noRoom(); }
      if(paperFig === fig){ placeToolbar(); }
      img.onload = function(){ if(paperFig === fig){ placeToolbar(); } };   // 白紙のつまみ follow its new size (v1.0.251)
      opts.imageUrl(ref).then(function(url){
        if(url){ img.src = url; fig.classList.remove("missing"); } else { noRoom(); fig.classList.add("missing"); }
      }, function(){ noRoom(); fig.classList.add("missing"); });
    }
    function rowText(row){
      if(isVideo(row)){ return V.text(videoOf(row)); }
      if(isRule(row)){ return R.text(ruleOf(row)); }
      return itemsOf(row).map(function(it){ return M.text(it.ref, it.size, it.align); }).join("");
    }
    function isRow(node){ return node && node.nodeType === 1 && node.classList.contains("ed-row"); }

    /* ---------- YouTube の動画 (v1.0.171) ---------- */
    // opts.video: { parse(line) → {id,start,size,align}|null, text(v) → line, inner(v) → the picture's HTML,
    // fromUrl(address) → {id,start}|null, open(v), load(figure) (fills in a saved picture), onInsert(v) }. A video row is an image row without figure[data-ref]:
    // it moves, is chosen and is deleted like one, and is written back as its own line ("[動画 中 https://…]").
    var V = opts.video || null;
    // Since v1.0.173 a video takes every position an image does, 右文章・左文章 included (text beside it).
    var VIDEO_ALIGN_TITLE = {
      "左回り込み": "動画を左に置き、あとの文章を右側に流します（点線の枠が動画の横に入る範囲）",
      "右回り込み": "動画を右に置き、あとの文章を左側に流します（点線の枠が動画の横に入る範囲）"
    };
    function isVideo(node){ return !!V && isRow(node) && node.classList.contains("video-row"); }
    function videoOf(row){
      var f = row.querySelector("figure.video-fig");
      var v = { id: f.getAttribute("data-yt"), start: Number(f.getAttribute("data-start")) || 0,
                size: f.getAttribute("data-size") || "中", align: f.getAttribute("data-align") || "",
                file: f.hasAttribute("data-file") };   // 動画ファイル (v1.0.201)
      if(f.hasAttribute("data-pdf")){ v.pdf = true; v.ref = Number(f.getAttribute("data-pdf")); v.file = false; }   // PDF (v1.0.205)
      return v;
    }
    function isPdfRow(row){ return isVideo(row) && !!row.querySelector("figure.video-fig[data-pdf]"); }
    function buildVideoRow(v){
      var cls = ALIGN_CLASS[v.align] || "";
      var sz = " sz-" + (SIZE_CLASS[v.size] || "m");
      var floating = /float/.test(cls);
      var row = document.createElement("div");
      // A wrapped one is sized on its row, as a wrapped image (buildRow) and the viewer (app.js videoRowHtml).
      row.className = "inline-row ed-row video-row" + (v.pdf ? " pdf-row" : "") + (cls ? " " + cls : "") + (floating ? sz : "");
      row.setAttribute("contenteditable", "false");
      row.setAttribute("draggable", "true");
      var fig = document.createElement("figure");
      fig.className = "inline-fig video-fig" + (floating ? "" : sz);
      fig.setAttribute("data-yt", v.id);
      if(v.file){ fig.setAttribute("data-file", "1"); }
      if(v.pdf){ fig.setAttribute("data-pdf", String(v.ref)); }
      fig.setAttribute("data-start", String(v.start || 0));
      fig.setAttribute("data-size", v.size || "中");
      fig.setAttribute("data-align", v.align === "中央" ? "" : (v.align || ""));
      fig.innerHTML = V.inner(v);
      // A PDF has its own width from its page's shape (v1.0.211, app.js pdfPct), set as a blank's (paperWidth).
      var pct = v.pdf && V.pct ? V.pct(v) : 0;
      if(pct && floating){
        row.style.width = pct + "%";
        row.classList.add("paper");
        row.style.setProperty("--paper-rest", opts.paperRest(pct) + "%");
      } else if(pct){
        fig.style.flex = "0 1 " + pct + "%";
        fig.style.width = pct + "%";
      }
      var box = fig.querySelector(".yt-box");
      if(box){ box.title = "押して出る帯の「▶ 再生」で、動画の窓で再生できます"; }
      var pbox = fig.querySelector(".pdf-box");
      if(pbox){ pbox.title = "押して出る帯の「📄 開く」で、PDF を開けます"; }
      row.appendChild(fig);
      if(V.load){ V.load(fig); }   // the picture saved with the record (v1.0.172)
      return row;
    }
    // At range (or where the caret last was), as 「本文へ」 puts an image.
    function insertVideo(v, range){
      deselect();
      insertRowAt(range || lastRange, buildVideoRow({ id: v.id, start: v.start || 0, size: NEW_SIZE, align: "", file: !!v.file,
                                                      pdf: !!v.pdf, ref: v.ref }));
      changed();
      if(V.onInsert){ V.onInsert(v); }   // fetches its picture to save (v1.0.172)
    }
    // v1.0.210: v at the end of the body, with the caret on a line under it (app.js: a click below a PDF's
    // name card puts the PDF there, so the owner writes under it as under an image). The line is a pad
    // (padTo): not saved while nothing is written in it.
    function appendVideo(v){
      insertVideo(v, document.createRange());   // a range outside the body: insertRowAt puts it at the end
      var row = videoRows(function(x){ return x.id === v.id && !!x.pdf === !!v.pdf; }).pop();
      if(!row) return;
      var line = row.nextSibling;
      if(!line || isRow(line) || line.textContent.trim()){
        line = para();
        line.setAttribute("data-pad", "");
        root.insertBefore(line, row.nextSibling);
      }
      deselect();
      markWraps();
      updateEmpty();
      root.focus({ preventScroll: true });
      placeCaret(line, false);
    }
    // v1.0.205: the rows whose v matches are drawn again (their picture came), or taken out (their PDF was removed).
    function videoRows(match){
      return Array.prototype.filter.call(root.querySelectorAll(".ed-row.video-row"), function(row){ return match(videoOf(row)); });
    }
    function refreshVideos(match){
      videoRows(match).forEach(function(row){
        var built = buildVideoRow(videoOf(row));
        var was = selected === row;
        if(was){ deselect(); }
        row.replaceWith(built);
        if(was){ select(built); }
      });
      markWraps();
    }
    function removeVideos(match){
      var rows = videoRows(match);
      if(!rows.length) return;
      if(rows.indexOf(selected) >= 0){ deselect(); }
      rows.forEach(function(row){ row.remove(); });
      ensureEnds();
      changed();
    }

    /* ---------- 区切り線 (v1.0.194) ---------- */
    // opts.rule: { parse(line) → {style,width,color}|null, text(r) → line, inner(r) → the line's HTML, colors: [{v,n}] }.
    // A rule row is an image row without figure[data-ref], like a video's: it is chosen, moved, dragged and deleted
    // like one, and written back as its own line ("[区切り線 破線 ふつう #E53935]"). One line high (app.js .body-rule).
    var R = opts.rule || null;
    function isRule(node){ return !!R && isRow(node) && node.classList.contains("rule-row"); }
    function ruleOf(row){
      return { style: row.getAttribute("data-style") || "実線", width: row.getAttribute("data-width") || "細い",
               color: row.getAttribute("data-color") || "" };
    }
    function buildRuleRow(r){
      var row = document.createElement("div");
      row.className = "ed-row rule-row body-rule";
      row.setAttribute("contenteditable", "false");
      row.setAttribute("draggable", "true");
      row.setAttribute("data-style", r.style);
      row.setAttribute("data-width", r.width);
      row.setAttribute("data-color", r.color || "");
      row.title = "区切り線（押すと、色・線種・太さを変えられます）";
      row.innerHTML = R.inner(r);
      return row;
    }
    // Lines opened by a click below the text (padTo) are kept down to block: something goes below it.
    function keepPadsTo(block){
      if(!(block && block.nodeType === 1 && block.hasAttribute("data-pad"))) return;
      var below = false;
      Array.prototype.slice.call(root.children).forEach(function(n){
        if(n === block){ below = true; }
        if(!n.hasAttribute("data-pad")) return;
        if(below && n !== block && isPad(n)){ n.remove(); } else { n.removeAttribute("data-pad"); }
      });
    }
    // Below the line the caret is on (the owner's choice: images go above it), the whole line when it wraps;
    // in a list, below that item (the list goes on under the line). Below a chosen image (and the text beside
    // a wrapped one). The caret goes to the line under it, opening one when there is none.
    // v1.0.221: on an empty line (the owner pressed Enter, then 区切り線) the rule takes that line's place: it
    // went below it, and the empty line stayed above the rule every time. A line opened below for the caret is
    // a pad (padTo): it goes when the caret leaves it unwritten, so no empty line is left below either.
    // style: the kind chosen in the list under 「― 区切り線 ▾」 (app.js); the next rules get it too.
    function insertRule(range, style){
      clearMulti();
      if(style && RULE_STYLES.indexOf(style) >= 0){ lastRule.style = style; }
      var row = buildRuleRow({ style: lastRule.style, width: lastRule.width, color: lastRule.color });
      var after = null, atCaret = false;
      if(selected && selected.isConnected){
        var unit = [selected].concat(isFloat(selected) ? besideNodes(selected) : []);
        after = unit[unit.length - 1];
      } else if(range && root.contains(range.startContainer)){
        after = range.startContainer === root
          ? root.childNodes[range.startOffset - 1] || root.childNodes[range.startOffset] || null
          : topBlock(range.startContainer);
        if(after && after.nodeType === 1 && (after.tagName === "UL" || after.tagName === "OL")){
          var n0 = range.startContainer;
          var li = (n0.nodeType === 1 ? n0 : n0.parentNode).closest("li");
          if(li && li.parentNode === after && li.nextElementSibling){
            var rest = document.createElement(after.tagName.toLowerCase());
            while(li.nextSibling){ rest.appendChild(li.nextSibling); }
            root.insertBefore(rest, after.nextSibling);
          }
        }
        keepPadsTo(after);
        atCaret = true;
      }
      deselect();
      var emptyLine = atCaret && after && after.parentNode === root && after.nodeType === 1 && after.tagName === "P" &&
                      !isAuto(after) && !after.textContent.replace(/​/g, "").trim() && !after.querySelector("img");
      if(emptyLine){
        root.insertBefore(row, after);
        after.remove();
      } else if(after && after.parentNode === root){
        root.insertBefore(row, after.nextSibling);
      } else {
        // No caret in the text yet: below the last line written (an empty last line stays below the rule).
        var last = root.lastChild;
        if(last && last.nodeType === 1 && !isRow(last) && !last.textContent.trim() && !last.querySelector("img") && last.previousSibling){
          root.insertBefore(row, last);
        } else {
          root.appendChild(row);
        }
      }
      ensureEnds();
      var next = row.nextSibling;
      if(!(next && next.nodeType === 1 && !isRow(next))){
        var pad = para();
        pad.setAttribute("data-pad", "");
        root.insertBefore(pad, next);
      }
      openLine(row, true, false);
      changed();
    }
    // What the toolbar changed (colour, kind or thickness); the next rule gets the same.
    function updateRule(row, patch){
      var r = ruleOf(row);
      Object.keys(patch).forEach(function(k){ r[k] = patch[k]; });
      lastRule = { style: r.style, width: r.width, color: r.color };
      var nr = buildRuleRow(r);
      row.replaceWith(nr);
      ensureEnds();
      select(nr);
      root.focus({ preventScroll: true });   // Delete and the arrow keys work on it again (the list had the focus)
      changed();
    }

    /* ---------- body text → page ---------- */
    function para(html){
      var p = document.createElement("p");
      p.innerHTML = html || "<br>";
      return p;
    }
    function setBody(text){
      root.innerHTML = "";
      // Empty lines at the very start or end are dropped, as getBody and the viewer do (v1.0.61);
      // those above an image or video at the top are kept (v1.0.193, dropLeadingBlanks).
      var lines = String(text || "").split("\n");
      dropLeadingBlanks(lines);
      while(lines.length && !lines[lines.length - 1].trim()){ lines.pop(); }
      root.appendChild(buildNodes(lines));
      ensureEnds();
      updateEmpty();
      markWraps();
    }
    // The page's blocks for body lines (setBody, and pasteBody since v1.0.293).
    function buildNodes(lines){
      var frag = document.createDocumentFragment(), list = null, endNext = false;
      // The block after a "[回り込みここまで]" line carries it (v1.0.295, see isWrapEnd).
      function put(n){
        if(endNext){ n.setAttribute("data-wrap-end", ""); endNext = false; }
        frag.appendChild(n);
      }
      lines.forEach(function(line){
        if(WRAP_END_LINE.test(line)){ list = null; endNext = true; return; }
        var rule = R && R.parse(line);
        if(rule){ list = null; endNext = false; frag.appendChild(buildRuleRow(rule)); return; }
        var vid = V && V.parse(line);
        if(vid){ list = null; endNext = false; frag.appendChild(buildVideoRow(vid)); return; }
        if(M.isLine(line)){
          var items = M.parse(line).filter(function(it){ return opts.hasRef(it.ref); });
          if(items.length){ list = null; endNext = false; frag.appendChild(buildRow(items)); return; }
        }
        var li = line.match(/^\s*-\s+(.*)$/);
        if(li){
          if(!list){ list = document.createElement("ul"); put(list); }
          var item = document.createElement("li");
          item.innerHTML = opts.inlineMd(opts.escapeHtml(li[1])) || "<br>";
          list.appendChild(item);
          return;
        }
        list = null;
        var h = line.match(/^(#{1,3})\s+(.*)$/);
        if(h){
          var head = document.createElement("h" + (h[1].length + 1));
          head.innerHTML = opts.inlineMd(opts.escapeHtml(h[2])) || "<br>";
          endNext = false;
          frag.appendChild(head);
          return;
        }
        // Half-width spaces at the start of a line are kept as no-break spaces (v1.0.94), or the
        // browser drops them; getBody saves them as plain spaces again.
        var lead = line.replace(/^ +/, function(m){ return new Array(m.length + 1).join(" "); });
        put(para(line.trim() ? opts.inlineMd(opts.escapeHtml(lead)) : ""));
      });
      return frag;
    }
    // Keeps an editable line after the last image, so the caret can go there.
    function ensureEnds(){
      if(!root.firstChild){ root.appendChild(para()); }
      // Nor below an image at the very end (v1.0.185): it showed as one more line after the last image and
      // came back each time it was taken away. A click below the image opens one there (padTo), as does
      // ＋下に行 / Enter / ↓ on the chosen image (openLine).
      // No empty line is added above an image at the very top any more (v1.0.181): it showed as a blank
      // line above every image put at the first line. ＋上に行 / Shift+Enter / ↑ open one there (openLine).
      ensureWrapLines(true);
    }

    /* ---------- 右文章・左文章 (v1.0.59) ---------- */
    // The viewer puts a wrapped image and the text after it, up to the next image line or heading,
    // in one block (div.wrap-group in app.js), and what follows starts below both. The editor keeps
    // its lines flat, so it marks the last line of each such group (data-group-end, see style.css)
    // to end it in the same place. A wrapped image followed straight by another image line or a
    // heading gets an empty line beside it (data-auto) so the group has a line to end on and there
    // is a place to write beside it. That line is not saved while it stays empty (getBody), and
    // moving an image steps over it.
    function isHeading(n){ return !!n && n.nodeType === 1 && /^H[1-6]$/.test(n.tagName); }
    function isFloat(n){ return isRow(n) && n.classList.contains("float"); }

    /* ---------- 回り込みここまで (v1.0.295, the owner) ---------- */
    // An image placed in the middle of written text and made 右文章・左文章 took the text after it beside it (the
    // group runs to the next image line or heading). Now the text that was there stays below the image and the
    // space beside it is empty for writing: the body gets a "[回り込みここまで]" line there (app.js WRAP_END_LINE;
    // the viewer ends the group at it and shows nothing). In the editor the first block after it carries
    // data-wrap-end, so the browser's own editing keeps it with that line; it counts only right after a wrapped
    // image's group (wrapEndHere; tidyWrapEnds takes off any other, such as a copy made by Enter). Backspace at
    // the start of that line takes it away, and the line goes up beside the image.
    var WRAP_END = "[回り込みここまで]", WRAP_END_LINE = /^\s*\[回り込みここまで\]\s*$/;
    function isWrapEnd(n){ return !!n && n.nodeType === 1 && !isRow(n) && n.hasAttribute("data-wrap-end"); }
    function isBreak(n){ return isRow(n) || isHeading(n) || isWrapEnd(n); }
    function wrapEndHere(n){
      if(!isWrapEnd(n) || isHeading(n) || n.parentNode !== root) return false;
      for(var p = n.previousSibling; p; p = p.previousSibling){
        if(p.nodeType !== 1) continue;
        if(isFloat(p)) return true;
        if(isBreak(p)) return false;
      }
      return false;
    }
    function tidyWrapEnds(){
      Array.prototype.forEach.call(root.querySelectorAll("[data-wrap-end]"), function(n){
        if(!wrapEndHere(n)){ n.removeAttribute("data-wrap-end"); }
      });
    }
    // The text after node (a wrapped image just made or put there, or the last line of its group) stays below it.
    function breakAfter(node){
      var next = node.nextSibling;
      while(next && (next.nodeType !== 1 || isGap(next) || isPad(next))){ next = next.nextSibling; }
      if(!next || isAuto(next) || isBreak(next)) return;
      next.setAttribute("data-wrap-end", "");
    }
    function isAuto(n){
      return !!n && n.nodeType === 1 && n.tagName === "P" && n.hasAttribute("data-auto") &&
             !n.textContent.trim() && !n.querySelector("img");
    }
    function isGap(n){
      return !!n && n.nodeType === 1 && n.tagName === "P" && n.hasAttribute("data-gap") &&
             !n.textContent.trim() && !n.querySelector("img");
    }
    // Lines opened by a click below the text (padTo, v1.0.178): not saved until something is written.
    function isPad(n){
      return !!n && n.nodeType === 1 && n.tagName === "P" && n.hasAttribute("data-pad") &&
             !n.textContent.trim() && !n.querySelector("img");
    }
    function autoNeeded(p){
      var next = p.nextSibling;
      return isFloat(p.previousSibling) && (!next || isBreak(next));
    }
    // tidy: after an image was placed, moved or changed, an empty line no longer needed is removed.
    // While typing it stays and becomes a line of its own (Enter on it adds a blank line).
    function ensureWrapLines(tidy){
      var sel = window.getSelection();
      var caret = sel && sel.rangeCount ? sel.getRangeAt(0).startContainer : null;
      // A line opened between images (openLine) is not saved while it stays empty and alone there; left
      // empty, it goes when the images are tidied. Written in, or with a line beside it (Enter in it),
      // it is a line of its own.
      function textLine(n){ return !!n && n.nodeType === 1 && !isRow(n); }
      tidyWrapEnds();
      Array.prototype.forEach.call(root.querySelectorAll("p[data-gap]"), function(p){
        if(!isGap(p)){ p.removeAttribute("data-gap"); return; }
        if(caret && p.contains(caret)) return;
        if(textLine(p.previousSibling) || textLine(p.nextSibling)){ p.removeAttribute("data-gap"); }
        else if(tidy){ p.remove(); }
      });
      Array.prototype.forEach.call(root.querySelectorAll("p[data-auto]"), function(p){
        if(!isAuto(p)){ p.removeAttribute("data-auto"); return; }        // written in: a line of its own
        if(autoNeeded(p)) return;
        if(tidy && !(caret && p.contains(caret))){ p.remove(); } else { p.removeAttribute("data-auto"); }
      });
      Array.prototype.forEach.call(root.querySelectorAll(".ed-row.float"), function(row){
        var next = row.nextSibling;
        if(!next || isBreak(next)){
          var p = para();
          p.setAttribute("data-auto", "");
          root.insertBefore(p, next);
        }
      });
    }

    /* ---------- page → body text ---------- */
    // Marks each line of inner that has text (a mark never runs across a line break).
    function wrapLines(inner, open, close){
      return inner.split("\n").map(function(l){ return l.trim() ? open + l + close : l; }).join("\n");
    }
    function hexColor(css){
      var m = /^rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(css || "");
      if(!m) return null;
      return "#" + [m[1], m[2], m[3]].map(function(n){ return ("0" + Number(n).toString(16)).slice(-2); }).join("").toUpperCase();
    }
    // The size and colour a span or font element sets, as the body text's span style
    // ("color:#E53935; font-size:14pt", see textStyleCss in app.js), or "" when it changes nothing
    // from the text around it (or only sets the standard colour).
    function textStyle(el){
      var parts = [], parent = el.parentNode;
      if(!root.isConnected){
        // Off the page nothing is computed: keep what the element itself says.
        var c = hexColor(el.style.color) || (/^#[0-9a-f]{6}$/i.test(el.getAttribute("color") || "") ? el.getAttribute("color").toUpperCase() : null);
        var o = /\*\s*(\d+(?:\.\d+)?)\s*\)\s*$/.exec(el.style.fontSize);
        if(c){ parts.push("color:" + c); }
        if(o && Number(o[1]) !== 10.5){ parts.push("font-size:" + Number(o[1]) + "pt"); }
        return parts.join("; ");
      }
      var cs = window.getComputedStyle(el), ps = parent && parent.nodeType === 1 ? window.getComputedStyle(parent) : null;
      if(el.style.color || el.getAttribute("color")){
        var hex = hexColor(cs.color);
        var same = ps && hexColor(ps.color) === hex;
        if(hex && !same && hex !== hexColor(window.getComputedStyle(root).color)){ parts.push("color:" + hex); }
      }
      if(el.style.fontSize || el.getAttribute("size")){
        var own = /\*\s*(\d+(?:\.\d+)?)\s*\)\s*$/.exec(el.style.fontSize);   // calc(var(--body-pt) * 14)
        var px = parseFloat(cs.fontSize), ppx = ps ? parseFloat(ps.fontSize) : NaN;
        var pt = own ? Number(own[1]) : Math.round(px / parseFloat(window.getComputedStyle(root).fontSize) * 10.5 * 2) / 2;
        // Kept inside what the reader accepts (4–200, textStyleCss in app.js): outside it the whole
        // span would show as plain "<span style=…>" text.
        if(isFinite(pt)){ pt = Math.min(Math.max(pt, 4), 200); }
        if(isFinite(pt) && !(Math.abs(px - ppx) < 0.1)){ parts.push("font-size:" + pt + "pt"); }
      }
      return parts.join("; ");
    }
    // textClip (v1.0.293, selectionBody): only what this range covers is turned into text.
    var textClip = null;
    function inlineText(node){
      if(textClip){
        if(!textClip.intersectsNode(node)){ return ""; }
        if(node.nodeType === 3 && (node === textClip.startContainer || node === textClip.endContainer)){
          var c = textClip, v = node.nodeValue;
          var cut = v.slice(node === c.startContainer ? c.startOffset : 0, node === c.endContainer ? c.endOffset : v.length);
          textClip = null;
          try{ return inlineText(document.createTextNode(cut)); } finally { textClip = c; }
        }
      }
      if(node.nodeType === 3){ return node.nodeValue.replace(/ /g, " ").replace(/\n/g, " "); }
      if(node.nodeType !== 1){ return ""; }
      if(isRow(node)){ return "\n" + rowText(node) + "\n"; }
      var tag = node.tagName;
      if(tag === "BR"){ return "\n"; }
      var inner = Array.prototype.map.call(node.childNodes, inlineText).join("");
      if(tag === "DIV" || tag === "P" || tag === "LI" || /^H[1-6]$/.test(tag)){ return "\n" + styled(node, inner) + "\n"; }
      if(tag === "STRONG" || tag === "B" || /^(bold|bolder|[6-9]00)$/.test(node.style.fontWeight)){ inner = wrapLines(inner, "**", "**"); }
      if((tag === "EM" || tag === "I") && inner.trim()){ inner = "*" + inner + "*"; }
      // 下線 (v1.0.110): <u>…</u> in the body text, which Markdown readers show too
      // What the element itself says goes before its tag (v1.0.323): Chrome turns <u> into a line through only with it.
      var deco = node.style.textDecorationLine || node.style.textDecoration || "";
      if(deco ? /underline/.test(deco) : tag === "U"){ inner = wrapLines(inner, "<u>", "</u>"); }
      // 取り消し線: <s>…</s>（削除の意味）
      if(deco ? /line-through/.test(deco) : tag === "S" || tag === "STRIKE" || tag === "DEL"){ inner = wrapLines(inner, "<s>", "</s>"); }
      return styled(node, inner);
    }
    // text with the size and colour that element sets, if any. Not only spans: when the chosen
    // text is exactly a bold word (or a whole paragraph), Chrome puts the colour or size on that
    // element itself (<b style="color: …">), and before v1.0.52 it was lost on saving.
    function styled(el, text){
      var st = textStyle(el);
      return st ? wrapLines(text, '<span style="' + st + '">', "</span>") : text;
    }
    // A block's own lines ("<p>a<br>b</p>" is two lines; the <br> that browsers keep
    // at the end of a block does not add one).
    function linesOf(node){
      var s = Array.prototype.map.call(node.childNodes, inlineText).join("");
      s = s.replace(/\n$/, "");
      return s.split("\n");
    }
    function getBody(){
      var out = [];
      Array.prototype.forEach.call(root.childNodes, function(node){
        if(node.nodeType === 3){ if(node.nodeValue.trim()){ out.push(node.nodeValue.replace(/ /g, " ")); } return; }
        if(node.nodeType !== 1){ return; }
        if(isRow(node)){ out.push(rowText(node)); return; }
        if(wrapEndHere(node)){ out.push(WRAP_END); }
        if(isAuto(node) || isGap(node) || isPad(node)){ return; }   // empty lines the editor added (ensureWrapLines, openLine, padTo)
        var tag = node.tagName;
        if(tag === "UL" || tag === "OL"){
          Array.prototype.forEach.call(node.children, function(li){
            out.push("- " + styled(li, linesOf(li).join(" ").trim()));
          });
          return;
        }
        var h = /^H([2-4])$/.exec(tag);
        if(h){ out.push(new Array(Number(h[1])).join("#") + " " + styled(node, linesOf(node).join(" ").trim())); return; }
        if(/^H[15-6]$/.test(tag)){ out.push("# " + styled(node, linesOf(node).join(" ").trim())); return; }
        if(tag === "BR"){ out.push(""); return; }
        linesOf(node).forEach(function(l){ out.push(styled(node, l)); });
      });
      dropLeadingBlanks(out);
      // An end with nothing after it ends nothing (v1.0.295).
      while(out.length && (!out[out.length - 1].trim() || out[out.length - 1] === WRAP_END)){ out.pop(); }
      return out.join("\n");
    }
    // Empty lines at the very start are dropped (v1.0.61), except above an image or video (v1.0.193): they
    // are the space between the title and a picture at the top, made with Enter (see the Enter handler).
    // app.js mdToHtml keeps the same ones, so the viewer and print show them too.
    function dropLeadingBlanks(lines){
      var n = 0;
      while(n < lines.length && !lines[n].trim()){ n++; }
      var first = n < lines.length ? lines[n] : "";
      if(n && !((V && V.parse(first)) || (R && R.parse(first)) || M.isLine(first))){ lines.splice(0, n); }
    }

    /* ---------- コピー・切り取り・貼り付け (v1.0.293, the owner) ---------- */
    // What is chosen, as body text: { body, inline, plain }. inline: a piece of one line of text (pasted into the
    // line the caret is on, with its bold, colour and size); otherwise whole lines (images, videos, PDFs and
    // 区切り線 as their lines, the first and last line cut where the choice starts and ends). A chosen image row
    // (its toolbar showing) with no text chosen is that row. null: nothing chosen in the body.
    function selectionBody(){
      var sel = window.getSelection();
      var r = sel && sel.rangeCount ? sel.getRangeAt(0) : null;
      var inRoot = !!r && root.contains(r.startContainer) && root.contains(r.endContainer);
      if(selected && selected.isConnected && (!r || r.collapsed || !inRoot)){
        return { body: rowText(selected), inline: false, plain: "", row: selected };
      }
      if(!r || r.collapsed || !inRoot) return null;
      // A block the choice only touches at its edge (a line chosen with a triple click ends at the next one's start).
      function touchOnly(n){
        if(isRow(n)) return false;
        var x = document.createRange();
        x.selectNodeContents(n);
        if(r.compareBoundaryPoints(Range.START_TO_START, x) > 0){ x.setStart(r.startContainer, r.startOffset); }
        if(r.compareBoundaryPoints(Range.END_TO_END, x) < 0){ x.setEnd(r.endContainer, r.endOffset); }
        return x.toString() === "" && !x.cloneContents().querySelector("img");
      }
      var tops = Array.prototype.filter.call(root.childNodes, function(n){
        return n.nodeType === 1 && r.intersectsNode(n) && !isAuto(n) && !isGap(n) && !isPad(n);
      });
      while(tops.length > 1 && touchOnly(tops[tops.length - 1])){ tops.pop(); }
      while(tops.length > 1 && touchOnly(tops[0])){ tops.shift(); }
      if(!tops.length) return null;
      var out = [], inline = null, sawFloat = false;
      textClip = r;
      try{
        tops.forEach(function(node){
          if(isRow(node)){ sawFloat = isFloat(node); out.push(rowText(node)); return; }
          // The end of a wrapped image's text, when the image is copied too (v1.0.295).
          if(sawFloat && wrapEndHere(node)){ out.push(WRAP_END); }
          if(isHeading(node)){ sawFloat = false; }
          var tag = node.tagName;
          if(tag === "UL" || tag === "OL"){
            Array.prototype.forEach.call(node.children, function(li){
              if(r.intersectsNode(li) && !(node.children.length > 1 && touchOnly(li))){ out.push("- " + styled(li, linesOf(li).join(" ").trim())); }
            });
            return;
          }
          var h = /^H([2-4])$/.exec(tag);
          if(h){ out.push(new Array(Number(h[1])).join("#") + " " + styled(node, linesOf(node).join(" ").trim())); return; }
          if(/^H[15-6]$/.test(tag)){ out.push("# " + styled(node, linesOf(node).join(" ").trim())); return; }
          linesOf(node).forEach(function(l){ out.push(styled(node, l)); });
        });
        // One piece of one line: only its letters (a heading's or a list item's mark stays behind).
        if(tops.length === 1 && !isRow(tops[0])){
          var one = tops[0];
          if(one.tagName === "UL" || one.tagName === "OL"){
            var lis = Array.prototype.filter.call(one.children, function(li){ return r.intersectsNode(li) && !touchOnly(li); });
            one = lis.length === 1 ? lis[0] : null;
          }
          var ls = one ? linesOf(one) : [];
          if(one && ls.length === 1){ inline = styled(one, ls[0].replace(/^ +/, function(m){ return /^(P|DIV)$/.test(one.tagName) ? m : ""; })); }
        }
      } finally { textClip = null; }
      if(inline !== null){ return { body: inline, inline: true, plain: r.toString() }; }
      return { body: out.join("\n"), inline: false, plain: r.toString() };
    }
    // Takes away what selectionBody gave (切り取り).
    function deleteSelection(info){
      if(info.row){
        var row = info.row;
        deselect();
        row.remove();
        ensureEnds();
        changed();
        return;
      }
      document.execCommand("delete");   // the input event records the step (changed)
    }
    // Puts body text (from selectionBody, its markers already pointing at this record's attachments) at range.
    // inline: into the line there. Otherwise as lines of their own: the line the caret is in is split there
    // (an empty line is taken by them), and the caret goes after them.
    function pasteBody(text, inline, range){
      clearMulti();
      deselect();
      root.focus({ preventScroll: true });
      var sel = window.getSelection();
      if(range && root.contains(range.startContainer)){ sel.removeAllRanges(); sel.addRange(range); }
      else if(!(sel.rangeCount && root.contains(sel.getRangeAt(0).startContainer)) && lastRange && root.contains(lastRange.startContainer)){
        sel.removeAllRanges();
        sel.addRange(lastRange);
      }
      if(sel.rangeCount && !sel.isCollapsed && root.contains(sel.getRangeAt(0).startContainer)){ document.execCommand("delete"); }
      // Under a chosen image there is no line to go into: it becomes a line of its own there.
      if(inline && !(range && range.startContainer === root)){
        document.execCommand("insertHTML", false, opts.inlineMd(opts.escapeHtml(text)) || "");
        return;
      }
      var lines = String(text || "").split("\n");
      // A place between blocks (under a chosen image, caretRange) is kept as given: the browser may move it.
      var r = range && range.collapsed && range.startContainer === root ? range
        : sel.rangeCount && root.contains(sel.getRangeAt(0).startContainer) ? sel.getRangeAt(0) : null;
      var block = !r ? null : r.startContainer === root ? root.childNodes[r.startOffset] || null : topBlock(r.startContainer);
      var before = null, drop = null;
      if(!block){ ensureEnds(); var last = root.lastChild; before = last && !isRow(last) && !last.textContent.trim() ? last : null; drop = before; }
      else if(isRow(block)){ before = block.nextSibling; }
      else if(block.tagName === "UL" || block.tagName === "OL"){
        // In a list (v1.0.294; before, the lines always went under the whole list): the list is split at the caret's
        // item, as a line is (an empty item is taken by them), and the lines go between the two lists.
        var n0 = r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentNode;
        var li = n0 && n0.closest ? n0.closest("li") : null;
        if(!li || li.parentNode !== block){ before = block.nextSibling; }
        else {
          var liAt = textOffset(li, r.startContainer, r.startOffset), liLen = li.textContent.length;
          var blank = !li.textContent.replace(/​/g, "").trim() && !li.querySelector("img");
          var from = blank ? li.nextSibling : liAt <= 0 ? li : liAt >= liLen ? li.nextSibling : null;
          if(!blank && liAt > 0 && liAt < liLen){
            var liCut = document.createRange();
            liCut.setStart(r.startContainer, r.startOffset);
            liCut.setEnd(li, li.childNodes.length);
            var liRest = document.createElement("li");
            liRest.appendChild(liCut.extractContents());
            block.insertBefore(liRest, li.nextSibling);
            from = liRest;
          }
          if(blank){ li.remove(); }
          var tail = document.createElement(block.tagName.toLowerCase());
          while(from){ var nx = from.nextSibling; tail.appendChild(from); from = nx; }
          var after = block.nextSibling;
          if(tail.firstChild){ root.insertBefore(tail, after); before = tail; } else { before = after; }
          if(!block.firstChild){ block.remove(); }
        }
      }
      else {
        keepPadsTo(block);
        var at = textOffset(block, r.startContainer, r.startOffset), len = block.textContent.length;
        if(!block.textContent.replace(/​/g, "").trim() && !block.querySelector("img")){ before = block; drop = block; }
        else if(at <= 0){ before = block; }
        else if(at >= len){ before = block.nextSibling; }
        else {
          var cut = document.createRange();
          cut.setStart(r.startContainer, r.startOffset);
          cut.setEnd(block, block.childNodes.length);
          var rest = document.createElement(block.tagName === "P" || block.tagName === "DIV" ? "p" : block.tagName.toLowerCase());
          rest.appendChild(cut.extractContents());
          Array.prototype.forEach.call(rest.querySelectorAll(".ed-hang-gap"), function(g){ g.remove(); });
          root.insertBefore(rest, block.nextSibling);
          before = rest;
        }
      }
      var frag = buildNodes(lines), added = Array.prototype.slice.call(frag.childNodes);
      root.insertBefore(frag, before);
      if(drop && drop.parentNode === root){ drop.remove(); }
      // A wrapped image pasted into written text keeps the text after it below it, as one made 右文章・左文章
      // there does (v1.0.295): the nearest image line above that text is a pasted wrapped one.
      var tail = added.length ? added[added.length - 1] : null;
      if(tail && tail.parentNode === root){
        for(var q = tail; q; q = q.previousSibling){
          if(q.nodeType !== 1) continue;
          if(added.indexOf(q) < 0) break;
          if(isFloat(q)){ breakAfter(tail); break; }
          if(isBreak(q)) break;
        }
      }
      ensureEnds();
      var lastAdded = added[added.length - 1];
      if(lastAdded && lastAdded.isConnected && !isRow(lastAdded)){ placeCaret(lastAdded.tagName === "UL" ? lastAdded.lastChild : lastAdded, true); }
      else if(lastAdded && lastAdded.isConnected){
        var next = lastAdded.nextSibling;
        while(next && isRow(next)){ next = next.nextSibling; }
        if(next){ placeCaret(next, false); } else { sel.removeAllRanges(); lastRange = null; }
      }
      changed();
    }
    root.addEventListener("copy", function(e){
      if(!opts.clip || !e.clipboardData) return;
      var info = selectionBody();
      if(info && opts.clip.copy(info, e.clipboardData, false)){ e.preventDefault(); }
    });
    root.addEventListener("cut", function(e){
      if(!opts.clip || !e.clipboardData) return;
      var info = selectionBody();
      if(info && opts.clip.copy(info, e.clipboardData, true)){ e.preventDefault(); deleteSelection(info); }
    });

    function refs(){
      return Array.prototype.map.call(root.querySelectorAll("figure[data-ref]"), function(f){ return Number(f.getAttribute("data-ref")); });
    }
    // While a Japanese word is being converted (IME), the lines are left alone; they are marked
    // again once it is confirmed (compositionend).
    var composing = false;
    root.addEventListener("compositionstart", function(){ composing = true; hideEnds(); });
    root.addEventListener("compositionend", function(){ composing = false; changed(true); });
    // typing: from typing (a run of keys within a second is one step to undo); otherwise (images, Delete
    // of a line, a drop…) each change is a step of its own.
    function changed(typing){
      if(!composing){
        ensureWrapLines(false);
        markWraps();
        if(besideState){ keepBeside(); }   // a line added beside a wrapped image takes an empty one there (v1.0.305)
        record(typing === true);
      }
      if(multi.length){ showMulti(); }
      updateEmpty();
      if(opts.onChange){ opts.onChange(); }
    }

    /* ---------- 戻す・やり直す (v1.0.78) ---------- */
    // The body text (getBody) before each change is kept, so 戻す can go back step by step through typing,
    // placing, moving and removing images, even after a layout went wrong. Up to 200 steps, while the editor is open.
    // opts.extra (v1.0.215): { get() → value, same(a, b) → bool, set(value) }, the page's own state kept with
    // each step (the attachments taken off with ×), so 戻す brings them back with their places in the text.
    // set() runs before the body is put back, so the images of its markers are there again.
    var X = opts.extra || null;
    function extraNow(){ return X ? X.get() : null; }
    var undoStack = [], redoStack = [], lastBody = null, lastExtra = null, lastTyped = 0, wasTyping = false;
    function record(typing){
      if(batching) return;   // forEachPiece records once at the end
      var b = getBody(), x = extraNow();
      if(lastBody === null){ lastBody = b; lastExtra = x; return; }   // before the editor has finished starting
      if(b === lastBody && (!X || X.same(x, lastExtra))) return;
      var now = Date.now();
      // A run of typing is one step; anything else, or typing after a pause or after something else, starts a new one.
      if(!(typing && wasTyping && now - lastTyped < 1000)){
        undoStack.push({ body: lastBody, extra: lastExtra });
        if(undoStack.length > 200){ undoStack.shift(); }
      }
      wasTyping = typing;
      lastTyped = now;
      lastBody = b;
      lastExtra = x;
      redoStack = [];
      if(opts.onHistory){ opts.onHistory(); }
    }
    function restoreBody(step){
      deselect();
      clearMulti();
      var before = lineSpots(), at = caretSpot(before);
      if(X){ X.set(step.extra, step.body); }
      setBody(step.body);
      lastBody = getBody();
      lastExtra = extraNow();
      wasTyping = false;
      caretToChange(before, at);
      if(opts.onChange){ opts.onChange(); }
      if(opts.onHistory){ opts.onHistory(); }
    }
    // The body's lines as they are on the page: { el, text }, one for each row, paragraph, heading and list item.
    function lineSpots(){
      var out = [];
      Array.prototype.forEach.call(root.children, function(n){
        if(n.tagName === "UL" || n.tagName === "OL"){
          Array.prototype.forEach.call(n.children, function(li){ out.push({ el: li, text: li.textContent }); });
        } else if(isRow(n)){ out.push({ el: n, row: true, text: rowText(n) }); }
        else if(!isAuto(n) && !isGap(n) && !isPad(n)){ out.push({ el: n, text: n.textContent }); }
      });
      out.forEach(function(s){ s.key = s.row ? s.text : s.el.tagName + s.el.innerHTML.replace(/<span class="ed-hang-gap"[^>]*><\/span>/g, ""); });
      return out;
    }
    function caretSpot(spots){
      var r = bodySelection() || (lastRange && root.contains(lastRange.startContainer) ? lastRange : null);
      if(!r) return null;
      for(var i = 0; i < spots.length; i++){
        if(spots[i].el.contains(r.startContainer)){ return { i: i, n: spots[i].row ? 0 : textOffset(spots[i].el, r.startContainer, r.startOffset) }; }
      }
      return null;
    }
    // After 戻す・やり直す the caret goes to what changed (v1.0.335). It went to the end of the body, so in a long record
    // the letters typed next went in there, out of sight. before: lineSpots until then; at: where the caret was.
    function caretToChange(before, at){
      var now = lineSpots();
      if(!now.length) return;
      var p = 0, s = 0;
      while(p < now.length && p < before.length && now[p].key === before[p].key){ p++; }
      while(s < now.length - p && s < before.length - p && now[now.length - 1 - s].key === before[before.length - 1 - s].key){ s++; }
      var i, n = null;
      if(p === now.length && p === before.length){   // only attachments changed: the caret stays
        i = at ? at.i : now.length - 1;
        n = at ? at.n : null;
      } else {
        i = Math.max(p, now.length - 1 - s);
        if(now.length - s <= p){ i = Math.min(Math.max(0, p - 1), now.length - 1); }   // lines went away: the end of the one above
        else if(i === before.length - 1 - s && !now[i].row && !before[i].row && now[i].text !== before[i].text){
          var a = now[i].text, b = before[i].text, e = 0;
          while(e < a.length && e < b.length && a.charAt(a.length - 1 - e) === b.charAt(b.length - 1 - e)){ e++; }
          var f = 0;
          while(f < a.length && f < b.length && a.charAt(f) === b.charAt(f)){ f++; }
          n = Math.max(a.length - e, f);
        }
      }
      var seen = now[i], to = i;
      while(to < now.length && now[to].row){ to++; }
      if(to >= now.length){ to = i; while(to >= 0 && now[to].row){ to--; } }
      root.focus({ preventScroll: true });
      if(to >= 0){
        if(to === i && n !== null){ placeAt(now[to].el, n); } else { placeCaret(now[to].el, to <= i); }
      } else { window.getSelection().removeAllRanges(); lastRange = null; }
      // Brought into view only when it is out of the window or under the tools at its top.
      var box = seen.el.getBoundingClientRect(), y = box.top, h = box.height;
      if(to === i && n !== null){ var cr = window.getSelection().getRangeAt(0).getBoundingClientRect(); if(cr.height){ y = cr.top; h = cr.height; } }
      var top = document.elementFromPoint(Math.min(Math.max(box.left + 2, 0), window.innerWidth - 1), Math.max(0, y + 2));
      if(y < 0 || y + Math.min(h, 60) > window.innerHeight - 10 || (top && top.closest && top.closest(".editor-sticky, .topbar, header"))){
        window.scrollBy(0, y - window.innerHeight * 0.4);
      }
    }
    function undo(){
      if(!undoStack.length) return;
      redoStack.push({ body: getBody(), extra: extraNow() });
      restoreBody(undoStack.pop());
    }
    function redo(){
      if(!redoStack.length) return;
      undoStack.push({ body: getBody(), extra: extraNow() });
      restoreBody(redoStack.pop());
    }
    // Ctrl+Z / Ctrl+Y (Ctrl+Shift+Z) use these steps too: the browser's own undo does not know about the image rows.
    root.addEventListener("keydown", function(e){
      if(!(e.ctrlKey || e.metaKey) || e.altKey || e.isComposing) return;
      var k = e.key.toLowerCase();
      if(k === "z" && !e.shiftKey){ e.preventDefault(); undo(); }
      else if(k === "y" || (k === "z" && e.shiftKey)){ e.preventDefault(); redo(); }
      // Ctrl+U as the 下線 button (v1.0.196): the browser's own would take off a 取り消し線 (decorate).
      // With several pieces chosen, the handler of those (capture, below) has it first.
      else if(k === "u" && !e.shiftKey && !e.defaultPrevented){ e.preventDefault(); decorate("underline"); }
    });
    function updateEmpty(){
      root.classList.toggle("is-empty", !root.querySelector(".ed-row") && !root.textContent.trim());
    }

    /* ---------- several pieces of text chosen at once (v1.0.179) ---------- */
    // Ctrl + drag (as in Word) keeps what was chosen and starts another piece, so 太字・下線・大きさ・色 can be
    // put on all of them with one press. Chromium keeps only one selection range, so the earlier pieces are
    // kept here as letter positions in the body (counted over its text nodes, which the format commands do
    // not change) and drawn with the CSS Custom Highlight API (::highlight(ed-multi) in style.css), which adds
    // nothing to the body. A plain click, a key, typing, 戻す or a click outside the editor and its format
    // tools ends it. Without the Highlight API (older browsers) Ctrl + drag is the normal drag.
    var multi = [], batching = false;
    var HL = !!(window.CSS && CSS.highlights && window.Highlight);
    function textPos(node, off){
      var r = document.createRange();
      r.setStart(root, 0);
      r.setEnd(node, off);
      return r.toString().length;
    }
    function posPoint(n, isEnd){
      var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), at = 0, last = null;
      while(w.nextNode()){
        var t = w.currentNode, len = t.length;
        if(isEnd ? n <= at + len : n < at + len){ return { node: t, offset: n - at }; }
        at += len;
        last = t;
      }
      return last ? { node: last, offset: last.length } : { node: root, offset: root.childNodes.length };
    }
    function piecePos(r){ return { s: textPos(r.startContainer, r.startOffset), e: textPos(r.endContainer, r.endOffset) }; }
    function pieceRange(p){
      var a = posPoint(p.s, false), b = posPoint(p.e, true), r = document.createRange();
      r.setStart(a.node, a.offset);
      r.setEnd(b.node, b.offset);
      return r;
    }
    function bodySelection(){
      var sel = window.getSelection();
      return sel && sel.rangeCount && root.contains(sel.getRangeAt(0).commonAncestorContainer) ? sel.getRangeAt(0) : null;
    }
    function showMulti(){
      if(!HL) return;
      if(!multi.length || !root.isConnected){ CSS.highlights.delete("ed-multi"); return; }
      var h = new Highlight();
      multi.forEach(function(p){ h.add(pieceRange(p)); });
      CSS.highlights.set("ed-multi", h);
    }
    function clearMulti(){
      if(!multi.length) return;
      multi = [];
      showMulti();
    }
    root.addEventListener("mousedown", function(e){
      if(!multi.length && !(HL && (e.ctrlKey || e.metaKey))) return;
      if(!(HL && (e.ctrlKey || e.metaKey)) || e.button !== 0 || (e.target.closest && e.target.closest(".ed-row"))){
        if(e.button === 0 && !e.shiftKey){ clearMulti(); }   // Shift + click widens the current piece
        return;
      }
      if(e.detail > 1) return;   // the second press of a double-click (a word): the first one kept the piece
      var r = bodySelection();
      if(r && !r.collapsed){
        multi.push(piecePos(r));
        showMulti();
        // Without a selection under the press, the browser starts a new one there instead of dragging the old one.
        window.getSelection().removeAllRanges();
      }
    }, true);
    root.addEventListener("keydown", function(e){
      if(!multi.length || /^(Control|Shift|Alt|Meta)$/.test(e.key)) return;
      // Ctrl+B / Ctrl+U go to all pieces (app.js, opts.onFormatKey)
      if((e.ctrlKey || e.metaKey) && !e.altKey && /^[bu]$/i.test(e.key) && opts.onFormatKey){
        e.preventDefault();
        opts.onFormatKey(e.key.toLowerCase());
        return;
      }
      clearMulti();
    }, true);
    document.addEventListener("mousedown", function onDoc(e){
      if(!root.isConnected){ document.removeEventListener("mousedown", onDoc, true); if(HL){ CSS.highlights.delete("ed-multi"); } return; }
      if(!multi.length || root.contains(e.target)) return;
      if(opts.keepMulti && e.target.closest && e.target.closest(opts.keepMulti)) return;   // the format buttons and their lists
      clearMulti();
    }, true);
    // Runs fn once for each piece, with the selection set to that piece (the current selection last), as one
    // step of 戻す. With only one piece it just runs fn on the current selection, as before. Afterwards the
    // pieces stay chosen, so another format can go on them too.
    function forEachPiece(fn){
      if(!multi.length){ fn(0, 1); return; }
      var pieces = multi.slice(), cur = bodySelection() || lastRange;
      if(cur && !cur.collapsed){ pieces.push(piecePos(cur)); }
      var sel = window.getSelection();
      root.focus();
      batching = true;
      try{
        pieces.forEach(function(p, i){
          sel.removeAllRanges();
          sel.addRange(pieceRange(p));
          fn(i, pieces.length);
        });
      } finally {
        batching = false;
      }
      record(false);
      multi = pieces.slice(0, -1);
      sel.removeAllRanges();
      sel.addRange(pieceRange(pieces[pieces.length - 1]));
      showMulti();
    }

    // 下線・取り消し線 on the current selection (v1.0.196). Chromium takes both for one text-decoration: putting
    // 下線 over a 取り消し線 removed the 取り消し線 (and the other way round), and 下線 over part of one put a
    // 取り消し線 on letters after it that never had one. So while one is put on, the other's elements are plain
    // spans the browser does not look at (data-deco-keep keeps the tag), and become what they were afterwards.
    // The letters do not change, so the selection is kept by letter positions (piecePos).
    var DECO_OTHER = { underline: "s, strike, del", strikeThrough: "u" };
    function decorate(cmd){
      var others = DECO_OTHER[cmd] ? root.querySelectorAll(DECO_OTHER[cmd]) : [];
      if(!others.length){ document.execCommand(cmd); return; }
      var sel = window.getSelection();
      function retag(el, tag){
        var n = document.createElement(tag);
        Array.prototype.forEach.call(el.attributes, function(a){ n.setAttribute(a.name, a.value); });
        while(el.firstChild){ n.appendChild(el.firstChild); }
        el.replaceWith(n);
        return n;
      }
      function keepSel(fn){
        var cur = bodySelection(), p = cur ? piecePos(cur) : null;
        fn();
        if(p){ sel.removeAllRanges(); sel.addRange(pieceRange(p)); }
      }
      var was = batching;
      batching = true;   // the input event of the command must not record the body while they are hidden
      try{
        keepSel(function(){
          Array.prototype.forEach.call(others, function(el){
            retag(el, "span").setAttribute("data-deco-keep", el.tagName.toLowerCase());
          });
        });
        document.execCommand(cmd);
      } finally {
        keepSel(function(){
          Array.prototype.forEach.call(root.querySelectorAll("span[data-deco-keep]"), function(el){
            var tag = el.getAttribute("data-deco-keep");
            retag(el, /^(s|strike|del|u)$/.test(tag) ? tag : "span").removeAttribute("data-deco-keep");
          });
        });
        batching = was;
      }
      if(!was){ record(false); }
    }

    /* ---------- caret ---------- */
    function saveRange(){
      var sel = window.getSelection();
      if(sel && sel.rangeCount && root.contains(sel.getRangeAt(0).startContainer)){
        lastRange = sel.getRangeAt(0).cloneRange();
      }
    }
    ["keyup", "mouseup", "input", "focus"].forEach(function(ev){ root.addEventListener(ev, saveRange); });
    document.addEventListener("selectionchange", function(){ if(document.activeElement === root){ saveRange(); } });

    function topBlock(node){
      while(node && node.parentNode !== root){ node = node.parentNode; }
      return node;
    }
    function placeCaret(node, atEnd){
      var r = document.createRange();
      r.selectNodeContents(node);
      r.collapse(!atEnd);
      var sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(r);
      lastRange = r.cloneRange();
    }

    // Puts a row at the range: between blocks, splitting the line the caret is in.
    function insertRowAt(range, row){
      if(!range || !root.contains(range.startContainer)){
        ensureEnds();
        var last = root.lastChild;
        if(last && !last.textContent.trim() && !isRow(last)){ root.insertBefore(row, last); } else { root.appendChild(row); }
        ensureEnds();
        return;
      }
      var block = range.startContainer === root ? root.childNodes[range.startOffset] || null : topBlock(range.startContainer);
      if(!block){ root.appendChild(row); ensureEnds(); return; }
      if(isRow(block) || block.tagName === "UL" || block.tagName === "OL"){
        root.insertBefore(row, block.nextSibling);
        ensureEnds();
        return;
      }
      // Empty lines opened by a click below the text (padTo) are kept down to this one: the image goes there.
      keepPadsTo(block);
      // The image goes in at the top of the line the caret is on (v1.0.180): that line moves below the image
      // (beside it, once it is made 右文章・左文章). Before, the line was split at the caret and the image went
      // after it, so a click on a line (the caret at its end) always put the image one line lower.
      // A long line that wraps is split where the caret's screen line starts.
      var caretAt = textOffset(block, range.startContainer, range.startOffset);
      var start = lineStart(block, caretAt);
      if(start <= 0){
        root.insertBefore(row, block);
        ensureEnds();
        placeAt(block, caretAt);
        return;
      }
      var cut = document.createRange();
      var p = pointAt(block, start);
      cut.setStart(p.node, p.offset);
      cut.setEnd(block, block.childNodes.length);
      var rest = document.createElement(block.tagName === "P" || block.tagName === "DIV" ? "p" : block.tagName.toLowerCase());
      rest.appendChild(cut.extractContents());
      root.insertBefore(row, block.nextSibling);
      root.insertBefore(rest, row.nextSibling);
      ensureEnds();
      placeAt(rest, caretAt - start);
    }
    // Letters from the start of block to (node, offset).
    function textOffset(block, node, offset){
      var r = document.createRange();
      r.selectNodeContents(block);
      try{ r.setEnd(node, offset); } catch(e){ return 0; }
      return r.toString().length;
    }
    // The text node and offset of letter n in block (its end when n is past the last letter).
    function pointAt(block, n){
      var w = document.createTreeWalker(block, NodeFilter.SHOW_TEXT, null), t, last = null;
      while((t = w.nextNode())){
        if(n <= t.data.length){ return { node: t, offset: n }; }
        n -= t.data.length;
        last = t;
      }
      return last ? { node: last, offset: last.data.length } : { node: block, offset: 0 };
    }
    function letterRect(block, n){
      var a = pointAt(block, n), b = pointAt(block, n + 1);
      if(a.node.nodeType !== 3) return null;
      if(a.offset >= a.node.data.length){
        if(b.node === a.node) return null;
        a = { node: b.node, offset: 0 };
      }
      var r = document.createRange();
      r.setStart(a.node, a.offset);
      r.setEnd(a.node, a.offset + 1);
      var q = r.getClientRects();
      return q.length ? q[q.length - 1] : null;
    }
    // Where the screen line holding letter `at` starts, when block wraps into several lines.
    function lineStart(block, at){
      var len = block.textContent.length;
      if(!len) return 0;
      var ref = letterRect(block, Math.min(at, len - 1));
      if(!ref || !ref.height) return 0;
      var n = Math.min(at, len - 1);
      while(n > 0){
        var q = letterRect(block, n - 1);
        if(q && q.height && q.bottom <= ref.top + 1) break;   // that letter is on the line above
        n--;
      }
      return n;
    }
    function placeAt(block, n){
      var p = pointAt(block, n);
      var r = document.createRange();
      r.setStart(p.node, p.offset);
      r.collapse(true);
      var sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(r);
      lastRange = r.cloneRange();
    }

    // 「本文へ」: at the caret, or beside the chosen image when one is chosen.
    function insertImage(ref){
      if((isVideo(selected) || isRule(selected)) && selected.isConnected){
        // Beside a chosen video there is no room in its row: the image goes below it (a wrapped one: below
        // the text beside it too, v1.0.173, or it would cut that text off the video).
        var unit = [selected].concat(isFloat(selected) ? besideNodes(selected) : []);
        var below = unit[unit.length - 1];
        deselect();
        root.insertBefore(buildRow([{ ref: ref, size: NEW_SIZE, align: "" }]), below.nextSibling);
        ensureEnds();
      } else if(selected && selected.isConnected){
        var items = itemsOf(selected).concat([{ ref: ref, size: NEW_SIZE, align: "" }]);
        var row = buildRow(items);
        selected.replaceWith(row);
        select(row);
      } else {
        insertRowAt(lastRange, buildRow([{ ref: ref, size: NEW_SIZE, align: "" }]));
      }
      changed();
    }
    // Taking an image out of the text (the attachment stays).
    function removeRef(ref){
      Array.prototype.forEach.call(root.querySelectorAll('figure[data-ref="' + ref + '"]'), function(f){
        var row = f.parentNode;
        var items = itemsOf(row).filter(function(it){ return it.ref !== ref; });
        if(!items.length){
          if(row === selected){ deselect(); }
          row.remove();
        } else {
          var nr = buildRow(items);
          if(row === selected){ selected = null; row.replaceWith(nr); select(nr); } else { row.replaceWith(nr); }
        }
      });
      ensureEnds();
      changed();
    }
    // Putting attached image ref into the text with use(ref): the page may hand back a copy of it
    // instead, when it is already in the text (v1.0.129, opts.placeRef).
    function place(ref, use){
      if(opts.placeRef){ opts.placeRef(ref, use); } else { use(ref); }
    }
    // One image in the text twice (saved before v1.0.129): every later place gets its own copy, one at a time
    // (a row is rebuilt by each change).
    function splitDuplicates(){
      var seen = [], dup = null;
      Array.prototype.some.call(root.querySelectorAll("figure[data-ref]"), function(f){
        var r = Number(f.getAttribute("data-ref"));
        if(seen.indexOf(r) >= 0){ dup = f; return true; }
        seen.push(r);
        return false;
      });
      if(!dup) return;
      var ref = Number(dup.getAttribute("data-ref"));
      place(ref, function(r){
        // Not a step of 戻す (v1.0.342): the steps kept until now take the copy too. 戻す went back to one image in two
        // places, where writing on one changed both.
        if(dup.isConnected && lastBody !== null){
          lastBody = secondPlaceTo(lastBody, ref, r);
          undoStack.concat(redoStack).forEach(function(s){ s.body = secondPlaceTo(s.body, ref, r); });
        }
        replaceFigure(dup, r);
        splitDuplicates();
      });
    }
    // body with the second place of image ref given to newRef.
    function secondPlaceTo(body, ref, newRef){
      var n = 0;
      return body.split("\n").map(function(l){
        if(n > 1 || !M.isLine(l)) return l;
        var hit = false, items = M.parse(l);
        items.forEach(function(it){ if(it.ref === ref && ++n === 2){ it.ref = newRef; hit = true; } });
        return hit ? items.map(function(it){ return M.text(it.ref, it.size, it.align); }).join("") : l;
      }).join("\n");
    }
    function refreshImages(){
      Array.prototype.forEach.call(root.querySelectorAll("figure[data-ref]"), loadImage);
    }
    // Puts another attached image in the place of the one in fig, keeping its row (size, 右文章・左文章,
    // the text beside it). The old image stays attached, just no longer placed in the text.
    function replaceFigure(fig, newRef){
      if(!fig || !fig.isConnected || !newRef) return;
      var row = fig.parentNode;
      var idx = Array.prototype.indexOf.call(row.querySelectorAll("figure[data-ref]"), fig);
      var items = itemsOf(row);
      if(idx < 0 || items[idx].ref === newRef) return;
      items[idx].ref = newRef;
      var nr = buildRow(items);
      var wasSelected = row === selected;
      row.replaceWith(nr);
      if(wasSelected){ selected = null; select(nr, nr.querySelectorAll("figure[data-ref]")[idx]); }
      ensureEnds();
      changed();
    }
    // The text beside a wrapped image: the lines after it that start within its height (the dashed frame,
    // markWraps), always the first one. Nothing for any other image.
    function besideNodes(row){
      var list = [];
      if(!isFloat(row)) return list;
      var bottom = row.getBoundingClientRect().bottom;
      for(var n = row.nextSibling; n && !isBreak(n); n = n.nextSibling){
        if(n.nodeType !== 1){ continue; }
        if(list.length && n.getBoundingClientRect().top >= bottom - 1){ break; }
        list.push(n);
      }
      return list;
    }
    // n with what moves along with it: a wrapped image or a line beside one gives the image and its
    // text, anything else just itself.
    function unitContaining(n){
      if(isFloat(n)){ return [n].concat(besideNodes(n)); }
      for(var p = n.previousSibling; p; p = p.previousSibling){
        if(isBreak(p)){
          if(isFloat(p)){ var u = [p].concat(besideNodes(p)); if(u.indexOf(n) >= 0){ return u; } }
          break;
        }
      }
      return [n];
    }

    /* ---------- the toolbar of a chosen image ---------- */
    function select(row, fig){
      deselect();
      selected = row;
      row.classList.add("selected");
      if(isVideo(row)){ videoToolbar(row); return; }
      if(isRule(row)){ ruleToolbar(row); return; }
      var figs = row.querySelectorAll("figure[data-ref]");
      var target = fig || figs[0];
      if(figs.length > 1){ target.classList.add("target"); }
      var item = itemsOf(row)[Array.prototype.indexOf.call(figs, target)];
      var align = itemsOf(row).filter(function(it){ return it.align; }).map(function(it){ return it.align; })[0] || "中央";
      toolbar = document.createElement("div");
      toolbar.className = "ed-toolbar";
      toolbar.innerHTML =
        (opts.paperPct && opts.paperPct(item.ref)
          ? '<span class="ed-group ed-note" title="白紙は、本文の文字と同じ大きさで書けるように、決めた大きさのまま出ます。大きさ・形は白紙の右・下・右下の金色のつまみで変えます">白紙：つまみで大きさを変える</span>'
          : '<span class="ed-group">' + SIZES.map(function(s){
              return '<button type="button" data-size="' + s + '" class="' + (item.size === s ? "on" : "") + '">' + s + '</button>';
            }).join("") + '</span>') +
        '<span class="ed-group">' + ALIGNS.map(function(a){
          return '<button type="button" data-align="' + a + '" class="' + (align === a ? "on" : "") + '"' +
                 (ALIGN_TITLE[a] ? ' title="' + ALIGN_TITLE[a] + '"' : '') + '>' + (ALIGN_LABEL[a] || a) + '</button>';
        }).join("") + '</span>' +
        // v1.0.233: draw on it right here in the body, with the 書き込み tools (the bar comes to the top of the window)
        (opts.onDraw ? '<span class="ed-group"><button type="button" data-draw="1" class="ed-draw" title="この画像に、本文の中でそのまま描きます（画像の書き込みと同じ道具。外を押すか Esc で描き終わります）">✎ ここに描く</button></span>' : '') +
        // v1.0.291: the 「🔍 大きく表示」 button is gone; double-clicking the image shows it on the right (opts.onShow)
        (opts.onSwap ? '<span class="ed-group"><button type="button" data-swap="1" title="この画像を、別の添付画像に入れ替えます（位置・大きさ・横の文章はそのまま）">⇄ 入れ替え</button></span>' : '') +
        '<span class="ed-group">' +
          '<button type="button" data-move="-1" title="上へ移動（右文章・左文章の画像は、横の文章も一緒に動きます）">↑</button>' +
          '<button type="button" data-move="1" title="下へ移動（右文章・左文章の画像は、横の文章も一緒に動きます）">↓</button>' +
          '<button type="button" data-remove="1" title="本文から外す（添付は残ります）">本文から外す</button>' +
        '</span>' +
        '<span class="ed-group">' +
          '<button type="button" data-line="-1" title="この画像の上に文字を書く行を足します（Shift+Enter）">＋上に行</button>' +
          '<button type="button" data-line="1" title="この画像の下に文字を書く行を足します（Enter）">＋下に行</button>' +
        '</span>';
      document.body.appendChild(toolbar);
      if(opts.paperPct && opts.paperPct(item.ref) && opts.paperBounds && opts.paperResize){ addPaperGrips(target); }
      placeToolbar();
      toolbar.addEventListener("mousedown", function(e){ e.preventDefault(); });
      Array.prototype.forEach.call(toolbar.querySelectorAll("button"), function(b){
        b.addEventListener("click", function(){ toolbarAction(b, target); });
      });
    }
    // 白紙のつまみ (v1.0.251, the owner): a blank chosen in the body has grips on its right, bottom and corner. The
    // paper grows or shrinks to the right and down; what is drawn on it keeps its place and size, and it never
    // gets smaller than that (opts.paperBounds). While dragging, the picture takes the new shape at once, so the
    // text under it moves; at the end opts.paperResize(ref, w, h) makes the blank of that size (app.js).
    var paperGrips = [], paperFig = null, paperDrag = null;
    function addPaperGrips(fig){
      paperFig = fig;
      [["e", "右へ広げる・縮める"], ["s", "下へ広げる・縮める"], ["se", "右下へ広げる・縮める"]].forEach(function(gr){
        var el = document.createElement("div");
        el.className = "ed-paper-grip ed-paper-grip-" + gr[0];
        el.setAttribute("data-grip", gr[0]);
        el.title = "つまんで白紙の大きさ・形を変えます（" + gr[1] + "）。描いたものの大きさと位置はそのままで、描いたものより小さくはなりません";
        el.addEventListener("pointerdown", startPaperGrip);
        el.addEventListener("pointermove", movePaperGrip);
        el.addEventListener("pointerup", endPaperGrip);
        el.addEventListener("pointercancel", endPaperGrip);
        el.addEventListener("lostpointercapture", endPaperGrip);
        el.addEventListener("mousedown", function(e){ e.preventDefault(); });
        document.body.appendChild(el);
        paperGrips.push(el);
      });
    }
    function removePaperGrips(){
      if(paperDrag || !paperGrips) return;
      paperGrips.forEach(function(el){ el.remove(); });
      paperGrips = [];
      paperFig = null;
    }
    function placePaperGrips(){
      if(!paperGrips || !paperGrips.length) return;
      var img = paperFig && paperFig.isConnected && paperFig.querySelector("img");
      var r = img ? img.getBoundingClientRect() : null;
      paperGrips.forEach(function(el){
        if(!r || !r.width){ el.style.display = "none"; return; }
        el.style.display = "";
        var id = el.getAttribute("data-grip"), w = el.offsetWidth, h = el.offsetHeight;
        var x = id === "s" ? r.left + r.width / 2 - w / 2 : r.right - w;
        var y = id === "e" ? r.top + r.height / 2 - h / 2 : r.bottom - h;
        el.style.left = Math.round(x) + "px";
        el.style.top = Math.round(y) + "px";
      });
    }
    function startPaperGrip(e){
      if(e.button !== 0 || paperDrag || !paperFig || !paperFig.isConnected) return;
      e.preventDefault();
      e.stopPropagation();
      var ref = Number(paperFig.getAttribute("data-ref")), b = opts.paperBounds(ref), img = paperFig.querySelector("img");
      if(!b || !img) return;
      var r = img.getBoundingClientRect();
      // hf: a blank in the middle of its line grows to both sides, so its right edge moves only half as far as the
      // width. Learned from the first change (as the grips in the editor did, v1.0.235), so the edge keeps up with
      // the pointer; one at the right keeps 1.
      paperDrag = { id: e.currentTarget.getAttribute("data-grip"), el: e.currentTarget, pointer: e.pointerId, ref: ref,
                    fig: paperFig, img: img, b: b, x: e.clientX, y: e.clientY, k: b.w / Math.max(r.width, 1),
                    w: b.w, h: b.h, left0: r.left, width0: r.width, hf: 1, learned: false };
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch(err){}
      document.documentElement.classList.add("ed-paper-gripping");
    }
    function movePaperGrip(e){
      var g = paperDrag;
      if(!g || e.pointerId !== g.pointer) return;
      e.preventDefault();
      var w = g.b.w, h = g.b.h;
      if(g.id !== "s"){ w = Math.round(g.b.w + (e.clientX - g.x) * g.k * g.hf); }
      if(g.id !== "e"){ h = Math.round(g.b.h + (e.clientY - g.y) * g.k); }
      w = Math.min(Math.max(w, g.b.lo.w), g.b.hi.w);
      h = Math.min(Math.max(h, g.b.lo.h), g.b.hi.h);
      if(w === g.w && h === g.h) return;
      g.w = w;
      g.h = h;
      paperWidth(g.fig, g.b.pct(w));
      g.img.style.aspectRatio = w + " / " + h;
      if(!g.learned && g.id !== "s"){
        var r1 = g.img.getBoundingClientRect(), dw = r1.width - g.width0;
        if(Math.abs(dw) >= 4){
          var a = Math.min(1, Math.max(0, (g.left0 - r1.left) / dw));
          g.hf = a < 0.8 ? 1 / (1 - a) : 1;
          g.learned = true;
        }
      }
      placeToolbar();
      scheduleWraps();
    }
    function endPaperGrip(e){
      var g = paperDrag;
      if(!g || (e && e.pointerId !== g.pointer)) return;
      paperDrag = null;
      try { g.el.releasePointerCapture(g.pointer); } catch(err){}
      document.documentElement.classList.remove("ed-paper-gripping");
      if(!selected || !selected.contains(g.fig)){ removePaperGrips(); }   // the blank was let go of meanwhile
      if(g.w === g.b.w && g.h === g.b.h) return;
      // Until the new blank is made the picture keeps the dragged shape; refreshImages (app.js) then shows it.
      opts.paperResize(g.ref, g.w, g.h).then(null, function(){ if(g.fig.isConnected){ loadImage(g.fig); placeToolbar(); } });
    }
    // A chosen video: its size, where it sits, YouTube, moving, taking it out, and the lines around it.
    function videoToolbar(row){
      var v = videoOf(row);
      var what = v.pdf ? "PDF" : "動画";
      toolbar = document.createElement("div");
      toolbar.className = "ed-toolbar";
      toolbar.innerHTML =
        '<span class="ed-group">' + SIZES.map(function(s){
          return '<button type="button" data-size="' + s + '" class="' + (v.size === s ? "on" : "") + '">' + s + '</button>';
        }).join("") + '</span>' +
        '<span class="ed-group">' + ALIGNS.map(function(a){
          return '<button type="button" data-align="' + a + '" class="' + ((v.align || "中央") === a ? "on" : "") + '"' +
                 (VIDEO_ALIGN_TITLE[a] ? ' title="' + VIDEO_ALIGN_TITLE[a] + '"' : '') + '>' + (ALIGN_LABEL[a] || a) + '</button>';
        }).join("") + '</span>' +
        // v1.0.198: plays it in the video window, as a click does on the reading screen, so it can be watched
        // while writing (until then it opened YouTube in the browser).
        (v.pdf ? '<span class="ed-group"><button type="button" data-open="1" title="この PDF を開きます">📄 開く</button>' :
        '<span class="ed-group"><button type="button" data-open="1" title="この動画を再生します（YouTube はいつものブラウザの小さな窓で、広告なしで。見ながら書き続けられます）">▶ 再生</button>') +
          // 動画ファイル (v1.0.201): another video from this PC in the same place, size and position.
          (V.replace && !v.pdf ? '<button type="button" data-replace="1" title="この動画を、パソコンの動画ファイルに入れ替えます（同じ場所・同じ大きさのまま。YouTube の動画なら、その絵を引き継ぎます）">🎞 動画ファイルに差し替え</button>' : '') +
          // v1.0.202: a 動画ファイル shows the picture of the same video on YouTube.
          (V.pic && v.file ? '<button type="button" data-pic="1" title="同じ動画を YouTube に載せていれば、YouTube で見えていた絵をこの動画の絵にします">🖼 YouTube の絵にする</button>' : '') +
        '</span>' +
        '<span class="ed-group">' +
          '<button type="button" data-move="-1" title="上へ移動（右文章・左文章の' + what + 'は、横の文章も一緒に動きます）">↑</button>' +
          '<button type="button" data-move="1" title="下へ移動（右文章・左文章の' + what + 'は、横の文章も一緒に動きます）">↓</button>' +
          '<button type="button" data-remove="1" title="この' + what + 'を本文から外します' + (v.pdf ? '（PDF の添付はそのまま残ります）' : '') + '">本文から外す</button>' +
        '</span>' +
        '<span class="ed-group">' +
          '<button type="button" data-line="-1" title="この動画の上に文字を書く行を足します（Shift+Enter）">＋上に行</button>' +
          '<button type="button" data-line="1" title="この動画の下に文字を書く行を足します（Enter）">＋下に行</button>' +
        '</span>';
      document.body.appendChild(toolbar);
      placeToolbar();
      toolbar.addEventListener("mousedown", function(e){ e.preventDefault(); });
      Array.prototype.forEach.call(toolbar.querySelectorAll("button"), function(b){
        b.addEventListener("click", function(){ toolbarAction(b, null); });
      });
    }
    // A chosen 区切り線 (v1.0.194): its colour (the text colours), kind and thickness (lists), moving, deleting,
    // and the lines around it.
    function ruleToolbar(row){
      var r = ruleOf(row);
      var colors = R.colors || [];
      var custom = r.color && !colors.some(function(c){ return c.v.toUpperCase() === r.color; });
      function options(list, now){
        return list.map(function(s){ return '<option value="' + s + '"' + (s === now ? " selected" : "") + '>' + s + '</option>'; }).join("");
      }
      toolbar = document.createElement("div");
      toolbar.className = "ed-toolbar ed-rule-bar";
      toolbar.innerHTML =
        '<span class="ed-group">' +
          '<button type="button" class="ed-swatch ed-swatch-std' + (!r.color ? " on" : "") + '" data-color="" title="標準の色（文字と同じ色）">標準</button>' +
          colors.map(function(c){
            return '<button type="button" class="ed-swatch' + (r.color === c.v.toUpperCase() ? " on" : "") + '" data-color="' + c.v.toUpperCase() +
                   '" title="' + c.n + '" style="background:' + c.v + '"></button>';
          }).join("") +
          '<label class="ed-swatch-more' + (custom ? " on" : "") + '" title="ほかの色を選びます">' +
            (custom ? '<span class="ed-swatch-dot" style="background:' + r.color + '"></span>' : '') + 'その他…' +
            '<input type="color" value="' + (r.color || "#E53935").toLowerCase() + '"></label>' +
        '</span>' +
        '<span class="ed-group">' +
          '<label class="ed-sel">線種 <select data-rule="style">' + options(RULE_STYLES, r.style) + '</select></label>' +
          '<label class="ed-sel">太さ <select data-rule="width">' + options(RULE_WIDTHS, r.width) + '</select></label>' +
        '</span>' +
        '<span class="ed-group">' +
          '<button type="button" data-move="-1" title="上へ移動">↑</button>' +
          '<button type="button" data-move="1" title="下へ移動">↓</button>' +
          '<button type="button" data-remove="1" title="この区切り線を消します（Delete でも消せます）">線を消す</button>' +
        '</span>' +
        '<span class="ed-group">' +
          '<button type="button" data-line="-1" title="この線の上に文字を書く行を足します（Shift+Enter）">＋上に行</button>' +
          '<button type="button" data-line="1" title="この線の下に文字を書く行を足します（Enter）">＋下に行</button>' +
        '</span>';
      document.body.appendChild(toolbar);
      placeToolbar();
      // The lists and the colour picker need their own clicks; the buttons keep the editor's focus.
      toolbar.addEventListener("mousedown", function(e){
        if(!(e.target.closest && e.target.closest("select, input, label"))){ e.preventDefault(); }
      });
      Array.prototype.forEach.call(toolbar.querySelectorAll("button"), function(b){
        b.addEventListener("click", function(){ toolbarAction(b, null); });
      });
      Array.prototype.forEach.call(toolbar.querySelectorAll("select"), function(s){
        s.addEventListener("change", function(){
          var p = {};
          p[s.getAttribute("data-rule")] = s.value;
          if(selected === row){ updateRule(row, p); }
        });
      });
      var pick = toolbar.querySelector('input[type="color"]');
      pick.addEventListener("change", function(){
        if(selected === row && /^#[0-9a-f]{6}$/i.test(pick.value)){ updateRule(row, { color: pick.value.toUpperCase() }); }
      });
    }
    function deselect(){
      if(selected){
        selected.classList.remove("selected");
        Array.prototype.forEach.call(selected.querySelectorAll(".target"), function(f){ f.classList.remove("target"); });
      }
      selected = null;
      if(toolbar){ toolbar.remove(); toolbar = null; }
      removePaperGrips();
    }
    function placeToolbar(){
      placePaperGrips();
      if(!toolbar || !selected) return;
      var r = selected.getBoundingClientRect();
      var w = toolbar.offsetWidth, h = toolbar.offsetHeight;
      var left = Math.min(Math.max(8, r.left + r.width / 2 - w / 2), window.innerWidth - w - 8);
      var top = r.top - h - 8;
      if(top < 8){ top = Math.min(r.bottom + 8, window.innerHeight - h - 8); }
      toolbar.style.left = left + "px";
      toolbar.style.top = top + "px";
    }
    window.addEventListener("scroll", placeToolbar, true);
    window.addEventListener("resize", placeToolbar);

    function toolbarAction(b, target){
      var row = selected;
      if(!row) return;
      if(isVideo(row)){
        if(b.hasAttribute("data-open")){ if(V.open){ V.open(videoOf(row)); } return; }
        // 「🖼 YouTube の絵にする」 (v1.0.202): the body stays as it is; the row is drawn again with the new picture.
        if(b.hasAttribute("data-pic")){
          V.pic(videoOf(row), function(){
            if(!row.isConnected) return;
            var built = buildVideoRow(videoOf(row));
            row.replaceWith(built);
            select(built);
            changed();
          });
          return;
        }
        if(b.hasAttribute("data-replace")){
          V.replace(videoOf(row), function(nv){
            if(!row.isConnected) return;
            var old = videoOf(row);
            var built = buildVideoRow({ id: nv.id, start: nv.start || 0, file: !!nv.file, size: old.size, align: old.align });
            row.replaceWith(built);
            ensureEnds();
            select(built);
            changed();
          });
          return;
        }
        if(b.hasAttribute("data-size") || b.hasAttribute("data-align")){
          var v = videoOf(row);
          if(b.hasAttribute("data-size")){ v.size = b.getAttribute("data-size"); }
          else { v.align = b.getAttribute("data-align") === "中央" ? "" : b.getAttribute("data-align"); }
          var nv = buildVideoRow(v);
          var videoFloat = !isFloat(row) && isFloat(nv);
          row.replaceWith(nv);
          if(videoFloat){ breakAfter(nv); }   // the text after it stays below it (v1.0.295)
          ensureEnds();
          select(nv);
          changed();
          return;
        }
        // ↑ ↓, 本文から外す and the lines around it: as for an image (below).
      }
      if(isRule(row) && b.hasAttribute("data-color")){
        updateRule(row, { color: b.getAttribute("data-color") });
        return;
      }   // ↑ ↓, 線を消す and the lines around it: as for an image (below).
      var figs = Array.prototype.slice.call(row.querySelectorAll("figure[data-ref]"));
      var idx = Math.max(0, figs.indexOf(target));
      var items = itemsOf(row);
      if(b.hasAttribute("data-draw")){
        var drawImg = figs[idx] && figs[idx].querySelector("img");
        deselect();
        if(drawImg){ opts.onDraw(items[idx].ref, drawImg); }
        return;
      }
      if(b.hasAttribute("data-line")){
        openLine(row, b.getAttribute("data-line") === "1", true);
        return;
      }
      if(b.hasAttribute("data-swap")){
        var swapFig = figs[idx];
        opts.onSwap(items[idx].ref, function(newRef){ place(newRef, function(r){ replaceFigure(swapFig, r); }); });
        return;
      }
      if(b.hasAttribute("data-size")){
        items[idx].size = b.getAttribute("data-size");
        // A wrapped row is one width: its size is the row's.
        if(/float/.test(row.className)){ items.forEach(function(it){ it.size = items[idx].size; }); }
      } else if(b.hasAttribute("data-align")){
        var a = b.getAttribute("data-align");
        items.forEach(function(it){ it.align = a === "中央" ? "" : a; });
      } else if(b.hasAttribute("data-move")){
        var up = b.getAttribute("data-move") === "-1";
        // A wrapped image moves together with the text beside it (v1.0.104): moved alone, it only hopped
        // past that text, which then looked as if the text had moved and the image stayed.
        var unit = [row].concat(besideNodes(row));
        // The text kept below it (回り込みここまで, v1.0.295) stays below it at its new place too.
        var endAt = unit[unit.length - 1].nextSibling;
        while(endAt && endAt.nodeType !== 1){ endAt = endAt.nextSibling; }
        var carry = wrapEndHere(endAt) ? endAt : null;
        var edge = up ? unit[0] : unit[unit.length - 1];
        var sib = up ? edge.previousSibling : edge.nextSibling;
        if(isAuto(sib)){ sib = up ? sib.previousSibling : sib.nextSibling; }   // it belongs to the image above
        if(!sib) return;
        // Past the empty line kept at the very start or end there is nowhere to go: moving would
        // only add another empty line there each time (ensureEnds), and saved, a blank line.
        if(sib === (up ? root.firstChild : root.lastChild) && !isRow(sib) && !sib.textContent.trim() && !sib.querySelector("img")) return;
        // It hops over one block: a plain line, or another wrapped image with the text beside it.
        var block = unitContaining(sib);
        var hopTo = up ? block[0] : block[block.length - 1].nextSibling;
        unit.forEach(function(n){ root.insertBefore(n, hopTo); });
        if(carry){ carry.removeAttribute("data-wrap-end"); breakAfter(unit[unit.length - 1]); }
        ensureEnds();
        placeToolbar();
        row.scrollIntoView({ block: "nearest" });
        changed();
        return;
      } else if(b.hasAttribute("data-remove")){
        var rest = items.filter(function(it, i){ return i !== idx; });
        deselect();
        if(rest.length){ row.replaceWith(buildRow(rest)); } else { row.remove(); }
        ensureEnds();
        changed();
        return;
      }
      var nr = buildRow(items);
      var madeFloat = !isFloat(row) && isFloat(nr);
      row.replaceWith(nr);
      if(madeFloat){ breakAfter(nr); }   // the text after it stays below it (v1.0.295)
      ensureEnds();   // 右文章・左文章 on or off: the empty line beside it (ensureWrapLines)
      select(nr, nr.querySelectorAll("figure[data-ref]")[idx]);
      changed();
    }

    // Images placed one after another have no line between them, and an image row cannot take the
    // caret, so there was nowhere to write between them. openLine puts the caret on the line above or
    // below the row, opening an empty one (data-gap, see ensureWrapLines) when there is none, or
    // always with fresh (Enter).
    function openLine(row, below, fresh){
      var sib = below ? row.nextSibling : row.previousSibling;
      var line = !fresh && sib && sib.nodeType === 1 && !isRow(sib) ? sib : null;
      if(!line){
        line = para();
        line.setAttribute("data-gap", "");
        root.insertBefore(line, below ? row.nextSibling : row);
      }
      deselect();
      root.focus({ preventScroll: true });
      placeCaret(line, !below);
      markWraps();
      updateEmpty();
      line.scrollIntoView({ block: "nearest" });
    }
    // A click in the space between two images opens a line there.
    function gapAt(y){
      var kids = root.children;
      for(var i = 0; i + 1 < kids.length; i++){
        if(!isRow(kids[i]) || !isRow(kids[i + 1])) continue;
        if(y >= kids[i].getBoundingClientRect().bottom - 1 && y <= kids[i + 1].getBoundingClientRect().top + 1){ return kids[i]; }
      }
      return null;
    }

    root.addEventListener("mousedown", function(e){
      var row = e.target.closest && e.target.closest(".ed-row");
      if(row && root.contains(row)){
        select(row, e.target.closest("figure"));
      } else {
        deselect();
        var above = e.target === root && e.button === 0 ? gapAt(e.clientY) : null;
        if(above){ e.preventDefault(); openLine(above, true); }
        else if(e.button === 0 && !e.shiftKey && padTo(e.clientY)){ e.preventDefault(); }   // below the text (v1.0.178)
      }
    });
    // Double-clicking an image in the text shows it large.
    // A blank (白紙・描く場所) is drawn on instead, right there (v1.0.233).
    root.addEventListener("dblclick", function(e){
      var pf = opts.onDraw && e.target.closest && e.target.closest("figure.paper-fig[data-ref]");
      if(pf && root.contains(pf) && pf.querySelector("img")){
        deselect();
        opts.onDraw(Number(pf.getAttribute("data-ref")), pf.querySelector("img"));
        return;
      }
      var fig = opts.onShow && e.target.closest && e.target.closest("figure[data-ref]");
      if(fig && root.contains(fig)){ opts.onShow(Number(fig.getAttribute("data-ref"))); }
    });
    document.addEventListener("mousedown", function(e){
      if(!selected) return;
      if(root.contains(e.target) || (toolbar && toolbar.contains(e.target))) return;
      if(paperGrips && paperGrips.indexOf(e.target) >= 0) return;   // 白紙のつまみ (v1.0.251)
      // A chosen 区切り線 stays chosen while 「文字の色」 colours it (v1.0.221, opts.rule.keep = its button and list).
      if(isRule(selected) && R.keep && e.target.closest && e.target.closest(R.keep)) return;
      if(e.target.closest && e.target.closest(".thumb-inline")) return;   // 「本文へ」 adds beside the chosen image
      deselect();
    });
    root.addEventListener("keydown", function(e){
      if(!selected) return;
      if(e.key === "Delete" || e.key === "Backspace"){
        e.preventDefault();
        var row = selected;
        deselect();
        row.remove();
        ensureEnds();
        changed();
        return;
      }
      if(e.key === "Escape"){ deselect(); return; }
      // Enter opens a new line below the chosen image (Shift+Enter above); the arrow keys go to the
      // line above or below it, opening one between two images.
      if(e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
      if(e.key === "Enter"){ e.preventDefault(); openLine(selected, !e.shiftKey, true); return; }
      if(/^Arrow(Up|Down|Left|Right)$/.test(e.key)){
        e.preventDefault();
        openLine(selected, e.key === "ArrowDown" || e.key === "ArrowRight", false);
      }
    });

    // Backspace at the very start of the line kept below a wrapped image (回り込みここまで, v1.0.295) takes that
    // end away: the line goes up beside the image, into the empty line there.
    // An empty line kept below the image (made with Enter at the start of the text there) just goes, and the end
    // moves to the line after it, so that text stays below the image (v1.0.307, bug check: Backspace in that empty
    // line took the end away, and all the text below came up beside the image). Delete at the end of the line
    // above it does the same (the browser joined the empty line up, and the end with it).
    function blankLine(n){
      return !!n && n.nodeType === 1 && n.tagName === "P" && !n.textContent.replace(/\u200b/g, "").length && !n.querySelector("img");
    }
    // Takes away blank (an empty line holding the end) when a line after it can hold the end, or nothing needs it.
    function dropBlankEnd(blank){
      var next = blank.nextSibling;
      while(next && next.nodeType !== 1){ next = next.nextSibling; }
      if(!next) return false;   // the last line: it goes up beside the image as any other
      blank.remove();
      if(!isBreak(next) && !isAuto(next) && !isGap(next) && !isPad(next)){ next.setAttribute("data-wrap-end", ""); }
      return true;
    }
    root.addEventListener("keydown", function(e){
      if(e.defaultPrevented || selected || e.isComposing || (e.key !== "Backspace" && e.key !== "Delete")) return;
      if(e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
      var sel = window.getSelection();
      if(!sel.rangeCount || !sel.isCollapsed) return;
      var range = sel.getRangeAt(0);
      if(!root.contains(range.startContainer)) return;
      var block = topBlock(range.startContainer);
      if(!block || block.nodeType !== 1 || block.parentNode !== root || isRow(block)) return;
      if(e.key === "Delete"){
        var below = block.nextSibling;
        while(below && below.nodeType !== 1){ below = below.nextSibling; }
        if(!wrapEndHere(below) || !blankLine(below)) return;
        var rest = document.createRange();
        rest.selectNodeContents(block);
        rest.setStart(range.startContainer, range.startOffset);
        if(rest.toString().replace(/\u200b/g, "") !== "" || rest.cloneContents().querySelector("img")) return;
        if(!dropBlankEnd(below)) return;
        e.preventDefault();
        changed();
        return;
      }
      if(!wrapEndHere(block)) return;
      if(blankLine(block)){
        var before = block.previousSibling;
        while(before && before.nodeType !== 1){ before = before.previousSibling; }
        var after = block.nextSibling;
        while(after && after.nodeType !== 1){ after = after.nextSibling; }
        if(dropBlankEnd(block)){
          e.preventDefault();
          if(before && !isRow(before) && !isAuto(before)){ placeCaret(/^(UL|OL)$/.test(before.tagName) && before.lastElementChild || before, true); }
          else if(after && after.isConnected && !isRow(after)){ placeCaret(/^(UL|OL)$/.test(after.tagName) && after.firstElementChild || after, false); }
          ensureEnds();
          changed();
          return;
        }
      }
      var line = block;
      if(/^(UL|OL)$/.test(block.tagName)){
        var n0 = range.startContainer;
        line = (n0.nodeType === 1 ? n0 : n0.parentNode).closest("li");
        if(!line || line !== block.firstElementChild) return;
      }
      var edge = document.createRange();
      edge.selectNodeContents(line);
      edge.setEnd(range.startContainer, range.startOffset);
      if(edge.toString().replace(/\u200b/g, "") !== "" || edge.cloneContents().querySelector("img")) return;
      e.preventDefault();
      block.removeAttribute("data-wrap-end");
      var prev = block.previousSibling;
      if(isAuto(prev)){ prev.remove(); }
      changed();
    });

    // Backspace at the start of a line right after an image (or Delete at the end of a line right
    // before one) made the browser delete the image (v1.0.60). An empty line there is removed
    // instead; with text in it nothing happens. An image is deleted by choosing it first.
    root.addEventListener("keydown", function(e){
      if(e.defaultPrevented || selected || e.isComposing || (e.key !== "Backspace" && e.key !== "Delete")) return;   // handled above (回り込みここまで)
      if(e.ctrlKey || e.metaKey || e.altKey) return;
      var sel = window.getSelection();
      if(!sel.rangeCount || !sel.isCollapsed) return;
      var range = sel.getRangeAt(0);
      if(!root.contains(range.startContainer)) return;
      var block = topBlock(range.startContainer);
      if(!block || block.nodeType !== 1 || !/^(P|H[1-6]|UL|OL)$/.test(block.tagName)) return;
      var back = e.key === "Backspace";
      function hasLetters(n){ return !!n.textContent.replace(/​/g, "").length; }
      // The empty last line right below an image goes with Backspace or Delete (v1.0.185). The caret is
      // let go (another Backspace must not reach the image); a click below the image opens a line again.
      // Only a line with nothing in it (v1.0.186): spaces typed there are letters, and Backspace takes one of them.
      if(!block.nextSibling && isRow(block.previousSibling) && block.tagName === "P" &&
         !hasLetters(block) && !block.querySelector("img")){
        e.preventDefault();
        block.remove();
        ensureEnds();
        sel.removeAllRanges();
        lastRange = null;
        root.blur();
        changed();
        return;
      }
      // An empty first line right above an image goes with Backspace too (v1.0.181): before, the blank line
      // above an image at the top could not be taken away.
      if(back && !block.previousSibling && isRow(block.nextSibling) && block.tagName === "P" &&
         !hasLetters(block) && !block.querySelector("img")){
        e.preventDefault();
        var first = block.nextSibling;
        block.remove();
        ensureEnds();
        var after = first.nextSibling;
        while(after && isRow(after)){ after = after.nextSibling; }
        if(after){ placeCaret(after, false); }
        changed();
        return;
      }
      if(!isRow(back ? block.previousSibling : block.nextSibling)) return;
      // In a list: its first item for Backspace, its last for Delete (v1.0.61).
      var line = block;
      if(/^(UL|OL)$/.test(block.tagName)){
        var n0 = range.startContainer;
        line = (n0.nodeType === 1 ? n0 : n0.parentNode).closest("li");
        if(!line || line.parentNode !== block || line !== (back ? block.firstElementChild : block.lastElementChild)) return;
      }
      var edge = document.createRange();
      edge.selectNodeContents(line);
      if(back){ edge.setEnd(range.startContainer, range.startOffset); } else { edge.setStart(range.startContainer, range.startOffset); }
      if(edge.toString() !== "" || edge.cloneContents().querySelector("img")) return;   // not at that edge
      e.preventDefault();
      if(line.textContent.trim() || line.querySelector("img")) return;
      if(line !== block){
        // An empty list item: only that item goes.
        line.remove();
        if(block.children.length){
          placeCaret(back ? block.firstElementChild : block.lastElementChild, !back);
          changed();
          return;
        }
      }
      var next = block.nextSibling, prev = block.previousSibling;
      block.remove();
      ensureEnds();
      function textLine(n){ return n && n.nodeType === 1 && n.isConnected && !isRow(n) ? n : null; }
      // The caret goes to the neighbouring line on the far side from the image, or to the line
      // ensureEnds put back in its place (the one kept after the last image).
      var to = textLine(back ? next : prev) || textLine(prev && prev.isConnected ? prev.nextSibling : root.firstChild);
      // Delete on the empty first line above an image: to the line below the image(s).
      if(!to && !back){ var n2 = next; while(n2 && isRow(n2)){ n2 = n2.nextSibling; } to = textLine(n2); }
      if(to){ placeCaret(to, !back); }
      changed();
    });

    // Enter at the very start of the first line beside a wrapped image or video is an ordinary Enter again
    // (v1.0.245, the owner): the text moves down beside the picture, which stays. v1.0.193–v1.0.244 put the
    // empty line above the picture instead, so both moved down and the owner could not break the text there.

    // Enter in the middle of a line with a mark (「①」「（１）」…, markHangs), or of a line going on under one
    // (v1.0.308, the owner: the rest started at the edge, under the mark): the rest goes on a line of its own
    // that starts with a space, before any colour or bold, so it is a line going on under the mark's text
    // (opts.hangJoin; app.js mdToHtml shows it so too, and older versions show a line indented by a space).
    // Enter at the end of the line is as before (a new line at the edge, for the next mark); before the text of a
    // line going on, an empty line goes above it.
    // v1.0.309 (bug check): a rest that starts with a mark itself (「①…②…」 split before ②) is the next item and
    // gets no space, or it stood a little to the right of ①; where the line wrapped by itself an empty line goes
    // between, as in any other line (v1.0.224, below), or nothing seemed to happen; text chosen in the line is
    // replaced by the break; and all of it is one step to undo.
    root.addEventListener("keydown", function(e){
      if(e.defaultPrevented || selected || e.isComposing || e.keyCode === 229) return;
      if(e.key !== "Enter" || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey || !opts.hangLabel) return;
      var sel = window.getSelection();
      if(!sel.rangeCount) return;
      var range = sel.getRangeAt(0);
      if(!root.contains(range.startContainer)) return;
      var block = topBlock(range.startContainer);
      if(!block || block.nodeType !== 1 || block.tagName !== "P" || block.parentNode !== root || !block.hasAttribute("data-hang")) return;
      if(!range.collapsed && topBlock(range.endContainer) !== block) return;
      var text = block.textContent, m = opts.hangLabel.exec(text);
      var lead = m ? m[0].length : /^[ \u00a0\u3000]*/.exec(text)[0].length;
      var before = document.createRange();
      before.setStart(block, 0);
      before.setEnd(range.startContainer, range.startOffset);
      var after = document.createRange();
      after.setStart(range.endContainer, range.endOffset);
      after.setEnd(block, block.childNodes.length);
      if(!after.toString().replace(/\u200b/g, "").trim()) return;
      if(before.toString().length <= lead){
        // before the text of a line going on under a mark: an empty line goes above it, and it stays as it is
        // (an empty line does not end what it goes on from, markHangs and mdToHtml)
        if(m || !range.collapsed || before.toString().replace(/[ \u00a0\u3000]/g, "")) return;
        e.preventDefault();
        clearMulti();
        var above = para();
        root.insertBefore(above, block);
        // the end of a wrapped image's text goes to the empty line, so that it opens below the image (v1.0.309)
        if(isWrapEnd(block)){ above.setAttribute("data-wrap-end", ""); block.removeAttribute("data-wrap-end"); }
        changed();
        return;
      }
      e.preventDefault();
      clearMulti();
      var atWrap = range.collapsed && atWrapStart(range);
      batching = true;   // recorded once, by changed() below
      try{ document.execCommand("insertParagraph"); }
      finally{ batching = false; }
      var next = topBlock(window.getSelection().getRangeAt(0).startContainer);
      if(!next || next === block || next.tagName !== "P") { changed(); return; }
      // spaces the split left at its start would be kept (setBody's no-break spaces): one space only
      var w = document.createTreeWalker(next, NodeFilter.SHOW_TEXT);
      while(w.nextNode()){
        var t = w.currentNode;
        t.nodeValue = t.nodeValue.replace(/^[ \u00a0\u3000]+/, "");
        if(t.nodeValue.replace(/\u200b/g, "")) break;
      }
      if(opts.hangLabel.test(next.textContent)){ placeCaret(next, false); }   // the next item: at the edge
      else {
        var sp = document.createTextNode("\u00a0");
        next.insertBefore(sp, next.firstChild);
        window.getSelection().collapse(sp, 1);
      }
      if(atWrap){
        var between = para();
        root.insertBefore(between, next);
        placeCaret(between, true);
      }
      changed();
    });
    // Backspace at the start of the text of a line going on under a mark's text (after its spaces) joins it to
    // the line above, as before the Enter, and Delete at the end of the line above does too: the spaces go
    // with the break (v1.0.308). Before, the first Backspace only took a space no one sees.
    function hangContinues(p){
      return !!p && p.nodeType === 1 && p.tagName === "P" && p.parentNode === root && p.hasAttribute("data-hang") &&
        !!opts.hangLabel && !opts.hangLabel.test(p.textContent) && /^[ \u00a0\u3000]+\S/.test(p.textContent);
    }
    function dropLeadSpaces(p){
      var n = /^[ \u00a0\u3000]*/.exec(p.textContent)[0].length, seen = 0, end = null;
      var w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
      while(w.nextNode() && !end){
        var t = w.currentNode;
        if(seen + t.length >= n){ end = { node: t, at: n - seen }; }
        seen += t.length;
      }
      if(!end) return;
      var r = document.createRange();
      r.setStart(p, 0);
      r.setEnd(end.node, end.at);
      r.deleteContents();
      Array.prototype.forEach.call(p.querySelectorAll(".ed-hang-gap"), function(g){ g.remove(); });
    }
    root.addEventListener("keydown", function(e){
      if(selected || e.isComposing || e.keyCode === 229 || (e.key !== "Backspace" && e.key !== "Delete") ||
         e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) return;
      var sel = window.getSelection();
      if(!sel.rangeCount || !sel.isCollapsed) return;
      var range = sel.getRangeAt(0);
      if(!root.contains(range.startContainer)) return;
      var block = topBlock(range.startContainer);
      if(!block || block.nodeType !== 1 || block.parentNode !== root) return;
      var edge = document.createRange();
      if(e.key === "Backspace"){
        if(!hangContinues(block)) return;
        var prev = block.previousElementSibling;
        if(!prev || prev.tagName !== "P") return;
        edge.setStart(block, 0);
        edge.setEnd(range.startContainer, range.startOffset);
        if(edge.toString().replace(/[ \u00a0\u3000]/g, "")) return;   // not at the start of its text
        e.preventDefault();
        e.stopImmediatePropagation();
        // an empty line above (Enter before its text) is taken away, and the line stays as it is
        if(wrapEndHere(prev) && blankLine(prev) && dropBlankEnd(prev)){ changed(); return; }
        if(!prev.textContent.replace(/[\s\u200b]/g, "") && !prev.querySelector("img") && !isWrapEnd(prev)){
          prev.remove();
          changed();
          return;
        }
        dropLeadSpaces(block);
        placeCaret(block, false);
        document.execCommand("delete");
      } else {
        var nx = block.nextElementSibling;
        if(block.tagName !== "P" || !hangContinues(nx)) return;
        edge.setStart(range.startContainer, range.startOffset);
        edge.setEnd(block, block.childNodes.length);
        if(edge.toString().replace(/\u200b/g, "")) return;   // not at the end of the line
        dropLeadSpaces(nx);   // then Delete joins the two lines as usual
      }
    }, true);
    // Enter at the end of a line that wrapped by itself (v1.0.224): the line is broken there and an empty line
    // goes between, with the caret on it. Before, Enter only broke the paragraph there, and since v1.0.92 a line
    // broken with Enter is spaced like a wrapped one, so nothing seemed to happen the first time (only a ↵ came)
    // and the empty line the owner wanted came with the second Enter. The end of a wrapped line and the start of
    // the next one are the same place in the text, so both count (atWrapStart). Enter elsewhere is unchanged.
    root.addEventListener("keydown", function(e){
      if(e.defaultPrevented || selected || e.isComposing || e.keyCode === 229) return;
      if(e.key !== "Enter" || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) return;
      var sel = window.getSelection();
      if(!sel.rangeCount || !sel.isCollapsed) return;
      var range = sel.getRangeAt(0);
      if(!root.contains(range.startContainer) || !atWrapStart(range)) return;
      e.preventDefault();
      clearMulti();
      document.execCommand("insertParagraph");   // the rest of the line starts a line of its own
      document.execCommand("insertParagraph");   // and an empty line above it
      var after = topBlock(window.getSelection().getRangeAt(0).startContainer);
      var blank = after && after.previousSibling;
      if(blank && blank.nodeType === 1 && blank.tagName === "P"){ placeCaret(blank, true); }
      changed();
    });

    /* ---------- typing, pasting, dragging ---------- */
    root.addEventListener("input", function(e){
      if(!root.firstChild){ root.appendChild(para()); }
      keepPads();   // written in the lines a click opened: they are lines of their own now
      if(!batching){ clearMulti(); }   // typed or pasted: only the current piece changed
      // Bold, size and colour come through here too (execCommand); they are steps of their own.
      changed(!/^format/.test(e.inputType || ""));
    });

    /* ---------- 画像の横の空いた行を使う (v1.0.305, the owner) ---------- */
    // Writing beside a wrapped image (Enter, or a line that wraps as it is typed) pushed the text below the
    // image down, even while empty lines were left beside it: the owner reaches the space below an image by
    // pressing Enter (or a click there, padTo), and those empty lines are lines of the group like any other.
    // Now, as long as empty lines are left beside the image after the line being written, each line added
    // takes the place of the last of them, so what is below the image stays where it was; only when none is
    // left does it move down. Taken before the change (besideSnap: the first thing below the image after the
    // caret's line, where it was, and the empty lines beside the image between them), applied in changed()
    // once the groups are marked again (keepBeside). Typing only (keys and the Japanese IME), not paste.
    var besideState = null;
    function emptyLine(n){
      return !!n && n.nodeType === 1 && n.tagName === "P" && !isWrapEnd(n) && !n.hasAttribute("data-auto") &&
             !n.textContent.replace(/​/g, "").trim() && !n.querySelector("img");
    }
    function besideSnap(ime){
      if(selected) return null;
      var sel = window.getSelection();
      if(!sel.rangeCount) return null;
      var range = sel.getRangeAt(0);
      if(!root.contains(range.startContainer)) return null;
      var block = topBlock(range.startContainer);
      if(!block || block.nodeType !== 1 || block.parentNode !== root || isBreak(block)) return null;
      var row = null;
      for(var p = block.previousSibling; p && !row; p = p.previousSibling){
        if(p.nodeType !== 1) continue;
        if(isFloat(p)){ row = p; }
        else if(isBreak(p)){ return null; }
      }
      if(!row) return null;
      var bottom = row.getBoundingClientRect().bottom;
      // The line being written is beside the image (not below it, where the text is a full line wide).
      var cr = range.getBoundingClientRect();
      if((cr.height ? cr.top : block.getBoundingClientRect().top) >= bottom - 0.5) return null;
      var blanks = [], ref = null;
      for(var n = block.nextSibling; n; n = n.nextSibling){
        if(n.nodeType !== 1) continue;
        if(isBreak(n) || n.getBoundingClientRect().top >= bottom - 0.5){ ref = n; break; }
        // Only the empty lines after the last written one: an empty line between two written ones beside the
        // image is a gap the owner left there.
        if(emptyLine(n)){ blanks.push(n); } else { blanks = []; }
      }
      if(!ref || !blanks.length) return null;
      return { ref: ref, top: ref.getBoundingClientRect().top - root.getBoundingClientRect().top,
               blanks: blanks, ime: !!ime, at: Date.now() };
    }
    function keepBeside(){
      var s = besideState;
      if(!s) return;
      if(!s.ref.isConnected || (!s.ime && Date.now() - s.at > 3000)){ besideState = null; return; }
      var sel = window.getSelection();
      var caret = sel.rangeCount ? sel.getRangeAt(0).startContainer : null;
      for(var guard = 0; guard < 60; guard++){
        if(s.ref.getBoundingClientRect().top - root.getBoundingClientRect().top <= s.top + 1) break;
        var b = null;
        while(s.blanks.length && !b){
          var c = s.blanks.pop();
          if(c.parentNode === root && emptyLine(c) && !(caret && c.contains(caret))){ b = c; }
        }
        if(!b) break;
        b.remove();
        markWraps();
      }
      // One key, one use: a later change (an image made bigger, a line taken away) must not take lines.
      setTimeout(function(){ if(besideState === s){ besideState = null; } }, 0);
    }
    root.addEventListener("keydown", function(e){
      if(e.isComposing || e.keyCode === 229 || e.key !== "Enter" || e.ctrlKey || e.metaKey || e.altKey) return;
      besideState = besideSnap(false);
    }, true);
    root.addEventListener("beforeinput", function(e){
      if(composing || !/^insert(Text|Paragraph|LineBreak|ReplacementText)$/.test(e.inputType || "")) return;
      besideState = besideSnap(false);
    }, true);
    root.addEventListener("compositionstart", function(){ besideState = besideSnap(true); }, true);
    // Shift+Enter (v1.0.336): where spaces are kept (white-space:pre-wrap), Chrome puts a newline character instead of a
    // <br>, and getBody saves that as a space: the break was gone once saved. So it is made a <br> right away.
    root.addEventListener("input", function(e){
      if(e.inputType !== "insertLineBreak") return;
      var sel = window.getSelection(), texts = [];
      if(!sel.rangeCount) return;
      var mark = document.createComment("");   // keeps the caret's place
      sel.getRangeAt(0).insertNode(mark);
      var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      while(w.nextNode()){ if(w.currentNode.data.indexOf("\n") >= 0 && !isRow(topBlock(w.currentNode))){ texts.push(w.currentNode); } }
      texts.forEach(function(t){
        var parts = t.data.split("\n");
        parts.forEach(function(x, n){
          if(n){ t.parentNode.insertBefore(document.createElement("br"), t); }
          if(x){ t.parentNode.insertBefore(document.createTextNode(x), t); }
        });
        t.remove();
      });
      var r = document.createRange(), next = mark.nextSibling;
      if(next && next.nodeType === 3){ r.setStart(next, 0); } else { r.setStartBefore(mark); }
      r.collapse(true);
      mark.remove();
      sel.removeAllRanges();
      sel.addRange(r);
    }, true);
    // A space typed at the start of a line that wrapped (v1.0.93): browsers never break a line before a
    // space, so it went to the end of the line above, unseen (only with line-break:anywhere would it
    // move down, and then 。 and 、 could start lines too). So the line is broken there as with Enter
    // and the space starts the new one; since v1.0.92 a line broken with Enter is spaced like a wrapped
    // one, so it still looks like the same paragraph. Paragraphs only: a list item's leading spaces
    // are not kept (getBody).
    function charRect(node, i){
      var r = document.createRange();
      r.setStart(node, i);
      r.setEnd(node, i + 1);
      return r.getBoundingClientRect();
    }
    // The block's letters before and after the caret, wherever its text is split into nodes: a colour,
    // size or bold change, or two lines joined with Backspace (v1.0.95; before, a caret at the edge of
    // a text node was never taken as a wrap, so the space went to the end of the line above).
    // Letters drawn nowhere (collapsed spaces) are skipped.
    function lettersAround(range, block){
      var before = null, after = null, w = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
      while(w.nextNode()){
        var t = w.currentNode;
        for(var i = 0; i < t.length; i++){
          var q = charRect(t, i);
          if(!(q.height > 0)) continue;
          if(range.comparePoint(t, i + 1) <= 0){ before = q; }
          else if(range.comparePoint(t, i) >= 0){ return { before: before, after: q }; }
        }
      }
      return { before: before, after: after };
    }
    function atWrapStart(range){
      var block = topBlock(range.startContainer);
      if(!block || block.tagName !== "P") return false;
      var a = lettersAround(range, block);
      return !!(a.before && a.after) && a.after.top > a.before.bottom - 2;
    }
    function breakWithSpace(data){
      document.execCommand("insertParagraph");
      document.execCommand("insertText", false, data);
    }
    root.addEventListener("beforeinput", function(e){
      if(e.inputType !== "insertText" || !/^[ 　]+$/.test(e.data || "")) return;
      var sel = window.getSelection();
      if(!sel.rangeCount || !sel.isCollapsed || !atWrapStart(sel.getRangeAt(0))) return;
      e.preventDefault();
      breakWithSpace(e.data);
    });
    // A space can also come through the Japanese input (IME) as a composition, which cannot be
    // stopped beforehand (v1.0.95): where the caret was at a wrap when it began, the space it put
    // there is taken out again and typed as above.
    var spaceWrap = null;
    root.addEventListener("compositionstart", function(){
      var sel = window.getSelection();
      spaceWrap = sel.rangeCount && sel.isCollapsed && atWrapStart(sel.getRangeAt(0)) ? true : null;
    });
    root.addEventListener("compositionend", function(e){
      var data = e.data || "", was = spaceWrap;
      spaceWrap = null;
      if(!was || !/^[ 　]+$/.test(data)) return;
      setTimeout(function(){
        var sel = window.getSelection();
        if(!sel.rangeCount || !sel.isCollapsed) return;
        var r = sel.getRangeAt(0), node = r.startContainer, off = r.startOffset;
        if(node.nodeType !== 3 || off < data.length) return;
        var typed = node.nodeValue.slice(off - data.length, off).replace(/ /g, " ");
        if(typed !== data.replace(/ /g, " ")) return;
        var del = document.createRange();
        del.setStart(node, off - data.length);
        del.setEnd(node, off);
        sel.removeAllRanges();
        sel.addRange(del);
        document.execCommand("delete");
        breakWithSpace(data);
      }, 0);
    });
    root.addEventListener("paste", function(e){
      var cd = e.clipboardData;
      // Copied from a record (v1.0.293): the page copies its pictures and files, then calls pasteBody.
      if(cd && opts.clip && opts.clip.paste(cd)){ e.preventDefault(); return; }
      if(!cd || (cd.files && cd.files.length)) return;   // pictures: the page attaches them
      var text = cd.getData("text/plain");
      e.preventDefault();
      // A YouTube address pasted on its own becomes the video (v1.0.171), at the caret.
      var vid = V && text && /^\s*\S+\s*$/.test(text) ? V.fromUrl(text.trim()) : null;
      if(vid){
        var sel = window.getSelection();
        if(sel.rangeCount && !sel.isCollapsed){ document.execCommand("delete"); }
        insertVideo(vid, sel.rangeCount ? sel.getRangeAt(0).cloneRange() : null);
        return;
      }
      if(text){ document.execCommand("insertText", false, text); }
    });
    // Bold / italic and (v1.0.110) underline from the keyboard are kept (Ctrl+U makes <u>, saved as <u>…</u>).

    function rangeAtPoint(x, y){
      if(document.caretRangeFromPoint){ return document.caretRangeFromPoint(x, y); }
      if(document.caretPositionFromPoint){
        var p = document.caretPositionFromPoint(x, y);
        if(!p) return null;
        var r = document.createRange();
        r.setStart(p.offsetNode, p.offset);
        r.collapse(true);
        return r;
      }
      return null;
    }
    root.addEventListener("dragstart", function(e){
      var row = e.target.closest && e.target.closest(".ed-row");
      if(!row) return;
      dragRow = row;
      dragFig = e.target.closest("figure[data-ref]");
      e.dataTransfer.setData(DRAG_ROW, "1");
      e.dataTransfer.effectAllowed = "move";
      deselect();
    });
    // Dropped on another placed image (v1.0.104): a placed image swaps places with it (the text beside
    // each stays where it is); an attached image from the list takes its place.
    // Since v1.0.184 an image dropped on another image (side by side in one row, or in another row) swaps
    // only the pictures: each place keeps its size and 左寄せ…右文章, so the rows keep their shape. A video, or a
    // row grabbed by its gap, still swaps whole rows.
    var dropMark = null;
    function markDrop(el){
      if(dropMark === el) return;
      if(dropMark){ dropMark.classList.remove("drop-swap"); }
      dropMark = el;
      if(dropMark){ dropMark.classList.add("drop-swap"); }
    }
    function rowUnder(e){
      var r = e.target.closest && e.target.closest(".ed-row");
      return r && root.contains(r) ? r : null;
    }
    function figUnder(e){
      var f = e.target.closest && e.target.closest("figure[data-ref]");
      return f && root.contains(f) ? f : null;
    }
    function swapFigures(a, b){
      var rowA = a.parentNode, rowB = b.parentNode;
      var figsA = rowA.querySelectorAll("figure[data-ref]"), figsB = rowB.querySelectorAll("figure[data-ref]");
      var ia = Array.prototype.indexOf.call(figsA, a), ib = Array.prototype.indexOf.call(figsB, b);
      var itemsA = itemsOf(rowA), itemsB = rowB === rowA ? itemsA : itemsOf(rowB);
      var refA = itemsA[ia].ref;
      itemsA[ia].ref = itemsB[ib].ref;
      itemsB[ib].ref = refA;
      rowA.replaceWith(buildRow(itemsA));
      if(rowB !== rowA){ rowB.replaceWith(buildRow(itemsB)); }
    }
    // One image of several side by side, taken out of its row (the others stay together).
    function takeFigure(fig){
      var row = fig.parentNode;
      var idx = Array.prototype.indexOf.call(row.querySelectorAll("figure[data-ref]"), fig);
      var items = itemsOf(row);
      var item = items.splice(idx, 1)[0];
      row.replaceWith(buildRow(items));
      return item;
    }
    root.addEventListener("dragend", function(){ dragRow = null; dragFig = null; markDrop(null); });
    document.addEventListener("dragend", function(){ markDrop(null); });   // a drag from the image list, given up
    root.addEventListener("dragleave", function(e){ if(!root.contains(e.relatedTarget)){ markDrop(null); } });
    root.addEventListener("dragover", function(e){
      var types = Array.prototype.slice.call(e.dataTransfer.types || []);
      if(types.indexOf(DRAG_ROW) >= 0 || types.indexOf(DRAG_REF) >= 0){
        e.preventDefault();
        e.dataTransfer.dropEffect = types.indexOf(DRAG_ROW) >= 0 ? "move" : "copy";
        var over = rowUnder(e), overFig = figUnder(e);
        if(types.indexOf(DRAG_ROW) >= 0 && dragFig){
          markDrop(overFig ? (overFig !== dragFig ? overFig : null) : (over && over !== dragRow ? over : null));
        } else if(types.indexOf(DRAG_REF) >= 0 && overFig){
          markDrop(overFig);
        } else {
          markDrop(over && over !== dragRow ? over : null);
        }
      }
    });
    root.addEventListener("drop", function(e){
      var types = Array.prototype.slice.call(e.dataTransfer.types || []);
      var range = rangeAtPoint(e.clientX, e.clientY);
      var overRow = rowUnder(e);
      markDrop(null);
      if(types.indexOf(DRAG_ROW) >= 0 && dragRow){
        e.preventDefault();
        var row = dragRow, fig = dragFig;
        dragRow = null;
        dragFig = null;
        var overFig = figUnder(e);
        if(fig && overFig){
          if(overFig === fig) return;
          swapFigures(fig, overFig);
          ensureEnds();
          changed();
          return;
        }
        if(fig && overRow === row) return;   // the gap beside itself
        if(overRow && overRow !== row){
          var mark = document.createElement("span");
          row.replaceWith(mark);
          overRow.replaceWith(row);
          mark.replaceWith(overRow);
          ensureEnds();
          changed();
          return;
        }
        if(range && row.contains(range.startContainer)) return;
        if(fig && row.querySelectorAll("figure[data-ref]").length > 1){
          insertRowAt(range, buildRow([takeFigure(fig)]));
          ensureEnds();
          changed();
          return;
        }
        row.remove();
        insertRowAt(range, row);
        if(isFloat(row) && row.parentNode === root){ breakAfter(row); ensureEnds(); }   // dropped into text (v1.0.295)
        changed();
        return;
      }
      if(types.indexOf(DRAG_REF) >= 0){
        e.preventDefault();
        var ref = Number(e.dataTransfer.getData(DRAG_REF));
        if(ref && overRow && !isVideo(overRow) && !isRule(overRow)){
          var dropFig = e.target.closest("figure[data-ref]") || overRow.querySelector("figure[data-ref]");
          if(!dropFig || Number(dropFig.getAttribute("data-ref")) === ref) return;   // onto itself: nothing to do
          place(ref, function(r){ replaceFigure(dropFig, r); });
          return;
        }
        if(ref){
          deselect();
          place(ref, function(r){
            insertRowAt(range, buildRow([{ ref: r, size: NEW_SIZE, align: "" }]));
            changed();
          });
        }
      }
    });

    /* ---------- 右文章・左文章: how far the text beside an image reaches (v1.0.59) ---------- */
    // style.css draws a frame beside each wrapped image (.ed-row.float::after) as tall as the image.
    // A line that starts in its last few pixels still goes beside the image while its letters end
    // lower, so the frame is stretched to the end of the last such line (--wrap-extra on the row).
    // A timer, not requestAnimationFrame: that one does not run while the window is hidden or covered.
    var wrapTimer = 0;
    function scheduleWraps(){
      if(!wrapTimer){ wrapTimer = setTimeout(function(){ wrapTimer = 0; if(!composing){ markWraps(); } }, 0); }
    }
    // Empty lines that will be saved (v1.0.60): the viewer and print keep them as empty lines, which
    // can leave a gap under a wrapped image's text, so style.css marks them faintly (data-blank, "↵").
    // Not the empty lines at the very start or end (getBody drops them) nor the data-auto ones.
    function markBlanks(){
      var kids = Array.prototype.filter.call(root.childNodes, function(n){ return n.nodeType === 1; });
      function isBlank(n){ return n.tagName === "P" && !n.textContent.trim() && !n.querySelector("img"); }
      var first = -1, last = -1;
      kids.forEach(function(n, i){ if(!isBlank(n)){ if(first < 0){ first = i; } last = i; } });
      kids.forEach(function(n, i){
        // Since v1.0.178 every empty line has it (also those at the start and end, and those not saved
        // while empty): the owner looks for the ↵ to see where a line is (markEnds adds it after the text).
        var blank = isBlank(n);
        if(n.hasAttribute("data-blank") !== blank){ n.toggleAttribute("data-blank", blank); }
      });
    }
    // ↵ at the end of each line of text (v1.0.178), like the empty lines' one (style.css p[data-blank]).
    // Drawn in a layer beside the editor (.ed-ends), not in it: the last line of a wrapped image's group
    // already uses its ::after to clear the image, and nothing in the layer is part of the text or takes clicks.
    var endsLayer = null;
    function hideEnds(){ if(endsLayer){ endsLayer.style.visibility = "hidden"; } }
    function markEnds(){
      if(!root.parentNode) return;
      if(!endsLayer || endsLayer.parentNode !== root.parentNode || endsLayer.nextSibling !== root){
        if(endsLayer){ endsLayer.remove(); }
        endsLayer = document.createElement("div");
        endsLayer.className = "ed-ends";
        endsLayer.setAttribute("aria-hidden", "true");
        root.parentNode.insertBefore(endsLayer, root);
      }
      endsLayer.style.visibility = "";
      var k = (root.offsetWidth && root.getBoundingClientRect().width / root.offsetWidth) || 1;
      var o = endsLayer.getBoundingClientRect();
      var html = "";
      Array.prototype.forEach.call(root.children, function(n){
        // A 区切り線 gets one at its right end too (v1.0.296, the owner): chosen and Enter, a line opens under it,
        // which is the only way under it when a wrapped image is right below (no gap to click there).
        if(isRule(n)){
          var hr = n.querySelector("hr") || n, qr = hr.getBoundingClientRect();
          if(!qr.width) return;
          var rfs = parseFloat(getComputedStyle(root).fontSize) || 14;
          html += '<span style="left:' + ((qr.right - o.left) / k + rfs * 0.12).toFixed(1) + 'px;top:' +
                  (((qr.top + qr.bottom) / 2 - o.top) / k).toFixed(1) + 'px;font-size:' + (rfs * 0.9).toFixed(1) + 'px">↵</span>';
          return;
        }
        if(isRow(n)) return;
        var boxes = n.tagName === "UL" || n.tagName === "OL" ? n.children : [n];
        Array.prototype.forEach.call(boxes, function(box){
          var q = lastLetterRect(box);
          if(!q) return;
          var fs = parseFloat(getComputedStyle(box).fontSize) || 14;
          html += '<span style="left:' + ((q.right - o.left) / k + fs * 0.12).toFixed(1) + 'px;top:' +
                  (((q.top + q.bottom) / 2 - o.top) / k).toFixed(1) + 'px;font-size:' + (fs * 0.9).toFixed(1) + 'px">↵</span>';
        });
      });
      if(endsLayer.innerHTML !== html){ endsLayer.innerHTML = html; }
    }
    // The box of the last letter of a line (or null when it has none).
    function lastLetterRect(box){
      if(!box.textContent.trim()) return null;
      var texts = [], w = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
      while(w.nextNode()){ if(w.currentNode.nodeValue.length){ texts.push(w.currentNode); } }
      var range = document.createRange();
      for(var t = texts.length - 1; t >= 0; t--){
        var s = texts[t].nodeValue;
        for(var i = s.length - 1; i >= 0 && i >= s.length - 4; i--){
          range.setStart(texts[t], i);
          range.setEnd(texts[t], i + 1);
          var rs = range.getClientRects(), q = rs[rs.length - 1];
          if(q && q.height){ return q; }
        }
      }
      return null;
    }
    // A paragraph or list item whose text is all smaller than the body (v1.0.92) is spaced for its
    // largest letters at the body's ratio, as the viewer and print do (smallTextLineHeight in app.js).
    // Only the style attribute changes: getBody reads colours and sizes, not the line height.
    function fitLineHeights(){
      var base = parseFloat(getComputedStyle(root).fontSize);
      Array.prototype.forEach.call(root.querySelectorAll(":scope > p, :scope > ul > li"), function(b){
        var max = 0;
        var w = document.createTreeWalker(b, NodeFilter.SHOW_TEXT);
        while(w.nextNode()){
          if(!w.currentNode.nodeValue.trim()) continue;
          max = Math.max(max, parseFloat(getComputedStyle(w.currentNode.parentNode).fontSize));
        }
        var pt = max && max < base - 0.01 ? Math.round(max / base * 10.5 * 100) / 100 : 0;
        var key = pt ? String(pt) : null;
        if(b.getAttribute("data-lh") === key && (key !== null) === !!b.style.lineHeight) return;
        if(key){
          b.setAttribute("data-lh", key);
          b.style.lineHeight = "calc(var(--body-pt, 0.0952em) * " + pt + " * var(--lh-ratio, 1.6))";
        } else {
          b.removeAttribute("data-lh");
          b.style.removeProperty("line-height");
          if(!b.getAttribute("style")){ b.removeAttribute("style"); }
        }
      });
    }
    // A line that starts with a mark such as 「A）」「①」「・」 (opts.hangLabel, app.js HANG_LABEL, v1.0.276) wraps
    // under the text after the mark, as the viewer's p.hang does: padding-left and a negative text-indent of
    // the mark's width (measured, with the spaces after it), and display:flow-root (style.css), so the first
    // line does not run under an image floating beside it. Only the style attribute changes (getBody reads
    // colours and sizes only). The mark may be in a colour, size, bold or underline (v1.0.304, the owner: giving
    // the whole line one undid the hang), as in the viewer (app.js hangParts); its room then goes inside the style.
    // The last line beside a wrapped image (data-group-end) hangs too (v1.0.290): its ::after then clears
    // nothing (it is inside the line's own box), so clearHangEnds makes that box reach the image's bottom. Before, it did not hang, and the owner's
    // line above an image row only lined up while an empty line was kept under it (2026-12-09).
    // A line written the earlier way (v1.0.278): Enter where the sheet's line was full, then spaces under the
    // text. The viewer joins it to the line with the mark (opts.hangJoin, app.js mdToHtml), so when more is
    // written on it, it wraps under the mark's text there; here it gets the hang of the line it continues
    // (since v1.0.279 its text after the spaces starts there too, by a room). Without this the owner's added text
    // wrapped to the edge, under the mark (2026-12-03).
    // Since v1.0.308 every line indented under a line with a mark is such a line, whether the line before it is
    // full or not (Enter in the middle of a line with a mark makes one, with a space), and an empty line between
    // does not end it; the viewer shows them so too (app.js mdToHtml, which joins only those after a full line).
    // Marks of one kind in a row (A） B） C）…, opts.hangGroup, app.js hangInfo, v1.0.279) all start their texts
    // where the widest of them ends, as in the viewer: each narrower mark gets the room it lacks right after it
    // and its spaces (an empty, uneditable .ed-hang-gap, which holds no text, so getBody never sees it), and
    // every line of the group (and the lines joined to them) hangs by the widest. The marks are measured with
    // the rooms shut.
    function markHangs(){
      var re = opts.hangLabel;
      if(!re) return;
      var G = opts.hangGroup;
      changedGaps = false;
      var k = (root.offsetWidth && root.getBoundingClientRect().width / root.offsetWidth) || 1;
      var gaps = Array.prototype.slice.call(root.querySelectorAll(".ed-hang-gap"));
      gaps.forEach(function(g){ if(g.style.width !== "0px"){ g.style.width = "0px"; } });
      var items = [], stack = [];
      var prev = null, lead = null;   // the paragraph before, and the line with a mark its next line may continue
      Array.prototype.forEach.call(root.children, function(n){
        if(n.classList.contains("paper-break")) return;   // the page-break lines drawn over the sheet
        if(n.tagName !== "P"){ stack = []; prev = lead = null; return; }
        var p = n, text = p.textContent;
        var it = { p: p, own: hangWidth(p, re, k), group: null, of: null };
        if(it.own > 0){
          var info = G && G.info(text);
          it.group = info ? G.groupOf(stack, info) : { members: [] };
          it.group.members.push(it);
          it.n = re.exec(text)[0].length;
          lead = it;
        } else {
          if(lead && prev && opts.hangJoin && opts.hangJoin(prev.textContent, text)){
            // its text starts with the group's too: the room goes after its spaces
            it.of = lead;
            it.n = /^[  　]*/.exec(text)[0].length;
            it.own = leadWidth(p, it.n, k);
          }
          // an empty line keeps it (v1.0.308, as mdToHtml): Enter before the text of a line going on puts one there
          else if(text.replace(/[\s\u200b]/g, "") || p.querySelector("img")){ lead = null; }
          if(!(G && G.under(text))){ stack = []; }
        }
        prev = p;
        items.push(it);
      });
      var used = [];
      items.forEach(function(it){
        var w = 0, gap = 0;
        var g = it.group || (it.of && it.of.group);
        if(g){
          w = Math.max.apply(null, g.members.map(function(m){ return m.own; }));
          gap = it.own ? w - it.own : 0;
        }
        var p = it.p;
        if(gap > 0.5){ used.push(placeGap(p, it.n, gap, gaps)); }
        var key = w > 0 ? w.toFixed(1) : null;
        if(p.getAttribute("data-hang") === key && (key !== null) === !!p.style.textIndent) return;
        if(key){
          p.setAttribute("data-hang", key);
          p.style.paddingLeft = key + "px";
          p.style.textIndent = "-" + key + "px";
        } else {
          p.removeAttribute("data-hang");
          p.style.removeProperty("padding-left");
          p.style.removeProperty("text-indent");
          if(!p.getAttribute("style")){ p.removeAttribute("style"); }
        }
      });
      gaps.forEach(function(g){ if(used.indexOf(g) < 0){ g.remove(); changedGaps = true; } });
      // The caret's place moves with the split text, but Chrome keeps its own copy of it: without this the
      // next Enter did nothing and the next line's letters went to the end of this one.
      if(changedGaps){
        var sel = window.getSelection();
        if(sel.rangeCount && root.contains(sel.anchorNode)){
          var r = sel.getRangeAt(0).cloneRange();
          sel.removeAllRanges();
          sel.addRange(r);
        }
      }
    }
    var changedGaps = false;
    // The room of width w (unzoomed px) after the first n letters of p (its mark and spaces): the one already
    // there if it is in that place (from gaps), else a new one. The caret keeps its place (splitText moves it).
    function placeGap(p, n, w, gaps){
      var old = null, seen = 0, at = null;
      var walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, { acceptNode: function(x){
        if(x.nodeType === 3) return NodeFilter.FILTER_ACCEPT;
        return x.classList.contains("ed-hang-gap") ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
      } });
      while(walker.nextNode()){
        var c = walker.currentNode;
        if(c.nodeType === 1){
          if(seen === n && !old){ old = c; }
          continue;
        }
        var len = c.nodeValue.length;
        if(!len) continue;
        if(seen === n){ at = c; break; }
        if(seen + len > n){ at = c.splitText(n - seen); break; }
        seen += len;
      }
      if(!old){
        if(!at) return null;
        old = document.createElement("span");
        old.className = "ed-hang-gap";
        old.setAttribute("contenteditable", "false");
        at.parentNode.insertBefore(old, at);
        changedGaps = true;
      }
      old.style.width = w.toFixed(1) + "px";
      return old;
    }
    // Backspace just after a room, or Delete just before it, takes the letter beyond it: the room itself
    // would only come back (v1.0.279).
    root.addEventListener("keydown", function(e){
      if(e.isComposing || (e.key !== "Backspace" && e.key !== "Delete") || e.ctrlKey || e.metaKey || e.altKey) return;
      var sel = window.getSelection();
      if(!sel.rangeCount || !sel.isCollapsed) return;
      var node = sel.anchorNode, off = sel.anchorOffset, back = e.key === "Backspace", gap;
      if(node.nodeType === 3){
        gap = null;
        if(back ? off === 0 : off === node.length){
          // at the edge of a style the room may be just outside it (v1.0.304)
          var edge = node;
          while(!(back ? edge.previousSibling : edge.nextSibling) && edge.parentNode !== root && edge.parentNode.tagName !== "P"){ edge = edge.parentNode; }
          gap = back ? edge.previousSibling : edge.nextSibling;
        }
      }
      else { gap = node.childNodes[back ? off - 1 : off]; }
      // or just inside the style beside it
      while(gap && gap.nodeType === 1 && !gap.classList.contains("ed-hang-gap") && (back ? gap.lastChild : gap.firstChild)){ gap = back ? gap.lastChild : gap.firstChild; }
      if(!gap || gap.nodeType !== 1 || !gap.classList.contains("ed-hang-gap")) return;
      var beyond = back ? gap.previousSibling : gap.nextSibling;
      while(beyond && beyond.nodeType === 1 && (back ? beyond.lastChild : beyond.firstChild)){ beyond = back ? beyond.lastChild : beyond.firstChild; }
      if(beyond && beyond.nodeType === 3){ sel.collapse(beyond, back ? beyond.length : 0); }
      else {
        var i = Array.prototype.indexOf.call(gap.parentNode.childNodes, gap);
        sel.collapse(gap.parentNode, back ? i : i + 1);
      }
    }, true);
    // The width of the mark and the spaces after it in paragraph p, in unzoomed px (0 when it has none).
    function hangWidth(p, re, k){
      var m = re.exec(p.textContent);
      return m ? leadWidth(p, m[0].length, k) : 0;
    }
    // The width of the first n letters of p (in a style or not), when more follows on the same line, else 0.
    function leadWidth(p, n, k){
      var seen = 0, first = null, after = null;
      var walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
      while(walker.nextNode() && !after){
        var t = walker.currentNode, len = t.nodeValue.length;
        if(!first && len){ first = { node: t, at: 0 }; }
        if(seen + len > n){ after = { node: t, at: n - seen }; }
        seen += len;
      }
      if(!first || !after) return 0;
      function box(pos){
        var rg = document.createRange();
        rg.setStart(pos.node, pos.at);
        rg.setEnd(pos.node, pos.at + 1);
        var rs = rg.getClientRects();
        return rs.length ? rs[0] : null;
      }
      var a = box(first), b = box(after);
      if(!a || !b || Math.abs(a.top - b.top) > a.height / 2) return 0;   // the text does not start on the mark's line
      return Math.max(0, (b.left - a.left) / k);
    }
    // The last line beside a wrapped image ends the group by clearing the image (style.css data-group-end ::after).
    // A line with a mark (data-hang) is a flow-root box, so its ::after does not see the image: the next wrapped
    // image cleared it by itself, being a float, but the text after that image did not and was drawn up beside the
    // image above (v1.0.321, the owner: 「あ」 after 「①」 and the text of the 右文章 image below came up). Such a
    // line is made as high as it takes to reach the image's bottom, as the clearing makes any other last line.
    // From the top down: each one moves what is below it.
    function clearHangEnds(k){
      var kept = [];
      Array.prototype.forEach.call(root.querySelectorAll(".ed-row.float"), function(row){
        var last = null;
        for(var n = row.nextSibling; n && !isBreak(n); n = n.nextSibling){ if(n.nodeType === 1){ last = n; } }
        if(!last || !last.hasAttribute("data-hang")) return;
        var bottom = row.getBoundingClientRect().bottom / k + (parseFloat(getComputedStyle(row).marginBottom) || 0);
        var h = bottom - last.getBoundingClientRect().top / k;
        if(!(h > 0)) return;
        kept.push(last);
        if(!last.hasAttribute("data-hang-end") || Math.abs((parseFloat(last.style.minHeight) || 0) - h) > 0.1){
          last.setAttribute("data-hang-end", "");
          last.style.minHeight = h.toFixed(2) + "px";
        }
      });
      Array.prototype.forEach.call(root.querySelectorAll("[data-hang-end]"), function(p){
        if(kept.indexOf(p) >= 0) return;
        p.removeAttribute("data-hang-end");
        p.style.removeProperty("min-height");
        if(!p.getAttribute("style")){ p.removeAttribute("style"); }
      });
    }
    function markWraps(){
      fitLineHeights();
      markBlanks();
      var rows = root.querySelectorAll(".ed-row.float");
      // Where each group starts and ends (see ensureWrapLines): its first line, and the last line
      // before the next image line or heading.
      var starts = [], ends = [];
      Array.prototype.forEach.call(rows, function(row){
        var first = null, last = null;
        for(var n = row.nextSibling; n && !isBreak(n); n = n.nextSibling){
          if(n.nodeType === 1){ first = first || n; last = n; }
        }
        if(first){ starts.push(first); ends.push(last); }
      });
      function mark(attr, list){
        Array.prototype.forEach.call(root.querySelectorAll("[" + attr + "]"), function(n){
          if(list.indexOf(n) < 0){ n.removeAttribute(attr); }
        });
        list.forEach(function(n){ if(!n.hasAttribute(attr)){ n.setAttribute(attr, ""); } });
      }
      mark("data-group-start", starts);
      mark("data-group-end", ends);
      markHangs();

      // The sheet may be zoomed (CSS zoom, v1.0.90): boxes on screen are zoomed, computed lengths are not.
      var k = (root.offsetWidth && root.getBoundingClientRect().width / root.offsetWidth) || 1;
      clearHangEnds(k);
      Array.prototype.forEach.call(rows, function(row){
        var r = row.getBoundingClientRect();
        // The text goes beside the image itself, not beside the margin below it (shape-outside, v1.0.91).
        var floatBottom = r.bottom;
        var extra = 0;
        // The text beside it runs to the end of its group.
        for(var n = row.nextSibling; n && !isBreak(n); n = n.nextSibling){
          if(n.nodeType === 1 && n.getBoundingClientRect().top >= floatBottom) break;
          if(n.nodeType !== 1) continue;
          // Each paragraph (or list item) stacks its lines one line-height apart from its top, and
          // a line goes beside the image when its line box starts above the image's bottom margin.
          var boxes = n.tagName === "UL" || n.tagName === "OL" ? n.children : [n];
          Array.prototype.forEach.call(boxes, function(box){
            var cs = getComputedStyle(box), lh = parseFloat(cs.lineHeight) * k;
            if(!(lh > 0)) return;
            var top0 = box.getBoundingClientRect().top + (parseFloat(cs.borderTopWidth) + parseFloat(cs.paddingTop)) * k;
            // Only the letters: a range over an element also returns the boxes of the elements in it.
            var walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
            while(walker.nextNode()){
              var range = document.createRange();
              range.selectNodeContents(walker.currentNode);
              Array.prototype.forEach.call(range.getClientRects(), function(q){
                if(!q.width) return;
                var lead = Math.max(0, (lh - q.height) / 2);
                var lineTop = top0 + Math.max(0, Math.round((q.top - lead - top0) / lh)) * lh;
                // A line taller than the others (bigger letters) is measured by its letters instead.
                var lineBottom = Math.max(lineTop + lh, q.bottom);
                if(lineTop < floatBottom - 0.01){ extra = Math.max(extra, lineBottom - floatBottom); }
              });
            }
          });
        }
        var v = Math.max(0, Math.ceil(extra / k)) + "px";
        if(row.style.getPropertyValue("--wrap-extra") !== v){ row.style.setProperty("--wrap-extra", v); }
      });
      markEnds();   // after the frames: the lines are where they stay
    }
    if(window.ResizeObserver){ new ResizeObserver(scheduleWraps).observe(root); }
    root.addEventListener("load", scheduleWraps, true);   // an image finished loading
    if(document.fonts && document.fonts.ready){ document.fonts.ready.then(scheduleWraps); }   // the ↵ follow the letters

    /* ---------- 押した所から書く (v1.0.178) ---------- */
    // A click below the text (in the frame beside a wrapped image under its text, or below the last line)
    // opens empty lines down to that place and puts the caret there, as pressing Enter that many times
    // would. Before, the caret went to the end of the text and the owner pressed Enter again and again.
    // The lines (data-pad) are not saved while nothing is written in them, and go when the caret leaves.
    function padTo(y){
      var k = (root.offsetWidth && root.getBoundingClientRect().width / root.offsetWidth) || 1;
      var b = null;
      Array.prototype.forEach.call(root.children, function(n){ if(n.getBoundingClientRect().top <= y){ b = n; } });
      if(!b) return false;
      // Below the last image (v1.0.185, no empty line is kept after it any more): lines open under it.
      if(isRow(b) && (b.nextSibling || isFloat(b))) return false;
      function lineH(el){ return (parseFloat(getComputedStyle(el).lineHeight) || 20) * k; }
      var bottom;
      if(isRow(b)){ bottom = b.getBoundingClientRect().bottom; }
      else {
        // Where its letters end: the last line of a wrapped image's group reaches down to the image's
        // bottom (it clears it, style.css data-group-end), but only its lines count.
        bottom = b.getBoundingClientRect().top + lineH(b);
        var rg = document.createRange();
        rg.selectNodeContents(b);
        Array.prototype.forEach.call(rg.getClientRects(), function(q){ if(q.height){ bottom = Math.max(bottom, q.bottom); } });
      }
      if(y < bottom + 2) return false;   // on its last line: the browser puts the caret there
      // While lines are added, the line that ended the group must not clear the image (markWraps marks the new end).
      b.removeAttribute("data-group-end");
      var ref = b.nextSibling, line = null;
      for(var i = 0; i < 400; i++){
        line = para();
        line.setAttribute("data-pad", "");
        root.insertBefore(line, ref);
        if(line.getBoundingClientRect().top + lineH(line) >= y) break;
      }
      deselect();
      markWraps();
      updateEmpty();
      root.focus({ preventScroll: true });
      placeCaret(line, false);
      return true;
    }
    // Written in: the lines down to the one written in stay; those below it (a click on an upper one of them) go.
    function keepPads(){
      if(!root.querySelector("p[data-pad]")) return;
      var sel = window.getSelection();
      var at = sel && sel.rangeCount ? topBlock(sel.getRangeAt(0).startContainer) : null;
      var below = false;
      Array.prototype.slice.call(root.children).forEach(function(n){
        if(n === at){ below = true; }
        if(!n.hasAttribute("data-pad")) return;
        if(below && n !== at && isPad(n)){ n.remove(); } else { n.removeAttribute("data-pad"); }
      });
    }
    function dropPads(){
      var pads = root.querySelectorAll("p[data-pad]");
      if(!pads.length) return;
      Array.prototype.forEach.call(pads, function(p){ if(isPad(p)){ p.remove(); } else { p.removeAttribute("data-pad"); } });
      markWraps();
      updateEmpty();
    }
    // Left without writing: the caret went to another line (a click, the arrow keys).
    document.addEventListener("selectionchange", function(){
      if(!root.isConnected || document.activeElement !== root || !root.querySelector("p[data-pad]")) return;
      var sel = window.getSelection();
      var at = sel && sel.rangeCount ? topBlock(sel.getRangeAt(0).startContainer) : null;
      if(!(at && at.nodeType === 1 && at.hasAttribute("data-pad"))){ dropPads(); }
    });
    // A caret between two blocks, in the editor itself (v1.0.224): a click at the end of a line just above an
    // image, on the zoomed sheet, put it between the line and the image. There it is drawn at the start of the
    // gap above the image, a line lower than the text, so Enter seemed to do nothing the first time (it made
    // the empty line the caret already looked to be on) and moved only the second time. It goes to the end of
    // the line before it (or the start of the line after it, when an image is before it).
    document.addEventListener("selectionchange", function(){
      if(!root.isConnected || document.activeElement !== root || selected) return;
      var sel = window.getSelection();
      if(!sel.rangeCount || !sel.isCollapsed) return;
      var r = sel.getRangeAt(0);
      if(r.startContainer !== root) return;
      function line(n){
        if(!(n && n.nodeType === 1 && !isRow(n))) return null;
        return n.tagName === "UL" || n.tagName === "OL" ? null : n;
      }
      function listEnd(n, atEnd){
        if(!(n && n.nodeType === 1 && (n.tagName === "UL" || n.tagName === "OL"))) return null;
        return atEnd ? n.lastElementChild : n.firstElementChild;
      }
      var before = root.childNodes[r.startOffset - 1], after = root.childNodes[r.startOffset];
      var to = line(before) || listEnd(before, true), atEnd = true;
      if(!to){ to = line(after) || listEnd(after, false); atEnd = false; }
      if(to){ placeCaret(to, atEnd); }
    });

    setBody(opts.body);
    lastBody = getBody();
    lastExtra = extraNow();

    return {
      getBody: getBody,
      undo: undo,
      redo: redo,
      // A step for a change of opts.extra alone (an attachment not in the text taken off). Nothing if unchanged.
      recordStep: function(){ record(false); },
      canUndo: function(){ return undoStack.length > 0; },
      canRedo: function(){ return redoStack.length > 0; },
      insertImage: insertImage,
      // v1.0.293: body text put at range (or the caret); the caret's place now, to paste there later.
      pasteBody: pasteBody,
      caretRange: function(){
        // A chosen image (its toolbar showing): just under it.
        if(selected && selected.isConnected){
          var under = document.createRange();
          under.setStartAfter(selected);
          return under;
        }
        var sel = window.getSelection();
        if(sel.rangeCount && root.contains(sel.getRangeAt(0).startContainer)){ return sel.getRangeAt(0).cloneRange(); }
        return lastRange ? lastRange.cloneRange() : null;
      },
      // Chooses the image placed with this number (v1.0.251, 「✎ 描画」: the new blank shows its grips at once).
      selectRef: function(ref){
        var f = root.querySelector('figure[data-ref="' + Number(ref) + '"]');
        if(f && f.parentNode){ select(f.parentNode, f); }
      },
      insertVideo: function(v){ insertVideo(v); },
      appendVideo: appendVideo,
      refreshVideos: refreshVideos,
      removeVideos: removeVideos,
      insertRule: function(style){ if(R){ insertRule(lastRange, style); } },
      // 「文字の色」 on a chosen 区切り線 (v1.0.221): true when it took the colour ("" = the text's colour).
      setRuleColor: function(hex){
        if(!(isRule(selected) && selected.isConnected)) return false;
        updateRule(selected, { color: /^#[0-9a-f]{6}$/i.test(hex || "") ? hex.toUpperCase() : "" });
        return true;
      },
      ruleStyle: function(){ return lastRule.style; },
      splitDuplicates: splitDuplicates,
      removeRef: removeRef,
      refs: refs,
      refreshImages: refreshImages,
      // The <img> of the image placed with this number (the first place), or null (v1.0.233, 本文の中で描く).
      imageEl: function(ref){ var f = root.querySelector('figure[data-ref="' + Number(ref) + '"]'); return f ? f.querySelector("img") : null; },
      // A blank's frame being dragged (v1.0.234): its <img> shown pct of the column wide with the shape w × h, so the
      // text after it moves with it. refreshImages puts it back as the draft has it.
      previewPaper: function(imgEl, pct, w, h){
        var fig = imgEl && imgEl.closest && imgEl.closest("figure[data-ref]");
        if(!fig || !root.contains(fig)) return;
        paperWidth(fig, pct);
        imgEl.style.aspectRatio = w + " / " + h;
        scheduleWraps();
      },
      padTo: padTo,
      // Enter beside the sheet's title (v1.0.245, app.js setupEdPaper): an empty line of the body's own size at
      // the very top, above an image or video there, so the picture and the text beside it move down together
      // (what Enter at the start of the text beside it did in v1.0.193–v1.0.244). The caret goes onto that line.
      // When the body starts with text, the caret goes to its start instead (an empty first line above text is
      // not saved, v1.0.61).
      lineAtTop: function(add){
        var first = root.firstElementChild;
        deselect();
        root.focus({ preventScroll: true });
        if(add && first && isRow(first)){
          var line = para();
          root.insertBefore(line, first);
          markWraps();
          updateEmpty();
          placeCaret(line, false);
          changed();
          return true;
        }
        if(first){ placeCaret(first, false); }
        return false;
      },
      forEachPiece: forEachPiece,
      decorate: decorate,
      pieceCount: function(){ return multi.length; },
      destroy: function(){
        deselect();
        multi = [];
        if(HL){ CSS.highlights.delete("ed-multi"); }
        window.removeEventListener("scroll", placeToolbar, true);
        window.removeEventListener("resize", placeToolbar);
      }
    };
  }

  window.RichEditor = { create: create, DRAG_REF: DRAG_REF };
})();
