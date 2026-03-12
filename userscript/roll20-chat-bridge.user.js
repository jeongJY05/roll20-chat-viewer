// ==UserScript==
// @name         Roll20 Chat Bridge
// @namespace    roll20-chat-viewer
// @version      2.0
// @description  Roll20 채팅을 외부 서버로 중계합니다
// @match        https://app.roll20.net/editor*
// @grant        none
// ==/UserScript==

(function () {
  "use strict";

  const SERVER_URL = "ws://localhost:3000/ws/roll20";
  const RECONNECT_INTERVAL = 3000;

  // Roll20 페이지 로딩 대기
  function waitForChat() {
    return new Promise((resolve) => {
      const check = () => {
        const chatLog = document.querySelector("#textchat .content");
        if (chatLog) {
          resolve(chatLog);
        } else {
          setTimeout(check, 1000);
        }
      };
      check();
    });
  }

  // 이미 처리한 메시지 추적 (중복 방지)
  const processedMessages = new WeakSet();
  let lastSender = "Unknown";

  function parseMessage(node) {
    if (!node || !node.classList) return null;
    if (!node.classList.contains("message")) return null;
    if (processedMessages.has(node)) return null;
    processedMessages.add(node);

    // 메시지 타입 감지
    let type = "general";
    if (node.classList.contains("desc")) type = "desc";
    else if (node.classList.contains("emote")) type = "emote";
    else if (node.classList.contains("whisper")) type = "whisper";

    const byEl = node.querySelector(".by");
    let sender;
    if (byEl) {
      sender = byEl.textContent.replace(":", "").trim();
      lastSender = sender;
    } else {
      sender = lastSender;
    }

    const avatarImg = node.querySelector(".avatar img");
    let avatar = null;
    if (avatarImg) {
      const src = avatarImg.getAttribute("src");
      avatar = src.startsWith("http") ? src : "https://app.roll20.net" + src;
    }

    let content = "";
    let rollHtml = null;

    // 롤 템플릿 (표 형식) 감지
    const rollTemplate = node.querySelector("[class*='sheet-rolltemplate']");
    if (rollTemplate) {
      rollHtml = rollTemplate.outerHTML;
    }

    // /r 결과: .formula가 있으면 주사위 결과 메시지
    const formulaEl = node.querySelector(".formula");
    if (formulaEl) {
      content = formulaEl.textContent.trim();
      // node 자체가 .rollresult 클래스를 가짐 (자식이 아님)
      if (node.classList.contains("rollresult")) {
        const clone = node.cloneNode(true);
        // 불필요한 요소 제거
        clone.querySelector(".by")?.remove();
        clone.querySelector(".tstamp")?.remove();
        clone.querySelector(".spacer")?.remove();
        clone.querySelector(".flyout")?.remove();
        clone.querySelector(".avatar")?.remove();
        rollHtml = `<div class="rollresult">${clone.innerHTML.trim()}</div>`;
      }
    } else if (!rollTemplate) {
      // desc 메시지는 span 없이 텍스트만 있음
      if (type === "desc") {
        const clone = node.cloneNode(true);
        clone.querySelector(".spacer")?.remove();
        clone.querySelector(".flyout")?.remove();
        // 링크가 포함된 경우 innerHTML 보존
        const link = clone.querySelector("a");
        if (link) {
          rollHtml = clone.innerHTML;
          content = clone.textContent.trim();
        } else {
          content = clone.textContent.trim();
        }
      } else {
        // 이미지, 링크, 인라인 롤이 포함된 경우 innerHTML 보존
        const hasMedia = node.querySelector("img:not(.avatar img), a, .inlinerollresult, [class*='inlineroll']");
        if (hasMedia) {
          const clone = node.cloneNode(true);
          clone.querySelector(".by")?.remove();
          clone.querySelector(".tstamp")?.remove();
          clone.querySelector(".spacer")?.remove();
          clone.querySelector(".flyout")?.remove();
          clone.querySelector(".avatar")?.remove();
          rollHtml = clone.innerHTML.trim();
          content = clone.textContent.trim();
        } else {
          const spans = node.querySelectorAll("span:not(.by):not(.tstamp)");
          const texts = [];
          spans.forEach((span) => {
            texts.push(span.textContent.trim());
          });
          content = texts.join(" ").trim();
        }
      }
    }

    // 내용이 없으면 전체 텍스트에서 추출
    if (!content && !rollHtml) {
      const clone = node.cloneNode(true);
      const by = clone.querySelector(".by");
      const tstamp = clone.querySelector(".tstamp");
      if (by) by.remove();
      if (tstamp) tstamp.remove();
      content = clone.textContent.trim();
    }

    if (!content && !rollHtml) {
      console.log("[Roll20 Chat Bridge] 파싱 실패 (빈 메시지):", node.outerHTML.substring(0, 300));
      return null;
    }

    console.log("[Roll20 Chat Bridge] 파싱:", { type, sender, content: content?.substring(0, 50), rollHtml: rollHtml?.substring(0, 200), hasFormula: !!formulaEl, classList: [...node.classList] });

    return {
      type,
      sender,
      avatar,
      content: content || "",
      rollHtml,
      timestamp: Date.now(),
    };
  }

  function sendToRoll20Chat(content) {
    const chatInput =
      document.querySelector("#textchat-input .ui-autocomplete-input") ||
      document.querySelector("#textchat-input textarea");

    if (chatInput) {
      chatInput.value = content;
      chatInput.focus();

      const enterEvent = new KeyboardEvent("keydown", {
        key: "Enter",
        code: "Enter",
        keyCode: 13,
        which: 13,
        bubbles: true,
      });
      chatInput.dispatchEvent(enterEvent);
    }
  }

  async function init() {
    console.log("[Roll20 Chat Bridge] 초기화 중...");

    const chatLog = await waitForChat();
    console.log("[Roll20 Chat Bridge] 채팅 영역 발견");

    let ws = null;

    function connect() {
      ws = new WebSocket(SERVER_URL);

      ws.onopen = () => {
        console.log("[Roll20 Chat Bridge] 서버 연결됨");
      };

      ws.onmessage = (e) => {
        try {
          const { event, data } = JSON.parse(e.data);
          if (event === "chat:send") {
            sendToRoll20Chat(data.content);
          } else if (event === "roll:click") {
            // iframe 내부에서 버튼 찾기 (캐릭터 시트는 iframe 안에 있음)
            // value가 있는 sheet-new-roll 버튼만 선택 (빈 value 버튼은 에러 유발)
            let btn = null;
            const iframes = document.querySelectorAll("iframe");
            for (const iframe of iframes) {
              try {
                const doc = iframe.contentDocument;
                if (!doc) continue;
                const candidates = doc.querySelectorAll(`button[name="${data.name}"]`);
                for (const c of candidates) {
                  if (c.classList.contains("sheet-new-roll") && c.getAttribute("value")) {
                    btn = c;
                    break;
                  }
                }
                if (!btn) {
                  for (const c of candidates) {
                    if (c.getAttribute("value")) { btn = c; break; }
                  }
                }
                if (btn) break;
              } catch (e) { /* cross-origin iframe 무시 */ }
            }
            if (btn) {
              btn.click();
              console.log(`[Roll20 Chat Bridge] 주사위 클릭: ${data.name}`);
            } else {
              console.warn(`[Roll20 Chat Bridge] 버튼 못 찾음: ${data.name}`);
            }
          }
        } catch (err) {
          console.error("[Roll20 Chat Bridge] 메시지 파싱 오류:", err);
        }
      };

      ws.onclose = () => {
        console.log("[Roll20 Chat Bridge] 연결 끊김, 재연결 시도...");
        setTimeout(connect, RECONNECT_INTERVAL);
      };
    }

    connect();

    // 채팅 DOM 변화 감시 (debounce로 중복 방지)
    let pendingNodes = new Set();
    let debounceTimer = null;

    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (node.nodeType !== Node.ELEMENT_NODE) continue;

          const targets = node.classList?.contains("message")
            ? [node]
            : [...(node.querySelectorAll?.(".message") || [])];

          for (const msgNode of targets) {
            pendingNodes.add(msgNode);
          }
        }
      }

      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        for (const msgNode of pendingNodes) {
          const msg = parseMessage(msgNode);
          if (msg && ws && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ event: "chat:from-roll20", data: msg }));
          }
        }
        pendingNodes.clear();
      }, 100);
    });

    observer.observe(chatLog, {
      childList: true,
      subtree: true,
    });

    console.log("[Roll20 Chat Bridge] 채팅 감시 시작");
  }

  init();
})();
