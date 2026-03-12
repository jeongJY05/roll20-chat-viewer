const socket = io();

const chatContainer = document.getElementById("chatContainer");
const messageInput = document.getElementById("messageInput");
const sendBtn = document.getElementById("sendBtn");
const statusDot = document.querySelector(".status-dot");
const statusText = document.querySelector(".status-text");

// 발신자별 색상 매핑
const senderColors = new Map();
let colorIndex = 0;

function getSenderColorClass(sender) {
  if (!senderColors.has(sender)) {
    senderColors.set(sender, colorIndex % 8);
    colorIndex++;
  }
  return `sender-color-${senderColors.get(sender)}`;
}

function formatTime(timestamp) {
  const date = new Date(timestamp);
  return date.toLocaleTimeString("ko-KR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

function addMessage(message) {
  // 환영 메시지 제거
  const welcome = chatContainer.querySelector(".chat-welcome");
  if (welcome) welcome.remove();

  const el = document.createElement("div");
  const type = message.type || "general";
  el.className = `message ${type}`;

  const colorClass = getSenderColorClass(message.sender);

  let contentHtml = escapeHtml(message.content);

  // rollHtml 처리: 롤 템플릿, 주사위 결과, 미디어
  const isRollTemplate = message.rollHtml && message.rollHtml.includes("sheet-rolltemplate");
  const isRollResult = message.rollHtml && message.rollHtml.includes("rollresult");
  if (isRollTemplate) {
    contentHtml += `<div class="roll-template">${message.rollHtml}</div>`;
  } else if (isRollResult) {
    // /r 결과: Roll20 rollresult HTML 그대로 표시
    contentHtml = `<div class="roll-result">${message.rollHtml}</div>`;
  } else if (message.rollHtml) {
    // 이미지/링크 등 미디어 포함 메시지 — HTML 그대로 사용
    contentHtml = message.rollHtml;
  }

  if (type === "desc") {
    // /desc 메시지: 가운데 정렬, 아바타/발신자 없음
    el.innerHTML = `<span class="content">${contentHtml}</span>`;
    // 모든 링크를 새 창으로 열기
    el.querySelectorAll("a").forEach((a) => {
      a.setAttribute("target", "_blank");
      a.setAttribute("rel", "noopener noreferrer");
    });
    chatContainer.appendChild(el);
  } else {
    // 같은 발신자의 연속 메시지면 이전 메시지에 내용 추가
    const lastMsg = chatContainer.querySelector(".message:last-child");
    const lastSender = lastMsg?.querySelector(".sender")?.textContent?.replace(":", "").trim();

    if (lastMsg && lastSender === message.sender && !lastMsg.classList.contains("desc") && !lastMsg.classList.contains("system")) {
      const body = lastMsg.querySelector(".message-body");
      // rollHtml만 있고 content가 없으면(주사위 결과) 이전 메시지에 롤 템플릿만 추가
      if (message.rollHtml && !message.content) {
        const tmpl = document.createElement("div");
        tmpl.className = "roll-template";
        tmpl.innerHTML = message.rollHtml;
        body.appendChild(tmpl);
      } else {
        const line = document.createElement("div");
        line.className = "content continuation";
        line.innerHTML = contentHtml;
        body.appendChild(line);
      }
    } else {
      const useRealAvatar = message.avatar && !message.avatar.includes("/users/avatar/");
      const avatarHtml = useRealAvatar
        ? `<img class="avatar" src="${escapeHtml(message.avatar)}" alt="">`
        : `<div class="avatar avatar-placeholder">${escapeHtml(message.sender.charAt(0))}</div>`;

      el.innerHTML = `${avatarHtml}<div class="message-body"><span class="sender ${colorClass}">${escapeHtml(message.sender)}:</span> <span class="content">${contentHtml}</span></div>`;
      chatContainer.appendChild(el);
    }

    // 일반 메시지의 링크도 새 창으로
    el.querySelectorAll(".message-body a").forEach((a) => {
      a.setAttribute("target", "_blank");
      a.setAttribute("rel", "noopener noreferrer");
    });
  }

  // 스크롤 최하단으로
  chatContainer.scrollTop = chatContainer.scrollHeight;
}

function addSystemMessage(text) {
  const welcome = chatContainer.querySelector(".chat-welcome");
  if (welcome) welcome.remove();

  const el = document.createElement("div");
  el.className = "message system";
  el.textContent = text;
  chatContainer.appendChild(el);
  chatContainer.scrollTop = chatContainer.scrollHeight;
}

function sendMessage() {
  const content = messageInput.value.trim();
  if (!content) return;

  socket.emit("chat:to-roll20", { content });
  messageInput.value = "";
  messageInput.style.height = "auto";
  messageInput.focus();
}

// 주사위 사이드바
const diceBtn = document.getElementById("diceBtn");
const sidebar = document.getElementById("sidebar");
const sidebarOverlay = document.getElementById("sidebarOverlay");
const sidebarClose = document.getElementById("sidebarClose");
const sidebarContent = document.getElementById("sidebarContent");
const diceInput = document.getElementById("diceInput");
const diceRollBtn = document.getElementById("diceRollBtn");

const ROLL_BUTTONS = [
  { section: "특성치", items: [
    { label: "근력", name: "roll_str_check" },
    { label: "민첩", name: "roll_dex_check" },
    { label: "정신", name: "roll_pow_check" },
    { label: "건강", name: "roll_con_check" },
    { label: "외모", name: "roll_app_check" },
    { label: "교육", name: "roll_edu_check" },
    { label: "크기", name: "roll_siz_check" },
    { label: "지능", name: "roll_int_check" },
  ]},
  { section: "기본 정보", items: [
    { label: "이성", name: "roll_san_check" },
    { label: "운", name: "roll_luck_check" },
  ]},
  { section: "탐사자 기능", items: [
    { label: "관찰력", name: "roll_spot_hidden_check" },
    { label: "근접전(격투)", name: "roll_fighting_brawl_check" },
    { label: "듣기", name: "roll_listen_check" },
    { label: "말재주", name: "roll_fast_talk_check" },
    { label: "매혹", name: "roll_charm_check" },
    { label: "변장", name: "roll_disguise_check" },
    { label: "사격(권총)", name: "roll_firearms_handgun_check" },
    { label: "설득", name: "roll_persuade_check" },
    { label: "손놀림", name: "roll_sleight_of_hand_check" },
    { label: "수영", name: "roll_swim_check" },
    { label: "승마", name: "roll_ride_check" },
    { label: "심리학", name: "roll_psychology_check" },
    { label: "오컬트", name: "roll_occult_check" },
    { label: "위협", name: "roll_intimidate_check" },
    { label: "은밀행동", name: "roll_stealth_check" },
    { label: "응급처치", name: "roll_first_aid_check" },
    { label: "자동차 운전", name: "roll_drive_auto_check" },
    { label: "자료조사", name: "roll_library_use_check" },
    { label: "회피", name: "roll_dodge_check" },
  ]},
];

function renderSidebar() {
  sidebarContent.innerHTML = "";
  ROLL_BUTTONS.forEach((group, gi) => {
    const header = document.createElement("div");
    header.className = "sidebar-section-header";
    header.innerHTML = `<span class="sidebar-section-arrow open">▶</span> ${escapeHtml(group.section)}`;

    const items = document.createElement("div");
    items.className = "sidebar-section-items open";

    group.items.forEach((item) => {
      const btn = document.createElement("button");
      btn.className = "sidebar-item";
      btn.textContent = item.label;
      btn.addEventListener("click", () => {
        socket.emit("roll:click", { name: item.name });
      });
      items.appendChild(btn);
    });

    header.addEventListener("click", () => {
      const arrow = header.querySelector(".sidebar-section-arrow");
      arrow.classList.toggle("open");
      items.classList.toggle("open");
    });

    sidebarContent.appendChild(header);
    sidebarContent.appendChild(items);
  });
}

function openSidebar() {
  sidebar.classList.remove("hidden");
  sidebarOverlay.classList.remove("hidden");
}

function closeSidebar() {
  sidebar.classList.add("hidden");
  sidebarOverlay.classList.add("hidden");
}

diceBtn.addEventListener("click", () => {
  if (sidebar.classList.contains("hidden")) {
    openSidebar();
  } else {
    closeSidebar();
  }
});
sidebarClose.addEventListener("click", closeSidebar);
sidebarOverlay.addEventListener("click", closeSidebar);

// 커스텀 주사위 입력
function rollCustomDice() {
  const val = diceInput.value.trim();
  if (!val) return;
  const content = val.startsWith("/") ? val : `/roll ${val}`;
  socket.emit("chat:to-roll20", { content });
  diceInput.value = "";
}

diceRollBtn.addEventListener("click", rollCustomDice);
diceInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") rollCustomDice();
});

