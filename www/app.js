(function() {
  const state = {
    lang: localStorage.getItem("qs_lang") || "en",
    company: JSON.parse(localStorage.getItem("qs_company") || "null") || {
      name: "",
      taxId: "",
      address: "",
      phone: "",
      email: "",
      bankInfo: "",
      currency: "€",
      defaultTax: 22,
      logoDataUrl: ""
    },
    clients: JSON.parse(localStorage.getItem("qs_clients") || "[]"),
    catalog: JSON.parse(localStorage.getItem("qs_catalog") || "[]"),
    documents: JSON.parse(localStorage.getItem("qs_documents") || "[]"),
    editingDocId: null,
    itemMode: "std",
    currentItems: [],
    hasSignature: false
  };

  function t(key) {
    const dict = window.QS_I18N[state.lang] || window.QS_I18N.en;
    return dict[key] || window.QS_I18N.en[key] || key;
  }

  function showToast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.style.display = "block";
    clearTimeout(window.__qsToast);
    window.__qsToast = setTimeout(() => { el.style.display = "none"; }, 3000);
  }

  function saveAll() {
    localStorage.setItem("qs_lang", state.lang);
    localStorage.setItem("qs_company", JSON.stringify(state.company));
    localStorage.setItem("qs_clients", JSON.stringify(state.clients));
    localStorage.setItem("qs_catalog", JSON.stringify(state.catalog));
    localStorage.setItem("qs_documents", JSON.stringify(state.documents));
  }

  function escapeHtml(s) {
    return String(s || "").replace(/[&<>"']/g, c => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
  }

  function fmtMoney(n, cur) {
    return `${Number(n || 0).toFixed(2)} ${cur || state.company.currency || "€"}`;
  }

  function nextDocNumber() {
    const year = new Date().getFullYear();
    const count = state.documents.length + 1;
    return `${year}-${String(count).padStart(3, "0")}`;
  }

  function switchTab(tabId) {
    document.querySelectorAll(".tab-view").forEach(s => s.classList.remove("active"));
    document.querySelectorAll(".nav-btn").forEach(b => b.classList.remove("active"));
    document.getElementById(tabId).classList.add("active");
    const activeBtn = document.querySelector(`.nav-btn[data-target="${tabId}"]`);
    if (activeBtn) activeBtn.classList.add("active");
    if (tabId === "tabHistory") renderHistory();
  }

  function applyTranslations() {
    document.querySelectorAll("[data-i18n]").forEach(el => {
      const k = el.getAttribute("data-i18n");
      el.textContent = t(k);
    });
    document.getElementById("headerCompanyBadge").textContent =
      state.company.name ? state.company.name : "PRO";

    populateClientsDropdown();
    populateCatalogDropdown();
    renderCurrentItems();
    updateTotalsUI();
    renderHistory();
  }

  function populateClientsDropdown() {
    const sel = document.getElementById("clientSavedSelect");
    const firstText = t("optNewClient");
    sel.innerHTML = `<option value="">${escapeHtml(firstText)}</option>` +
      state.clients.map((c, idx) =>
        `<option value="${idx}">${escapeHtml(c.name)}${c.tax ? " (" + escapeHtml(c.tax) + ")" : ""}</option>`
      ).join("");
  }

  function populateCatalogDropdown() {
    const sel = document.getElementById("catalogSavedSelect");
    const firstText = t("optCustomItem");
    sel.innerHTML = `<option value="">${escapeHtml(firstText)}</option>` +
      state.catalog.map((item, idx) =>
        `<option value="${idx}">${escapeHtml(item.desc)} — ${fmtMoney(item.unitPrice)}</option>`
      ).join("");
  }

  function computeAreaSqm() {
    const w = parseFloat(document.getElementById("measWidthInput").value) || 0;
    const h = parseFloat(document.getElementById("measHeightInput").value) || 0;
    const unit = document.getElementById("measUnitSelect").value;
    let factor = 0.0001;
    if (unit === "mm") factor = 0.000001;
    else if (unit === "m") factor = 1;
    const sqm = Math.max(0, w * h * factor);
    return { w, h, unit, sqm };
  }

  function updateMeasurePreview() {
    const shape = document.getElementById("measShapeSelect").value;
    const { w, h, unit, sqm } = computeAreaSqm();
    document.getElementById("measSvgPreview").innerHTML =
      window.QuoteSnapPDF.buildSketchSvg(shape, w, h, unit);
    document.getElementById("measLiveArea").innerHTML =
      `<div>${sqm.toFixed(2)} m²</div><div style="font-size:0.74rem;color:#94a3b8;">${w} × ${h} ${unit}</div>`;
  }

  function setItemMode(mode) {
    state.itemMode = mode;
    const stdBtn = document.getElementById("itemModeStandardBtn");
    const lxhBtn = document.getElementById("itemModeMeasureBtn");
    const box = document.getElementById("measureBox");
    if (mode === "lxh") {
      stdBtn.classList.remove("active");
      lxhBtn.classList.add("active");
      box.style.display = "block";
      updateMeasurePreview();
    } else {
      lxhBtn.classList.remove("active");
      stdBtn.classList.add("active");
      box.style.display = "none";
    }
  }

  function calculateDocumentTotals() {
    const subtotal = state.currentItems.reduce((acc, it) => acc + (Number(it.lineTotal) || 0), 0);
    const discountRate = Math.min(100, Math.max(0, parseFloat(document.getElementById("docDiscountInput").value) || 0));
    const taxRate = Math.max(0, parseFloat(document.getElementById("docTaxRateInput").value) || 0);
    const discountAmt = subtotal * (discountRate / 100);
    const taxable = Math.max(0, subtotal - discountAmt);
    const taxAmt = taxable * (taxRate / 100);
    const grandTotal = taxable + taxAmt;
    return { subtotal, discountRate, discountAmt, taxRate, taxAmt, grandTotal };
  }

  function updateTotalsUI() {
    const cur = state.company.currency || "€";
    const tots = calculateDocumentTotals();
    document.getElementById("valSubtotal").textContent = fmtMoney(tots.subtotal, cur);
    document.getElementById("valDiscountAmt").textContent = "-" + fmtMoney(tots.discountAmt, cur);
    document.getElementById("valTaxAmt").textContent = fmtMoney(tots.taxAmt, cur);
    document.getElementById("valGrandTotal").textContent = fmtMoney(tots.grandTotal, cur);
  }

  function renderCurrentItems() {
    const box = document.getElementById("currentItemsList");
    if (state.currentItems.length === 0) {
      box.innerHTML = `<div style="padding:12px 0;color:#64748b;font-size:0.84rem;">${escapeHtml(t("emptyItems"))}</div>`;
      return;
    }

    const cur = state.company.currency || "€";
    box.innerHTML = state.currentItems.map((it, idx) => {
      const dimInfo = it.mode === "lxh"
        ? `📐 ${it.width}×${it.height} ${it.unit} (${Number(it.areaSqm).toFixed(2)} m²) • `
        : "";
      return `
        <div class="line-card">
          <div>
            <div class="line-title">${idx + 1}. ${escapeHtml(it.desc)}</div>
            <div class="line-sub">${escapeHtml(dimInfo)}${it.qty} × ${fmtMoney(it.unitPrice, cur)}</div>
          </div>
          <div class="line-right">
            <div class="line-total">${fmtMoney(it.lineTotal, cur)}</div>
            <button type="button" class="del-item-btn" data-rm-idx="${idx}">✕</button>
          </div>
        </div>
      `;
    }).join("");

    box.querySelectorAll("[data-rm-idx]").forEach(btn => {
      btn.addEventListener("click", () => {
        const i = parseInt(btn.getAttribute("data-rm-idx"), 10);
        state.currentItems.splice(i, 1);
        renderCurrentItems();
        updateTotalsUI();
      });
    });
  }

  function initSignaturePad() {
    const canvas = document.getElementById("sigCanvas");
    const ctx = canvas.getContext("2d");
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 3.2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    let drawing = false;

    function getPos(e) {
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      const pt = (e.touches && e.touches[0]) ? e.touches[0] : e;
      return {
        x: (pt.clientX - rect.left) * scaleX,
        y: (pt.clientY - rect.top) * scaleY
      };
    }

    function start(e) {
      e.preventDefault();
      drawing = true;
      state.hasSignature = true;
      const p = getPos(e);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
    }

    function move(e) {
      if (!drawing) return;
      e.preventDefault();
      const p = getPos(e);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }

    function stop() { drawing = false; }

    canvas.addEventListener("mousedown", start);
    canvas.addEventListener("mousemove", move);
    window.addEventListener("mouseup", stop);
    canvas.addEventListener("touchstart", start, { passive: false });
    canvas.addEventListener("touchmove", move, { passive: false });
    canvas.addEventListener("touchend", stop);

    document.getElementById("btnClearSig").addEventListener("click", () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      state.hasSignature = false;
    });
  }

  async function exportBinaryFile(fileName, base64Str, uint8Bytes, mimeType, toastKey) {
    if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Filesystem) {
      try {
        const written = await window.Capacitor.Plugins.Filesystem.writeFile({
          path: fileName,
          data: base64Str,
          directory: "CACHE"
        });
        showToast(t(toastKey));
        if (window.Capacitor.Plugins.Share) {
          await window.Capacitor.Plugins.Share.share({
            title: fileName,
            text: fileName,
            url: written.uri
          });
        }
        return;
      } catch (e) {}
    }

    const blob = new Blob([uint8Bytes], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url); }, 900);
    showToast(t(toastKey));
  }

  function buildCurrentDocObject() {
    const clientName = document.getElementById("clientNameInput").value.trim();
    if (!clientName) {
      showToast(t("toastNeedClient"));
      document.getElementById("clientNameInput").focus();
      return null;
    }
    if (state.currentItems.length === 0) {
      showToast(t("toastNeedItems"));
      return null;
    }

    const tots = calculateDocumentTotals();
    const sigCanvas = document.getElementById("sigCanvas");
    const sigDataUrl = state.hasSignature ? sigCanvas.toDataURL("image/png") : "";

    const existing = state.editingDocId
      ? state.documents.find(d => d.id === state.editingDocId)
      : null;

    return {
      id: existing ? existing.id : ("doc_" + Date.now()),
      type: document.getElementById("docTypeSelect").value,
      number: document.getElementById("docNumberInput").value.trim() || nextDocNumber(),
      date: document.getElementById("docDateInput").value || new Date().toISOString().slice(0, 10),
      status: existing ? existing.status : "OPEN",
      currency: state.company.currency || "€",
      clientName,
      clientTax: document.getElementById("clientTaxInput").value.trim(),
      clientPhone: document.getElementById("clientPhoneInput").value.trim(),
      items: JSON.parse(JSON.stringify(state.currentItems)),
      notes: document.getElementById("docNotesInput").value.trim(),
      signatureDataUrl: sigDataUrl,
      ...tots
    };
  }

  function upsertDocument(docObj) {
    const idx = state.documents.findIndex(d => d.id === docObj.id);
    if (idx >= 0) state.documents[idx] = docObj;
    else state.documents.unshift(docObj);
    state.editingDocId = docObj.id;
    saveAll();
  }

  async function generateAndSharePdf(docObj) {
    const dict = window.QS_I18N[state.lang] || window.QS_I18N.en;
    const pdfPkg = await window.QuoteSnapPDF.generateDocumentPdf(docObj, state.company, dict);
    const cleanClient = docObj.clientName.replace(/[^a-zA-Z0-9]/g, "_").slice(0, 22);
    const fileName = `QuoteSnap_${docObj.type.toUpperCase()}_${docObj.number}_${cleanClient}.pdf`;
    await exportBinaryFile(fileName, pdfPkg.base64, pdfPkg.bytes, "application/pdf", "toastPdfReady");
  }

  function resetBuilderForm() {
    state.editingDocId = null;
    state.currentItems = [];
    state.hasSignature = false;
    document.getElementById("docTypeSelect").value = "quote";
    document.getElementById("docNumberInput").value = nextDocNumber();
    document.getElementById("docDateInput").value = new Date().toISOString().slice(0, 10);
    document.getElementById("clientSavedSelect").value = "";
    document.getElementById("clientNameInput").value = "";
    document.getElementById("clientTaxInput").value = "";
    document.getElementById("clientPhoneInput").value = "";
    document.getElementById("itemDescInput").value = "";
    document.getElementById("itemQtyInput").value = "1";
    document.getElementById("itemUnitPriceInput").value = "";
    document.getElementById("docDiscountInput").value = "0";
    document.getElementById("docTaxRateInput").value = String(state.company.defaultTax ?? 22);
    document.getElementById("docNotesInput").value = "";
    const sigCanvas = document.getElementById("sigCanvas");
    sigCanvas.getContext("2d").clearRect(0, 0, sigCanvas.width, sigCanvas.height);
    renderCurrentItems();
    updateTotalsUI();
  }

  function renderHistory() {
    const cur = state.company.currency || "€";
    let totalQuoted = 0, totalPaid = 0, openCount = 0;

    state.documents.forEach(d => {
      const amt = Number(d.grandTotal) || 0;
      totalQuoted += amt;
      if (d.status === "PAID") totalPaid += amt;
      else openCount += 1;
    });

    document.getElementById("kpiTotalQuoted").textContent = fmtMoney(totalQuoted, cur);
    document.getElementById("kpiTotalPaid").textContent = fmtMoney(totalPaid, cur);
    document.getElementById("kpiPendingCount").textContent = String(openCount);

    const q = (document.getElementById("historySearchInput").value || "").trim().toLowerCase();
    const filter = document.getElementById("historyFilterSelect").value;

    const filtered = state.documents.filter(d => {
      if (filter === "PAID" && d.status !== "PAID") return false;
      if (filter === "OPEN" && d.status === "PAID") return false;
      if (["quote", "invoice", "workorder"].includes(filter) && d.type !== filter) return false;
      if (!q) return true;
      return `${d.number} ${d.clientName} ${d.clientTax}`.toLowerCase().includes(q);
    });

    const container = document.getElementById("historyListContainer");
    if (filtered.length === 0) {
      container.innerHTML = `<div class="card" style="text-align:center;color:#64748b;font-size:0.86rem;">${escapeHtml(t("emptyHistory"))}</div>`;
      return;
    }

    container.innerHTML = filtered.map(d => {
      const typeLbl = d.type === "invoice" ? t("optInvoice") : d.type === "workorder" ? t("optWorkOrder") : t("optQuote");
      const badgeCls = d.status === "PAID" ? "badge-paid" : "badge-open";
      const badgeTxt = d.status === "PAID" ? t("statusPaid") : t("statusOpen");
      const toInvBtn = d.type === "quote"
        ? `<button class="chip-btn" data-toinv="${d.id}">${escapeHtml(t("btnToInvoice"))}</button>`
        : "";

      return `
        <div class="hist-card">
          <div class="hist-top">
            <div>
              <div style="font-size:0.74rem;color:#38bdf8;font-weight:800;">${escapeHtml(typeLbl)} #${escapeHtml(d.number)} • ${escapeHtml(d.date)}</div>
              <div style="font-size:0.98rem;font-weight:800;margin-top:2px;">${escapeHtml(d.clientName)}</div>
            </div>
            <div style="text-align:right;">
              <div style="font-size:1rem;font-weight:900;color:#34d399;">${fmtMoney(d.grandTotal, d.currency)}</div>
              <span class="${badgeCls}">${escapeHtml(badgeTxt)}</span>
            </div>
          </div>
          <div class="hist-actions">
            <button class="chip-btn green-chip" data-pdf="${d.id}">${escapeHtml(t("btnSharePdf"))}</button>
            <button class="chip-btn" data-edit="${d.id}">${escapeHtml(t("btnEditDoc"))}</button>
            <button class="chip-btn" data-togglepaid="${d.id}">${escapeHtml(t("btnMarkPaid"))}</button>
            ${toInvBtn}
            <button class="chip-btn" style="margin-left:auto;color:#fca5a5;" data-del="${d.id}">${escapeHtml(t("btnDelete"))}</button>
          </div>
        </div>
      `;
    }).join("");

    container.querySelectorAll("[data-pdf]").forEach(b => {
      b.addEventListener("click", () => {
        const doc = state.documents.find(x => x.id === b.getAttribute("data-pdf"));
        if (doc) generateAndSharePdf(doc);
      });
    });

    container.querySelectorAll("[data-edit]").forEach(b => {
      b.addEventListener("click", () => {
        const doc = state.documents.find(x => x.id === b.getAttribute("data-edit"));
        if (!doc) return;
        state.editingDocId = doc.id;
        state.currentItems = JSON.parse(JSON.stringify(doc.items || []));
        document.getElementById("docTypeSelect").value = doc.type;
        document.getElementById("docNumberInput").value = doc.number;
        document.getElementById("docDateInput").value = doc.date;
        document.getElementById("clientNameInput").value = doc.clientName;
        document.getElementById("clientTaxInput").value = doc.clientTax || "";
        document.getElementById("clientPhoneInput").value = doc.clientPhone || "";
        document.getElementById("docDiscountInput").value = String(doc.discountRate || 0);
        document.getElementById("docTaxRateInput").value = String(doc.taxRate ?? 22);
        document.getElementById("docNotesInput").value = doc.notes || "";
        renderCurrentItems();
        updateTotalsUI();
        switchTab("tabBuilder");
      });
    });

    container.querySelectorAll("[data-togglepaid]").forEach(b => {
      b.addEventListener("click", () => {
        const doc = state.documents.find(x => x.id === b.getAttribute("data-togglepaid"));
        if (!doc) return;
        doc.status = doc.status === "PAID" ? "OPEN" : "PAID";
        saveAll();
        renderHistory();
      });
    });

    container.querySelectorAll("[data-toinv]").forEach(b => {
      b.addEventListener("click", () => {
        const doc = state.documents.find(x => x.id === b.getAttribute("data-toinv"));
        if (!doc) return;
        const invCopy = JSON.parse(JSON.stringify(doc));
        invCopy.id = "doc_" + Date.now();
        invCopy.type = "invoice";
        invCopy.number = "INV-" + nextDocNumber();
        invCopy.date = new Date().toISOString().slice(0, 10);
        state.documents.unshift(invCopy);
        saveAll();
        renderHistory();
        showToast(t("toastSaved"));
      });
    });

    container.querySelectorAll("[data-del]").forEach(b => {
      b.addEventListener("click", () => {
        const id = b.getAttribute("data-del");
        state.documents = state.documents.filter(x => x.id !== id);
        saveAll();
        renderHistory();
      });
    });
  }

  async function exportHistoryCsv() {
    if (state.documents.length === 0) return;
    const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = [
      ["Type", "Number", "Date", "Status", "Client", "Client VAT/Address", "Subtotal", "VAT", "Total", "Currency"].map(esc).join(";")
    ];
    state.documents.forEach(d => {
      rows.push([
        d.type, d.number, d.date, d.status, d.clientName, d.clientTax,
        Number(d.subtotal || 0).toFixed(2),
        Number(d.taxAmt || 0).toFixed(2),
        Number(d.grandTotal || 0).toFixed(2),
        d.currency || state.company.currency
      ].map(esc).join(";"));
    });
    const csvStr = "\uFEFF" + rows.join("\r\n");
    const bytes = new TextEncoder().encode(csvStr);
    let bin = "";
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    await exportBinaryFile(`QuoteSnap_Accounting_${new Date().toISOString().slice(0, 10)}.csv`, btoa(bin), bytes, "text/csv;charset=utf-8", "toastCsvReady");
  }

  window.addEventListener("DOMContentLoaded", () => {
    document.getElementById("langSelect").value = state.lang;
    document.getElementById("currencySelect").value = state.company.currency || "€";
    document.getElementById("compNameInput").value = state.company.name || "";
    document.getElementById("compTaxInput").value = state.company.taxId || "";
    document.getElementById("compDefaultTaxInput").value = String(state.company.defaultTax ?? 22);
    document.getElementById("compAddressInput").value = state.company.address || "";
    document.getElementById("compPhoneInput").value = state.company.phone || "";
    document.getElementById("compEmailInput").value = state.company.email || "";
    document.getElementById("compBankInput").value = state.company.bankInfo || "";

    if (state.company.logoDataUrl) {
      const prev = document.getElementById("compLogoPreview");
      prev.src = state.company.logoDataUrl;
      prev.style.display = "block";
      document.getElementById("btnRemoveLogo").style.display = "inline-block";
    }

    document.getElementById("docDateInput").value = new Date().toISOString().slice(0, 10);
    document.getElementById("docNumberInput").value = nextDocNumber();
    document.getElementById("docTaxRateInput").value = String(state.company.defaultTax ?? 22);

    initSignaturePad();
    updateMeasurePreview();

    document.getElementById("itemModeStandardBtn").addEventListener("click", () => setItemMode("std"));
    document.getElementById("itemModeMeasureBtn").addEventListener("click", () => setItemMode("lxh"));
    ["measShapeSelect", "measUnitSelect", "measWidthInput", "measHeightInput"].forEach(id => {
      document.getElementById(id).addEventListener("input", updateMeasurePreview);
      document.getElementById(id).addEventListener("change", updateMeasurePreview);
    });

    document.getElementById("clientSavedSelect").addEventListener("change", (e) => {
      const c = state.clients[parseInt(e.target.value, 10)];
      if (!c) return;
      document.getElementById("clientNameInput").value = c.name || "";
      document.getElementById("clientTaxInput").value = c.tax || "";
      document.getElementById("clientPhoneInput").value = c.phone || "";
    });

    document.getElementById("btnSaveClientQuick").addEventListener("click", () => {
      const name = document.getElementById("clientNameInput").value.trim();
      if (!name) return showToast(t("toastNeedClient"));
      const tax = document.getElementById("clientTaxInput").value.trim();
      const phone = document.getElementById("clientPhoneInput").value.trim();
      const existingIdx = state.clients.findIndex(c => c.name.toLowerCase() === name.toLowerCase());
      if (existingIdx >= 0) state.clients[existingIdx] = { name, tax, phone };
      else state.clients.push({ name, tax, phone });
      saveAll();
      populateClientsDropdown();
      showToast(t("toastSaved"));
    });

    document.getElementById("catalogSavedSelect").addEventListener("change", (e) => {
      const item = state.catalog[parseInt(e.target.value, 10)];
      if (!item) return;
      document.getElementById("itemDescInput").value = item.desc || "";
      document.getElementById("itemUnitPriceInput").value = String(item.unitPrice ?? "");
      setItemMode(item.mode || "std");
    });

    document.getElementById("btnSaveCatalogItem").addEventListener("click", () => {
      const desc = document.getElementById("itemDescInput").value.trim();
      const unitPrice = parseFloat(document.getElementById("itemUnitPriceInput").value) || 0;
      if (!desc) return;
      state.catalog.push({ desc, unitPrice, mode: state.itemMode });
      saveAll();
      populateCatalogDropdown();
      showToast(t("toastSaved"));
    });

    document.getElementById("btnAddItem").addEventListener("click", () => {
      const desc = document.getElementById("itemDescInput").value.trim();
      const qty = Math.max(0.01, parseFloat(document.getElementById("itemQtyInput").value) || 1);
      const unitPrice = parseFloat(document.getElementById("itemUnitPriceInput").value) || 0;
      if (!desc) {
        document.getElementById("itemDescInput").focus();
        return;
      }

      if (state.itemMode === "lxh") {
        const { w, h, unit, sqm } = computeAreaSqm();
        const effectiveSqm = Math.max(0.01, sqm);
        const lineTotal = qty * effectiveSqm * unitPrice;
        state.currentItems.push({
          mode: "lxh",
          shape: document.getElementById("measShapeSelect").value,
          width: w,
          height: h,
          unit,
          areaSqm: effectiveSqm,
          desc,
          qty,
          unitPrice,
          lineTotal
        });
      } else {
        state.currentItems.push({
          mode: "std",
          desc,
          qty,
          unitPrice,
          lineTotal: qty * unitPrice
        });
      }

      document.getElementById("itemDescInput").value = "";
      document.getElementById("itemQtyInput").value = "1";
      renderCurrentItems();
      updateTotalsUI();
    });

    ["docDiscountInput", "docTaxRateInput"].forEach(id => {
      document.getElementById(id).addEventListener("input", updateTotalsUI);
    });

    document.getElementById("btnGeneratePdf").addEventListener("click", async () => {
      const docObj = buildCurrentDocObject();
      if (!docObj) return;
      upsertDocument(docObj);
      await generateAndSharePdf(docObj);
    });

    document.getElementById("btnSaveDocOnly").addEventListener("click", () => {
      const docObj = buildCurrentDocObject();
      if (!docObj) return;
      upsertDocument(docObj);
      showToast(t("toastSaved"));
    });

    document.getElementById("btnResetBuilder").addEventListener("click", resetBuilderForm);

    document.getElementById("historySearchInput").addEventListener("input", renderHistory);
    document.getElementById("historyFilterSelect").addEventListener("change", renderHistory);
    document.getElementById("btnExportCsvHistory").addEventListener("click", exportHistoryCsv);

    document.getElementById("compLogoInput").addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        const im = new Image();
        im.onload = () => {
          const maxDim = 320;
          const ratio = Math.min(1, maxDim / Math.max(im.width, im.height));
          const c = document.createElement("canvas");
          c.width = Math.round(im.width * ratio);
          c.height = Math.round(im.height * ratio);
          c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
          const resizedUrl = c.toDataURL("image/png");
          state.company.logoDataUrl = resizedUrl;
          const prev = document.getElementById("compLogoPreview");
          prev.src = resizedUrl;
          prev.style.display = "block";
          document.getElementById("btnRemoveLogo").style.display = "inline-block";
        };
        im.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });

    document.getElementById("btnRemoveLogo").addEventListener("click", () => {
      state.company.logoDataUrl = "";
      document.getElementById("compLogoPreview").style.display = "none";
      document.getElementById("btnRemoveLogo").style.display = "none";
      document.getElementById("compLogoInput").value = "";
    });

    document.getElementById("langSelect").addEventListener("change", (e) => {
      state.lang = e.target.value;
      saveAll();
      applyTranslations();
    });

    document.getElementById("currencySelect").addEventListener("change", (e) => {
      state.company.currency = e.target.value;
      saveAll();
      applyTranslations();
    });

    document.getElementById("btnSaveCompany").addEventListener("click", () => {
      state.lang = document.getElementById("langSelect").value;
      state.company.currency = document.getElementById("currencySelect").value;
      state.company.name = document.getElementById("compNameInput").value.trim();
      state.company.taxId = document.getElementById("compTaxInput").value.trim();
      state.company.defaultTax = parseFloat(document.getElementById("compDefaultTaxInput").value) || 0;
      state.company.address = document.getElementById("compAddressInput").value.trim();
      state.company.phone = document.getElementById("compPhoneInput").value.trim();
      state.company.email = document.getElementById("compEmailInput").value.trim();
      state.company.bankInfo = document.getElementById("compBankInput").value.trim();
      saveAll();
      applyTranslations();
      showToast(t("toastSaved"));
    });

    document.querySelectorAll(".nav-btn").forEach(btn => {
      btn.addEventListener("click", () => switchTab(btn.getAttribute("data-target")));
    });

    applyTranslations();
  });
})();
