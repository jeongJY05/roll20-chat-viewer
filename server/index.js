const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const { WebSocketServer } = require("ws");
const path = require("path");

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"],
  },
});

// 뷰어 정적 파일 서빙
app.use(express.static(path.join(__dirname, "../viewer")));

const PORT = process.env.PORT || 3000;

// 연결된 클라이언트 추적
let roll20Client = null;
let viewerClients = new Set();

// 최근 메시지 히스토리 (최대 100개)
const MESSAGE_HISTORY_LIMIT = 100;
const messageHistory = [];

// Roll20 → 뷰어 브로드캐스트 헬퍼
function broadcastToViewers(event, data) {
  for (const viewer of viewerClients) {
    viewer.emit(event, data);
  }
}

function addToHistory(message) {
  messageHistory.push(message);
  if (messageHistory.length > MESSAGE_HISTORY_LIMIT) {
    messageHistory.shift();
  }
}

// ── Roll20용 순수 WebSocket (/ws/roll20) ──
const wss = new WebSocketServer({ noServer: true });

server.on("upgrade", (request, socket, head) => {
  const url = new URL(request.url, `http://${request.headers.host}`);
  if (url.pathname === "/ws/roll20") {
    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit("connection", ws, request);
    });
  } else {
    // Socket.IO가 자체적으로 upgrade를 처리하므로 그 외는 무시
  }
});

wss.on("connection", (ws) => {
  roll20Client = ws;
  console.log("[Roll20] WebSocket 연결됨");
  broadcastToViewers("roll20:status", { connected: true });

  ws.on("message", (raw) => {
    try {
      const { event, data } = JSON.parse(raw);
      if (event === "chat:from-roll20") {
        console.log(`[채팅] ${data.sender}: ${data.content} | rollHtml: ${data.rollHtml ? "있음" : "없음"} | type: ${data.type}`);
        addToHistory(data);
        broadcastToViewers("chat:message", data);
      }
    } catch (e) {
      console.error("[Roll20 WS] 메시지 파싱 오류:", e);
    }
  });

  ws.on("close", () => {
    if (roll20Client === ws) {
      roll20Client = null;
      console.log("[Roll20] WebSocket 연결 해제");
      broadcastToViewers("roll20:status", { connected: false });
    }
  });
});

// ── 뷰어용 Socket.IO ──
io.on("connection", (socket) => {
  console.log(`[연결] ${socket.id}`);

  socket.on("register", (type) => {
    if (type === "viewer") {
      viewerClients.add(socket);
      console.log(`[뷰어] 연결됨: ${socket.id} (총 ${viewerClients.size}명)`);
      if (roll20Client) {
        socket.emit("roll20:status", { connected: true });
      }
      if (messageHistory.length > 0) {
        socket.emit("chat:history", messageHistory);
      }
    }
  });

  // 뷰어 → Roll20: 메시지 전송 요청
  socket.on("chat:to-roll20", (message) => {
    console.log(`[전송] → Roll20: ${message.content}`);
    if (roll20Client && roll20Client.readyState !== undefined) {
      roll20Client.send(JSON.stringify({ event: "chat:send", data: message }));
    } else {
      socket.emit("chat:error", "Roll20이 연결되어 있지 않습니다.");
    }
  });

  // 뷰어 → Roll20: 주사위 버튼 클릭
  socket.on("roll:click", (data) => {
    console.log(`[주사위] → Roll20: ${data.name}`);
    if (roll20Client && roll20Client.readyState !== undefined) {
      roll20Client.send(JSON.stringify({ event: "roll:click", data }));
    } else {
      socket.emit("chat:error", "Roll20이 연결되어 있지 않습니다.");
    }
  });

  socket.on("disconnect", () => {
    if (viewerClients.has(socket)) {
      viewerClients.delete(socket);
      console.log(`[뷰어] 연결 해제 (남은 뷰어: ${viewerClients.size}명)`);
    }
  });
});

server.listen(PORT, () => {
  console.log(`Roll20 Chat Server 실행 중: http://localhost:${PORT}`);
});