renderSidebar();

// 이벤트 리스너
sendBtn.addEventListener("click", sendMessage);

// textarea 높이 자동 조절
messageInput.addEventListener("input", () => {
  messageInput.style.height = "auto";
  messageInput.style.height = Math.min(messageInput.scrollHeight, 100) + "px";
});

// Socket.IO 이벤트
socket.on("connect", () => {
  socket.emit("register", "viewer");
  statusDot.className = "status-dot partial";
  statusText.textContent = "서버 연결됨 (Roll20 대기)";
});

socket.on("disconnect", () => {
  statusDot.className = "status-dot disconnected";
  statusText.textContent = "서버 연결 끊김";
  addSystemMessage("서버와의 연결이 끊어졌습니다.");
});

socket.on("chat:history", (messages) => {
  messages.forEach((message) => addMessage(message));
});

socket.on("chat:message", (message) => {
  addMessage(message);
});

socket.on("chat:error", (errorMsg) => {
  addSystemMessage(errorMsg);
});

socket.on("roll20:status", (status) => {
  if (status.connected) {
    statusDot.className = "status-dot connected";
    statusText.textContent = "Roll20 연결됨";
    addSystemMessage("Roll20이 연결되었습니다.");
  } else {
    statusDot.className = "status-dot partial";
    statusText.textContent = "Roll20 연결 끊김";
    addSystemMessage("Roll20 연결이 해제되었습니다.");
  }
});
