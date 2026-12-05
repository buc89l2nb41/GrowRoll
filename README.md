# GrowRoll

**무엇:** 쇠똥구리가 골목의 동전부터 시작해 3분 안에 빌딩까지 굴려 붙이는 브라우저 3D 게임입니다 (Three.js, 멀티플레이 릴레이 서버 포함).

**왜:** MapSmith로 만든 맵과 FXSmith로 만든 이펙트를 실제 게임에 넣어, 도구의 결과물이 게임 안에서 그대로 돌아가는지 보여 줍니다.

**해보기:** [라이브 데모](https://grow-roll-client.vercel.app) — 메뉴에서 혼자, 모르는 사람과, 친구와 중에 고릅니다. `WASD`/방향키로 굴리고, 마우스 드래그로 카메라를 돌립니다.

## 맵과 물건을 만든 방법

- **도시 맵과 큰 물건:** MapSmith ([`docs/map`](docs/map))
- **붙을 때 나오는 이펙트:** FXSmith ([`docs/fx`](docs/fx))
- **쇠똥구리와 작은 물건:** 코드로 만든 모델 ([`docs/models`](docs/models), `packages/client/src/pocketModels.ts`)

**첫 버전:** 처음에는 정원 맵이었습니다. [PromptAssetForge](https://github.com/buc89l2nb41/PromptAssetForge)로 만든 GLB 39개를 [LowPolyCultivar](https://github.com/buc89l2nb41/LowPolyCultivar)의 gltfpack으로 줄여 썼습니다(삼각형 460,865 → 99,577개, 약 88.7 MB → 1.7 MB). 지금은 쓰지 않으며, 파일은 커밋 `5737fdd`에 있습니다.

**한계:** 멀티플레이는 별도 릴레이 서버가 떠 있을 때만 다른 플레이어가 보이고, 서버가 없으면 싱글플레이로 동작합니다.

## 개발 정보

- **클라이언트**: Vite + TypeScript + Three.js → Vercel 배포
- **서버**: Node + TypeScript + ws (Phase 2 **릴레이**) → Oracle Cloud Always Free VM (Docker)
- **모노레포**: pnpm workspaces (`@growroll/shared` 프로토콜 공유)

자세한 설계·로드맵은 [`docs/DESIGN.md`](docs/DESIGN.md), 서버 배포는 [`docs/DEPLOY-ORACLE.md`](docs/DEPLOY-ORACLE.md) 참고.

## 요구 사항
- Node.js >= 20 (권장 22+)
- pnpm (`npm install -g pnpm`)

## 설치
```bash
pnpm install
```

## 로컬 개발
```bash
# 클라이언트 + 서버 동시 실행
pnpm dev

# 개별 실행
pnpm dev:client   # http://localhost:5173
pnpm dev:server   # ws://localhost:8080
```

> **Phase 2 완료**: `pnpm dev`로 클라이언트+릴레이 서버를 동시에 실행하면 멀티플레이 가능합니다.
> 브라우저 탭 2개를 열면 같은 맵에서 서로의 덩어리를 볼 수 있습니다.

## 멀티플레이 테스트
```bash
pnpm dev
# 탭 1: http://localhost:5173
# 탭 2: http://localhost:5173 (또는 시크릿 창)
```
- 두 탭에서 `같이 굴리기`를 누르면 서로의 공과 순위가 보입니다
- `친구 방`은 번호 네 자리나 초대 링크(`?room=1234`)로 들어갑니다
- 서버 없이도 싱글플레이로 동작 (오프라인)
- 개발할 때 다른 서버에 붙으려면 환경변수 `VITE_SERVER_URL=ws://your-server:8080`

## 조작
- 이동: `WASD` / 방향키
- 카메라: 마우스 드래그
- 일시 정지: `Esc`
- 휴대폰: 왼쪽 조이스틱으로 이동, 화면을 끌어 카메라 회전

## 스크립트
| 명령 | 설명 |
|---|---|
| `pnpm dev` | 클라이언트+서버 동시 개발 서버 |
| `pnpm build` | 전체 빌드 |
| `pnpm typecheck` | 전체 타입체크 |

## Vercel 배포 (클라이언트)
Vercel 프로젝트 설정:
- **Root Directory**: `packages/client`
- **Framework Preset**: Other (또는 Vite — `packages/client/vercel.json`이 우선)
- **Output Directory**: `dist` (기본값, 비워도 됨)

`@growroll/shared` 워크스페이스 의존성 때문에 install/build는 모노레포 루트에서 실행합니다 (`packages/client/vercel.json` 참고).

배포된 게임은 `wss://growroll.testadd.party`에 접속합니다(`packages/client/src/city.ts`). Vercel 환경변수는 필요 없습니다.

## 패키지 구조
```
packages/
├─ shared/   # 프로토콜·상수 (client/server 공유)
├─ client/   # 브라우저 게임 (Three.js)
└─ server/   # Phase 2 릴레이 서버 (ws, 상태 중계)
```
