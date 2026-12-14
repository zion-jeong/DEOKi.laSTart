# ai AGENTS.md

AI 영역. 전체 규칙은 루트 AGENTS.md.

## 역할
- `vision/`: YOLO 낙상·이상자세 학습·판정 규칙. 실행은 NPU AI BOX(RK3588 + DEEPX DX-M1) 온디바이스
- `glucose/`: 혈당 위급 판정 규칙
- `llm/`, `prompts/`, `agents/`: 추후용
- `evals/`: 낙상 인식 평가셋

## 수정 규칙
- 원본 영상은 AI BOX 안에서만 처리. 원본 영상 커밋·외부 전송 금지
- 혈당 문구는 "안내·알림" 표현만 (진단·처방 표현 금지)
- AI BOX로의 모델 배포는 사람 승인 없이 실행 금지

## 모델 파일 규칙
- `vision/models/`: 학습 결과 원본 (여러 버전). 버전마다 이름 구분
- AI BOX 배포용 변환본은 `physical/devices/npu-aibox/models/`에 1개만. 바꿀 때 `MODEL_SOURCE.md` 갱신
- 가중치 파일(.pt, .onnx, .dxnn)은 GitHub에 안 올림

## 데이터셋 규칙
- 데이터셋 파일은 GitHub에 안 올림
- 데이터를 추가·삭제·변경하면 같은 변경에서 `vision/datasets/README.md` 표(출처·구성·라벨 수)를 반드시 갱신
- 표에 없는 데이터는 쓰지 않음
