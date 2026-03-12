# Roll20 Chat Viewer

Roll20 채팅을 모바일/외부 브라우저에서 실시간으로 보고 참여할 수 있는 뷰어입니다.

## 구조

```
roll20-chat-viewer/
├── server/          # Node.js 중계 서버 (Express + Socket.IO + WebSocket)
├── userscript/      # Tampermonkey 유저스크립트 (Roll20 ↔ 서버 브릿지)
└── viewer/          # 모바일 채팅 뷰어 (정적 웹 페이지)
```

## 동작 원리

```
Roll20 (브라우저)
    ↕ Tampermonkey 유저스크립트 (WebSocket)
중계 서버 (Node.js)
    ↕ Socket.IO
모바일 뷰어 (브라우저)
```

## 설치 및 실행

### 1. 프로젝트 파일 받기

이 폴더를 통째로 USB, 클라우드 등으로 Windows PC에 복사합니다.
`node_modules` 폴더는 복사하지 않아도 됩니다 (3단계에서 자동 설치).

```
roll20-chat-viewer/
├── server/          (index.js, package.json)
├── userscript/      (roll20-chat-bridge.user.js)
└── viewer/          (index.html, app.js, style.css)
```

### 2. Node.js 설치

1. https://nodejs.org 에서 **LTS 버전** 다운로드
2. 설치 파일 실행 → 기본 설정 그대로 Next 클릭하여 설치
3. **PowerShell** 열기 (시작 메뉴에서 "PowerShell" 검색)
4. 설치 확인:
   ```powershell
   node -v
   npm -v
   ```
   버전 번호가 나오면 성공

### 3. 서버 실행

PowerShell에서:

```powershell
# 프로젝트 폴더로 이동 (경로는 본인에 맞게 수정)
cd C:\Users\사용자이름\Desktop\roll20-chat-viewer\server

# 의존성 설치 (최초 1회)
npm install

# 서버 실행
npm start
```

`서버 시작: http://localhost:3000` 메시지가 나오면 성공입니다.

> **방화벽 알림:** "Windows 방화벽에서 Node.js의 네트워크 액세스를 허용하시겠습니까?" 팝업이 뜨면 **허용**을 클릭하세요.

### 4. 유저스크립트 실행

1. 크롬에서 Roll20 에디터 페이지를 연 상태에서 `F12` 키로 **개발자 도구** 열기
2. **Console(콘솔)** 탭 선택
3. `userscript/roll20-chat-bridge.user.js` 파일을 메모장으로 열어서 내용을 통째로 복사 → 콘솔에 붙여넣기
4. Enter로 실행

> **참고:** 페이지를 새로고침하면 스크립트가 초기화되므로, 새로고침할 때마다 다시 붙여넣어야 합니다. 매번 붙여넣기 번거로우면 [Tampermonkey](https://www.tampermonkey.net/) 확장 프로그램을 설치하여 자동 실행되도록 설정할 수 있습니다.

### 5. 사용하기

1. PowerShell에서 서버 실행 상태 유지 (`npm start`)
2. 크롬에서 Roll20 에디터 페이지 열기 (유저스크립트 자동 실행)
3. 같은 PC의 브라우저에서 `http://localhost:3000` 접속
4. 상단 상태 표시가 "Roll20 연결됨" (초록색)이 되면 준비 완료

### 6. 외부 접속 설정 (ngrok) - 선택사항

모바일이나 다른 PC에서 접속하려면 ngrok이 필요합니다.

#### ngrok 설치

**방법 A: 직접 다운로드 (권장)**
1. https://ngrok.com/download 에서 Windows 버전 다운로드
2. zip 파일 압축 해제
3. `ngrok.exe`를 원하는 폴더에 저장 (예: `C:\ngrok\ngrok.exe`)

**방법 B: Chocolatey 사용** (Chocolatey가 이미 설치되어 있는 경우)
```powershell
choco install ngrok
```

#### ngrok 실행

```powershell
# ngrok 계정 연결 (최초 1회, https://dashboard.ngrok.com 에서 토큰 확인)
C:\ngrok\ngrok.exe config add-authtoken YOUR_TOKEN

# 서버와 별도의 PowerShell 창을 새로 열고 ngrok 실행
C:\ngrok\ngrok.exe http 3000
```

> Chocolatey로 설치한 경우 경로 없이 `ngrok` 으로 바로 실행 가능

ngrok이 표시하는 `https://xxxx-xx-xx.ngrok-free.app` 주소로 모바일에서 접속할 수 있습니다.

#### ngrok 사용 시 유저스크립트 수정

유저스크립트의 `SERVER_URL`을 ngrok 주소로 변경해야 합니다:

```javascript
// 로컬 사용 시
const SERVER_URL = "ws://localhost:3000/ws/roll20";

// ngrok 사용 시 (wss:// 사용, 주소는 매번 바뀜)
const SERVER_URL = "wss://xxxx-xx-xx.ngrok-free.app/ws/roll20";
```

### Windows 주의사항

- 터미널은 **PowerShell** 사용 권장 (시작 메뉴에서 "PowerShell" 검색)
- 서버와 ngrok은 **각각 별도 PowerShell 창**에서 실행
- 서버 종료: PowerShell에서 `Ctrl+C`
- PowerShell 창을 닫으면 서버도 함께 종료됨

---

## 기능

- Roll20 채팅 실시간 수신/표시
- 뷰어에서 Roll20으로 메시지 전송
- 주사위 사이드바 (특성치/기능 체크 버튼)
- 커스텀 주사위 입력 (`/roll 1d100` 등)
- 롤 템플릿, 인라인 롤 결과 표시
- 이미지/링크 지원
- `/desc` 메시지 스타일링
- 같은 발신자의 연속 메시지 병합
- 최대 100개 메시지 히스토리 (새로 접속 시 이전 대화 표시)
