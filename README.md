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

## 설치 및 실행 (Mac)

### 1. Node.js 설치

- https://nodejs.org 에서 LTS 버전 다운로드 및 설치
- 설치 확인:
  ```bash
  node -v
  npm -v
  ```

### 2. 서버 실행

```bash
# 프로젝트 폴더로 이동
cd roll20-chat-viewer/server

# 의존성 설치 (최초 1회)
npm install

# 서버 실행
npm start
```

서버가 `http://localhost:3000`에서 실행됩니다.

### 3. Tampermonkey 유저스크립트 설치

1. 브라우저에 [Tampermonkey](https://www.tampermonkey.net/) 확장 프로그램 설치
2. Tampermonkey 대시보드 → 새 스크립트 만들기
3. `userscript/roll20-chat-bridge.user.js` 파일 내용을 붙여넣기
4. 저장 (Ctrl+S)

> **중요:** Tampermonkey 대시보드에서 같은 스크립트가 2개 이상 활성화되어 있지 않은지 확인하세요. 중복 시 메시지가 여러 번 표시됩니다.

### 4. 외부 접속 설정 (ngrok)

같은 네트워크가 아닌 외부에서 접속하려면 ngrok을 사용합니다.

```bash
# ngrok 설치
brew install ngrok
# 또는 https://ngrok.com/download 에서 다운로드

# ngrok 계정 연결 (최초 1회, https://dashboard.ngrok.com 에서 토큰 확인)
ngrok config add-authtoken YOUR_TOKEN

# 터미널을 하나 더 열고 ngrok 실행
ngrok http 3000
```

ngrok이 제공하는 `https://xxxx-xx-xx.ngrok-free.app` 주소로 모바일에서 접속할 수 있습니다.

#### ngrok 사용 시 유저스크립트 수정

유저스크립트의 `SERVER_URL`을 ngrok 주소로 변경해야 합니다:

```javascript
// 로컬 사용 시
const SERVER_URL = "ws://localhost:3000/ws/roll20";

// ngrok 사용 시 (wss:// 사용, 주소는 매번 바뀜)
const SERVER_URL = "wss://xxxx-xx-xx.ngrok-free.app/ws/roll20";
```

### 5. 사용하기

1. 서버 실행 (`npm start`)
2. Roll20 에디터 페이지 열기 (유저스크립트 자동 실행)
3. 뷰어 접속: `http://localhost:3000` (로컬) 또는 ngrok 주소 (외부)
4. 상단 상태 표시가 "Roll20 연결됨" (초록색)이 되면 준비 완료

---

## 설치 및 실행 (Windows)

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

### 4. Tampermonkey 유저스크립트 설치

1. 크롬에서 [Tampermonkey](https://www.tampermonkey.net/) 확장 프로그램 설치
2. Tampermonkey 아이콘 클릭 → **대시보드** → **새 스크립트 만들기** (탭의 `+` 버튼)
3. 기존 내용을 모두 지우고, `userscript/roll20-chat-bridge.user.js` 파일을 메모장으로 열어서 전체 복사 → 붙여넣기
4. Ctrl+S로 저장

> **중요:** 대시보드에서 같은 스크립트가 2개 이상 활성화되어 있지 않은지 확인하세요.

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
