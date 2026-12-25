/* =========================================================
   부산픽 가이드 — v1 시안 app.js
   브랜드명·네이버 카페 URL·문의 연락처는 아래 SITE_CONFIG 한 곳에서 교체합니다.
   ========================================================= */

const SITE_CONFIG = {
  brandName: "부산픽 가이드",                 // 가칭(임시) 브랜드명
  brandSub: "부산 식당안내소",
  naverCafeUrl: "",                            // 예: "https://cafe.naver.com/부산픽가이드" — 오픈 시 입력
  naverCafeLabel: "네이버 카페 (준비 중)",
  contactPhone: "",                            // 예: "051-000-0000"
  contactEmail: "",                            // 예: "hello@busanpick.kr"
  contactLabel: "문의 (오픈 시 안내)",
  dataUrl: "data/stores.json",
  channels: [
    { name: "인스타그램", mark: "IG" },
    { name: "유튜브", mark: "YT" },
    { name: "쓰레드", mark: "TH" },
    { name: "틱톡", mark: "TK" },
    { name: "페이스북", mark: "FB" },
    { name: "구글지도", mark: "G" },
    { name: "네이버지도", mark: "N" },
    { name: "샤오홍슈", mark: "小", highlight: true }
  ]
};

const ALL_ZONES = ["서면·전포", "해운대·송정·기장", "광안·수영", "남포·중앙·동구·서구", "동래·사직·연제", "대연·용호·남구", "사상·사하·명지"];
const ALL_CATS = ["한식", "일식", "중식", "양식", "카페·디저트", "술집·바", "아시안", "호텔·코스"];

const state = {
  stores: [],
  zone: "전체",
  category: "전체",
  lastFocus: null
};

/* ---------- utils ---------- */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const esc = (v) => String(v == null ? "" : v)
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const won = (n) => Number(n || 0).toLocaleString("ko-KR");

function deadlineText(daysLeft, deadline) {
  const md = deadline ? deadline.slice(5).replace("-", "/") : "";
  if (daysLeft === 0) return "오늘 마감";
  if (daysLeft < 0) return "마감";
  return `D-${daysLeft} · ${md} 마감`;
}
function primaryCampaign(store) {
  if (!store.revu_campaigns || !store.revu_campaigns.length) return null;
  return store.revu_campaigns.slice().sort((a, b) => (b.limit - a.limit) || (a.days_left - b.days_left))[0];
}
function mapUrls(store) {
  const q = encodeURIComponent(`${store.name} ${store.address}`);
  return {
    naver: `https://map.naver.com/p/search/${q}`,
    kakao: `https://map.kakao.com/link/search/${q}`,
    google: `https://www.google.com/maps/search/?api=1&query=${q}`
  };
}

/* ---------- config bindings ---------- */
function applyConfig() {
  $$("[data-bind]").forEach((el) => {
    const k = el.getAttribute("data-bind");
    if (SITE_CONFIG[k]) el.textContent = SITE_CONFIG[k];
  });
  document.title = `${SITE_CONFIG.brandName} — ${SITE_CONFIG.brandSub}`;

  const cafe = $("#cafeLinkTop");
  if (cafe) {
    if (SITE_CONFIG.naverCafeUrl) {
      cafe.href = SITE_CONFIG.naverCafeUrl;
      cafe.textContent = "네이버 카페";
      cafe.classList.remove("is-disabled");
      cafe.target = "_blank";
      cafe.rel = "noopener";
    } else {
      cafe.href = "#partner";
      cafe.textContent = SITE_CONFIG.naverCafeLabel;
      cafe.classList.add("is-disabled");
      cafe.removeAttribute("target");
      cafe.setAttribute("aria-disabled", "true");
    }
  }

  const contact = $("#contactBtn");
  if (contact) {
    if (SITE_CONFIG.contactPhone) {
      contact.href = "tel:" + SITE_CONFIG.contactPhone.replace(/[^\d+]/g, "");
      contact.textContent = `무료 촬영 신청 · 전화 ${SITE_CONFIG.contactPhone}`;
    } else if (SITE_CONFIG.contactEmail) {
      contact.href = "mailto:" + SITE_CONFIG.contactEmail + "?subject=" + encodeURIComponent("부산픽 가이드 무료 촬영 신청");
      contact.textContent = `무료 촬영 신청 · ${SITE_CONFIG.contactEmail}`;
    } else {
      contact.href = "#roadmap";
      contact.textContent = SITE_CONFIG.contactLabel;
    }
  }

  const chList = $("#channelList");
  if (chList) {
    chList.innerHTML = SITE_CONFIG.channels.map((c) => `
      <li class="${c.highlight ? "is-xhs" : ""}">
        <span class="ch-mark" aria-hidden="true">${esc(c.mark)}</span>${esc(c.name)}
      </li>`).join("");
  }
}

