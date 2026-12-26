// Offline A4 Multi-Page PDF 1.4 Engine + Technical Sketch Renderer for QuoteSnap Pro
window.QuoteSnapPDF = (function() {
  const PAGE_W = 1240; // 150 DPI A4 width
  const PAGE_H = 1754; // 150 DPI A4 height

  function formatMoney(val, currency) {
    const n = Number(val || 0).toFixed(2);
    return `${n} ${currency || "€"}`;
  }

  function loadImg(dataUrl) {
    return new Promise((resolve) => {
      if (!dataUrl) return resolve(null);
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = () => resolve(null);
      im.src = dataUrl;
    });
  }

  // Live SVG sketch preview for the builder form
  function buildSketchSvg(shape, widthVal, heightVal, unit) {
    const lbl = `${widthVal || 0}×${heightVal || 0} ${unit || "cm"}`;
    let inner = "";
    if (shape === "win2") {
      inner = `
        <rect x="12" y="10" width="66" height="46" fill="#e0f2fe" stroke="#38bdf8" stroke-width="2.5"/>
        <line x1="45" y1="10" x2="45" y2="56" stroke="#0284c7" stroke-width="2.5"/>
        <polygon points="12,10 45,33 12,56" fill="none" stroke="#0284c7" stroke-width="1.2" stroke-dasharray="3,2"/>
        <polygon points="78,10 45,33 78,56" fill="none" stroke="#0284c7" stroke-width="1.2" stroke-dasharray="3,2"/>
      `;
    } else if (shape === "win1") {
      inner = `
        <rect x="20" y="10" width="50" height="46" fill="#e0f2fe" stroke="#38bdf8" stroke-width="2.5"/>
        <polygon points="20,10 70,33 20,56" fill="none" stroke="#0284c7" stroke-width="1.3" stroke-dasharray="3,2"/>
        <polygon points="20,56 45,10 70,56" fill="none" stroke="#0284c7" stroke-width="1.1" stroke-dasharray="2,2"/>
      `;
    } else if (shape === "slide2") {
      inner = `
        <rect x="10" y="10" width="70" height="46" fill="#e0f2fe" stroke="#38bdf8" stroke-width="2.5"/>
        <line x1="45" y1="10" x2="45" y2="56" stroke="#0284c7" stroke-width="2.2"/>
        <line x1="20" y1="33" x2="36" y2="33" stroke="#0369a1" stroke-width="2"/>
        <polyline points="31,29 36,33 31,37" fill="none" stroke="#0369a1" stroke-width="2"/>
      `;
    } else if (shape === "door1") {
      inner = `
        <rect x="24" y="6" width="42" height="52" fill="#cbd5e1" stroke="#38bdf8" stroke-width="2.5"/>
        <rect x="30" y="12" width="30" height="18" fill="#e0f2fe" stroke="#0284c7" stroke-width="1.5"/>
        <circle cx="60" cy="34" r="2.3" fill="#0f172a"/>
      `;
    } else {
      inner = `
        <rect x="14" y="10" width="62" height="46" fill="rgba(16,185,129,0.18)" stroke="#34d399" stroke-width="2.2"/>
        <line x1="14" y1="25" x2="76" y2="25" stroke="#34d399" stroke-width="1" stroke-dasharray="3,2"/>
        <line x1="14" y1="40" x2="76" y2="40" stroke="#34d399" stroke-width="1" stroke-dasharray="3,2"/>
        <line x1="35" y1="10" x2="35" y2="56" stroke="#34d399" stroke-width="1" stroke-dasharray="3,2"/>
        <line x1="56" y1="10" x2="56" y2="56" stroke="#34d399" stroke-width="1" stroke-dasharray="3,2"/>
      `;
    }
    return `<svg viewBox="0 0 90 72" width="88" height="70" xmlns="http://www.w3.org/2000/svg">
      ${inner}
      <text x="45" y="69" text-anchor="middle" fill="#cbd5e1" font-size="9.5" font-family="sans-serif" font-weight="bold">${lbl}</text>
    </svg>`;
  }

  // Technical sketch renderer for the PDF A4 canvas
  function drawCanvasSketch(ctx, shape, x, y, w, h) {
    ctx.save();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = "#0369a1";
    ctx.fillStyle = "#e0f2fe";

    if (shape === "win2") {
      ctx.fillRect(x, y, w, h);
      ctx.strokeRect(x, y, w, h);
      const midX = x + w / 2;
      ctx.beginPath();
      ctx.moveTo(midX, y);
      ctx.lineTo(midX, y + h);
      ctx.stroke();

      ctx.setLineDash([4, 3]);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x, y); ctx.lineTo(midX, y + h / 2); ctx.lineTo(x, y + h);
      ctx.moveTo(x + w, y); ctx.lineTo(midX, y + h / 2); ctx.lineTo(x + w, y + h);
      ctx.stroke();
    } else if (shape === "win1") {
      const bx = x + w * 0.12, bw = w * 0.76;
      ctx.fillRect(bx, y, bw, h);
      ctx.strokeRect(bx, y, bw, h);
      ctx.setLineDash([4, 3]);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(bx, y); ctx.lineTo(bx + bw, y + h / 2); ctx.lineTo(bx, y + h);
      ctx.moveTo(bx, y + h); ctx.lineTo(bx + bw / 2, y); ctx.lineTo(bx + bw, y + h);
      ctx.stroke();
    } else if (shape === "slide2") {
      ctx.fillRect(x, y, w, h);
      ctx.strokeRect(x, y, w, h);
      const midX = x + w / 2;
      ctx.beginPath();
      ctx.moveTo(midX, y); ctx.lineTo(midX, y + h);
      ctx.stroke();
      const ay = y + h / 2;
      ctx.beginPath();
      ctx.moveTo(x + 10, ay); ctx.lineTo(midX - 8, ay);
      ctx.lineTo(midX - 14, ay - 5);
      ctx.moveTo(midX - 8, ay); ctx.lineTo(midX - 14, ay + 5);
      ctx.stroke();
    } else if (shape === "door1") {
      const dx = x + w * 0.2, dw = w * 0.6;
      ctx.fillStyle = "#e2e8f0";
      ctx.fillRect(dx, y, dw, h);
      ctx.strokeRect(dx, y, dw, h);
      ctx.fillStyle = "#bae6fd";
      ctx.fillRect(dx + 6, y + 6, dw - 12, h * 0.36);
      ctx.strokeRect(dx + 6, y + 6, dw - 12, h * 0.36);
      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.arc(dx + dw - 7, y + h * 0.56, 2.6, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = "#dcfce7";
      ctx.strokeStyle = "#059669";
      ctx.fillRect(x, y, w, h);
      ctx.strokeRect(x, y, w, h);
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(x, y + h / 3); ctx.lineTo(x + w, y + h / 3);
      ctx.moveTo(x, y + (2 * h) / 3); ctx.lineTo(x + w, y + (2 * h) / 3);
      ctx.moveTo(x + w / 3, y); ctx.lineTo(x + w / 3, y + h);
      ctx.moveTo(x + (2 * w) / 3, y); ctx.lineTo(x + (2 * w) / 3, y + h);
      ctx.stroke();
    }
    ctx.restore();
  }

  function wrapTextLines(ctx, text, maxWidth) {
    const words = String(text || "").split(/\s+/);
    const lines = [];
    let current = "";
    words.forEach(word => {
      const test = current ? current + " " + word : word;
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = word;
      } else {
        current = test;
      }
    });
    if (current) lines.push(current);
    return lines.length > 0 ? lines : [""];
  }

  function dataUrlToUint8(dataUrl) {
    const b64 = dataUrl.split(",")[1] || "";
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  function uint8ToBase64(u8) {
    let res = "";
    const chunk = 0x8000;
    for (let i = 0; i < u8.length; i += chunk) {
      res += String.fromCharCode.apply(null, u8.subarray(i, Math.min(i + chunk, u8.length)));
    }
    return btoa(res);
  }

  function packJpegPagesToPdf(jpegBuffers) {
    const chunks = [];
    let lengthSoFar = 0;
    const offsets = {};
    const enc = new TextEncoder();

    function pushBytes(u8) {
      chunks.push(u8);
      lengthSoFar += u8.length;
    }
    function pushAscii(str) {
      pushBytes(enc.encode(str));
    }
    function startObj(id) {
      offsets[id] = lengthSoFar;
      pushAscii(`${id} 0 obj\n`);
    }
    function endObj() {
      pushAscii(`\nendobj\n`);
    }

    pushBytes(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

    const numPages = jpegBuffers.length;
    const pageIds = [];
    for (let i = 0; i < numPages; i++) pageIds.push(3 + i * 3);

    startObj(1);
    pushAscii(`<< /Type /Catalog /Pages 2 0 R >>`);
    endObj();

    startObj(2);
    pushAscii(`<< /Type /Pages /Kids [ ${pageIds.map(id => id + " 0 R").join(" ")} ] /Count ${numPages} >>`);
    endObj();

    const pw = "595.28", ph = "841.89";
    jpegBuffers.forEach((jpgBytes, idx) => {
      const pId = 3 + idx * 3;
      const cId = pId + 1;
      const imId = pId + 2;
      const contentStr = `q\n${pw} 0 0 ${ph} 0 0 cm\n/Im0 Do\nQ\n`;

      startObj(pId);
      pushAscii(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Im0 ${imId} 0 R >> >> /Contents ${cId} 0 R >>`);
      endObj();

      startObj(cId);
      pushAscii(`<< /Length ${contentStr.length} >>\nstream\n${contentStr}endstream`);
      endObj();

      startObj(imId);
      pushAscii(`<< /Type /XObject /Subtype /Image /Width ${PAGE_W} /Height ${PAGE_H} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpgBytes.length} >>\nstream\n`);
      pushBytes(jpgBytes);
      pushAscii(`endstream`);
      endObj();
    });

    const xrefStart = lengthSoFar;
    const totalObjs = 3 + numPages * 3;
    pushAscii(`xref\n0 ${totalObjs}\n0000000000 65535 f \n`);
    for (let id = 1; id < totalObjs; id++) {
      const offStr = String(offsets[id]).padStart(10, "0");
      pushAscii(`${offStr} 00000 n \n`);
    }
    pushAscii(`trailer\n<< /Size ${totalObjs} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`);

    const out = new Uint8Array(lengthSoFar);
    let pos = 0;
    chunks.forEach(c => { out.set(c, pos); pos += c.length; });
    return {
      bytes: out,
      base64: uint8ToBase64(out)
    };
  }

  async function generateDocumentPdf(doc, company, dict) {
    const logoImg = await loadImg(company.logoDataUrl);
    const sigImg = await loadImg(doc.signatureDataUrl);
    const cur = doc.currency || company.currency || "€";

    const items = doc.items || [];
    const pagesItems = [];
    if (items.length <= 7) {
      pagesItems.push(items);
    } else {
      let idx = 0;
      pagesItems.push(items.slice(0, 9));
      idx = 9;
      while (idx < items.length) {
        const rem = items.length - idx;
        if (rem <= 7) {
          pagesItems.push(items.slice(idx));
          break;
        } else if (rem <= 10) {
          pagesItems.push(items.slice(idx));
          pagesItems.push([]);
          break;
        } else {
          pagesItems.push(items.slice(idx, idx + 10));
          idx += 10;
        }
      }
    }

    const totalPages = pagesItems.length;
    const jpegPages = [];

    const docTypeLabel =
      doc.type === "invoice" ? dict.optInvoice :
      doc.type === "workorder" ? dict.optWorkOrder : dict.optQuote;

    for (let p = 0; p < totalPages; p++) {
      const canvas = document.createElement("canvas");
      canvas.width = PAGE_W;
      canvas.height = PAGE_H;
      const ctx = canvas.getContext("2d");

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, PAGE_W, PAGE_H);

      // Top Dark Navy Header
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(0, 0, PAGE_W, 225);
      ctx.fillStyle = "#0284c7";
      ctx.fillRect(0, 225, PAGE_W, 7);

      let textLeftX = 64;
      if (logoImg) {
        const maxH = 125, maxW = 190;
        const ratio = Math.min(maxW / logoImg.width, maxH / logoImg.height);
        const lw = Math.round(logoImg.width * ratio);
        const lh = Math.round(logoImg.height * ratio);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(60, 46, lw + 16, lh + 16);
        ctx.drawImage(logoImg, 68, 54, lw, lh);
        textLeftX = 68 + lw + 32;
      }

      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 32px sans-serif";
      ctx.fillText(company.name || "QuoteSnap Pro Business", textLeftX, 78);

      ctx.fillStyle = "#cbd5e1";
      ctx.font = "20px sans-serif";
      let cy = 112;
      if (company.taxId) { ctx.fillText(company.taxId, textLeftX, cy); cy += 28; }
      if (company.address) { ctx.fillText(company.address, textLeftX, cy); cy += 28; }
      const contactLine = [company.phone, company.email].filter(Boolean).join("  •  ");
      if (contactLine) { ctx.fillText(contactLine, textLeftX, cy); }

      ctx.textAlign = "right";
      ctx.fillStyle = "#38bdf8";
      ctx.font = "bold 30px sans-serif";
      ctx.fillText(docTypeLabel, PAGE_W - 64, 82);

      ctx.fillStyle = "#f8fafc";
      ctx.font = "bold 24px sans-serif";
      ctx.fillText(`# ${doc.number || "2026-001"}`, PAGE_W - 64, 124);

      ctx.fillStyle = "#94a3b8";
      ctx.font = "21px sans-serif";
      ctx.fillText(`${dict.lblDocDate}: ${doc.date || ""}`, PAGE_W - 64, 162);
      ctx.textAlign = "left";

      let curY = 268;

      if (p === 0) {
        ctx.fillStyle = "#f8fafc";
        ctx.strokeStyle = "#cbd5e1";
        ctx.lineWidth = 2;
        ctx.fillRect(64, curY, PAGE_W - 128, 138);
        ctx.strokeRect(64, curY, PAGE_W - 128, 138);

        ctx.fillStyle = "#0284c7";
        ctx.font = "bold 18px sans-serif";
        ctx.fillText(dict.pdfClientHdr, 88, curY + 34);

        ctx.fillStyle = "#0f172a";
        ctx.font = "bold 26px sans-serif";
        ctx.fillText(doc.clientName || "-", 88, curY + 72);

        ctx.fillStyle = "#334155";
        ctx.font = "20px sans-serif";
        const cMeta = [doc.clientTax, doc.clientPhone].filter(Boolean).join("   |   ");
        if (cMeta) ctx.fillText(cMeta, 88, curY + 108);

        curY += 170;
      }

      const pageRows = pagesItems[p];
      if (pageRows.length > 0) {
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(64, curY, PAGE_W - 128, 48);

        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 18px sans-serif";
        ctx.fillText(dict.pdfDescHdr, 84, curY + 31);
        ctx.fillText(dict.pdfDimHdr, 610, curY + 31);
        ctx.textAlign = "right";
        ctx.fillText(dict.pdfQtyHdr, 870, curY + 31);
        ctx.fillText(dict.pdfPriceHdr, 1020, curY + 31);
        ctx.fillText(dict.pdfTotalHdr, PAGE_W - 84, curY + 31);
        ctx.textAlign = "left";

        curY += 48;

        pageRows.forEach((item, rIdx) => {
          const isLxH = item.mode === "lxh";
          const rowH = isLxH ? 96 : 68;

          ctx.fillStyle = rIdx % 2 === 0 ? "#ffffff" : "#f8fafc";
          ctx.fillRect(64, curY, PAGE_W - 128, rowH);
          ctx.strokeStyle = "#e2e8f0";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(64, curY + rowH);
          ctx.lineTo(PAGE_W - 64, curY + rowH);
          ctx.stroke();

          let descX = 84;
          if (isLxH) {
            drawCanvasSketch(ctx, item.shape || "win2", 84, curY + 14, 76, 66);
            descX = 176;
          }

          ctx.fillStyle = "#0f172a";
          ctx.font = "bold 21px sans-serif";
          const descLines = wrapTextLines(ctx, item.desc, 415);
          ctx.fillText(descLines[0], descX, curY + (isLxH ? 42 : 41));
          if (descLines[1]) {
            ctx.font = "18px sans-serif";
            ctx.fillStyle = "#475569";
            ctx.fillText(descLines[1], descX, curY + 68);
          }

          ctx.fillStyle = "#0369a1";
          ctx.font = "bold 19px sans-serif";
          if (isLxH) {
            ctx.fillText(`${item.width}×${item.height} ${item.unit}`, 610, curY + 40);
            ctx.fillStyle = "#059669";
            ctx.font = "18px sans-serif";
            ctx.fillText(`${Number(item.areaSqm || 0).toFixed(2)} m²/pc`, 610, curY + 68);
          } else {
            ctx.fillStyle = "#94a3b8";
            ctx.fillText("—", 610, curY + 41);
          }

          ctx.textAlign = "right";
          ctx.fillStyle = "#0f172a";
          ctx.font = "21px sans-serif";
          ctx.fillText(String(item.qty), 870, curY + 44);
          ctx.fillText(formatMoney(item.unitPrice, cur), 1020, curY + 44);

          ctx.font = "bold 22px sans-serif";
          ctx.fillText(formatMoney(item.lineTotal, cur), PAGE_W - 84, curY + 44);
          ctx.textAlign = "left";

          curY += rowH;
        });
      }

      if (p === totalPages - 1) {
        curY += 28;

        let leftY = curY;
        if (company.bankInfo) {
          ctx.fillStyle = "#f0f9ff";
          ctx.strokeStyle = "#bae6fd";
          ctx.lineWidth = 1.5;
          ctx.fillRect(64, leftY, 610, 96);
          ctx.strokeRect(64, leftY, 610, 96);

          ctx.fillStyle = "#0369a1";
          ctx.font = "bold 17px sans-serif";
          ctx.fillText(dict.pdfBankHdr, 84, leftY + 30);

          ctx.fillStyle = "#0f172a";
          ctx.font = "bold 20px sans-serif";
          const bankLines = wrapTextLines(ctx, company.bankInfo, 570);
          ctx.fillText(bankLines[0], 84, leftY + 60);
          if (bankLines[1]) ctx.fillText(bankLines[1], 84, leftY + 84);
          leftY += 114;
        }

        if (doc.notes) {
          ctx.fillStyle = "#f8fafc";
          ctx.strokeStyle = "#e2e8f0";
          ctx.fillRect(64, leftY, 610, 110);
          ctx.strokeRect(64, leftY, 610, 110);

          ctx.fillStyle = "#475569";
          ctx.font = "bold 17px sans-serif";
          ctx.fillText(dict.pdfNotesHdr, 84, leftY + 28);

          ctx.fillStyle = "#1e293b";
          ctx.font = "19px sans-serif";
          const nLines = wrapTextLines(ctx, doc.notes, 570);
          nLines.slice(0, 3).forEach((ln, idx) => {
            ctx.fillText(ln, 84, leftY + 56 + idx * 24);
          });
        }

        const boxX = 710, boxW = PAGE_W - 64 - boxX;
        ctx.fillStyle = "#f8fafc";
        ctx.strokeStyle = "#cbd5e1";
        ctx.lineWidth = 2;
        ctx.fillRect(boxX, curY, boxW, 214);
        ctx.strokeRect(boxX, curY, boxW, 214);

        let ty = curY + 40;
        ctx.font = "21px sans-serif";
        ctx.fillStyle = "#334155";
        ctx.fillText(dict.totSub, boxX + 24, ty);
        ctx.textAlign = "right";
        ctx.font = "bold 21px sans-serif";
        ctx.fillText(formatMoney(doc.subtotal, cur), boxX + boxW - 24, ty);
        ctx.textAlign = "left";

        ty += 38;
        ctx.font = "21px sans-serif";
        ctx.fillText(`${dict.totDisc} (${doc.discountRate || 0}%)`, boxX + 24, ty);
        ctx.textAlign = "right";
        ctx.fillText("-" + formatMoney(doc.discountAmt, cur), boxX + boxW - 24, ty);
        ctx.textAlign = "left";

        ty += 38;
        ctx.fillText(`${dict.totTax} (${doc.taxRate || 0}%)`, boxX + 24, ty);
        ctx.textAlign = "right";
        ctx.fillText(formatMoney(doc.taxAmt, cur), boxX + boxW - 24, ty);
        ctx.textAlign = "left";

        ctx.fillStyle = "#0f172a";
        ctx.fillRect(boxX, curY + 142, boxW, 72);
        ctx.fillStyle = "#34d399";
        ctx.font = "bold 25px sans-serif";
        ctx.fillText(dict.totGrand, boxX + 24, curY + 187);
        ctx.textAlign = "right";
        ctx.font = "bold 29px sans-serif";
        ctx.fillText(formatMoney(doc.grandTotal, cur), boxX + boxW - 24, curY + 188);
        ctx.textAlign = "left";

        const sigY = PAGE_H - 250;
        ctx.strokeStyle = "#94a3b8";
        ctx.lineWidth = 2;

        ctx.beginPath();
        ctx.moveTo(84, sigY + 130);
        ctx.lineTo(520, sigY + 130);
        ctx.stroke();
        ctx.fillStyle = "#475569";
        ctx.font = "bold 19px sans-serif";
        ctx.fillText(dict.pdfSigCompany, 84, sigY + 162);
        if (company.name) {
          ctx.fillStyle = "#0f172a";
          ctx.font = "italic 22px sans-serif";
          ctx.fillText(company.name, 100, sigY + 102);
        }

        ctx.beginPath();
        ctx.moveTo(710, sigY + 130);
        ctx.lineTo(PAGE_W - 84, sigY + 130);
        ctx.stroke();
        ctx.fillStyle = "#475569";
        ctx.font = "bold 19px sans-serif";
        ctx.fillText(dict.pdfSigClient, 710, sigY + 162);

        if (sigImg) {
          ctx.drawImage(sigImg, 725, sigY + 8, 380, 116);
        }
      }

      ctx.fillStyle = "#94a3b8";
      ctx.font = "18px sans-serif";
      ctx.fillText(`QuoteSnap Pro  •  ${company.name || ""}`, 64, PAGE_H - 36);
      ctx.textAlign = "right";
      ctx.fillText(`${dict.pdfPage} ${p + 1} / ${totalPages}`, PAGE_W - 64, PAGE_H - 36);
      ctx.textAlign = "left";

      const jpgDataUrl = canvas.toDataURL("image/jpeg", 0.90);
      jpegPages.push(dataUrlToUint8(jpgDataUrl));
    }

    return packJpegPagesToPdf(jpegPages);
  }

  return {
    buildSketchSvg,
    generateDocumentPdf
  };
})();