/* ---------- chips ---------- */
function buildChips() {
  const zoneCounts = {};
  const catCounts = {};
  state.stores.forEach((s) => {
    zoneCounts[s.zone] = (zoneCounts[s.zone] || 0) + 1;
    catCounts[s.category] = (catCounts[s.category] || 0) + 1;
  });

  const makeChip = (label, count, pressed, kind) => `
    <button type="button" class="chip" data-kind="${kind}" data-value="${esc(label)}" aria-pressed="${pressed}">
      ${esc(label)}<span class="count">${count}</span>
    </button>`;

  $("#zoneChips").innerHTML =
    makeChip("전체", state.stores.length, state.zone === "전체", "zone") +
    ALL_ZONES.map((z) => makeChip(z, zoneCounts[z] || 0, state.zone === z, "zone")).join("");

  $("#catChips").innerHTML =
    makeChip("전체", state.stores.length, state.category === "전체", "cat") +
    ALL_CATS.map((c) => makeChip(c, catCounts[c] || 0, state.category === c, "cat")).join("");

  $$(".chip").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (btn.dataset.kind === "zone") state.zone = btn.dataset.value;
      else state.category = btn.dataset.value;
      updatePressed();
      renderGrid();
    });
  });
}
function updatePressed() {
  $$(".chip").forEach((btn) => {
    const active = btn.dataset.kind === "zone" ? btn.dataset.value === state.zone : btn.dataset.value === state.category;
    btn.setAttribute("aria-pressed", active ? "true" : "false");
  });
}

/* ---------- cards ---------- */
function badgesHtml(store) {
  const out = [];
  (store.badges || []).forEach((b) => {
    if (b === "추천") out.push(`<span class="badge badge-pick">추천</span>`);
    else out.push(`<span class="badge badge-direct">${esc(b)}</span>`);
  });
  if (store.sample) out.push(`<span class="badge badge-sample" title="${esc(store.sample_note || "시안용 샘플")}">시안 샘플</span>`);
  return out.join("");
}

function cardHtml(store) {
  const c = primaryCampaign(store) || {};
  const reward = c.reward || "";
  const soon = (c.days_left != null && c.days_left <= 2) ? "is-soon" : "";
  return `
    <article class="card ${store.pinned ? "is-pinned" : ""}" data-id="${esc(store.id)}">
      <button type="button" class="card-hit" data-open="${esc(store.id)}" aria-label="${esc(store.name)} 상세 보기"></button>
      ${store.pinned ? `<span class="pinned-ribbon">상단 고정</span>` : ""}
      <div class="card-photo" aria-hidden="true">
        <span class="photo-mark">食</span>
        <span class="photo-caption">촬영 사진 자리 · 촬영 후 교체</span>
        <div class="card-badges">${badgesHtml(store)}</div>
      </div>
      <div class="card-body">
        <p class="card-zone">${esc(store.zone)} · ${esc(store.nearest || store.district)}</p>
        <div class="card-title-row">
          <h3 class="card-title">${esc(store.name)}</h3>
          <span class="card-cat">${esc(store.category)}</span>
        </div>
        <p class="card-sub">${esc(store.subcategory || "")}</p>
        <div class="card-foot">
          <span class="card-reward">${esc(reward)}</span>
          <span class="card-dday ${soon}">${esc(deadlineText(c.days_left, c.deadline))}</span>
        </div>
      </div>
    </article>`;
}

function renderPinned() {
  const pinned = state.stores.filter((s) => s.pinned);
  $("#pinnedGrid").innerHTML = pinned.map(cardHtml).join("");
  bindOpeners($("#pinnedGrid"));
}

function renderGrid() {
  const list = state.stores.filter((s) =>
    (state.zone === "전체" || s.zone === state.zone) &&
    (state.category === "전체" || s.category === state.category)
  );
  $("#storeGrid").innerHTML = list.map(cardHtml).join("");
  $("#emptyState").hidden = list.length !== 0;
  const zoneTxt = state.zone === "전체" ? "전체 동네" : state.zone;
  const catTxt = state.category === "전체" ? "전체 카테고리" : state.category;
  $("#resultCount").innerHTML = `${esc(zoneTxt)} · ${esc(catTxt)} — <strong>${list.length}곳</strong> (시안 샘플 기준 · 실제 촬영 후 늘어납니다)`;
  bindOpeners($("#storeGrid"));
}

function bindOpeners(root) {
  $$("[data-open]", root).forEach((btn) => {
    btn.addEventListener("click", () => openModal(btn.dataset.open, btn));
  });
}

/* ---------- modal ---------- */
function channelBadgesHtml() {
  return SITE_CONFIG.channels.map((c) =>
    `<span class="ch-badge ${c.highlight ? "is-xhs" : ""}"><span class="dot" aria-hidden="true"></span>${esc(c.name)}</span>`
  ).join("");
}

function modalHtml(store) {
  const camps = (store.revu_campaigns || []).slice();
  const primary = primaryCampaign(store) || {};
  const maps = mapUrls(store);
  const totalLimit = camps.reduce((a, c) => a + (c.limit || 0), 0);
  const totalApplied = camps.reduce((a, c) => a + (c.applied || 0), 0);
  const coupons = store.coupon || {};
  const seed = store.seed || "하";

  return `
    <div class="modal-photo" aria-hidden="true">
      <div class="photo-badges">${badgesHtml(store)}</div>
      <span class="photo-mark">食</span>
      <span class="photo-caption">촬영 사진 자리 · ${esc(store.sample_note || "촬영 후 실제 사진 교체")}</span>
    </div>
    <div class="modal-body">
      <p class="modal-zone">${esc(store.zone)} · ${esc(store.district)}${store.nearest ? " · " + esc(store.nearest) : ""}</p>
      <h2 class="modal-title" id="modalTitle">${esc(store.name)}</h2>
      <p class="modal-tagline">${esc(store.tagline || store.subcategory || "")}</p>
      <p class="modal-summary">${esc(store.summary || "")}</p>

      <dl class="modal-meta">
        <div class="meta-item">
          <dt>대표 혜택</dt>
          <dd>${esc(primary.reward || "")}</dd>
        </div>
        <div class="meta-item">
          <dt>모집 현황</dt>
          <dd>${won(totalLimit)}명 모집<small>신청 ${won(totalApplied)}명 · 캠페인 ${camps.length}건</small></dd>
        </div>
        <div class="meta-item">
          <dt>마감</dt>
          <dd>${esc(deadlineText(primary.days_left, primary.deadline))}<small>기준 2026-12-25 01:10</small></dd>
        </div>
        <div class="meta-item">
          <dt>전화</dt>
          <dd>${esc(store.phone || "미확인")}</dd>
        </div>
        <div class="meta-item is-wide">
          <dt>주소</dt>
          <dd>${esc(store.address || "")}<small>${esc(store.hours || "")}</small></dd>
        </div>
      </dl>

      ${(store.highlights && store.highlights.length) ? `<ul class="modal-highlights">${store.highlights.map((h) => `<li>${esc(h)}</li>`).join("")}</ul>` : ""}

      <div class="modal-block-title">지도로 찾기 <span class="line"></span></div>
      <div class="map-links">
        <a class="map-link naver" href="${esc(maps.naver)}" target="_blank" rel="noopener">네이버지도</a>
        <a class="map-link kakao" href="${esc(maps.kakao)}" target="_blank" rel="noopener">카카오맵</a>
        <a class="map-link" href="${esc(maps.google)}" target="_blank" rel="noopener">구글지도</a>
      </div>

      <div class="modal-block-title">레뷰 캠페인 <span class="line"></span></div>
      <div class="revu-links">
        ${camps.map((c) => `
          <a class="revu-link" href="${esc(c.url)}" target="_blank" rel="noopener">
            <span><strong>${esc(c.reward)}</strong> · ${won(c.limit)}명 모집 · 신청 ${won(c.applied)}명${c.note ? " · " + esc(c.note) : ""}</span>
            <span class="go">${esc(deadlineText(c.days_left, c.deadline))} ↗</span>
          </a>`).join("")}
      </div>

      <div class="modal-block-title">촬영·노출 채널 (8곳) <span class="line"></span></div>
      <div class="modal-channels">${channelBadgesHtml()}</div>
      <p class="modal-channel-note">촬영 1회로 인스타그램·유튜브·쓰레드·틱톡·페이스북·구글지도·네이버지도·샤오홍슈에 동시 노출됩니다. <strong>샤오홍슈 = 중국 관광객 유입 포인트.</strong></p>

      <div class="modal-block-title">현장 제시용 쿠폰 미리보기 <span class="line"></span></div>
      <div class="coupon-box">
        <div class="coupon-top">
          <span class="coupon-top-label">부산픽 가이드 · 네이버 카페 회원 쿠폰</span>
          <div class="coupon-switch" role="group" aria-label="회원 등급 선택">
            <button type="button" data-grade="general" aria-pressed="true">일반 회원</button>
            <button type="button" data-grade="vip" aria-pressed="false">우수 회원</button>
          </div>
        </div>
        <div class="coupon-ticket">
          <span class="coupon-grade" id="couponGrade">일반 회원</span>
          <h4 class="coupon-title" id="couponTitle">${esc((coupons.general || {}).title || "")}</h4>
          <p class="coupon-detail" id="couponDetail">${esc((coupons.general || {}).detail || "")}</p>
          <div class="coupon-perf"></div>
          <div class="coupon-foot">
            <span id="couponStore">${esc(store.name)} · ${esc(store.zone)}</span>
            <span class="stamp">현장<br>제시용</span>
          </div>
        </div>
        <p class="coupon-present">이 화면을 사장님께 보여 주세요 — 직원 확인 후 적용</p>
      </div>
      <p class="coupon-note">${esc(coupons.note || "시안용 예시 혜택입니다.")}</p>

      ${(seed === "상" || seed === "중") ? `
      <div class="seed-box"><strong>택배·온라인 판매 씨앗 후보 (${esc(seed)})</strong> — ${esc(store.seed_note || "")}</div>` : ""}

      <p class="modal-foot-note">${esc(store.sample_note || "시안용 샘플 · 촬영 후 실제 사진 교체")} · 레뷰 모집 정보는 2026-12-25 01:10 KST 조회 기준이며 변동될 수 있습니다.</p>
    </div>`;
}

function openModal(id, opener) {
  const store = state.stores.find((s) => s.id === id);
  if (!store) return;
  state.lastFocus = opener || document.activeElement;
  const modal = $("#storeModal");
  $("#modalBody").innerHTML = modalHtml(store);
  modal.hidden = false;
  document.body.classList.add("modal-open");

  // coupon toggle
  $$(".coupon-switch button", modal).forEach((btn) => {
    btn.addEventListener("click", () => {
      const grade = btn.dataset.grade;
      $$(".coupon-switch button", modal).forEach((b) => b.setAttribute("aria-pressed", b === btn ? "true" : "false"));
      const data = (store.coupon || {})[grade] || {};
      const gradeEl = $("#couponGrade");
      gradeEl.textContent = grade === "vip" ? "우수 회원" : "일반 회원";
      gradeEl.className = "coupon-grade" + (grade === "vip" ? " vip" : "");
      $("#couponTitle").textContent = data.title || "";
      $("#couponDetail").textContent = data.detail || "";
    });
  });

  const closeBtn = $(".modal-close", modal);
  if (closeBtn) closeBtn.focus();
  try { if (history.replaceState) history.replaceState(null, "", "#" + encodeURIComponent(id)); } catch (e) { /* file://·srcdoc 등에서 hash 갱신 불가 시 무시 */ }
}

function closeModal() {
  const modal = $("#storeModal");
  if (modal.hidden) return;
  modal.hidden = true;
  document.body.classList.remove("modal-open");
  $("#modalBody").innerHTML = "";
  try { if (history.replaceState) history.replaceState(null, "", location.pathname + location.search); } catch (e) { /* noop */ }
  if (state.lastFocus && typeof state.lastFocus.focus === "function") state.lastFocus.focus();
}

function setupModal() {
  const modal = $("#storeModal");
  modal.addEventListener("click", (e) => {
    if (e.target.closest("[data-close]")) closeModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeModal();
  });
  window.addEventListener("hashchange", () => {
    const id = decodeURIComponent(location.hash.replace(/^#/, ""));
    if (!id) { closeModal(); return; }
    if (state.stores.some((s) => s.id === id)) openModal(id, null);
  });
}

/* ---------- boot ---------- */
async function init() {
  applyConfig();
  setupModal();

  $("#resetFilter").addEventListener("click", () => {
    state.zone = "전체";
    state.category = "전체";
    updatePressed();
    renderGrid();
  });

  try {
    const res = await fetch(SITE_CONFIG.dataUrl, { cache: "no-store" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const data = await res.json();
    state.stores = data.stores || [];
  } catch (err) {
    $("#storeGrid").innerHTML = `<p class="empty">식당 데이터를 불러오지 못했어요. 로컬에서 열었다면 <code>python3 -m http.server</code> 같은 간이 서버로 열어 주세요. (${esc(err.message)})</p>`;
    console.error(err);
    return;
  }

  buildChips();
  renderPinned();
  renderGrid();

  const deep = decodeURIComponent(location.hash.replace(/^#/, ""));
  if (deep && state.stores.some((s) => s.id === deep)) openModal(deep, null);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}
